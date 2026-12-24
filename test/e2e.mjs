// Uses the app in Chromium through the real page:  node test/e2e.mjs  (needs Playwright)
// Plays every game to its end and a whole show, on phones of two sizes, and checks that it opens offline.
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { pw, root, TYPES, TALL, SHORT, site, saved, playOn, press } from './site.mjs';
import { regulars } from '../js/regulars.js';

// The server answers the way GitHub Pages does: a browser may keep each file for ten minutes, and asks again by its
// ETag. `net` is the connection: 'up', 'down' (the server drops every connection), 'stalled' (a train, a captive
// wifi: it takes each request and holds on to it), 'files stalled' (it answers for a page, then holds on to the files
// the page loads) or 'scripts stalled' (it holds on to the scripts only). With `release` set it serves the next
// release (see the end); with `release` 'files', a next release that changes the css and js but not index.html.
let net = 'up', release = false;
const held = [];
let lastAsked = 0, workers = 0; // and how often sw.js has been asked for
const server = createServer((req, res) => {
  lastAsked = Date.now();
  const path = new URL(req.url, 'http://x').pathname; if (path === '/sw.js') workers++;
  if (net === 'down') { req.socket.destroy(); return; }
  if (net === 'stalled' || (net === 'files stalled' && !/(\/|\.html)$/.test(path)) || (net === 'scripts stalled' && path.endsWith('.js'))) {
    held.push([req, res]);
    return;
  }
  serve(req, res);
}).listen(0);
async function serve(req, res) {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path.endsWith('/')) path += 'index.html';
  let body;
  try { body = await readFile(join(root, path)); } catch { res.writeHead(404); res.end(); return; }
  if (release && path === '/sw.js') body = Buffer.from(String(body).replace(/const FILES = '[0-9a-f]*'/, "const FILES = 'next'"));
  else if (release && /\.(css|js)$/.test(path)) body = Buffer.concat([body, Buffer.from('\n/* the next release */\n')]);
  if (release === true && path === '/index.html') body = Buffer.concat([body, Buffer.from('<!-- the next release -->\n')]);
  const etag = `"${createHash('sha1').update(body).digest('hex').slice(0, 16)}"`;
  const head = { etag, 'cache-control': 'max-age=600', 'access-control-allow-origin': '*', 'content-type': TYPES[extname(path)] || 'text/html' };
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, head); res.end(); return; }
  res.writeHead(200, head);
  res.end(body);
}
const base = `http://localhost:${server.address().port}/`;
// The connection comes back: the held requests are answered (as things are now, before `release` next changes).
const unstall = async () => {
  net = 'up';
  await Promise.all(held.splice(0).map(([req, res]) => serve(req, res)));
  for (const end = Date.now() + 10000; Date.now() - lastAsked < 500 && Date.now() < end;) await new Promise(r => setTimeout(r, 100));
};
// Waits for ok() to come true, for up to ms, or fails saying what didn't happen.
const until = async (ok, ms, what) => {
  for (const end = Date.now() + ms; !(await ok());) { assert.ok(Date.now() < end, what); await new Promise(r => setTimeout(r, 100)); }
};

const browser = await pw.chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
const page = await ctx.newPage();
const problems = [];
page.on('pageerror', e => problems.push(e.message));
page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
page.on('requestfailed', r => problems.push('failed: ' + r.url()));
page.on('request', r => { if (!r.url().startsWith(base)) problems.push('left the site: ' + r.url()); });

await page.goto(base);
await page.evaluate(() => document.fonts.ready);


// The games run beside the offline checks, from a server that's always up.
const GAMES = await page.locator('.games a').evaluateAll(a => a.map(x => x.getAttribute('href').slice(1)));
assert.equal(GAMES.length, 11);
const games = playGames();
games.catch(() => {}); // it's waited for at the end

