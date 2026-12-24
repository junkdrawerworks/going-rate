// The regulars: three neighbors who play today's show too, so there's something to hold a total up against. They're dealt what
// everybody's dealt and go by the same rules, with dice of their own for what they think things cost. Those go by the day as
// well, so everyone sees the same three totals and nothing's sent anywhere.
// Each plays in the moves the games keep (Stage.move), so the games can be given them to play again, and test/games.e2e.mjs
// checks that it comes to the same. Nothing here goes by Math.exp or the like, or by how long anything takes: see exp in rng.js.
import { exp, hashSeed, ln, mulberry, normal } from './rng.js';
import { game } from './games/index.js';
import { hammer, BONUS, CLOSE } from './games/paddle-up.js';
import { aimed, dearer, fall, BALLS, CUPS, W, WIN } from './games/gumdrop.js';
import * as basement from './games/high-water.js';
import { heat, narrowed, BOIL, COLD, LEAST, MOST } from './games/boiling-point.js';
import { where, PRIZE } from './games/paper-or-plastic.js';
import { hooked } from './games/measure-up.js';
import { placed } from './games/pecking-order.js';
import { hits, CALLS, FIRST } from './games/wrong-number.js';
import { FARE, TOP, WRONG } from './games/going-up.js';
import { drip, grade, pumped, FULL, PAYS } from './games/fill-er-up.js';
import { load } from './games/moving-day.js';
import { lineup, prices } from './show.js';
import { worth } from './store.js';

// `off` is how far out they are about what things cost: .12 is sharp, .2 about average, .35 hasn't been to a shop in years.
// `hand` is how many seconds out they are with a pump.
export const REGULARS = [{ name: 'Marge', off: .12, hand: .04 }, { name: 'Walt', off: .2, hand: .05 }, { name: 'Gus', off: .35, hand: .06 }];
// Somebody playing: what they'd say a thing costs, which they stick to until they've been told.
export function player({ off, hand = .05, guess }, rnd) {
  const says = {}, sure = new Set();
  return {
    hand, rnd, sure: it => sure.has(it.item.id),
    says: it => says[it.item.id] ??= guess ? guess(it.price) : it.price * exp(normal(rnd) * off),
    told(...all) { for (const it of all) { says[it.item.id] = it.price; sure.add(it.item.id); } },
  };
}
const between = (lo, v, hi) => Math.max(lo, Math.min(hi, v));
const orders = a => (a.length < 2 ? [a] : a.flatMap((x, i) => orders([...a.slice(0, i), ...a.slice(i + 1)]).map(rest => [x, ...rest])));

// Whether letting go at `at` takes the lot, and the bid that makes it. Whoever has let go by then has bid already, and nobody
// bids what somebody has before them: it's a dollar less.
export function sold(at, { it, limits, start }) {
  const bids = [], bid = v => { while (bids.includes(v)) v--; bids.push(v); return v; }, room = [...limits].sort((a, b) => a - b), first = room.filter(v => v <= at);
  for (const v of first) bid(Math.max(start, v));
  const mine = bid(at); for (const v of room.slice(first.length)) bid(Math.max(start, v));
  return { mine, took: hammer(bids, it.price) === first.length };
}
// The tape: a lock aimed at `think`, and then next door on the side they're told. A hand's a little out each time.
export function locks(tape, think, rnd) {
  const { things: [{ price }], lo, hi, jaw } = tape, at = middle => between(0, (between(lo, middle - jaw / 2, hi - jaw) - lo + normal(rnd) * (hi - lo) * .012) / (hi - lo - jaw), 1);
  const t = at(think), from = hooked(tape, t), caught = f => price >= f && price <= f + jaw; if (caught(from)) return { moves: [t], go: 1 };
  const next = at(from + jaw / 2 + (price > from ? jaw : -jaw)), again = next < t ? 2 - next : next; // on the way back, if it's gone by
  return { moves: [t, 0, again], go: caught(hooked(tape, again)) ? 2 : 0 };
}
// What they'd say to the kettle, up to the price, and how much hotter that makes it: each time the middle of what's left, by how
// likely it is with what they `think`. With nothing to go by it's the middle of the numbers.
export function tries(price, think) {
  const sum = [0], said = []; let left = [LEAST, MOST], up = 0;
  for (let v = LEAST; v <= MOST; v++) { const far = think ? ln(v / think) / .22 : 0; sum.push(sum.at(-1) + (think ? exp(-far * far / 2) / v + 1e-6 : 1)); }
  for (;;) {
    const [lo, hi] = left, half = (sum[lo - LEAST] + sum[hi - LEAST + 1]) / 2; let v = lo; while (v < hi && sum[v - LEAST + 1] < half) v++;
    said.push(v); if (v === price) return { said, up };
    up += heat(Math.abs(v - price)).add; left = narrowed(left, v, price);
  }
}
// How long to hold the pump for so many dollars.
const held = dollars => { let a = 0, b = 12; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (pumped(m) < dollars) a = m; else b = m; } return a; };

