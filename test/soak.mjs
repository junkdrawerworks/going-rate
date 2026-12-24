// Plays every game over and over on a clock that's wound by hand, with players who fidget, tap twice, use two fingers,
// look away and walk out, and fails if anyone's left with nothing to press, or anything's left running:
//   node test/soak.mjs [goes at each game, 20 if not said] [seed, to play one that failed again] [game]  (needs Playwright)
// A minute of play takes a few hundredths of a second.
import assert from 'node:assert/strict';
import { site } from './site.mjs';

const [goes = 20, seed = Math.floor(Math.random() * 1e6), only] = [Number(process.argv[2]) || undefined, Number(process.argv[3]) || undefined, process.argv[4]];
const GAMES = ['paddle-up', 'gumdrop', 'high-water', 'boiling-point', 'paper-or-plastic', 'measure-up', 'pecking-order', 'wrong-number', 'going-up', 'fill-er-up', 'moving-day'];
const HABITS = ['twice', 'two fingers', 'slides off', 'fidgets', 'taps', 'never lets go', 'looks away', 'keys', 'walks out', 'tidy'], FPS = [60, 30, 10, 120];

// Before the page's own scripts: the clock, the frames and the timers, and a count of what listens to the window.
function clockwork() {
  let ids = 0; const real = setTimeout.bind(window);
  const V = globalThis.V = { t: 1000, frames: [], timers: [], heard: new Set(), hidden: false, rest: ms => new Promise(done => real(done, ms)) };
  performance.now = () => V.t;
  Object.defineProperty(Event.prototype, 'timeStamp', { get: () => V.t });
  window.requestAnimationFrame = f => { V.frames.push(f); return ++ids; };
  window.setTimeout = (f, ms = 0, ...a) => { V.timers.push({ at: V.t + (ms || 0), f, a, id: ++ids }); return ids; };
  window.clearTimeout = id => { V.timers = V.timers.filter(x => x.id !== id); };
  Object.defineProperty(document, 'hidden', { get: () => V.hidden });
  const add = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (type, fn, o) {
    if (this === window || this === document) { const it = {}; if (!o?.signal?.aborted) V.heard.add(it); if (o?.signal) add.call(o.signal, 'abort', () => V.heard.delete(it)); }
    return add.call(this, type, fn, o);
  };
  // Everything the page has promised itself happens between one frame and the next, as it does in a browser.
  const ch = new MessageChannel(); let wake = null; ch.port1.onmessage = () => wake();
  V.frame = async ms => {
    V.t += ms;
    const due = V.timers.filter(x => x.at <= V.t).sort((a, b) => a.at - b.at); V.timers = V.timers.filter(x => x.at > V.t);
    for (const x of due) x.f(...x.a);
    if (!V.hidden) for (const f of V.frames.splice(0)) f(V.t);
    await new Promise(done => { wake = done; ch.port2.postMessage(0); });
  };
}