async function playGames() {
  const { base, phone, problems, close } = await site();
  try {
    // Each game by itself, a page each: on a tall phone, and on a short one.
    const solo = (id, size) => phone(async p => {
      await p.goto(`${base}#${id}`); await press(p, '#play');
      await playOn(p, '#again');
      const s = await saved(p);
      assert.equal(s.games[id].plays, 1, `${id} wasn't counted`);
      const total = Number((await p.locator('.sum').textContent({ timeout: 200 }).catch(() => '$0')).replace(/[$,]/g, ''));
      assert.ok(Math.abs(s.haul - total) < .01, `${id}: the total kept (${s.haul}) isn't what the card says (${total})`);
      // In an empty garage every prize is new, and the card says so.
      const won = await p.locator('.won li:not(.cash)').count(); assert.equal(await p.locator('.won em').count(), won); assert.equal(await p.locator('.to-garage').count() ? await p.locator('.to-garage').textContent() : '', won ? `${won} new to the garage, ${won} of 88` : '');
      await press(p, '#again'); assert.ok(await p.locator('.stage').count(), `${id} didn't start again`);
    }, { size });
    const turns = [TALL, SHORT].flatMap(size => GAMES.map(id => () => solo(id, size)));
    const lane = async () => { while (turns.length) await turns.shift()(); };

    // Today's show: leaving in the middle of a game loses nothing, it ends with a total and a line to share, and
    // there's one a day. Two people get the same one.
    const show = phone(async (p, c) => {
      await c.grantPermissions(['clipboard-read', 'clipboard-write']);
      await p.addInitScript(() => { localStorage.setItem('going-rate.sound', 'on'); globalThis.notes = 0; const make = AudioContext.prototype.createOscillator; AudioContext.prototype.createOscillator = function () { globalThis.notes++; return make.call(this); }; });
      const notes = () => p.evaluate(() => globalThis.notes);
      await p.goto(base); await p.click('.ticket.today'); await press(p, '#play');
      await p.waitForSelector('.lot'); const first = await p.locator('.prize').getAttribute('data-id');
      await phone(async q => { await q.goto(`${base}#today`); await press(q, '#play'); await q.waitForSelector('.lot'); assert.equal(await q.locator('.prize').getAttribute('data-id'), first, 'two people got different shows'); });
      await p.reload(); await p.waitForSelector('#play');
      let s = await saved(p); assert.equal(s.today.at, 0); assert.deepEqual(s.today.marks, []);
      await press(p, '#play'); await p.waitForSelector('.lot'); assert.equal(await p.locator('.prize').getAttribute('data-id'), first, 'it isn’t the same lot'); await p.click('.back'); await p.click('.ticket.today');
      for (let i = 0; i < 5; i++) { await press(p, '#play'); await playOn(p, '#next'); if (i < 4) await press(p, '#next'); }
      const quiet = await notes(); assert.ok(quiet, 'the sound isn’t on'); await press(p, '#next');
      const { total } = (await saved(p)).today; assert.equal(await p.locator('.curtain h2').textContent(), total ? 'That’s the show' : 'So that was the show');
      const adds = async () => { const all = (await p.locator('.curtain .sum, .won .tag').allTextContents()).map(t => Number(t.replace(/[$,]/g, ''))); assert.ok(Math.abs(all[0] - all.slice(1).reduce((a, b) => a + b, 0)) <= .5, `the closing card lists ${all.slice(1)} under ${all[0]}`); };
      const got = Object.keys((await saved(p)).garage).length; if (got) { assert.equal(await p.locator('.won em').count(), got); assert.equal(await p.locator('.to-garage').textContent(), `${got} new to the garage, ${got} of 88`); }
      const amounts = (await p.locator('.won li:not(.cash) .tag').allTextContents()).map(t => Number(t.replace(/[$,]/g, ''))); assert.deepEqual(amounts, [...amounts].sort((a, b) => b - a), 'the dearest isn’t first');
      // The fanfare is for getting there, not for looking again.
      const loud = await notes(); assert.equal(loud > quiet, total > 0); await p.click('.back'); await p.click('.ticket.today'); await p.waitForSelector('.curtain'); assert.equal(await notes(), loud, 'the fanfare played again');
      await adds(); assert.equal(await p.locator('#how').textContent(), `Your first show. ${total ? 'That’s the one to beat' : 'It only goes up from here'}. There’s a new one at midnight.`);
      s = await saved(p); assert.equal(s.shows, 1); assert.equal(s.streak, 1); assert.equal(s.today.marks.length, 5);
      await p.evaluate(() => { delete Navigator.prototype.share; }); await p.click('#share'); await p.waitForFunction(() => document.querySelector('.told').textContent);
      assert.match(await p.evaluate(() => navigator.clipboard.readText()), /^Going Rate, .*\n.+ \$[\d,]+ won\n(Beat (all|(\d|none) of) 3 regulars|Beaten by all 3 regulars)\nhttps:\/\/going-rate\.junkdrawer\.works\/$/);
      // The regulars are up there with them, dearest first, and they're the three everybody has: nobody's told this browser who they are.
      const { today } = await saved(p), three = regulars(today.seed); assert.deepEqual(today.regulars, three.map(x => x.total));
      const up = [{ name: 'You', total: today.total }, ...three].map(x => [x.name, Math.round(x.total)]).sort((a, b) => b[1] - a[1]).map(([name, v]) => `${name}$${v.toLocaleString('en-US')}`);
      const board = () => p.locator('.board li').allTextContents(); assert.deepEqual(await board(), up); assert.equal(await p.locator('.board .you').count(), 1);
      await p.reload(); await p.waitForSelector('.curtain', { timeout: 5000 }); assert.equal((await saved(p)).shows, 1, 'today’s show could be played twice'); assert.deepEqual(await board(), up);
      // One that's come this far without them has them worked out there and then, and what it was told once, it's told again.
      const seated = async all => { await p.evaluate(all => { const s = JSON.parse(localStorage.getItem('going-rate.v1')); s.today.regulars = all; localStorage.setItem('going-rate.v1', JSON.stringify(s)); }, all); await p.reload(); await p.waitForSelector('.board'); return board(); };
      assert.deepEqual(await seated(undefined), up); assert.deepEqual((await seated([3, 2, 1])).filter(t => !t.startsWith('You')), ['Marge$3', 'Walt$2', 'Gus$1']);
      await p.click('.back'); await p.waitForSelector('.ticket.today'); assert.match(await p.locator('.ticket.today').textContent(), /See how it went/);
      await p.click('.haul'); await p.waitForSelector('.shelf'); assert.equal(await p.locator('.shelf li').count(), 88);
      // Every place says something: what's there, or where to win it without giving away what it is.
      const told = async sel => { await p.locator(sel).first().click(); assert.equal(await p.locator('.shelf [aria-current]').count(), 1); return p.locator('.tell').textContent(); };
      assert.match(await told('#p-eggs.none, #p-soup.none'), /^Not in here yet\. You can win it at Gumdrop, or Paper or Plastic\.$/);
      if (got) assert.match(await told('.shelf button:not(.none)'), /^\w.+ Usually about \$[\d,.]+\. Won (once|twice|\d+ times)\.$/);
      // Another show, start to finish, from the closing card of today's.
      await p.goto(`${base}#today`); await p.click('.curtain a[href="#show"]'); await p.waitForFunction(() => document.title === 'Another show · Going Rate');
      for (let i = 0; i < 5; i++) { await press(p, '#play'); await playOn(p, '#next'); await press(p, '#next'); }
      assert.equal((await saved(p)).shows, 2); assert.ok(await p.locator('#more').count()); assert.equal(await p.locator('.regulars').count(), 0); await adds();
    });
    await Promise.all([show, lane(), lane(), lane()]);
    assert.deepEqual(problems, [], 'problems while playing');
  } finally { await close(); }
}