// How they play each game, given what's dealt: the moves they make, and what it comes to, as the game itself would settle it.
export const PLAYS = {
  // Lets go a little under what they think it's worth.
  'paddle-up'({ lots }, who) {
    const moves = [], items = []; let cash = 0;
    for (const lot of lots) {
      const at = Math.max(lot.start, Math.floor(who.says(lot.it) * .95)), { mine, took } = sold(at, lot); who.told(lot.it); moves.push(at, 0);
      if (took) { items.push(lot.it); if (lot.it.price - mine <= lot.it.price * CLOSE) cash += BONUS; }
    }
    return { moves: moves.slice(0, -1), items, cash, mark: ['🟥', '🟨', '🟨', '🟩'][items.length] };
  },
  // Goes for whichever cup pays the most by then, give or take a thumb.
  gumdrop({ things, dice }, who) {
    const moves = [], items = [], pay = [...CUPS]; let balls = BALLS, cash = 0;
    for (let k = 0; k < things.length; k += 2) {
      const two = things.slice(k, k + 2), got = who.says(two[1]) > who.says(two[0]) ? 1 : 0; who.told(...two); moves.push(got, 0);
      if (two[got] === dearer(...two)) items.push(two[got]); else balls--;
    }
    for (let n = 0; n < balls; n++) {
      const x = aimed((pay.indexOf(Math.max(...pay)) + .5) * W / CUPS.length + normal(who.rnd) * 8), k = fall(x, mulberry(dice[n]));
      moves.push(x); cash += pay[k]; pay[k] *= 2;
    }
    return { moves, items, cash, mark: cash >= WIN ? '🟩' : '🟨' };
  },
  'high-water'({ things }, who) {
    const moves = []; let deep = 0;
    for (const it of things) {
      const v = between(basement.LEAST, Math.round(who.says(it)), basement.MOST); who.told(it); moves.push(v, 0);
      deep = basement.rise(deep, v, it.price); if (deep > basement.DEEP) return { moves: moves.slice(0, -1), items: [], cash: 0, mark: '🟥' };
    }
    return { moves: moves.slice(0, -1), items: things, cash: basement.PRIZE, mark: '🟩' };
  },
  'boiling-point'({ things }, who) {
    const moves = [], items = []; let at = COLD;
    for (const it of things) {
      for (const v of who.sure(it) ? [it.price] : tries(it.price, who.says(it)).said) { moves.push(v); if (v === it.price) items.push(it); else if ((at += heat(Math.abs(v - it.price)).add) >= BOIL) break; }
      who.told(it); if (at >= BOIL) break;
    }
    return { moves, items, cash: 0, mark: ['🟥', '🟨', '🟩'][items.length] };
  },
  // As many of each as leaves about $4 for everything still to come, or lands it.
  'paper-or-plastic'({ things, lo }, who) {
    const moves = [who.rnd() < .5 ? 'paper' : 'plastic'], items = []; let total = 0;
    for (const [i, it] of things.entries()) {
      const each = who.says(it), room = lo + 1 - total, left = things.length - 1 - i; let n = 0, off = Infinity;
      for (let k = 0; k < 4; k++) { const after = room - k * each, o = after < -1 ? 99 : Math.abs(after) < 1 ? 0 : Math.abs(after - left * 4); if (o < off) { off = o; n = k; } }
      who.told(it); moves.push(n); for (let k = 0; k < n; k++) items.push(it);
      total = Math.round((total + n * it.price) * 100) / 100; const w = where(total, lo); if (w === 'in') return { moves, items, cash: PRIZE, mark: '🟩' }; if (w === 'over') break;
    }
    return { moves, items: [], cash: 0, mark: '🟥' };
  },
  'measure-up'(tape, who) {
    const { moves, go } = locks(tape, who.says(tape.things[0]), who.rnd); who.told(tape.things[0]);
    return { moves, items: go ? tape.things : [], cash: 0, mark: ['🟥', '🟩', '🟨'][go] };
  },
  // The second go is the likeliest order that has as many in the same place as were right the first time.
  'pecking-order'({ things }, who) {
    const says = things.map(who.says), real = things.map(it => it.price), first = [0, 1, 2, 3, 4].sort((a, b) => says[a] - says[b]), right = placed(first, real).filter(Boolean).length; who.told(...things);
    const ranked = [...things].sort((a, b) => a.price - b.price); if (right === 5) return { moves: [first], items: ranked, cash: 0, mark: '🟩' };
    const odd = order => order.reduce((sum, k, i) => sum + (i && says[order[i - 1]] > says[k] ? ln(says[order[i - 1]] / says[k]) : 0), 0);
    const [, second] = orders(first).filter(o => o.filter((k, i) => k === first[i]).length === right).map(o => [odd(o), o]).sort((a, b) => a[0] - b[0])[0], ok = placed(second, real).every(Boolean);
    return { moves: [first, second], items: ok ? [ranked[4]] : [], cash: 0, mark: ok ? '🟨' : '🟥' };
  },
  // The number that's nearest to what they think, out of the ones it could still be.
  'wrong-number'({ things: [it] }, who) {
    const moves = [], says = who.says(it), far = d => { const v = +d.join(''); return v > says ? v / says : says / v; }; who.told(it);
    let could = orders([...String(it.price)].map(Number)).map(d => [far(d), d]).sort((a, b) => a[0] - b[0]).map(([, d]) => d);
    for (let n = 0; n < CALLS; n++) {
      const [call] = could, ok = hits(call, it.price); moves.push(call); if (ok.every(Boolean)) return { moves, items: [it], cash: n ? 0 : FIRST, mark: n ? '🟨' : '🟩' };
      could = could.filter(d => d !== call && d.every((x, i) => (x === call[i]) === ok[i]));
    }
    return { moves, items: [], cash: 0, mark: '🟥' };
  },
  'going-up'({ things }, who) {
    const moves = []; let floor = 0, wrong = 0, i = 0; who.told(things[0]);
    while (floor < TOP && wrong < WRONG) { const a = things[i++], b = things[i], more = who.says(b) > a.price; who.told(b); moves.push(more ? 1 : 0); if (more === b.price > a.price) floor++; else wrong++; }
    const top = floor === TOP;
    return { moves, items: top ? [things.slice(0, i + 1).reduce((x, y) => (y.price > x.price ? y : x))] : [], cash: floor * FARE, mark: top && !wrong ? '🟩' : floor ? '🟨' : '🟥' };
  },
  // Leaves 60 cents for the second squeeze, which they don't need if the first has done it.
  'fill-er-up'({ goal, drips }, who) {
    const moves = []; let v = 0; const cent = x => Math.round(x * 100) / 100;
    const squeeze = to => { const about = held(to - drip(held(to), () => .5)), t = Math.max(.02, about + normal(who.rnd) * who.hand), n = moves.push(t); v = cent(v + pumped(t) + drip(t, () => drips[n - 1])); };
    squeeze(goal - .6); if (v < goal) { if (cent(goal - v) > FULL) squeeze(goal - v - .05); else moves.push(false); }
    const g = grade(cent(goal - v)); return { moves, items: [], cash: PAYS[g], mark: ['🟥', '🟥', '🟨', '🟩'][g], grade: g };
  },
  // The load that comes to the most, by what they think, with a bit of room to be wrong in. If nothing does, the cheapest thing.
  'moving-day'({ things, limit }, who) {
    const says = things.map(who.says), real = things.map(it => it.price), sums = a => Array.from({ length: 1 << a.length }, (_, m) => a.reduce((sum, v, i) => sum + (m >> i & 1 ? v : 0), 0)), all = sums(says), comes = sums(real);
    let on = 0; all.forEach((sum, m) => { if (sum <= limit * .93 && sum > all[on]) on = m; }); on ||= 1 << says.indexOf(Math.min(...says));
    const total = comes[on], w = load(total, limit), most = Math.max(...comes.filter(sum => sum <= limit)), aboard = things.map((_, i) => i).filter(i => on >> i & 1);
    return { moves: [aboard], items: w === 'over' ? [] : w === 'full' ? things : aboard.map(i => things[i]), cash: 0, mark: w === 'over' ? '🟥' : w === 'full' || total === most ? '🟩' : '🟨' };
  },
};

