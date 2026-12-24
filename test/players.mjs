// How often people win, from simulated ones:  node test/players.mjs [rounds]
// Each knows prices to within a spread: 0.12 is sharp, 0.2 about average, 0.35 hasn't been to a shop in years. Then somebody
// who has never seen a price tag, and the obvious tricks, beside what knowing prices gets you.
import { draw } from '../js/items.js';
import { mulberry, normal, shuffle } from '../js/rng.js';
import { nerve, hammer, rivals, opening, pace, climb } from '../js/games/paddle-up.js';
import { deal, fall, CUPS, BALLS } from '../js/games/gumdrop.js';
import { rise, DEEP } from '../js/games/high-water.js';
import { where, STOPS } from '../js/games/paper-or-plastic.js';
import { layout } from '../js/games/measure-up.js';
import { flock, placed } from '../js/games/pecking-order.js';
import { extension, hits, CALLS } from '../js/games/wrong-number.js';
import { ride } from '../js/games/going-up.js';
import { SECS, LEAST, MOST } from '../js/games/boiling-point.js';
import { limitFor, load } from '../js/games/moving-day.js';
import { TRUCKS, pumped, drip, grade } from '../js/games/fill-er-up.js';
import { ITEMS } from '../js/items.js';
import { fileURLToPath } from 'node:url';