// Fits a phone: nothing scrolls sideways.
assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'the page scrolls sideways on a phone');

// Works offline once it has been opened. The server goes down as well as the browser: in some Chromium builds the
// browser's offline switch alone doesn't stop the service worker's own requests, and this passed with no copy at all.
await page.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 10000 });
// The page's own script ran, with everything it needs: all eleven games are on the floor.
const floor = async (p, what) => { await p.waitForFunction(() => document.querySelectorAll('.games a').length === 11, null, { timeout: 5000 }).catch(() => {}); assert.equal(await p.locator('.games a').count(), 11, what); };
// One visit is enough. This one is by somebody who's never been, so there's nothing in the copy but what sw.js put there.
{
  const c = await browser.newContext({ viewport: TALL, hasTouch: true }), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.goto(base); await p.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 10000 });
  net = 'down'; await c.setOffline(true); await p.reload(); await floor(p, 'one visit wasn’t enough to open it offline');
  await p.click('.g-gumdrop'); await press(p, '#play'); await p.waitForSelector('.stage .pickme'); assert.deepEqual(errors, []);
  // An address that was never a page opens the app too, whatever folder it says it's in.
  for (const to of ['some/deep/page', 'nope', 'some/deep/']) { await p.goto(base + to); await floor(p, `offline, ${to} opened nothing`); assert.equal(p.url(), to === 'nope' ? base + to : base); }
  assert.deepEqual(errors, []); net = 'up'; await c.close();
}
// In somebody else's frame that isn't allowed a worker, or anything saved, it plays all the same.
{
  const c = await browser.newContext({ viewport: TALL }), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.goto(`${base}README.md`); await p.setContent(`<iframe sandbox="allow-scripts" width="390" height="800" src="${base}"></iframe>`); const f = p.frameLocator('iframe');
  await f.locator('.g-gumdrop').click(); await f.locator('#play').click(); await f.locator('.stage .pickme').first().waitFor(); await f.locator('.back').click(); await f.locator('.hero').waitFor();
  assert.deepEqual(errors, []); await c.close();
}
// A new version, for an app that's been left open. `on` is a phone with its own clock to wind on, and `mine` marks a page
// that hasn't been loaded again since.
const left = async (fn, before = () => {}) => {
  const c = await browser.newContext({ viewport: TALL, hasTouch: true }), errors = []; let hour = 0;
  const later = async p => { hour += 2; await c.clock.setFixedTime(new Date(Date.UTC(2026, 11, 24, 6 + hour))); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); };
  await c.clock.setFixedTime(new Date('2026-12-24T06:00Z')); await c.addInitScript(() => { globalThis.GOING_RATE_FAST = 10; const sw = navigator.serviceWorker; let had = sw.controller; sw.addEventListener('controllerchange', () => { globalThis.fresh = had; had = true; }); }); await before(c);
  try {
    const p = await c.newPage(); p.on('pageerror', e => errors.push(e.stack)); await p.goto(base); await p.waitForSelector('.hero'); await p.evaluate(() => { globalThis.mine = 1; });
    await fn(p, { c, later, mine: () => p.evaluate(() => globalThis.mine === 1), took: () => p.waitForFunction(() => globalThis.mine !== 1 && document.querySelector('.hero, #play'), null, { timeout: 8000 }), isNew: () => p.evaluate(() => [...document.childNodes].some(n => n.nodeType === Node.COMMENT_NODE && n.data.includes('the next release'))) });
    assert.deepEqual(errors, []);
  } finally { release = false; net = 'up'; await c.close(); }
};
const working = p => p.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 10000 });
// The new version is all here, and its worker has taken over this page.
const arrives = p => until(() => p.evaluate(async () => !!globalThis.fresh && !!(await (await caches.match('js/app.js'))?.text())?.includes('the next release')), 10000, 'the new version never came');
const visit = async p => { await p.click('.haul'); await p.waitForSelector('.shelf'); await p.click('.back'); await p.waitForSelector('.hero'); }, settled = p => p.waitForTimeout(400);
await left(async (p, { later, mine, took, isNew }) => {
  // The first worker there ever is isn't a new version, however late it comes.
  await later(p); await p.evaluate(() => globalThis.register()); await working(p); await visit(p); await settled(p); assert.ok(await mine(), 'the first install loaded the page again');
  await later(p); await settled(p); assert.ok(await mine()); // asked, and there's nothing new
  // Come back to within the hour, it doesn't ask. After that it does, and goes on as it was until the floor next comes up: then it's the new one, where it was.
  release = true; workers = 0; await p.evaluate(() => { for (let i = 0; i < 3; i++) document.dispatchEvent(new Event('visibilitychange')); }); await settled(p); assert.equal(workers, 0, 'it asked for a new version again within the hour');
  await later(p); await arrives(p); assert.equal(workers, 1); assert.ok(await mine()); assert.equal(await isNew(), false);
  await p.locator('.g-moving-day').evaluate(a => a.scrollIntoView({ block: 'center' })); const y = await p.evaluate(() => scrollY); assert.ok(y > 100);
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await took(); assert.ok(await isNew()); await p.waitForFunction(y => scrollY === y, y, { timeout: 3000 });
  // Once.
  await p.evaluate(() => { globalThis.mine = 1; }); await visit(p); await later(p); await visit(p); await settled(p); assert.ok(await mine(), 'it was loaded again for nothing');
}, c => c.addInitScript(() => { const { register } = ServiceWorkerContainer.prototype, first = !sessionStorage.getItem('been'); sessionStorage.setItem('been', 1); if (first) ServiceWorkerContainer.prototype.register = function (...a) { return new Promise(done => { globalThis.register = () => done(register.apply(this, a)); }); }; }));
// One that comes in the middle of a lot leaves the lot where it was, and it plays on to the end. The card for how it went
// stays up, and so does the show. It's on the floor that it's taken, and the show goes on from there.
await left(async (p, { later, mine, took, isNew }) => {
  await working(p); await p.click('.ticket.today'); await press(p, '#play'); await p.waitForSelector('.lot'); await p.evaluate(() => { document.querySelector('.lot').dataset.mine = 1; });
  release = true; await later(p); await arrives(p); await settled(p); assert.equal(await p.locator('.lot[data-mine]').count(), 1, 'the lot went when the release came');
  await playOn(p, '#next'); const { today } = await saved(p); assert.equal(today.at, 1); assert.ok(!today.marks.includes('⬛')); await later(p); await settled(p); assert.ok(await mine() && await p.locator('#next').count(), 'the card for how it went was taken away');
  await press(p, '#next'); await p.waitForSelector('#play'); await settled(p); assert.ok(await mine(), 'it was loaded again in the middle of a show');
  await p.click('.back'); await took(); assert.ok(await isNew()); assert.deepEqual((await saved(p)).today, today); await p.click('.ticket.today'); assert.equal(await p.locator('.strip').getAttribute('aria-label'), 'Part 2 of 5');
});
// Nor does it take back how many are playing, once that's been said: the first card would come up again for one.
await left(async (p, { later, mine, took, isNew }) => {
  await working(p); await p.click('.ticket.other a'); await p.waitForSelector('.players'); release = true; await later(p); await arrives(p);
  await press(p, '#n3'); await settled(p); assert.ok(await mine(), 'it was loaded again once they’d said how many they are'); assert.equal(await p.locator('.players [aria-pressed=true]').textContent(), '3');
  await press(p, '#n1'); await took(); assert.ok(await isNew());
});
// A game's first card takes it too, unless Play's pressed before the server answers: then the game goes on. (Pressed from in the
// page, because Playwright waits for a page that's on its way before it presses anything.)
for (const quick of [false, true]) await left(async (p, { later, mine, took, isNew }) => {
  await working(p); release = true; await later(p); await arrives(p); if (quick) net = 'stalled';
  await p.evaluate(quick => { document.querySelector('.ticket.today').click(); if (quick) setTimeout(() => document.querySelector('#play').click(), 1000); }, quick);
  if (!quick) { await took(); assert.ok(await isNew()); assert.equal(await p.locator('.strip').getAttribute('aria-label'), 'Part 1 of 5'); return; }
  await until(() => held.length, 5000, 'it never asked for the page'); await p.waitForSelector('.lot'); await p.waitForTimeout(5000); assert.ok(await mine() && await p.locator('.lot').count(), 'the lot went when the server answered'); assert.equal((await saved(p)).today.at, 0); await unstall();
});
// Not with no signal, nor when something won hasn't been saved: it would go.
await left(async (p, { c, later, mine }) => { await working(p); release = true; await later(p); await arrives(p); await c.setOffline(true); await visit(p); await settled(p); assert.ok(await mine(), 'it was loaded again with no signal'); });
await left(async (p, { later, mine }) => {
  await working(p); await p.evaluate(() => { const { setItem } = Storage.prototype; Storage.prototype.setItem = function (...a) { if (this === localStorage) throw new DOMException('full', 'QuotaExceededError'); setItem.apply(this, a); }; });
  await p.click('.ticket.today'); await press(p, '#play'); await p.waitForSelector('.lot'); release = true; await later(p); await arrives(p);
  await p.click('.back'); await p.waitForSelector('.warn'); await visit(p); await settled(p); assert.ok(await mine(), 'it was loaded again with something not saved');
});
// The page opened from a link with a query string (a shared link's ?fbclid=…) is kept in the copy under its plain
// address: see the release below.
await page.goto(base + '?x=1');
await page.goto(base);
net = 'down';
await ctx.setOffline(true);
await page.reload();
await floor(page, 'the page did not open offline');
await ctx.setOffline(false);