// In the page: n goes at a game by somebody with a habit.
async function play({ id, habit, fps, n, seed }) {
  const { mulberry } = await import('/js/rng.js'); const R = mulberry(seed); Math.random = mulberry(seed + 1);
  const V = globalThis.V, q = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)], any = a => a[Math.floor(R() * a.length)];
  const out = { played: 0, left: 0, quietest: 0, wrong: [] }, wrong = what => out.wrong.push(`${what} | "${q('.say')?.textContent}"`);
  const oops = ev => wrong(ev.reason?.stack || ev.error?.stack || ev.message); addEventListener('error', oops); addEventListener('unhandledrejection', oops);
  const go = async to => { location.hash = to; await V.rest(15); await V.frame(16); };
  // Fingers: a click follows a press that's let go of on the same button, or anywhere once that button has gone.
  const downs = {}, button = 'button, .spot';
  const fire = (el, type, x, y, id) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: id, pointerType: 'touch', isPrimary: id === 1, buttons: type === 'pointerup' ? 0 : 1 }));
  const down = (x, y, id) => { const el = document.elementFromPoint(x, y); if (!el || downs[id]) return; downs[id] = el; fire(el, 'pointerdown', x, y, id); };
  const up = (x, y, id) => {
    const el = downs[id], over = document.elementFromPoint(x, y) || document.body; if (!el) return; delete downs[id];
    fire(el.isConnected ? el : over, 'pointerup', x, y, id); if (el.isConnected) fire(el, 'lostpointercapture', x, y, id);
    if (over.closest(button) && (!el.isConnected || over.closest(button) === el.closest(button))) over.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 1 }));
  };
  const key = (k, type = 'keydown', repeat = false) => {
    const el = document.activeElement || document.body, on = el.matches('button') && !el.disabled, ok = el.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true, repeat }));
    if (ok && on && el.isConnected && ((k === 'Enter' && type === 'keydown') || (k === ' ' && type === 'keyup'))) el.click();
  };
  const somewhere = el => { const b = el.getBoundingClientRect(); return [b.left + b.width * (.2 + R() * .6), b.top + b.height * (.2 + R() * .6)]; };
  const seen = e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.bottom > 0 && b.top < innerHeight; };
  let changes = 0; const watch = new MutationObserver(r => { changes += r.length; }); watch.observe(q('#app'), { childList: true, subtree: true, attributes: true, characterData: true });
  const changed = () => { const c = changes + watch.takeRecords().length; changes = 0; return c; };
  await go('#garage'); await V.frame(300); const quiet = V.heard.size;
  const leftovers = () => { const x = [V.frames.length, V.timers.length, V.heard.size - quiet]; return x.some(Boolean) && `left running: ${x[0]} frames, ${x[1]} timers, ${x[2]} listeners`; };

  for (let g = 0; g < n && !out.wrong.length; g++) {
    if (!q('#again')) await go(`#${id}`);
    (q('#play') || q('#again')).click();
    const start = V.t, quit = habit === 'walks out' ? V.t + R() * 25000 : Infinity;
    let last = V.t, next = V.t + 100, soon = [], till = 0, lo = 80, hi = 999;
    const later = (ms, f) => soon.push([V.t + ms, f]);
    const tap = el => {
      const [x, y] = somewhere(el), ms = 40 + R() * 80; down(x, y, 1);
      if (habit === 'slides off' && R() < .4) { later(80, () => up(x, Math.max(5, y - 200), 1)); return; }
      later(ms, () => up(x, y, 1));
      if (habit === 'twice' || R() < .05) { const gap = ms + 60 + R() * 120; later(gap, () => down(x, y, 1)); later(gap + 60, () => up(x, y, 1)); }
      const o = habit === 'two fingers' && R() < .5 && any(all('.ctl button:not([disabled], .idle *), .pickme, .spot:not(.dead), .lawn button').filter(seen));
      if (o) { const [a, b] = somewhere(o); down(a, b, 2); later(30 + R() * 120, () => up(a, b, 2)); }
    };
    // Round the dial with a finger from a digit: the right way or not, to the stop, past it or not that far.
    const turn = o => {
      const b = q('.dial').getBoundingClientRect(), [mx, my, r] = [b.left + b.width / 2, b.top + b.height / 2, b.width * .34], from = 60 - 30 * (o.dataset.d - 1), far = (120 - from) * (R() * 1.6 - .3), ms = 150 + R() * 600;
      const at = k => { const v = (from + far * k) * Math.PI / 180; return [mx + r * Math.sin(v), my - r * Math.cos(v)]; }, move = k => { if (downs[1]) fire(downs[1], 'pointermove', ...at(k), 1); };
      down(...at(0), 1); for (let k = 1; k <= 8; k++) later(ms * k / 9, () => move(k / 8));
      later(ms, () => { if (downs[1] && R() < .1) { fire(downs[1], 'pointercancel', ...at(1), 1); delete downs[1]; } else up(...at(1), 1); }); next = V.t + ms + R() * 300;
    };
    let held = V.t;
    while (true) {
      await V.frame(1000 / fps);
      if (q('#again')) { out.played++; break; }
      if (!q('.stage')) { wrong('the game went away'); break; }
      // Something to press, or something happening.
      const live = all('.ctl button:not([disabled], .idle *), .pickme:not([disabled])').some(seen) || ((q('.calls .live') || (q('.perches, .lawn') && q('.ctl button'))) && q('.say').textContent);
      if (changed() || live || V.hidden) last = V.t;
      out.quietest = Math.max(out.quietest, V.t - last);
      if (V.t - last > 4000) { wrong('nothing to press and nothing happening for 4 seconds'); break; }
      if (V.t - start > 900000) { wrong('still going after 15 minutes'); break; }
      if (Object.keys(downs).length || !q('.last')) held = V.t; else if (V.t - held > 500 && q('.wheel') && !/^rotate\(0 /.test(q('.wheel').getAttribute('transform'))) { wrong('the dial never came back'); break; }
      if (V.t > quit) {
        await go('#garage'); for (let k = 0; k < 90; k++) await V.frame(33);
        changed(); for (let k = 0; k < 30; k++) await V.frame(33);
        const left = leftovers() || (q('.stage') && 'the stage is still up') || (changed() && 'the garage is still changing'); if (left) wrong(`walked out: ${left}`); else out.left++;
        break;
      }
      for (const a of soon.filter(a => a[0] <= V.t)) a[1](); soon = soon.filter(a => a[0] > V.t);
      if (V.hidden && V.t > till) { V.hidden = false; document.dispatchEvent(new Event('visibilitychange')); }
      if (V.t < next || V.hidden) continue;
      next = V.t + 150 + R() * 700;
      if (habit === 'fidgets' || R() < .05) { // anywhere, any time
        const x = R() * innerWidth, y = innerHeight * (.25 + .75 * R()); if (!document.elementFromPoint(x, y)?.closest('a')) { down(x, y, 7); later(60, () => up(x, y, 7)); }
      }
      if (habit === 'looks away' && R() < .15) { V.hidden = true; till = V.t + 500 + R() * 20000; if (R() < .5) dispatchEvent(new Event('blur')); document.dispatchEvent(new Event('visibilitychange')); continue; }
      const say = q('.say').textContent, m = say.match(/Between \$(\d+) and \$(\d+)/), keys = habit === 'keys'; if (m) [lo, hi] = [+m[1], +m[2]]; const sure = say.match(/It has to be \$(\d+)/); if (sure) lo = hi = +sure[1]; if (say.startsWith('And this one')) [lo, hi] = [80, 999];
      const big = q('.ctl .hold'), buttons = all('.ctl button:not([disabled], .idle *)');
      if (q('.pad:not(.idle)')) {
        const v = q('.g-boiling-point') ? (R() < .75 ? (lo + hi) >> 1 : 1 + Math.floor(R() * 999)) : 10 + Math.floor(R() * 60); let d = 0;
        for (const c of String(v)) later(d += 60, () => (keys ? key(c) : all('.key').find(k => k.textContent === c)?.click())); later(d + 80, () => (keys ? key('Enter') : q('.key.go')?.click())); next = V.t + d + 300 + R() * 1500;
      } else if (big && !downs[1]) {
        const [x, y] = somewhere(big), ms = habit === 'taps' && R() < .8 ? R() * 150 : habit === 'never lets go' ? 40000 : any([100, 400, 2000, 6000, 40000]) * R(), leave = q('.ctl .plain');
        if (leave && R() < .3) tap(leave);
        else if (keys) { key(' '); for (let t = 500; t < Math.min(ms, 12000); t += 100) later(t, () => key(' ', 'keydown', true)); later(ms, () => key(' ', 'keyup')); next = V.t + ms + 300; }
        else { down(x, y, 1); later(ms, () => (R() < .5 ? up(x, y, 1) : up(5, 5, 1))); if (habit === 'two fingers') { later(200, () => down(x + 5, y, 2)); later(400, () => up(x + 5, y, 2)); } }
      } else if (q('.machine') && buttons.length && !q('.last') && R() < .7) {
        const b = q('.machine').getBoundingClientRect(), x = Math.max(1, Math.min(innerWidth - 1, b.left - 10 + R() * (b.width + 20))), y = b.top + R() * b.height;
        if (keys) { key('ArrowLeft'); key(' '); key(' ', 'keyup'); continue; }
        down(x, y, 1); if (habit === 'two fingers') { later(20, () => down(b.left + 40, y, 2)); later(60, () => up(b.left + 40, y, 2)); }
        later(100 + R() * 500, () => { const el = downs[1]; if (el && R() < .1) { fire(el, 'pointercancel', x, y, 1); delete downs[1]; } else up(x, y, 1); });
      } else if (q('.calls .live')) { const o = any(all('.spot:not(.dead)')); if (buttons.length && R() < .03) tap(buttons[0]); else if (keys) key(o.dataset.d); else if (!downs[1] && R() < .3) turn(o); else tap(o); }
      else {
        const things = all('.pickme:not([disabled])').concat(q('.lawn, .perches') && q('.ctl button') && !q('.last') && (!buttons.length || R() < .6) ? all('.lawn button, .perches button') : []);
        if (things.length) tap(any(things)); else if (buttons.length) { if (keys && buttons.includes(document.activeElement)) { key('Enter'); key('Enter', 'keyup'); } else tap(any(buttons)); }
      }
    }
    for (const i in downs) delete downs[i]; V.hidden = false;
    if (q('#again')) { for (let k = 0; k < 30; k++) await V.frame(33); const left = leftovers(); if (left) wrong(`the game's over: ${left}`); }
    if (out.wrong.length) out.wrong[0] += ` (go ${g + 1})`;
  }
  removeEventListener('error', oops); removeEventListener('unhandledrejection', oops); watch.disconnect();
  return out;
}

