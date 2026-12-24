// Saving to Google Drive, through the real pages, against a stand-in for Google (test/fake-google.mjs, from the junkdrawer kit):
//   node test/drive.e2e.mjs [part of a name]  (needs Playwright)
// Each browser context is a device, and those given the same stand-in share one Drive. drive.js only works at the game's own address, so
// this server's is put in its place as the file is served. Everything looks at what's landed in the Drive as well as at the page.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { site, saved, text, playOn, press, TALL } from './site.mjs';
import { fakeGoogle } from './fake-google.mjs';
import { clean, totals } from '../js/books.js';

const { base, browser, close } = await site(), origin = base.slice(0, -1), problems = [], SCOPE = 'https://www.googleapis.com/auth/drive.file';
const DAY = '2026-12-24', NOON = `${DAY}T12:00`;
const HOME = "['https://going-rate.junkdrawer.works']", code = await readFile(new URL('../js/drive.js', import.meta.url), 'utf8'), CODE = code.replace(HOME, `['${origin}']`); assert.notEqual(CODE, code);
async function until(fn, what, ms = 10000) { for (const end = Date.now() + ms; ;) { if (await fn()) return; assert.ok(Date.now() < end, `it never came to this: ${what}`); await new Promise(done => setTimeout(done, 40)); } }
// A device. `net.cut` takes it off the air as far as Google goes.
async function device(g, { at = '', here = true, fast = 10, when = NOON } = {}) {
  const c = await browser.newContext({ viewport: TALL, hasTouch: true, serviceWorkers: 'block' }), net = { cut: false }, asked = [];
  await c.addInitScript(f => { globalThis.GOING_RATE_FAST = f; }, fast); if (when) await c.clock.setFixedTime(new Date(when));
  await g.install(c); if (here) await c.route('**/js/drive.js', r => r.fulfill({ contentType: 'text/javascript', body: CODE }));
  await c.route('https://www.googleapis.com/**', r => (net.cut ? r.abort('internetdisconnected') : r.fallback()));
  c.on('request', r => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) asked.push(r.url()); });
  c.on('page', p => { p.on('pageerror', e => problems.push(e.stack)); p.on('console', m => { if (m.type() === 'error' && !/status of 401|ERR_INTERNET_DISCONNECTED/.test(m.text())) problems.push(m.text()); }); });
  const p = await c.newPage(); await p.goto(base + at); return { c, p, net, asked };
}
const files = g => g.files().filter(f => f.appProperties?.goingrate === 'sync' && !f.trashed), body = g => clean(JSON.parse(files(g)[0].body)), inDrive = g => totals(body(g), DAY);
const state = p => p.evaluate(() => JSON.parse(localStorage.getItem('going-rate.drive') || 'null'));
const goes = async (p, to) => { await p.evaluate(to => { location.hash = to; }, to); await p.waitForSelector({ '': '.hero', '#garage': '.shelf' }[to] || '#play, .curtain'); };
// Counts the syncs that finish, by what's written down at the end of each. (The clock doesn't move here.)
const count = p => p.evaluate(() => { if (globalThis.syncs != null) return; globalThis.syncs = 0; const { setItem } = Storage.prototype; Storage.prototype.setItem = function (k, v) { if (k === 'going-rate.drive' && JSON.parse(v).last) globalThis.syncs++; return setItem.call(this, k, v); }; });
// Presses the cloud on the floor (or does `start` instead) and waits for a sync.
async function synced(p, start) { await count(p); const was = await p.evaluate(() => globalThis.syncs); if (!start) { await goes(p, ''); await p.click('#cloud'); } else await start(); await until(() => p.evaluate(was => globalThis.syncs > was, was), 'a sync'); }
async function turnOn(p) {
  await goes(p, '#garage'); await p.waitForFunction(() => globalThis.__cfg); await synced(p, () => p.click('#drive-now'));
  await p.waitForFunction(() => document.querySelector('.drive h2')?.textContent === 'Saved to Google Drive');
}
const wins = (p, id, ...items) => p.evaluate(async ([id, items]) => { const { record } = await import('/js/store.js'), { byId } = await import('/js/items.js'); record(id, { won: true, cash: 100, items: items.map(id => ({ item: byId[id], price: byId[id].base })) }); }, [id, items]);
// Plays parts of a show the way the app does, without the games: each is won, with a prize if there's one for it.
const plays = (p, slot, ...prizes) => p.evaluate(async ([slot, prizes]) => { const { begin, bow, clear, current, settle } = await import('/js/show.js'), { byId } = await import('/js/items.js'); for (const id of prizes) { const s = current(slot); if (s.over && slot === 'other') { bow(s); clear(s); } settle(begin(current(slot), 'the test'), { won: true, cash: 0, mark: '🟩', grade: 2, items: id ? [{ item: byId[id], price: byId[id].base }] : [] }); } }, [slot, prizes]);
const offers = (p, what) => p.waitForFunction(what => document.querySelector('#play')?.textContent === what, what, { timeout: 5000 });
const cost = async (p, ...ids) => p.evaluate(async ids => { const { byId } = await import('/js/items.js'); return ids.reduce((a, id) => a + byId[id].base, 0); }, ids);
const signedIn = (p, token, email = 'sam@gmail.com') => p.evaluate(([token, email, scope]) => localStorage.setItem('junkdrawer.google', JSON.stringify({ token, exp: Date.now() + 3e6, scope, email })), [token, email, SCOPE]);
// Has something to sync, and does it now, without anything being pressed.
const nudge = p => p.evaluate(async () => { const { update } = await import('/js/store.js'); update(() => {}); dispatchEvent(new Event('online')); });
const hide = (p, hidden) => p.evaluate(hidden => { Object.defineProperty(document, 'hidden', { value: hidden, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);

const parts = {
  async 'away from its address there’s nothing about Drive, and at it Google’s asked for nothing until it’s wanted'(g) {
    const a = await device(g, { here: false }); await wins(a.p, 'gumdrop', 'sofa'); await goes(a.p, '#garage'); assert.equal(await a.p.locator('.drive > *').count(), 0); await goes(a.p, ''); assert.equal(await a.p.locator('#cloud').isVisible(), false); await goes(a.p, '#today'); assert.equal(await a.p.locator('.behind > *').count(), 0); assert.deepEqual(a.asked, []);
    const b = await device(g); await goes(b.p, '#today'); await goes(b.p, ''); await b.p.waitForTimeout(200); assert.deepEqual(b.asked, []); assert.equal(await b.p.locator('#cloud').isVisible(), false);
    await goes(b.p, '#garage'); await b.p.waitForFunction(() => globalThis.__cfg); assert.deepEqual(b.asked, ['https://accounts.google.com/gsi/client']); assert.equal(g.calls.length, 0);
  },
  async 'turning it on makes one folder with one file in it, with what’s here and nothing about this phone'(g) {
    const { p } = await device(g); await wins(p, 'high-water', 'sofa', 'tent'); await plays(p, 'today', 'kayak'); await plays(p, 'other', 'drums');
    await p.evaluate(() => { localStorage.setItem('going-rate.sound', 'on'); localStorage.setItem('going-rate.easy', 'on'); });
    await goes(p, '#garage'); assert.match(await text(p, '.drive'), /The same garage on every device/); assert.equal(await p.locator('.drive a').getAttribute('href'), 'https://junkdrawer.works/privacy.html'); await turnOn(p);
    assert.equal(await p.evaluate(() => globalThis.__cfg.scope), SCOPE); assert.deepEqual(await p.evaluate(() => globalThis.__prompts), [{ prompt: 'select_account' }]);
    const [dir, file, ...rest] = g.files(); assert.equal(rest.length, 0); assert.deepEqual([dir.name, dir.appProperties, file.name, file.appProperties, file.parents], ['Going Rate', { goingrate: 'folder' }, 'Going Rate.json', { goingrate: 'sync' }, [dir.id]]);
    const s = await saved(p), d = inDrive(g); assert.deepEqual([d.haul, d.garage], [s.haul, { drums: 1, kayak: 1, sofa: 1, tent: 1 }]); assert.deepEqual(Object.values(body(g).on).map(x => x.at), [1, 1]); assert.doesNotMatch(file.body, /@|sound|easy|the test/);
    assert.match(await text(p, '.drive p'), /saved to sam@gmail\.com, in a folder called “Going Rate”\. Last synced just now\./); assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('junkdrawer.google')).email), 'sam@gmail.com');
    await goes(p, ''); assert.equal(await p.locator('#cloud').getAttribute('data-is'), 'ok'); assert.equal(await p.locator('.behind > *').count(), 0);
    // Nothing new, nothing written.
    const { version } = files(g)[0]; await synced(p); assert.equal(files(g)[0].version, version);
  },
  async 'two devices that have each been played on come to the same, with nothing lost and nothing twice'(g) {
    const a = await device(g), b = await device(g); await wins(a.p, 'gumdrop', 'sofa', 'eggs'); await wins(b.p, 'gumdrop', 'sofa'); await wins(b.p, 'gumdrop', 'tent'); await turnOn(a.p); await turnOn(b.p);
    await b.p.waitForFunction(() => /3 of 88/.test(document.querySelector('.bar .right').textContent)); await synced(a.p); await synced(b.p); await synced(a.p);
    const want = 300 + await cost(a.p, 'sofa', 'eggs', 'sofa', 'tent'); for (const { p } of [a, b]) { const s = await saved(p); assert.deepEqual([s.haul, s.cash, s.garage, s.games.gumdrop.plays], [want, 300, { eggs: 1, sofa: 2, tent: 1 }, 3]); }
    assert.equal(await text(a.p, '.haul b'), `$${Math.round(want).toLocaleString('en-US')}`); // the floor that was up has it without a touch
    // Three plays between them, so the rules card for it is skipped in a show on either.
    assert.match(await text(b.p, '.g-gumdrop i'), /./); assert.equal(inDrive(g).haul, want);
  },
  async 'a day’s show begun on the phone goes on from the same place on the computer, and is played once between them'(g) {
    const a = await device(g), b = await device(g); await turnOn(a.p); await turnOn(b.p);
    await goes(a.p, '#today'); await press(a.p, '#play'); await playOn(a.p, '#next'); await press(a.p, '#next'); await press(a.p, '#play'); await a.p.waitForSelector('.stage');
    // In the middle of the second part, and off to the other one.
    await a.p.click('.back'); await a.p.waitForSelector('.hero'); await synced(a.p); await synced(b.p); assert.match(await text(b.p, '.ticket.today p'), /^You’re in the middle of .+, part 2 of 5, with \$/);
    const { today } = await saved(a.p); assert.deepEqual((await saved(b.p)).today, today); await b.p.click('.ticket.today'); await offers(b.p, 'Go on');
    for (let i = 1; i < 5; i++) { if (await b.p.locator('#play').count()) await press(b.p, '#play'); await playOn(b.p, '#next'); await press(b.p, '#next'); } await b.p.waitForSelector('.curtain .board'); await b.p.click('.back'); await synced(b.p);
    // The first card that's still up on the phone gives way to how it went.
    await a.p.click('.ticket.today'); await offers(a.p, 'Go on'); await synced(a.p, () => nudge(a.p));
    await a.p.waitForSelector('.curtain'); const [s, t] = [await saved(a.p), await saved(b.p)]; assert.deepEqual([s.today.total, s.today.marks, s.shows, s.streak, s.haul], [t.today.total, t.today.marks, 1, 1, t.today.total]); assert.equal(inDrive(g).shows, 1); assert.deepEqual(s.today.regulars, t.today.regulars);
    await goes(a.p, ''); assert.match(await text(a.p, '.ticket.today .btn'), /See how it went/);
  },
  async 'the same part played on two devices that were out of touch counts once, with what was won on either'(g) {
    const a = await device(g), b = await device(g); await turnOn(a.p); await turnOn(b.p); a.net.cut = b.net.cut = true;
    await plays(a.p, 'today', 'sofa', 'tent', 'kayak'); await plays(b.p, 'today', 'sofa', 'drums'); a.net.cut = b.net.cut = false; await synced(a.p); await synced(b.p); await synced(a.p);
    const want = await cost(a.p, 'sofa', 'tent', 'drums', 'kayak'); for (const { p } of [a, b]) { const s = await saved(p); assert.deepEqual([s.haul, s.garage, s.today.at, s.today.prizes.map(x => x.id)], [want, { drums: 1, kayak: 1, sofa: 1, tent: 1 }, 3, ['sofa', 'tent', 'kayak']]); assert.equal(Object.values(s.games).reduce((n, x) => n + x.plays, 0), 3); }
    // The next two on different devices, and then the next day on the other: a streak of two on both.
    await plays(a.p, 'today', ''); await synced(a.p); await synced(b.p); await plays(b.p, 'today', ''); await synced(b.p); assert.equal(inDrive(g).streak, 1);
    for (const { c } of [a, b]) await c.clock.setFixedTime(new Date('2026-12-25T09:00')); await signedIn(a.p, 'tok-sam'); await plays(a.p, 'today', '', '', '', '', ''); await a.p.reload(); await synced(a.p); await signedIn(b.p, 'tok-sam'); await b.p.reload(); await synced(b.p);
    for (const { p } of [a, b]) { const s = await saved(p); assert.deepEqual([s.streak, s.lastDay, s.shows, s.haul], [2, '2026-12-25', 2, want]); } assert.match(await text(b.p, '.ticket.today'), /2 days in a row/);
  },
  async 'another show’s kept on every device until it’s closed on one, and one that’s passed round stays where it is'(g) {
    const a = await device(g), b = await device(g); await turnOn(a.p); await turnOn(b.p); await plays(a.p, 'other', 'sofa', ''); await synced(a.p); await synced(b.p); const { other } = await saved(a.p); assert.deepEqual((await saved(b.p)).other, other);
    // Each has begun one of its own while they were apart: neither's lost.
    a.net.cut = b.net.cut = true; await goes(a.p, ''); await a.p.click('#new'); await offers(a.p, 'Start the show'); await plays(a.p, 'other', 'tent'); a.net.cut = b.net.cut = false; await synced(a.p); await synced(b.p);
    const now = (await saved(a.p)).other; assert.notEqual(now.seed, other.seed); assert.equal((await saved(b.p)).other.seed, now.seed, 'the one that was dropped came back'); assert.deepEqual(Object.keys(body(g).on), [String(now.seed)]);
    await b.p.evaluate(async () => { const { begin, newShow, settle } = await import('/js/show.js'); settle(begin(newShow(5, '', 2), 'the test'), { won: true, cash: 0, mark: '🟩', items: [] }); }); await synced(b.p); assert.equal((await saved(b.p)).other.players, 2); assert.deepEqual(Object.keys(body(g).on), [String(now.seed)]); assert.doesNotMatch(files(g)[0].body, /players/);
    await synced(a.p); assert.equal((await saved(a.p)).other.seed, now.seed); await goes(b.p, ''); await b.p.click('#new'); await offers(b.p, 'Play'); assert.equal((await saved(b.p)).other.seed, now.seed); // it was behind that one
  },
  async 'a sync in the middle of a game leaves it be, and doesn’t send what’s still being held'(g) {
    const a = await device(g, { fast: 1 }), b = await device(g); await turnOn(a.p); await turnOn(b.p); await goes(a.p, '#today'); await press(a.p, '#play'); await a.p.waitForSelector('.hold'); await a.p.waitForTimeout(500);
    const box = await a.p.locator('.hold').boundingBox(); await a.p.mouse.move(box.x + 60, box.y + 20); await a.p.mouse.down(); await a.p.waitForTimeout(700);
    await synced(a.p, () => nudge(a.p)); assert.equal(Object.values(body(g).on)[0].moves, null); assert.equal(await a.p.locator('.hold.down').count(), 1);
    // The phone's put away: it's let go of, and that's the bid, and the computer has it.
    await synced(a.p, () => hide(a.p, true)); const [{ moves }] = Object.values(body(g).on); assert.equal(moves.length, 1); assert.ok(moves[0] > 0); await synced(b.p); assert.deepEqual((await saved(b.p)).today.moves, moves);
    // The computer finishes that part and the next. Back at the phone, the part that was left up there gives way.
    await plays(b.p, 'today', '', ''); await synced(b.p); await a.p.mouse.up(); await synced(a.p, async () => { await hide(a.p, false); await nudge(a.p); }); await offers(a.p, 'Play'); assert.equal(await a.p.locator('.stage').count(), 0); assert.equal(await a.p.locator('.strip').getAttribute('aria-label'), 'Part 3 of 5');
  },
  async 'two devices that write in the same moment both get in'(g) {
    const a = await device(g), b = await device(g); await turnOn(a.p); await turnOn(b.p); let go, looked = false; const later = new Promise(done => { go = done; });
    await a.c.route(url => url.pathname.startsWith('/drive/v3/files/') && url.search.includes('fields=version'), async r => { looked = true; await later; return r.fallback(); }, { times: 1 });
    await wins(a.p, 'gumdrop', 'sofa'); await wins(b.p, 'gumdrop', 'tent'); const slow = synced(a.p); await until(() => looked, 'the phone looking at the version'); await synced(b.p); go(); await slow;
    assert.deepEqual(inDrive(g).garage, { sofa: 1, tent: 1 }); await synced(b.p); assert.deepEqual((await saved(b.p)).garage, { sofa: 1, tent: 1 });
    // A write that lands on top of another's: that one puts it back.
    let hit = false, let_; const held = new Promise(done => { let_ = done; }); await a.c.route('https://www.googleapis.com/upload/drive/v3/files/**', async r => { hit = true; await held; return r.fallback(); }, { times: 1 });
    await wins(a.p, 'gumdrop', 'kayak'); await wins(b.p, 'gumdrop', 'drums'); const over = synced(a.p); await until(() => hit, 'the phone writing'); await synced(b.p); let_(); await over; await synced(b.p); await synced(a.p); for (const { p } of [a, b]) assert.equal(Object.keys((await saved(p)).garage).length, 4); assert.equal(Object.keys(inDrive(g).garage).length, 4);
  },
  async 'two files made at once become the first of them'(g) {
    const a = await device(g), b = await device(g); await wins(a.p, 'gumdrop', 'sofa'); await wins(b.p, 'gumdrop', 'tent'); let n = 0, open; const both = new Promise(done => { open = done; });
    for (const { c } of [a, b]) await c.route(url => url.pathname === '/drive/v3/files' && url.search.includes('sync'), async r => { if (++n === 2) open(); await both; return r.fallback(); }, { times: 1 });
    await Promise.all([turnOn(a.p), turnOn(b.p)]); const [first] = files(g); assert.equal(files(g).length, 2); await synced(a.p); await synced(b.p); assert.deepEqual(files(g).map(f => f.id), [first.id]); assert.deepEqual(inDrive(g).garage, { sofa: 1, tent: 1 }); assert.deepEqual((await saved(b.p)).garage, { sofa: 1, tent: 1 }); assert.equal(g.files().filter(f => f.trashed).length, 1);
  },
  async 'signed out after an hour, it goes on without, and says so where it matters'(g) {
    const a = await device(g), b = await device(g); await turnOn(a.p); await turnOn(b.p); await plays(b.p, 'today', 'sofa', '', '', '', ''); await synced(b.p);
    await a.c.clock.setFixedTime(new Date(`${DAY}T14:05`)); await goes(a.p, ''); await a.p.reload(); await a.p.waitForFunction(() => document.querySelector('#cloud')?.dataset.is === 'tap'); assert.match(await text(a.p, '.behind p'), /^Last synced 2 hours ago\. Sync, and what you’ve played on your other devices is here too\.$/);
    const n = g.calls.length; await wins(a.p, 'gumdrop', 'tent'); await a.p.waitForTimeout(300); assert.equal(g.calls.length, n);
    // On the first card of today's show, before it's played a second time. One press brings it in.
    await goes(a.p, '#today'); await offers(a.p, 'Start the show'); assert.match(await text(a.p, '.behind p'), /^Last synced 2 hours ago\. If you’ve played this one on another device, sync first\.$/); await a.p.waitForFunction(() => globalThis.__cfg);
    // On the narrowest phone in big type, it still fits and there's room to read it.
    await a.p.setViewportSize({ width: 195, height: 422 }); assert.ok(await a.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('.behind p').offsetWidth > 120)); await a.p.setViewportSize(TALL);
    await synced(a.p, () => press(a.p, '#catch-up')); await a.p.waitForSelector('.curtain'); assert.deepEqual((await a.p.evaluate(() => globalThis.__prompts)).at(-1), { prompt: '', login_hint: 'sam@gmail.com' }); assert.deepEqual(inDrive(g).garage, { sofa: 1, tent: 1 });
    await goes(a.p, ''); assert.equal(await a.p.locator('.behind > *').count(), 0); assert.equal(await a.p.locator('#cloud').getAttribute('data-is'), 'ok');
    // A sign-in that Google has thrown out is the same.
    await signedIn(a.p, 'tok-expired'); await a.p.reload(); await a.p.waitForFunction(() => document.querySelector('#cloud')?.dataset.is === 'tap'); assert.equal(await a.p.evaluate(() => localStorage.getItem('junkdrawer.google')), null); assert.equal(await a.p.locator('.behind > *').count(), 0, 'it was only just synced');
  },
  async 'with no signal it says so, and catches up by itself when there is one'(g) {
    const a = await device(g); await turnOn(a.p); a.net.cut = true; await wins(a.p, 'gumdrop', 'sofa'); await goes(a.p, ''); await a.p.click('#cloud'); await a.p.waitForFunction(() => document.querySelector('#cloud').dataset.is === 'error'); assert.match(await a.p.locator('#cloud').getAttribute('aria-label'), /Couldn’t reach Google Drive/);
    await goes(a.p, '#garage'); assert.match(await text(a.p, '.drive .gone'), /Couldn’t reach Google Drive/); a.net.cut = false; await synced(a.p, () => a.p.evaluate(() => dispatchEvent(new Event('online')))); assert.deepEqual(inDrive(g).garage, { sofa: 1 }); await a.p.waitForFunction(() => !document.querySelector('.drive .gone'));
  },
  async 'a sign-in from another project will do, and one for another account won’t'(g) {
    const { p } = await device(g); await signedIn(p, 'tok-sam'); await p.reload(); await turnOn(p); assert.equal(await p.evaluate(() => globalThis.__prompts), undefined); assert.equal(g.calls.filter(c => c.includes('about')).length, 0);
    await p.evaluate(() => { localStorage.setItem('__who', 'ana'); localStorage.removeItem('junkdrawer.google'); }); await p.reload(); await goes(p, '#garage'); await p.waitForFunction(() => globalThis.__cfg); await p.click('#drive-now'); await p.waitForSelector('.drive .gone');
    assert.match(await text(p, '.drive .gone'), /^You signed in as ana@gmail\.com, but this device saves to sam@gmail\.com, so nothing went to that Drive\./); assert.equal(g.files().filter(f => f.owner === 'ana').length, 0); assert.equal(await p.evaluate(() => localStorage.getItem('junkdrawer.google')), null);
  },
  async 'stopping stops it here, and leaves everything where it is'(g) {
    const a = await device(g); await wins(a.p, 'gumdrop', 'sofa'); await turnOn(a.p); const s = await saved(a.p), token = await a.p.evaluate(() => localStorage.getItem('junkdrawer.google'));
    await a.p.click('#drive-stop'); assert.equal(await text(a.p, '#drive-stop'), 'Tap again to stop'); await a.p.click('#drive-stop'); assert.equal(await text(a.p, '.drive h2'), 'The same garage on every device'); assert.equal((await state(a.p)).on, false);
    const n = g.calls.length; await wins(a.p, 'gumdrop', 'tent'); await hide(a.p, true); await hide(a.p, false); await a.p.waitForTimeout(3300); assert.equal(g.calls.length, n); assert.deepEqual((await saved(a.p)).garage, { sofa: 1, tent: 1 }); assert.deepEqual(inDrive(g).garage, s.garage); assert.equal(await a.p.evaluate(() => localStorage.getItem('junkdrawer.google')), token); assert.equal(await a.p.evaluate(() => globalThis.__revoked), undefined);
    await goes(a.p, ''); assert.equal(await a.p.locator('#cloud').isVisible(), false);
    // A phone that's been wiped, or a new one, gets it all back.
    const b = await device(g); await turnOn(b.p); assert.deepEqual((await saved(b.p)).garage, { sofa: 1 });
    // Stopping is how accounts are changed, so Google asks which the next time, though the last sign-in would still do.
    await a.p.evaluate(() => localStorage.setItem('__who', 'ana')); await a.p.reload(); await turnOn(a.p); assert.deepEqual((await a.p.evaluate(() => globalThis.__prompts)).at(-1), { prompt: 'select_account' }); assert.equal((await state(a.p)).email, 'ana@gmail.com');
    const [his, hers] = ['sam', 'ana'].map(who => g.files().filter(f => f.owner === who && f.appProperties.goingrate === 'sync').map(f => totals(clean(JSON.parse(f.body)), DAY).garage)); assert.deepEqual([his, hers], [[{ sofa: 1 }], [{ sofa: 1, tent: 1 }]]);
  },
  async 'a file that’s been spoiled, or is from a later version, is left alone'(g) {
    const { p } = await device(g); await wins(p, 'gumdrop', 'sofa'); await turnOn(p); const [{ id }] = files(g), f = g.drive.files[id];
    for (const [bad, says] of [['{"app":"some', /can’t be read/], ['{"not":"ours"}', /can’t be read/], ['{"app":"going-rate","v":99}', /newer version of Going Rate/]]) {
      f.body = bad; const { version } = f; await p.click('#drive-now'); await p.waitForFunction(says => new RegExp(says).test(document.querySelector('.drive .gone')?.textContent), says.source); assert.deepEqual([f.body, f.version], [bad, version]); assert.deepEqual((await saved(p)).garage, { sofa: 1 });
    }
    // The floor says so too. With the file gone, the next sync makes another.
    await goes(p, ''); assert.match(await text(p, '.behind p'), /newer version/); f.trashed = true; await synced(p, () => p.click('#catch-up')); assert.equal(files(g).length, 1); assert.deepEqual(inDrive(g).garage, { sofa: 1 }); assert.equal(g.files().filter(x => x.appProperties.goingrate === 'folder').length, 1);
  },
  async 'a season on two devices, synced after every part or two, adds up all the way'(g) {
    const a = await device(g), b = await device(g); await turnOn(a.p); await turnOn(b.p); let parts = 0, solo = 0; const IDS = ['sofa', 'tent', 'eggs', 'kayak'];
    for (let i = 0; i < 40; i++) {
      const { p } = i % 3 ? a : b, id = IDS[i % 4]; await plays(p, 'other', id, ''); parts += 2; await wins(p, 'gumdrop', id); solo++;
      await synced(p); await synced(i % 3 ? b.p : a.p);
      const s = await saved(a.p), t = await saved(b.p), d = inDrive(g); assert.deepEqual([s.haul, s.garage, s.shows, s.other], [t.haul, t.garage, t.shows, t.other], `after ${i + 1}`); assert.deepEqual([d.haul, d.garage, d.shows], [s.haul, s.garage, s.shows]); assert.equal(Object.values(s.games).reduce((n, x) => n + x.plays, 0), parts + solo); assert.equal(Object.values(s.garage).reduce((n, x) => n + x, 0), 2 * (i + 1));
    }
    const s = await saved(a.p); assert.equal(s.shows, 16); assert.ok(files(g)[0].body.length < 8000, `${files(g)[0].body.length} bytes`); assert.equal(files(g).length, 1);
  },
};
const only = process.argv[2], jobs = Object.entries(parts).filter(([name]) => !only || name.includes(only));
try {
  const lane = async () => { for (let job; (job = jobs.shift());) { const [name, fn] = job, t0 = Date.now(); try { await fn(fakeGoogle()); } catch (err) { err.message = `${name}: ${err.message}`; if (!process.env.ALL) throw err; console.log('FAILED', err.message.slice(0, 600), err.stack.match(/drive\.e2e\.mjs:\d+:\d+/g)?.slice(0, 2)); } if (process.env.TIMES) console.log(`${Date.now() - t0} ms  ${name}`); } };
  await Promise.all([lane(), lane(), lane()]);
  assert.deepEqual(problems, [], 'problems along the way');
} finally { await close(); }
console.log('all good');