// On a connection that's up but not answering, it opens from the copy too, after the worker's few seconds' wait for
// the network: the page and every file it loads (were any of them left waiting on the network, it wouldn't open).
net = 'stalled';
const t0 = Date.now();
await page.reload({ timeout: 10000 }).catch(() => {});
const took = Date.now() - t0;
assert.ok(took < 8000, `the page took ${took} ms to open on a stalled connection`);
await floor(page, 'the page did not open on a stalled connection');
await unstall();

// On a connection that answers for the page but then holds on to the files it loads, it opens too: after the same
// wait, a file the copy has comes from it, and the rest of that page's files come from it straight away.
net = 'files stalled';
const t1 = Date.now();
await page.reload({ timeout: 10000 }).catch(() => {});
const took1 = Date.now() - t1;
assert.ok(took1 < 7000 && await page.evaluate(() => document.readyState) === 'complete', `the page took ${took1} ms to open when the files it loads stalled`);
await unstall();

// But never as a mix of two releases: a page the network has started sending newer files than the copy's (here the
// next release's css, the page itself unchanged), or a page newer than the copy's, waits on for the network.
const waitsForNetwork = async what => {
  await page.reload({ timeout: 5500 }).catch(() => {});
  assert.notEqual(await page.evaluate(() => document.readyState), 'complete', what);
};
release = 'files';
net = 'scripts stalled';
await waitsForNetwork("the copy's scripts opened a page beside the next release's css");
release = false;
await unstall();
await page.waitForFunction(() => document.readyState === 'complete');
release = true;
net = 'files stalled';
await waitsForNetwork("the copy's files opened the next release's page");
await unstall();
await page.waitForFunction(() => document.readyState === 'complete');

