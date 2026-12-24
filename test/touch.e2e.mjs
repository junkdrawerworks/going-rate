// Real fingers and real keys, at the speed people use them:  node test/touch.e2e.mjs [part of a name]  (needs Playwright)
// Each part goes wrong without what it's named after. The ones about taps run the game's clock at half speed, so that a
// tap is still a short one on a busy machine.
import assert from 'node:assert/strict';
import { site, text } from './site.mjs';

const { base, phone, problems, close } = await site();
const pause = (p, ms) => p.waitForTimeout(ms), say = p => text(p, '.say'), num = t => Number(t.replace(/[^\d.]/g, ''));
const open = async (p, id) => { await p.goto('about:blank'); await p.goto(`${base}#${id}`); await p.click('#play'); await p.waitForSelector('.stage'); };
const said = (p, re, ms = 6000) => p.waitForFunction(([s, f]) => new RegExp(s, f).test(document.querySelector('.say').textContent), [re.source, re.flags], { timeout: ms });
const middle = async (p, sel) => { const b = await p.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
// Fingers, by number: down(1, x, y), move and up. The others stay where they are.
async function hand(p, c) {
  const cdp = await c.newCDPSession(p), on = new Map(), send = type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...on].map(([id, [x, y]]) => ({ id, x, y })) });
  const f = {
    down: (id, x, y) => { on.set(id, [x, y]); return send('touchStart'); }, move: (id, x, y) => { on.set(id, [x, y]); return send('touchMove'); },
    // Only the finger that lifts is named.
    up: async id => { const [x, y] = on.get(id); on.delete(id); await cdp.send('Input.dispatchTouchEvent', on.size ? { type: 'touchEnd', touchPoints: [{ id, x, y }] } : { type: 'touchEnd', touchPoints: [] }); },
    tap: async (x, y, ms = 40) => { await f.down(1, x, y); await pause(p, ms); await f.up(1); },
    double: async sel => { const [x, y] = await middle(p, sel); await f.tap(x, y); await pause(p, 60); await f.tap(x, y); },
  };
  return f;
}
const hold = async (p, f, ms) => { const [x, y] = await middle(p, '.hold'); await f.down(1, x, y); await pause(p, ms); await f.up(1); };
const dollars = async p => num(await text(p, '.wheels'));

const parts = {
  async 'the kettle whistles at 50 seconds on a slow phone'(p) {
    await open(p, 'boiling-point');
    // A frame every 100 ms, on a clock that's moved on by hand.
    await p.evaluate(() => { let t = performance.now(); const real = setTimeout, due = []; performance.now = () => t; window.requestAnimationFrame = f => due.push(f); globalThis.frame = () => { t += 100; for (const f of due.splice(0)) f(t); }; globalThis.beat = () => new Promise(done => real(done, 0)); });
    await pause(p, 100); await p.evaluate(() => globalThis.frame());
    await p.keyboard.type('80'); await p.keyboard.press('Enter');
    const secs = await p.evaluate(async () => { for (let n = 1; n < 1500; n++) { globalThis.frame(); await globalThis.beat(); if (document.querySelector('.whistling')) return n / 10; } });
    assert.ok(secs > 49 && secs < 51.5, `it whistled at ${secs} s`);
  },
  async 'time away from the page doesn’t count'(p) {
    await open(p, 'boiling-point'); await p.keyboard.type('80'); await p.keyboard.press('Enter');
    const [before, after] = await p.evaluate(async () => {
      const now = performance.now.bind(performance), raf = requestAnimationFrame.bind(window); let skip = 0;
      performance.now = () => now() + skip; window.requestAnimationFrame = f => raf(t => f(t + skip));
      const at = () => parseFloat(document.querySelector('.mercury i').style.transform.slice(7)) * 50, frames = async n => { while (n--) await new Promise(raf); };
      await frames(3); const before = at(); skip = 400; document.dispatchEvent(new Event('visibilitychange')); await frames(3); return [before, at()];
    });
    assert.ok(after - before < .3, `it jumped ${after - before} s`);
  },
  async 'the set doesn’t zoom, select or pull to reload, and what’s for copying still selects'(p) {
    const styles = sel => p.evaluate(sel => { const s = getComputedStyle(document.querySelector(sel)), up = e => { const a = []; for (; e; e = e.parentElement) a.push(getComputedStyle(e).touchAction); return a; }; return [getComputedStyle(document.documentElement).overscrollBehaviorY, s.userSelect, up(document.querySelector(sel)).filter(x => x !== 'auto').at(-1) || 'auto', s.touchAction]; }, sel);
    await p.goto(base); assert.deepEqual(await styles('.hero'), ['auto', 'auto', 'auto', 'auto']);
    await open(p, 'wrong-number'); assert.deepEqual((await styles('.hole:not(.dead)')).slice(0, 3), ['none', 'none', 'manipulation']);
    await open(p, 'paddle-up'); assert.deepEqual(await styles('.hold'), ['none', 'none', 'manipulation', 'none']);
    await open(p, 'gumdrop'); assert.deepEqual((await styles('.pickme')).slice(0, 3), ['none', 'none', 'manipulation']);
  },
  async 'sound stops when it’s off or out of sight, and comes back'(p) {
    await p.addInitScript(() => {
      const A = AudioContext; globalThis.made = [];
      globalThis.AudioContext = class extends A { constructor() { super(); this.starts = this.resumes = 0; globalThis.made.push(this); } createBufferSource() { this.starts++; return super.createBufferSource(); } createOscillator() { this.starts++; return super.createOscillator(); } resume() { this.resumes++; return super.resume(); } get state() { return globalThis.fake || super.state; } };
    });
    const state = s => p.waitForFunction(s => globalThis.made[0]?.state === s, s, { timeout: 5000 }), hide = v => p.evaluate(v => { Object.defineProperty(document, 'hidden', { get: () => v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, v);
    await p.goto(base); await p.click('#sound'); await state('running'); await p.waitForFunction(() => globalThis.made[0].starts === 1);
    await p.click('#sound'); await state('suspended'); await p.click('#sound'); await state('running');
    await p.click('.g-measure-up'); await p.click('#play'); await hide(true); await state('suspended');
    const starts = () => p.evaluate(() => globalThis.made[0].starts), n = await starts(); await pause(p, 400); assert.equal(await starts(), n); await hide(false); await state('running');
    // As an iPhone leaves it after a call.
    await p.evaluate(() => { globalThis.fake = 'interrupted'; globalThis.made[0].resumes = 0; }); const m = await starts(); await pause(p, 400);
    assert.ok(await p.evaluate(() => globalThis.made[0].resumes) > 0); assert.equal(await starts(), m); assert.equal(await p.evaluate(() => globalThis.made.length), 1);
  },
};
const only = process.argv[2];
try {
  const turns = Object.entries(parts).filter(([name]) => !only || name.includes(only));
  const lane = async () => {
    for (let turn; (turn = turns.shift());) {
      const [name, fn] = turn, t0 = Date.now();
      try { await phone(fn, { fast: / tap/.test(name) ? .5 : 1, hasTouch: !/key/.test(name) }); } catch (err) { err.message = `${name}: ${err.message}`; if (!process.env.ALL) throw err; console.log('FAILED', err.message.slice(0, 200).replace(/\n/g, ' ')); }
      if (process.env.TIMES) console.log(`${Date.now() - t0} ms  ${name}`);
    }
  };
  await Promise.all([lane(), lane(), lane(), lane(), lane(), lane()]);
  assert.deepEqual(problems, [], 'problems while pressing');
} finally { await close(); }
console.log('all good');
