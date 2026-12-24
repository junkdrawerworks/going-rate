// Leaves each of the eleven games at every step of a show and goes back to it, in Chromium:  node test/leaving.e2e.mjs [game]
// (needs Playwright). It leaves twice at each step: the moment something's been settled, before what came of it is on the
// screen, and again once it is. Either way it has to come back to the same place, with nothing asked twice.
import assert from 'node:assert/strict';
import { site, saved, press } from './site.mjs';
import { lineup } from '../js/show.js';
import { GAMES } from '../js/games/index.js';

const { base, phone, problems, close } = await site(), only = process.argv[2];
const seedWith = id => { for (let seed = 0; ; seed++) { const at = lineup(seed).findIndex(x => x.id === id); if (at >= 0) return { seed, at }; } };
const put = async (p, more) => { await p.goto(`${base}#garage`); await p.evaluate(other => localStorage.setItem('going-rate.v1', JSON.stringify({ other })), { today: '', total: 0, marks: Array(more.at).fill('🟥'), prizes: [], grade: 2, playing: '', left: '', over: false, ...more }); };
const open = async (p, id, more) => { await put(p, { ...seedWith(id), ...more }); await p.goto(`${base}#show`); await press(p, '#play'); await p.waitForSelector('.stage'); };
const kept = async p => (await saved(p)).other;
// (It throws OVER if the game was settled before it could be left: a last ball that landed.)
const OVER = new Error('over'), go = async (p, says) => { await p.waitForFunction(says => [says, 'Play'].includes(document.querySelector('#play')?.textContent), says, { timeout: 5000 }); if (await p.locator('#play').textContent() !== says) throw OVER; await press(p, '#play'); await p.waitForSelector('.stage'); };
// Ways to leave and come back. Each gives the page to go on with.
const WAYS = {
  async back(p) { await p.evaluate(() => document.querySelector('.back').click()); await p.waitForSelector('.hero'); await p.click('.ticket.other a'); await go(p, 'Go on'); return p; },
  async reload(p) { await p.reload(); await go(p, 'Go on'); return p; },
  async close(p, c) { await p.close(); const q = await c.newPage(); await q.goto(`${base}#show`); await go(q, 'Go on'); return q; },
  async 'another tab'(p, c) { const q = await c.newPage(); await q.goto(`${base}#show`); await go(q, 'Go on from here'); await p.waitForFunction(() => !document.querySelector('.stage') && document.querySelector('#play')); await p.close(); return q; },
};
// What's on the screen, less what the announcer says and where a hook that's running has got to.
const look = p => p.evaluate(() => {
  const q = s => [...document.querySelectorAll(s)], free = q('.ctl button:not([disabled], .idle *), .pickme:not([disabled]), .calls .live, .set:has(.perches, .lawn) ~ .ctl button');
  const set = document.querySelector('.set')?.cloneNode(true); set?.querySelector('.reading')?.remove();
  return { live: free.length > 0, says: !!document.querySelector('.say')?.textContent, set: set?.textContent, marks: q('.set [aria-pressed], .set [aria-label], .set .tag, .set li').map(x => ['aria-pressed', 'aria-label', 'aria-disabled'].map(a => x.getAttribute(a)).join() + /\b(good|bad|down|used|picked|moved|over|took|short)\b/.exec(x.getAttribute('class'))?.[0]), ctl: q('.ctl button').map(b => `${b.textContent}${b.disabled ? ' (off)' : ''}`), pad: q('.pad.idle').length };
});
// Once there's something to press and nothing's changing.
async function quiet(p) {
  let was = '';
  for (const end = Date.now() + 15000; Date.now() < end;) { const now = await look(p), s = JSON.stringify(now); if (now.live && now.says && s === was) return now; was = s; await p.waitForTimeout(60); }
  throw new Error(`nothing to press: ${was}`);
}
// The next thing to do, whatever's up. n counts them. True if it only gets part of the way to settling something.
async function act(p, id, n) {
  const q = s => p.locator(s), has = async s => (await q(s).count()) > 0;
  if (await has('.pad:not(.idle)')) { await p.keyboard.type(String(id === 'boiling-point' ? 120 + n * 90 : 24 + n)); await p.keyboard.press('Enter'); return false; }
  if (await has('.hold')) { if (await has('.ctl .plain') && n % 2) { await press(p, '.ctl .plain'); return false; } const b = await q('.hold').boundingBox(); await p.waitForTimeout(40); await p.mouse.move(b.x + 60, b.y + 20); await p.mouse.down(); await p.waitForTimeout(100); await p.mouse.up(); return false; }
  if (await has('.pickme:not([disabled])')) { await press(p, `.pickme >> nth=${n % 2}`); return false; }
  if (await has('.calls .live')) { const inn = await q('.calls .live .in').count(), d = await q('.spot:not(.dead)').evaluateAll(a => a.map(x => x.dataset.d)); await p.keyboard.press(d[(inn + n % 4 - inn % 4 + 4) % 4] ?? d[inn]); await p.waitForFunction(k => document.querySelectorAll('.calls .live .in').length !== k, inn); return inn < 3; }
  if (await has('.perches') && !(await has('.last')) && (n % 3 || await has('.ctl button[disabled]'))) { await q('.perches button').nth(n % 5).click(); await q('.perches button').nth((n + 2) % 5).click(); return true; }
  if (await has('.lawn') && !(await has('.last')) && n < 3) { await q('.lawn button').nth(n * 2).click(); return true; }
  if (await has('.aim')) for (let k = 0; k < n % 7; k++) await p.keyboard.press('ArrowRight');
  const all = q('.ctl button:not([disabled])'); await press(p, `.ctl button:not([disabled]) >> nth=${n % await all.count()}`); return false;
}
const everyStep = id => phone(async (p, c) => {
  await open(p, id); const { at } = await kept(p), ways = Object.keys(WAYS); let turn = GAMES.findIndex(g => g.id === id), before = [];
  await quiet(p);
  for (let n = 0; ; n++) {
    assert.ok(n < 60, `${id} never ends`);
    const part = await act(p, id, n); await p.waitForFunction(([at, was, part]) => { const s = JSON.parse(localStorage.getItem('going-rate.v1')).other; return s.at > at || (part ? s.draft : s.moves.length > was); }, [at, before.length, part], { timeout: 5000 });
    const s = await kept(p); if (s.at > at) { assert.deepEqual([s.moves, s.draft, s.marks.length], [null, null, at + 1]); break; }
    assert.deepEqual(s.moves.slice(0, before.length), before, `${id}: something settled has changed`); assert.equal(s.moves.length, before.length + (part ? 0 : 1)); before = s.moves;
    const looks = [];
    for (let k = 0; k < 2; k++) {
      const how = ways[turn++ % ways.length]; try { p = await WAYS[how](p, c); } catch (err) { if (err !== OVER) throw err; p = await c.newPage(); await p.goto(`${base}#show`); break; } looks.push(await quiet(p));
      const t = await kept(p); if (t.at > at) break; assert.deepEqual([t.moves, t.draft], [before, s.draft], `${id}, ${how}: after ${JSON.stringify(before)}`);
      if (k) assert.deepEqual(looks[1], looks[0], `${id}, ${how}: after ${JSON.stringify(before)}`);
    }
    if ((await kept(p)).at > at) break;
  }
  // Settled, and left before its last button: it's the next part that's up, and it hasn't been touched.
  const s = await kept(p); assert.equal(s.at, at + 1); await p.reload(); await p.waitForSelector(at < 4 ? '#play' : '.curtain'); if (at < 4) assert.equal(await p.locator('#play').textContent(), 'Play'); assert.deepEqual(await kept(p), at < 4 ? s : { ...s, bowed: true });
}, { fast: 20 });
const num = t => Number(t.replace(/[^\d.]/g, ''));
// With a paddle up or the pump running, leaving lets go. A phone that dies on the spot doesn't get to say so, and it's what it had
// got to a moment before.
const held = (id, sel, way) => phone(async (p, c) => {
  await open(p, id); await quiet(p); const from = num(await p.locator(sel).textContent()), b = await p.locator('.hold').boundingBox();
  await p.mouse.move(b.x + 60, b.y + 20); await p.mouse.down();
  await p.waitForFunction(([sel, from]) => Number(document.querySelector(sel).textContent.replace(/[^\d.]/g, '')) > from * 1.2 + 1, [sel, from]);
  // Well after what it's got to was last saved, so what counts is the letting go.
  if (way !== 'dies') await p.evaluate(() => new Promise(done => { const at = () => JSON.parse(localStorage.getItem('going-rate.v1')).other.moves[0], was = at(), t = setInterval(() => { if (at() !== was) { clearInterval(t); setTimeout(done, 150); } }, 5); }));
  const got = num(await p.locator(sel).textContent());
  if (way === 'dies') { await p.waitForFunction(() => JSON.parse(localStorage.getItem('going-rate.v1')).other.moves[0] > 0); const other = { ...await kept(p) }; await p.mouse.up(); await p.close(); p = await c.newPage(); await put(p, other); await p.goto(`${base}#show`); await go(p, 'Go on'); }
  else p = await WAYS[way](p, c);
  const { moves } = await kept(p); assert.equal(moves.length, 1, `${id}, ${way}: ${moves}`);
  const now = await quiet(p); assert.deepEqual((await kept(p)).moves, moves);
  const end = num(await p.locator(sel).textContent()); if (way !== 'dies') assert.ok(end >= got - (id === 'paddle-up' ? 1 : 0), `${id}, ${way}: it had got to ${got}, and it’s ${end}`); assert.ok(end > from);
  assert.deepEqual(now.ctl, id === 'paddle-up' ? ['Next lot'] : ['Leave it there', 'Hold to top it off'], `${id}, ${way}: it can be done again`);
  await p.mouse.up();
}, { fast: 2 });
// A tap that's too short to mean anything isn't kept, and nor is a hook that hasn't been locked.
const untouched = () => phone(async (p, c) => {
  await open(p, 'paddle-up'); await quiet(p); await p.locator('.hold').click(); await p.waitForTimeout(50); assert.deepEqual((await kept(p)).moves, []); p = await WAYS.reload(p, c); assert.ok((await quiet(p)).ctl.join().startsWith('Hold'));
  await open(p, 'measure-up'); await p.waitForSelector('.reading:not(:empty)'); assert.deepEqual((await kept(p)).moves, []); await WAYS.back(p, c); assert.deepEqual((await quiet(p)).ctl, ['Lock']);
}, { fast: 1 });
const jobs = [...GAMES.map(g => [g.id, () => everyStep(g.id)]), ...['back', 'reload', 'close', 'dies'].flatMap(way => [['paddle-up', () => held('paddle-up', '.ask', way)], ['fill-er-up', () => held('fill-er-up', '.wheels', way)]]), ['', untouched]].filter(([id]) => !only || id === only);
try {
  const lane = async () => { for (let job; (job = jobs.shift());) { const t0 = Date.now(); await job[1](); if (process.env.TIMES) console.log(`${Date.now() - t0} ms  ${job[0]}`); } };
  await Promise.all([lane(), lane(), lane(), lane()]);
  assert.deepEqual(problems, [], 'problems while leaving');
} finally { await close(); }
console.log('all good');