// A new release: every file in the new copy comes from the server, though the browser still has its own copies of
// the old ones for ten minutes. (The next release changes index.html, and so FILES in sw.js, as a real one does.)
release = true;
await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
await until(() => page.evaluate(async () => !!(await (await caches.match('index.html'))?.text())?.includes('<!-- the next release -->')),
  10000, "the new release's offline copy kept the old index.html");
// With the network down, the page opens from the new release's copy, not from an old page kept under ?x=1 (which
// would run the old index.html with the new release's files).
net = 'down';
await ctx.setOffline(true);
await page.reload();
assert.equal(await page.evaluate(() => [...document.childNodes].some(n => n.nodeType === Node.COMMENT_NODE && n.data.includes('the next release'))), true,
  'offline after a release, the page opened from an old copy kept under its query string');
assert.deepEqual(await page.evaluate(async () => (await (await caches.open((await caches.keys())[0])).keys()).map(r => r.url).filter(u => u.includes('?'))), [],
  'the copy kept a page under its query string');
await ctx.setOffline(false);
net = 'up';
release = false;

assert.deepEqual(problems.filter(p => !p.startsWith('failed:')), [], 'problems while using it');
await browser.close();
server.close();
await games;

// sw.js names every file the app needs, and changes whenever one of them does, so a release replaces the whole offline
// copy at once: it's what tools/sw-files.mjs would write.
execFileSync(process.execPath, [join(root, 'tools/sw-files.mjs'), '--check'], { stdio: 'inherit' });
console.log('all good');