const perms = a => a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(q => [x, ...q]));
const no = ['car', 'pickup', 'camper', 'boat'], pct = v => `${Math.round(v * 100)}%`.padStart(4);
// An auction: three lots, with one more rival for each. bid says when somebody lets go, by the price, the opening, the rivals'
// paddles (lowest first) and how fast it climbs. Which of the three they take.
const auction = (rnd, bid) => [0, 1, 2].map(i => {
  const p = draw(rnd, 1, ['good', 'grand'])[0].price, start = opening(p, rnd), room = Array.from({ length: rivals(i) }, () => Math.max(start, nerve(p, rnd))).sort((a, b) => a - b);
  return hammer([Math.max(start, Math.floor(bid(p, start, room, pace(rnd)))), ...room], p) === 0;
});
// So many seconds after the price got to `at`.
const later = (at, start, rate, secs) => { let a = 0, b = 9; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (start * Math.exp(climb(m)) < at) a = m; else b = m; } return start * Math.exp(climb(b + rate * secs)); };
// The tape measure: aimed at what aim says, by the price, the ends of the tape and the jaws, then next door on the side it said.
const locked = (rnd, aim) => { const p = draw(rnd, 1, ['grand'], { not: no })[0].price, { lo, hi, jaw } = layout(p, rnd), slip = () => normal(rnd) * (hi - lo) * .012; const e = Math.min(hi - jaw / 2, Math.max(lo + jaw / 2, aim(p, lo, hi, jaw))), a = e - jaw / 2 + slip(); if (p >= a && p <= a + jaw) return 1; const b = (p > a ? a + jaw : a - jaw) + slip(); return p >= b && p <= b + jaw; };
// How often somebody with a spread of s wins at each game, in N goes. (test/games.unit.test.mjs holds the README to it.) s can
// be how they guess instead: a price in, what they'd say out.
export function players(s, rnd, N) {
  const g = typeof s === 'function' ? s : p => p * Math.exp(normal(rnd) * s), rate = f => { let n = 0; for (let i = 0; i < N; i++) n += f(); return n / N; };
  return {
    // Lets go a little under what they think it's worth. How many lots of the three, and how often it's none of them.
    paddle: () => rate(() => auction(rnd, p => g(p) * .95).filter(Boolean).length / 3),
    outbid: () => rate(() => !auction(rnd, p => g(p) * .95).some(Boolean)),
    gumballs() {
      let cash = 0, big = 0;
      for (let i = 0; i < N / 5; i++) { const w = deal(rnd); let balls = BALLS; for (let k = 0; k < 8; k += 2) if ((g(w[k].price) > g(w[k + 1].price)) !== (w[k].price > w[k + 1].price)) balls--; const pay = [...CUPS]; let c = 0; while (balls--) { const k = fall(100 + rnd() * 120, rnd); c += pay[k]; pay[k] *= 2; } cash += c; big += c >= 500; }
      return [big / (N / 5), cash / (N / 5)];
    },
    water: () => rate(() => draw(rnd, 3, ['handy']).reduce((w, i) => w > DEEP ? w : rise(w, Math.round(g(i.price)), i.price), 0) <= DEEP),
    bag: () => rate(() => { const b = draw(rnd, STOPS, ['shelf']), lo = 24 + Math.floor(rnd() * 13); let t = 0; for (const it of b) { const e = g(it.price), left = b.length - b.indexOf(it) - 1, room = lo + 1 - t; let best = 0, off = Infinity; for (let n = 0; n < 4; n++) { const after = room - n * e, o = after < -1 ? 99 : Math.abs(after) < 1 ? 0 : Math.abs(after - left * 4); if (o < off) { off = o; best = n; } } t += best * it.price; const w = where(t, lo); if (w !== 'under') return w === 'in'; } return 0; }),
    tape: () => rate(() => locked(rnd, p => g(p))),
    hens: () => rate(() => { const it = flock(rnd).map(i => i.price), e = it.map(g), o = [0, 1, 2, 3, 4].sort((a, b) => e[a] - e[b]), k = placed(o, it).filter(Boolean).length; if (k === 5) return 1; const alt = perms(o).filter(q => q.filter((x, i) => x === o[i]).length === k).map(q => [q.reduce((a, x, i) => a + (i ? Math.max(0, Math.log(e[q[i - 1]] / e[x])) : 0), 0), q]).sort((a, b) => a[0] - b[0])[0][1]; return placed(alt, it).every(Boolean); }),
    phone: () => rate(() => { const pool = ITEMS.filter(i => i.base >= 1100 && i.base < 9000), p = extension(pool[Math.floor(rnd() * pool.length)].base, rnd), e = g(p); let c = perms([...String(p)].map(Number)); for (let i = 0; i < CALLS; i++) { c.sort((a, b) => Math.abs(Math.log(+a.join('') / e)) - Math.abs(Math.log(+b.join('') / e))); const t = c[0], h = hits(t, p); if (h.every(Boolean)) return 1; c = c.filter(q => q !== t && q.every((d, j) => (d === t[j]) === h[j])); } return 0; }),
    lift() { let top = 0; for (let i = 0; i < N; i++) { const l = ride(rnd).map(x => x.price); let f = 0, w = 0; for (let k = 1; f < 10 && w < 2; k++) { if ((g(l[k]) > l[k - 1]) === (l[k] > l[k - 1])) f++; else w++; } top += f === 10; } return top / N; },
    move: () => TRUCKS.map(([, share]) => { let ok = 0, full = 0; for (let i = 0; i < N; i++) { const p = [...draw(rnd, 3, ['grand'], { gap: 1.1 }), ...draw(rnd, 3, ['good'])].map(x => x.price), e = p.map(g), lim = limitFor(p, share); let best = 0, set = 0; for (let m = 1; m < 64; m++) { const t = e.reduce((a, v, k) => a + (m >> k & 1 ? v : 0), 0); if (t <= lim * .93 && t > best) { best = t; set = m; } } if (!set) continue; const w = load(p.reduce((a, v, k) => a + (set >> k & 1 ? v : 0), 0), lim); ok += w !== 'over'; full += w === 'full'; } return [ok / N, full / N]; }),
  };
}

