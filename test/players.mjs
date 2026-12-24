// How often people win, from simulated ones:  node test/players.mjs [rounds]
// Each knows prices to within a spread: 0.12 is sharp, 0.2 about average, 0.35 hasn't been to a shop in years.
import { draw } from '../js/items.js';
import { mulberry, normal, shuffle } from '../js/rng.js';
import { nerve, hammer } from '../js/games/paddle-up.js';
import { deal, fall, CUPS } from '../js/games/gumdrop.js';
import { rise, DEEP } from '../js/games/high-water.js';
import { where, STOPS } from '../js/games/paper-or-plastic.js';
import { layout } from '../js/games/measure-up.js';
import { flock, placed } from '../js/games/pecking-order.js';
import { extension, hits, CALLS } from '../js/games/wrong-number.js';
import { ride } from '../js/games/going-up.js';
import { limitFor, load } from '../js/games/moving-day.js';
import { TRUCKS } from '../js/games/fill-er-up.js';
import { ITEMS } from '../js/items.js';
import { fileURLToPath } from 'node:url';

const perms = a => a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(q => [x, ...q]));
const no = ['car', 'pickup', 'camper', 'boat'], pct = v => `${Math.round(v * 100)}%`.padStart(4);
// How often somebody with a spread of s wins at each game, in N goes. (test/games.unit.test.mjs holds the README to it.)
export function players(s, rnd, N) {
  const g = p => p * Math.exp(normal(rnd) * s), rate = f => { let n = 0; for (let i = 0; i < N; i++) n += f(); return n / N; };
  return {
    // Lets go a little under what they think it's worth.
    paddle: () => rate(() => { const p = draw(rnd, 1, ['good', 'grand'])[0].price; return hammer([Math.round(g(p) * .95), nerve(p, rnd), nerve(p, rnd), nerve(p, rnd)], p) === 0; }),
    gumballs() {
      let cash = 0, big = 0;
      for (let i = 0; i < N / 5; i++) { const w = deal(rnd); let balls = 1; for (let k = 0; k < 8; k += 2) if ((g(w[k].price) > g(w[k + 1].price)) === (w[k].price > w[k + 1].price)) balls++; const pay = [...CUPS]; let c = 0; while (balls--) { const k = fall(100 + rnd() * 120, rnd); c += pay[k]; pay[k] *= 2; } cash += c; big += c >= 500; }
      return [big / (N / 5), cash / (N / 5)];
    },
    water: () => rate(() => draw(rnd, 3, ['handy']).reduce((w, i) => w > DEEP ? w : rise(w, Math.round(g(i.price)), i.price), 0) <= DEEP),
    bag: () => rate(() => { const b = draw(rnd, STOPS, ['shelf']), lo = 24 + Math.floor(rnd() * 13); let t = 0; for (const it of b) { const e = g(it.price), left = b.length - b.indexOf(it) - 1, room = lo + 1 - t; let best = 0, off = Infinity; for (let n = 0; n < 4; n++) { const after = room - n * e, o = after < -1 ? 99 : Math.abs(after) < 1 ? 0 : Math.abs(after - left * 4); if (o < off) { off = o; best = n; } } t += best * it.price; const w = where(t, lo); if (w !== 'under') return w === 'in'; } return 0; }),
    tape: () => rate(() => { const p = draw(rnd, 1, ['grand'], { not: no })[0].price, { lo, hi, jaw } = layout(p, rnd), slip = () => normal(rnd) * (hi - lo) * .012; const e = Math.min(hi - jaw / 2, Math.max(lo + jaw / 2, g(p))), a = e - jaw / 2 + slip(); if (p >= a && p <= a + jaw) return 1; const f = p > a ? a + jaw * 1.5 : a - jaw / 2, b = f - jaw / 2 + slip(); return p >= b && p <= b + jaw; }),
    hens: () => rate(() => { const it = flock(rnd).map(i => i.price), e = it.map(g), o = [0, 1, 2, 3, 4].sort((a, b) => e[a] - e[b]), k = placed(o, it).filter(Boolean).length; if (k === 5) return 1; const alt = perms(o).filter(q => q.filter((x, i) => x === o[i]).length === k).map(q => [q.reduce((a, x, i) => a + (i ? Math.max(0, Math.log(e[q[i - 1]] / e[x])) : 0), 0), q]).sort((a, b) => a[0] - b[0])[0][1]; return placed(alt, it).every(Boolean); }),
    phone: () => rate(() => { const pool = ITEMS.filter(i => i.base >= 1100 && i.base < 9000), p = extension(pool[Math.floor(rnd() * pool.length)].base, rnd), e = g(p); let c = perms([...String(p)].map(Number)); for (let i = 0; i < CALLS; i++) { c.sort((a, b) => Math.abs(Math.log(+a.join('') / e)) - Math.abs(Math.log(+b.join('') / e))); const t = c[0], h = hits(t, p); if (h.every(Boolean)) return 1; c = c.filter(q => q !== t && q.every((d, j) => (d === t[j]) === h[j])); } return 0; }),
    lift() { let top = 0; for (let i = 0; i < N; i++) { const l = ride(rnd).map(x => x.price); let f = 0, w = 0; for (let k = 1; f < 10 && w < 2; k++) { if ((g(l[k]) > l[k - 1]) === (l[k] > l[k - 1])) f++; else w++; } top += f === 10; } return top / N; },
    move: () => TRUCKS.map(([, share]) => { let ok = 0, full = 0; for (let i = 0; i < N; i++) { const p = [...draw(rnd, 3, ['grand'], { gap: 1.1 }), ...draw(rnd, 3, ['good'])].map(x => x.price), e = p.map(g), lim = limitFor(p, share); let best = 0, set = 0; for (let m = 1; m < 64; m++) { const t = e.reduce((a, v, k) => a + (m >> k & 1 ? v : 0), 0); if (t <= lim * .93 && t > best) { best = t; set = m; } } if (!set) continue; const w = load(p.reduce((a, v, k) => a + (set >> k & 1 ? v : 0), 0), lim); ok += w !== 'over'; full += w === 'full'; } return [ok / N, full / N]; }),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const N = +process.argv[2] || 1500, rnd = mulberry(5);
  for (const s of [.12, .2, .35]) {
    const { paddle, gumballs, water, bag, tape, hens, phone, lift, move } = Object.fromEntries(Object.entries(players(s, rnd, N)).map(([k, f]) => [k, f()]));
    console.log(`spread ${s}:  Paddle Up ${pct(paddle)} a lot · Gumdrop ${pct(gumballs[0])} for $500, $${Math.round(gumballs[1])} a go · High Water ${pct(water)} · Paper or Plastic ${pct(bag)}\n  Measure Up ${pct(tape)} · Pecking Order ${pct(hens)} · Wrong Number ${pct(phone)} · Going Up ${pct(lift)} to the roof · Moving Day ${move.map(([ok, full]) => `${pct(ok)}/${pct(full).trim()} full`).join(', ')}`);
  }
  // Where gumballs land, by where they're dropped.
  for (const x of [15, 60, 110, 160]) { const n = CUPS.map(() => 0); for (let i = 0; i < 600; i++) n[fall(x, rnd)]++; console.log(`dropped at ${x}: ${n.map(v => `${Math.round(v / 6)}%`).join(' ')}`); }
}
