// Runs in the page (test/games.e2e.mjs loads it): plays a game's own play() on a stage where nobody waits, with a player
// who knows every price and plays for the ending asked for.
import { Stage } from '../js/stage.js';
import { mulberry } from '../js/rng.js';
import { game } from '../js/games/index.js';
import { deal } from '../js/games/gumdrop.js';
import { narrowed, LEAST, MOST } from '../js/games/boiling-point.js';
import { flock } from '../js/games/pecking-order.js';
import { caller } from '../js/games/wrong-number.js';
import { ride } from '../js/games/going-up.js';
import { drip } from '../js/games/fill-er-up.js';
import { load } from '../js/games/moving-day.js';
import * as sound from '../js/sound.js';
import { lineup, prices, current, begin, jot, release, settle, part, bow, clear } from '../js/show.js';

// A make-believe sound card, turned on, that writes down the pitch of every tone.
const heard = [], still = { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, node = more => ({ connect: to => to, start() {}, stop() {}, gain: still, Q: {}, frequency: {}, ...more });
globalThis.AudioContext = class { state = 'running'; currentTime = 0; sampleRate = 100; resume() { return Promise.resolve(); } suspend() { return Promise.resolve(); } createGain() { return node(); } createBiquadFilter() { return node(); } createBufferSource() { return node(); } createBuffer(c, n) { return { getChannelData: () => new Float32Array(n) }; } createOscillator() { return node({ frequency: { ...still, setValueAtTime: v => heard.push(v) } }); } };
sound.setEnabled(true);
const num = t => Number((t || '').replace(/[^\d.]/g, ''));
class Quick extends Stage {
  constructor(id, seed, opts, dt) { super(document.getElementById('set'), id, seed, opts); this.fresh = false; this.dt = dt; this.gone = 0; this.items = []; this.said = []; this.told = []; this.odd = new Set(); }
  draw(...a) { const d = super.draw(...a); this.items.push(...d); return d; }
  say(text) { super.say(text); if (text) this.said.push(text); }
  tell(text) { super.tell(text); this.told.push(text); }
  one(ways) { return { first: ways[0], longest: [...ways].sort((a, b) => b.length - a.length)[0] }[this.opts.words] ?? super.one(ways); }
  finish(...a) {
    const pressed = super.finish(...a), e = document.documentElement;
    this.ahead = this.gone - this.known; this.shown = this.set.innerHTML; this.spills = [e.scrollWidth - innerWidth, e.scrollHeight - innerHeight];
    return pressed;
  }
  clock() { return this.gone * 1000; } // the game's own seconds, however fast it's played
  at() { return this.clock(); } // and a press is made when it's made, however busy this machine is
  wait(ms) { this.gone += ms / 1000; return Promise.resolve(); }
  async loop(fn, until = () => Infinity) { if (this.redoing) return super.loop(fn); for (let sum = 0, n = 0; ;) { this.look(); this.player?.(); if (until() < Infinity) return sum; sum += this.dt; this.gone += this.dt; if (fn(this.dt, sum)) return sum; if (sum > 200) throw new Error(`stuck at: ${this.said.at(-1)}`); await (++n % 500 ? null : breath()); } }
  q(sel) { return this.root.querySelector(sel); }
  // Has a look at the screen each time it's changed, and notes what doesn't fit.
  look() {
    const now = [this.line, this.ctl, this.set].map(e => e.innerHTML).join().replace(/(transform|style)="[^"]*"/g, '');
    if (!this.eyes || now === this.seen) return;
    this.seen = now; for (const x of this.eyes(this)) if (this.odd.size < 5) this.odd.add(`${x} | "${this.line.textContent}"`);
  }
  button(text) { return [...this.ctl.querySelectorAll('button:not([disabled])')].find(b => !text || b.textContent.includes(text)); }
}
const point = (el, type) => el.dispatchEvent(new PointerEvent(type, { pointerId: 1, bubbles: true }));
const key = k => window.dispatchEvent(new KeyboardEvent('keydown', { key: String(k), cancelable: true }));
const type = v => { for (const d of String(v)) key(d); key('Enter'); };

// The players: each is called over and over, and does the next thing that wants doing. `how` is the ending to play for.
const players = {
  // sharp: up to the going rate and no further. first: out as soon as it counts. greedy: never lets go. Or a number: out as
  // soon as the bidding gets that far.
  'paddle-up'(s, seed, how) {
    let held = null, since = 0;
    return () => {
      const b = s.q('.hold'); if (!b) { s.button()?.click(); return; }
      if (held !== b) { held = b; point(b, 'pointerdown'); since = s.gone; return; }
      if (how === 'first') { if (s.gone - since > .6) point(b, 'pointerup'); return; }
      if (+how) { if (num(s.q('.ask').textContent) >= how) point(b, 'pointerup'); return; }
      const lot = s.items[num(s.q('.lot-n').textContent.slice(0, 5)) - 1].price;
      if (how === 'sharp' && num(s.q('.ask').textContent) * Math.exp(.44 * s.dt) + 1 > lot) point(b, 'pointerup');
    };
  },
  gumdrop(s, seed, how) {
    const eight = deal(mulberry(seed), s.opts.price); let pair = 0;
    return () => {
      const two = [...s.root.querySelectorAll('.pickme:not([disabled])')];
      if (two.length) { const [a, b] = eight.slice(pair * 2, pair * 2 + 2), dear = a.price > b.price ? 0 : 1, right = how === 'right' || (how === 'miss one' && pair); pair++; two[right ? dear : 1 - dear].click(); return; }
      s.button()?.click();
    };
  },
  // dry: exact. damp: $6 off each time. wet: $15 off. Or how far off to be on each.
  'high-water'(s, seed, how) {
    return () => { if (s.q('.pad:not(.idle)')) { const it = s.items.find(i => i.item.id === s.q('.prize').dataset.id), off = { dry: 0, damp: 6, wet: 15 }[how] ?? how[s.items.indexOf(it)]; type(it.price + off < 99 ? it.price + off : it.price - off); } else s.button()?.click(); };
  },
  // How many of the two to get, and then as far off as can be. closer: both, the long way, by trying the middle of what's left from $20 off.
  'boiling-point'(s, seed, how) {
    let got = 0, left = null;
    return () => {
      if (!s.q('.pad:not(.idle)')) { if (!s.q('.pad')) s.button()?.click(); return; }
      // The pad goes idle when it has taken a number.
      const enter = v => { type(v); return !s.q('.pad:not(.idle)'); };
      const { price } = s.items[got];
      if (how === 'closer') { const v = left ? left[0] + left[1] >> 1 : price > 100 ? price - 20 : price + 20; if (!enter(v)) return; if (v === price) { got++; left = null; } else left = narrowed(left || [LEAST, MOST], v, price); return; }
      if (got < how) got += enter(price); else enter(price < 500 ? 999 : 80);
    };
  },
  'paper-or-plastic'(s, seed, how) {
    let plan = null, i = 0; // and the bag goes by the seed, if it isn't said: paper for an even one
    const work = () => {
      const lo = num(s.q('.goal b').textContent);
      const go = (k, t, a) => { if (t >= lo) return t <= lo + 2 ? a : null; if (k === 7) return null; for (let n = 0; n < 4; n++) { const x = go(k + 1, Math.round((t + n * s.items[k].price) * 100) / 100, [...a, n]); if (x) return x; } return null; };
      if (how === 'each') return Array(7).fill(1);
      return how === 'in' ? go(0, 0, []) || Array(7).fill(0) : Array(7).fill(how === 'over' ? 3 : 0);
    };
    return () => { if (s.said.at(-1) === 'Paper or plastic?' && s.button()) s.button(s.opts.bag || (seed % 2 ? 'Plastic' : 'Paper')).click(); else if (s.ctl.querySelector('.n4')) { plan ||= work(); s.ctl.querySelectorAll('button')[plan[i++]].click(); } else s.button()?.click(); };
  },
  // Which lock to get it with, or neither.
  'measure-up'(s, seed, how) {
    return () => {
      const b = s.button(); if (b?.textContent !== 'Lock') { b?.click(); return; }
      const m = s.q('.reading').textContent.split(' to ').map(num), p = s.items[0].price; if (m.length < 2) return;
      const go = s.said.some(t => t.startsWith('Not in there')) ? 2 : 1;
      if ((p >= m[0] && p <= m[1]) === (go === how)) b.click();
    };
  },
  // Which go to get it right on, or neither.
  'pecking-order'(s, seed, how) {
    const five = flock(mulberry(seed), s.opts.price), best = [...five].sort((a, b) => a.price - b.price).map(i => i.item.name);
    return () => {
      const b = s.ctl.querySelector('button'); if (!b) return; if (!/order|hen/.test(b.textContent)) { b.click(); return; }
      const go = s.said.some(t => t.includes('right perch')) ? 2 : 1, want = go === how ? best : go === 1 ? [best[1], best[0], ...best.slice(2)] : [best[2], ...best.slice(0, 2), ...best.slice(3)], rows = () => [...s.root.querySelectorAll('.perches button')];
      want.forEach((name, i) => { const at = rows().findIndex(r => r.textContent.includes(name)); if (at !== i) { rows()[at].click(); rows()[i].click(); } });
      b.click();
    };
  },
  'wrong-number'(s, seed, how) {
    const d = [...String(caller(mulberry(seed)).price)], bad = [d[1], d[0], d[2], d[3]]; let put = 0, on = null;
    return () => {
      const live = s.q('.calls .live'); if (!live) { s.button()?.click(); return; }
      if (on !== live) { on = live; put = 0; }
      const call = [...s.root.querySelectorAll('.calls li')].indexOf(live) + 1, inn = live.querySelectorAll('.in').length;
      if (inn < 4 && put === inn) { put++; key((call === how ? d : bad)[inn]); }
    };
  },
  // The floors to get wrong.
  'going-up'(s, seed, how) {
    const line = ride(mulberry(seed), s.opts.price).map(i => i.price); let i = 0;
    return () => { if (s.ctl.querySelector('.n2')) { i++; const more = line[i] > line[i - 1]; s.button(how.includes(i) ? (more ? 'Less' : 'More') : (more ? 'More' : 'Less')).click(); } else s.button()?.click(); };
  },
  // full: within ten cents, in two squeezes. near: within a dollar. short: a long way off. over: over.
  'fill-er-up'(s, seed, how) {
    const rnd = mulberry(seed), goal = 20 + Math.floor(rnd() * 6) * 5, rolls = [rnd(), rnd()]; let go = 0, t = 0, held = null;
    return () => {
      const b = s.q('.hold'); if (!b) { s.button()?.click(); return; }
      if (held !== b) { if (go && how !== 'full') { s.button('Leave').click(); return; } held = b; t = 0; go++; point(b, 'pointerdown'); return; }
      t += s.dt; const v = num(s.q('.wheels').textContent), after = v + drip(t, () => rolls[go - 1]);
      if (after >= goal + { full: go === 1 ? -2 : -.08, near: -.7, short: -8, over: 1 }[how]) point(b, 'pointerup');
    };
  },
  // full: at least 90% of the limit. best: as much as will fit. some: the cheapest thing. over: the lot.
  'moving-day'(s, seed, how) {
    let done = false;
    return () => {
      if (done || !s.q('.lawn')) { s.button()?.click(); return; }
      s.start = s.q('.gauge').outerHTML;
      const rows = [...s.root.querySelectorAll('.lawn button')], six = rows.map(r => s.items.find(i => i.item.name === r.querySelector('b').textContent).price), limit = num(s.q('.goal b').textContent);
      const sum = m => six.reduce((a, v, k) => a + (m >> k & 1 ? v : 0), 0), masks = Array.from({ length: 63 }, (_, m) => m + 1);
      const m = how === 'full' ? masks.find(m => load(sum(m), limit) === 'full') || 1 : how === 'over' ? 63 : how === 'best' ? masks.filter(m => sum(m) <= limit).sort((a, b) => sum(b) - sum(a))[0] : masks.filter(m => !(m & m - 1)).sort((a, b) => sum(a) - sum(b))[0];
      rows.forEach((r, k) => { if (m >> k & 1) r.click(); }); done = true;
    };
  },
};

// The same game again from what was kept of it: the first k moves are caught up with, and the rest are made as they were. What it
// came to and what's on the set at the end.
export async function again(id, seed, moves, k, opts) {
  const app = document.getElementById('app'); app.className = 'playing'; app.innerHTML = '<header class="bar"><a></a><h1>A game</h1></header><main id="set"></main>';
  const s = new Quick(id, seed, { ...opts, moves: JSON.parse(JSON.stringify(moves.slice(0, k))) }, 1 / 60), move = s.move, live = s.live; let loud = 0; heard.length = 0;
  s.live = () => { if (s.redoing) loud = heard.length; live.call(s); }; // what was heard while it was catching up
  s.move = (ask, ok) => move.call(s, () => { if (s.step >= moves.length) throw new Error('it wants another move'); return moves[s.step]; }, v => { if (ok && !ok(v)) throw new Error(`it won't have ${JSON.stringify(v)}`); return true; });
  const ran = game(id).play(s);
  for (let i = 0; !s.settled || !s.q('.last'); i++) { if (i > 5000) throw new Error(`stuck after ${k}: ${s.said.at(-1)}`); await Promise.race([ran.then(() => { throw new Error('over already'); }), breath()]); }
  s.q('.last').click(); const over = await ran; s.close();
  return { result: { ...over, items: over.items.map(i => ({ id: i.item.id, price: i.price })) }, shown: s.shown, loud };
}
const channel = new MessageChannel(), waiting = []; channel.port1.onmessage = () => waiting.shift()?.();
const breath = () => new Promise(done => { waiting.push(done); channel.port2.postMessage(0); });
// One game, played to its end: what it paid, and everything it said and showed.
export async function play(id, seed, how, { dt = 1 / 60, eyes, ...opts } = {}) {
  const app = document.getElementById('app'); app.className = 'playing'; app.innerHTML = '<header class="bar"><a></a><h1>A game</h1></header><main id="set"></main>';
  heard.length = 0; const settled = []; let moves = []; const s = new Quick(id, seed, { ...opts, keep: m => { moves = structuredClone(m); }, settle: r => { s.known = s.gone; settled.push(structuredClone({ ...r, items: r.items.map(i => ({ id: i.item.id, price: i.price })) })); } }, dt);
  s.player = players[id](s, seed, how); s.eyes = eyes;
  let over = null; const ran = game(id).play(s).then(r => { over = r; });
  for (let i = 0; !over; i++) { if (i > 5000) throw new Error(`${id} (${how}) never ended: ${s.said.at(-1)}`); s.look(); s.player(); await Promise.race([ran, breath()]); }
  s.close();
  const r = { ...over, items: over.items.map(i => ({ id: i.item.id, price: i.price })) };
  const rnd = mulberry(seed), dealt = { gumdrop: () => deal(rnd, opts.price), 'pecking-order': () => flock(rnd, opts.price), 'wrong-number': () => [caller(rnd)], 'going-up': () => ride(rnd, opts.price) }[id]?.() || s.items;
  return { ...r, settled, moves, said: s.said, told: s.told, start: s.start, shown: s.shown, tune: heard.at(-2), ahead: s.ahead, spills: s.spills, odd: [...s.odd], dealt: dealt.map(i => ({ id: i.item.id, price: i.price })) };
}
// What's wrong with the screen, by where everything on it has ended up. The page is as tall as the window, so what doesn't
// fit isn't off the end of it: it's under the bar or the announcer, or on top of its neighbor. `still` is the picture that
// has to stay where it is while the announcer talks about it.
const STILL = '.scene, .hob > svg, .dial, .ask, .wheels';
export function eyes() {
  const tops = {};
  return s => {
    for (const a of document.getAnimations()) if (a.effect.getComputedTiming().endTime < 1e6) a.finish();
    const out = [], box = e => e.getBoundingClientRect(), name = e => `${e.tagName.toLowerCase()}.${(e.getAttribute('class') || '').split(' ')[0]}`, px = Math.round;
    const e = document.documentElement, set = box(s.set), bar = box(document.querySelector('.bar')), W = innerWidth, H = innerHeight;
    // In very big type the page goes down as far as it likes, but never across, and what's played by is on the screen as it starts.
    const long = getComputedStyle(s.set).containerType === 'inline-size';
    if (e.scrollWidth > W || (e.scrollHeight > H && !long)) out.push(`the page is ${e.scrollWidth} x ${e.scrollHeight}`);
    if (set.top < bar.bottom - 1 || (box(s.line).top < bar.bottom - 1)) out.push('something is under the bar');
    if (s.line.scrollHeight > s.line.clientHeight + 1) out.push('the announcer’s line is cut');
    // Everything on the set is on it, and inside whatever it's part of.
    for (const x of s.set.querySelectorAll('*')) {
      if (x.ownerSVGElement || x.closest('.out .prize, .paddles svg, .gone, .broke, .split, .can, .cable, .car, .steam')) continue;
      const b = box(x); if (!b.width || !b.height || getComputedStyle(x).display === 'inline') continue;
      if (b.top < set.top - 1 || b.bottom > set.bottom + 1 || b.left < -1 || b.right > W + 1) out.push(`${name(x)} is off the set: ${px(b.top)} to ${px(b.bottom)}, and the set is ${px(set.top)} to ${px(set.bottom)}${b.left < -1 || b.right > W + 1 ? `; ${px(b.left)} to ${px(b.right)} across` : ''}`);
      else if (!x.closest('.disc .tag, .look .tag') && x.parentElement !== s.set) { let up = x.parentElement; while (getComputedStyle(up).display === 'contents') up = up.parentElement; const a = box(up); if (b.top < a.top - 1.5 || b.bottom > a.bottom + 1.5) out.push(`${name(x)} sticks out of ${name(x.parentElement)}: ${px(b.top)} to ${px(b.bottom)}, not ${px(a.top)} to ${px(a.bottom)}`); }
    }
    // Everything to press is on the screen with nothing over it, and big enough.
    for (const x of s.root.querySelectorAll('.ctl button, .pickme, .spot:not(.dead), .lawn button, .perches button')) {
      if (long && (s.set.contains(x) || H <= 320)) x.scrollIntoView({ block: 'center' });
      const b = box(x), dial = x.matches('.spot'), low = long ? (dial ? 20 : 34) : dial ? (W < H ? 35 : W < 600 ? 28 : W < 700 ? 33 : 42) : 44;
      if (long && s.set.contains(x) && b.height > H - 80 && b.left >= 0 && b.right <= W) continue; // it goes by as the page is scrolled
      if (b.top < 0 || b.bottom > H + .5 || b.left < 0 || b.right > W) { out.push(`${name(x)} "${x.textContent}" is off the screen: ${px(b.top)} to ${px(b.bottom)}`); continue; }
      if (Math.min(b.width, b.height) < low - .5) out.push(`${name(x)} "${x.textContent}" is ${px(b.width)} x ${px(b.height)}`);
      for (const y of [b.top + 6, b.bottom - 6]) if (!x.disabled && !x.contains(document.elementFromPoint(b.left + b.width / 2, y))) out.push(`${name(x)} "${x.textContent}" is under something`);
    }
    if (long) scrollTo(0, 0);
    // No button has its last word on a line of its own under the rest.
    for (const x of s.root.querySelectorAll('.ctl .btn')) { const r = document.createRange(); r.selectNodeContents(x); const lines = {}; for (const b of r.getClientRects()) lines[px(b.top / 8)] = (lines[px(b.top / 8)] || 0) + b.width; const [first, ...rest] = Object.values(lines); if (rest.length && rest.at(-1) < first * .4) out.push(`"${x.textContent}" ends on a line of ${px(rest.at(-1))} px, under ${px(first)}`); }
    for (const x of s.set.querySelectorAll('.paddles i')) { const r = document.createRange(); r.selectNodeContents(x); const w = r.getBoundingClientRect().width; if (w > box(x).width - 2) out.push(`a bid of ${x.textContent} is ${px(w)} px across, in ${px(box(x).width)}`); }
    for (const x of s.set.querySelectorAll('.receipt span')) if (x.scrollWidth > x.clientWidth) out.push(`"${x.textContent}" is cut off the receipt`);
    // Words over words.
    const words = [...s.set.querySelectorAll('p, figcaption b, figcaption span, .tag, .goal, li > b, button > b')].filter(x => box(x).height && !x.closest('.paddles, .out .prize')).map(x => { const r = document.createRange(); r.selectNodeContents(x); const b = r.getBoundingClientRect(), trim = b.height * .15; return [x, { left: b.left, right: b.right, top: b.top + trim, bottom: b.bottom - trim }]; });
    words.forEach(([x, a], i) => { for (const [y, b] of words.slice(i + 1)) if (!x.contains(y) && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3) out.push(`${name(x)} "${x.textContent}" is over ${name(y)} "${y.textContent}"`); });
    for (const x of s.set.querySelectorAll('.lawn .tag')) { const a = box(x), b = box(x.closest('button')); if (a.left < b.left - 4.5 || a.right > b.right + 4.5) out.push(`${name(x)} "${x.textContent}" is wider than what it's on: ${px(a.width)}, not ${px(b.width)}`); }
    const head = s.set.querySelector('.move .goal'); if (head && !long && H > W && W >= 390 && box(head).height > 36) out.push('the heading takes two lines');
    // The picture stays put for as long as it's about the same thing.
    const on = s.set.querySelector(STILL); if (on) { const what = s.set.querySelector('.prize')?.dataset.id, y = box(on).top; tops[what] ??= y; if (Math.abs(y - tops[what]) > .5) out.push(`${name(on)} jumped from ${px(tops[what])} to ${px(y)}`); }
    if (long && H > 400) for (const x of s.set.querySelectorAll('.ask, .wheels, .ruler, .reading, .mercury, .machine, .car')) { const b = box(x), low = box(s.line).bottom, high = s.ctl.childElementCount ? box(s.ctl).top : H; if (b.top < low - 1 || b.bottom > high + 1) out.push(`${name(x)} is out of sight: ${px(b.top)} to ${px(b.bottom)}, and there's ${px(low)} to ${px(high)}`); }
    // The view from the roof takes the last thing's place, to the pixel.
    const next = s.set.querySelector('.next'); if (next?.firstElementChild) { const b = box(next), c = box(next.previousElementSibling), at = [b.left, b.width, b.top - c.top].map(px).join(), what = next.querySelector('.prize').dataset.id; tops[what] ??= at; if (tops[what] !== at) out.push(`the doors went from ${tops[what]} to ${at}`); }
    // A gumball that's landed isn't on top of what its cup pays.
    if (s.line.textContent) for (const x of s.set.querySelectorAll('.balls circle')) for (const t of s.set.querySelectorAll('.cups text')) { const a = box(x), k = t.getScreenCTM(), low = t.getAttribute('y') * k.d + k.f; if (a.left < box(t).right && a.right > box(t).left && a.top < low) out.push(`a gumball is on top of "${t.textContent}"`); }
    // Print you can read. (On a very narrow screen the floors go by their numbers.)
    for (const x of s.set.querySelectorAll('.scene text, .shaft li, .cups text')) { const k = x.ownerSVGElement ? x.getScreenCTM().a : 1, size = parseFloat(getComputedStyle(x).fontSize) * k; if (size && size < (x.closest('.cups') ? long ? 7.9 : 9 : 11.95)) { out.push(`${name(x)} "${x.textContent}" is ${size.toFixed(1)} px`); break; } }
    return out;
  };
}
// Shows one after another, kept as the app keeps them, with a tally of its own to check against. Each result is handed in
// twice, as a second tab might, and counts once.
export async function season(n) {
  const T = globalThis.SEASON = { shows: 0, haul: 0, cash: 0, prizes: 0, plays: 0, best: 0, left: 0 }, rnd = mulberry(9);
  const hows = { 'paddle-up': ['sharp', 'first'], gumdrop: ['right', 'wrong'], 'high-water': ['dry', 'wet'], 'boiling-point': [2, 1, 0], 'paper-or-plastic': ['in', 'over'], 'measure-up': [1, 0], 'pecking-order': [1, 2, 0], 'wrong-number': [1, 2, 0], 'going-up': [[], [1, 2]], 'fill-er-up': ['full', 'near', 'short', 'over'], 'moving-day': ['full', 'some', 'over'] };
  for (let i = 0; i < n; i++) {
    clear(); let s = current('other'), total = 0;
    while (!s.over) {
      const { id, seed } = part(s), how = hows[id][Math.floor(rnd() * hows[id].length)], left = rnd() < .12; let go = begin(s, `${i} ${s.at}`);
      if (left) { const was = go; jot(go, [1], [2]); release(go); go = begin(s, `${i} ${s.at} again`); if (settle(was, null) || go.moves[0] !== 1 || go.draft[0] !== 2) throw new Error('it wasn’t as it was left'); T.left++; }
      const r = await play(id, seed, how, { show: true, price: prices(s.seed), grade: id === 'moving-day' ? s.grade : undefined });
      const paid = { ...r, items: r.items.map(x => ({ item: { id: x.id }, price: x.price })) };
      s = settle(go, paid); if (settle(go, paid)) throw new Error('settled twice');
      const got = r.items.reduce((a, x) => a + x.price, 0) + (r.cash || 0); total += got; T.haul += got; T.cash += r.cash || 0; T.prizes += r.items.length; T.plays++;
    }
    if (Math.abs(total - s.total) > .005 || s.marks.length !== 5) throw new Error(`show ${i} came to ${s.total}, not ${total}`);
    bow(s); T.shows++; T.best = Math.max(T.best, s.total);
  }
}
// A whole show for a seed, said in the first words there are for each thing, with Math.random and the screen's speed as they may be on somebody else's phone.
const plain = { 'paddle-up': 'greedy', gumdrop: 'right', 'high-water': 'damp', 'boiling-point': 1, 'paper-or-plastic': 'in', 'measure-up': 0, 'pecking-order': 2, 'wrong-number': 2, 'going-up': [3], 'fill-er-up': 'near', 'moving-day': 'some' };
export async function show(seed, random, dt) {
  const was = Math.random, price = prices(seed), out = []; Math.random = mulberry(random);
  try { for (const x of lineup(seed)) out.push({ id: x.id, ...await play(x.id, x.seed, plain[x.id], { show: true, price, grade: x.id === 'moving-day' ? 2 : undefined, words: 'first', dt }) }); } finally { Math.random = was; }
  return out;
}