// Boiling Point: how many guesses each of the two takes. Each guess is the middle of what's left, by what they think it's worth,
// or by the numbers alone (halves), which takes no idea of what anything costs.
export function guesses(s, rnd, N) {
  const each = Array.from({ length: MOST - LEAST + 1 }), at = (sum, i) => (i < 0 ? 0 : sum[i]);
  return Array.from({ length: N }, () => draw(rnd, 2, ['good'], { not: ['washer'] }).map(({ price }) => {
    const e = s && Math.log(price) + normal(rnd) * s, sum = []; each.forEach((_, i) => sum.push(at(sum, i - 1) + (s ? Math.exp(-(((Math.log(LEAST + i) - e) / .22) ** 2) / 2) / (LEAST + i) + 1e-6 : 1)));
    let lo = 0, hi = MOST - LEAST, n = 1;
    for (; ; n++) { const half = (at(sum, lo - 1) + sum[hi]) / 2; let v = lo; while (v < hi && sum[v] < half) v++; if (LEAST + v === price) return n; if (LEAST + v < price) lo = v + 1; else hi = v - 1; }
  }));
}
// How often that's one prize and both, at so many seconds a guess. The kettle goes on with the first.
export const boiled = (all, pace) => [1, 2].map(k => all.filter(([a, b]) => (a - 1 + (k > 1 ? b : 0)) * pace < SECS).length / all.length);
// The pump, by hands that let go within `sd` seconds of when they meant to: how often it's over, short, near enough and full.
// They leave 60 cents for the second squeeze.
export function hands(sd, rnd, N) {
  const n = [0, 0, 0, 0], held = v => { let a = 0, b = 12; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (pumped(m) < v) a = m; else b = m; } return a; };
  for (let i = 0; i < N; i++) {
    const goal = 20 + Math.floor(rnd() * 6) * 5; let v = 0;
    const squeeze = to => { const t = Math.max(.02, held(to - drip(held(to), () => .5)) + normal(rnd) * sd); v = Math.round((v + pumped(t) + drip(t, rnd)) * 100) / 100; };
    squeeze(goal - .6); if (goal - v > .1) squeeze(goal - v - .05);
    n[grade(Math.round((goal - v) * 100) / 100)]++;
  }
  return n.map(x => x / N);
}
// The tricks: what somebody could do every time without knowing what anything costs.
export const tricks = (rnd, N) => {
  const rate = f => { let n = 0; for (let i = 0; i < N; i++) n += f(); return n / N; }, sum = a => a.reduce((x, y) => x + y, 0);
  return {
    opening: x => rate(() => auction(rnd, (p, start) => start * x).filter(Boolean).length / 3),
    copying: late => rate(() => auction(rnd, (p, start, room, pace) => later(room[0], start, pace, late)).filter(Boolean).length / 3),
    tape: aim => rate(() => locked(rnd, (p, ...it) => aim(...it))),
    always: v => rate(() => draw(rnd, 3, ['handy']).reduce((w, i) => (w > DEEP ? w : rise(w, v, i.price)), 0) <= DEEP),
    low: v => rate(() => { const l = ride(rnd).map(x => x.price); let f = 0, w = 0; for (let k = 1; f < 10 && w < 2; k++) if ((l[k - 1] < v) === (l[k] > l[k - 1])) f++; else w++; return f === 10; }),
    butTheDearest: g => rate(() => { const p = [...draw(rnd, 3, ['grand'], { gap: 1.1 }), ...draw(rnd, 3, ['good'])].map(x => x.price); return load(sum(p) - Math.max(...p), limitFor(p, TRUCKS[g][1])) !== 'over'; }),
  };
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const N = +process.argv[2] || 1500, rnd = mulberry(5);
  const tell = (who, s, rnd) => {
    const all = Object.fromEntries(Object.entries(players(s, rnd, N)).map(([k, f]) => [k, f()])), { paddle, outbid, gumballs, water, bag, tape, hens, phone, lift, move } = all;
    console.log(`${who}:  Paddle Up ${pct(paddle)} a lot, and none of the three ${pct(outbid).trim()} · Gumdrop ${pct(gumballs[0])} for $500, $${Math.round(gumballs[1])} a go · High Water ${pct(water)} · Paper or Plastic ${pct(bag)}\n  Measure Up ${pct(tape)} · Pecking Order ${pct(hens)} · Wrong Number ${pct(phone)} · Going Up ${pct(lift)} to the roof · Moving Day ${move.map(([ok, full]) => `${pct(ok)}/${pct(full).trim()} full`).join(', ')}`);
    return all;
  };
  const [, average] = [.12, .2, .35].map(s => tell(`spread ${s}`, s, rnd));
  // Where gumballs land, by where they're dropped.
  for (const x of [15, 60, 110, 160]) { const n = CUPS.map(() => 0); for (let i = 0; i < 600; i++) n[fall(x, rnd)]++; console.log(`dropped at ${x}: ${n.map(v => `${Math.round(v / 6)}%`).join(' ')}`); }

  // Dice of their own from here, so the numbers above stay what they were.
  const more = mulberry(6), middles = Object.fromEntries(['shelf', 'handy', 'good', 'grand'].map(t => { const b = ITEMS.filter(i => i.tier === t).map(i => i.base).sort((x, y) => x - y); return [t, Math.sqrt(b[(b.length - 1) >> 1] * b[b.length >> 1])]; }));
  tell('\nnever seen a price tag, and says the middle of the shelf', p => middles[p % 1 ? 'shelf' : p < 80 ? 'handy' : p < 1000 ? 'good' : 'grand'] * Math.exp(normal(more) * .02), more);
  const PACES = [3, 3.5, 4], kettle = all => PACES.map(t => boiled(all, t).map(v => pct(v).trim()).join('/')).join(', '), mine = guesses(.2, more, N), halves = guesses(0, more, N);
  console.log(`\nBoiling Point, at least one prize/both, at ${PACES.join(', ')} seconds a guess: ${[.12, .2, .35].map(s => `spread ${s} ${kettle(s === .2 ? mine : guesses(s, more, N))}`).join(' · ')}`);
  console.log(`The pump, by hands steady to .03, .05 and .08 seconds: ${[.03, .05, .08].map(sd => { const [over, short, near, full] = hands(sd, more, N).map(pct); return `${full.trim()} full, ${near.trim()} within a dollar, ${short.trim()} short, ${over.trim()} over`; }).join(' · ')}`);
  // Each beside the average player. One that does as well, or within 5 points of it, is marked.
  console.log('\ntricks that take no idea of prices, beside the average player (* within 5 points, or better)');
  const t = tricks(more, N * 4), beside = (what, got, fair) => console.log(`${got > fair - .05 ? '*' : ' '} ${pct(got)} against ${pct(fair)}  ${what}`);
  const [often, x] = Array.from({ length: 15 }, (_, i) => 1.2 + i / 10).map(x => [t.opening(x), x]).sort((a, b) => b[0] - a[0])[0];
  beside(`Paddle Up: let go at ${x.toFixed(1)} times the opening bid, the best there is, a lot`, often, average.paddle);
  beside('Paddle Up: let go 0.3 seconds after the first paddle drops, a lot', t.copying(.3), average.paddle);
  beside('Measure Up: always the middle of the tape', t.tape((lo, hi) => (lo + hi) / 2), average.tape);
  beside('Measure Up: seven tenths of the tape’s length', t.tape((lo, hi) => (hi - lo) * .7), average.tape);
  beside('Measure Up: five and a half times the jaws', t.tape((lo, hi, jaw) => jaw * 5.5), average.tape);
  beside('High Water: always $30', t.always(30), average.water);
  beside('Going Up: more when the last was under $200, less when it wasn’t', t.low(200), average.lift);
  PACES.forEach(s => { const [a, b] = [halves, mine].map(x => boiled(x, s)); beside(`Boiling Point: halving, ${s} seconds a guess, at least one prize`, a[0], b[0]); beside(`Boiling Point: halving, ${s} seconds a guess, both`, a[1], b[1]); });
  TRUCKS.forEach(([name], g) => beside(`Moving Day: all but the dearest in ${name}, safe`, t.butTheDearest(g), average.move[g][0]));
}