// The three of them playing the show with this seed, a part at a time, and at the end what each came home with and how every part went.
export function* playing(seed) {
  const price = prices(seed), show = lineup(seed), all = [];
  for (const { name, ...skill } of REGULARS) {
    const who = player(skill, mulberry(hashSeed(`${seed}/${name}`))), parts = []; let total = 0, truck;
    for (const { id, seed: dice } of show) {
      const r = PLAYS[id](game(id).deal(mulberry(dice), price, truck), who); parts.push({ id, seed: dice, ...r });
      truck = r.grade ?? truck; total = Math.round((total + worth(r)) * 100) / 100; yield;
    }
    all.push({ name, total, parts });
  }
  return all;
}
// All of that at once, for the tests. The page has only the totals, and has them worked out in between whatever else it's doing: a
// slow phone takes a tenth of a second over it the first time, and that would show.
export const regulars = seed => atOnce(playing(seed));
export const totals = async seed => (await gently(playing(seed))).map(x => x.total);
export function atOnce(go) { let at; do at = go.next(); while (!at.done); return at.value; }
export async function gently(go) {
  let at;
  while (!(at = go.next()).done) await new Promise(done => { if (globalThis.requestIdleCallback) requestIdleCallback(done, { timeout: 100 }); else setTimeout(done, 20); });
  return at.value;
}