const { base, phone, problems, close } = await site(), t0 = Date.now(), total = { played: 0, left: 0, quietest: 0 };
const jobs = GAMES.filter(g => !only || g === only).flatMap((id, i) => HABITS.map((habit, j) => ({ id, habit, fps: FPS[(i + j) % FPS.length], seed: seed + i * 100 + j, n: Math.floor(goes / HABITS.length) + (j < goes % HABITS.length ? 1 : 0) }))).filter(j => j.n);
try {
  const lane = () => phone(async p => {
    await p.addInitScript(clockwork); await p.goto(base); await p.waitForFunction(() => document.querySelector('.hero') || (globalThis.V.frame(100), false), null, { polling: 20 });
    for (let j; (j = jobs.shift());) {
      const r = await p.evaluate(play, j);
      assert.deepEqual(r.wrong, [], `${j.id}, "${j.habit}", at ${j.fps} frames a second. To see it again: node test/soak.mjs ${goes} ${seed} ${j.id}`);
      total.played += r.played; total.left += r.left; total.quietest = Math.max(total.quietest, r.quietest);
    }
  }, { fast: 1 });
  await Promise.all([lane(), lane()]);
  assert.deepEqual(problems, []);
  assert.ok(total.played > total.left);
} catch (err) { err.message = `seed ${seed}: ${err.message}`; throw err; } finally { await close(); }
console.log(`seed ${seed}: ${total.played} games played and ${total.left} walked out of in ${Math.round((Date.now() - t0) / 1000)} s. Never more than ${(total.quietest / 1000).toFixed(1)} s with nothing to press and nothing happening.`);
