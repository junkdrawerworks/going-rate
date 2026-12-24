// How often people win, from simulated ones:  node test/players.mjs [rounds]
// Each knows prices to within a spread: 0.12 is sharp, 0.2 about average, 0.35 hasn't been to a shop in years. Then somebody
// who has never seen a price tag, and the obvious tricks, beside what knowing prices gets you.
// They play the way the regulars do (js/regulars.js), who are three of them.
import { draw, ITEMS } from '../js/items.js';
import { exp, mulberry, normal } from '../js/rng.js';
import { game } from '../js/games/index.js';
import { player, sold, locks, tries, PLAYS } from '../js/regulars.js';
import { climb } from '../js/games/paddle-up.js';
import { fall, CUPS, WIN } from '../js/games/gumdrop.js';
import { rise, DEEP } from '../js/games/high-water.js';
import { ride } from '../js/games/going-up.js';
import { COLD, BOIL } from '../js/games/boiling-point.js';
import { load } from '../js/games/moving-day.js';
import { TRUCKS } from '../js/games/fill-er-up.js';
import { fileURLToPath } from 'node:url';

const pct = v => `${Math.round(v * 100)}%`.padStart(4);
// An auction by somebody whose bid says when they let go: by the price, the opening, the rivals' paddles (lowest first) and how fast
// it climbs. Which of the three lots they take.
const auction = (rnd, bid) => game('paddle-up').deal(rnd).lots.map(lot => sold(Math.max(lot.start, Math.floor(bid(lot.it.price, lot.start, lot.limits.map(v => Math.max(lot.start, v)).sort((a, b) => a - b), lot.rate))), lot).took);
// So many seconds after the price got to `at`.
const later = (at, start, rate, secs) => { let a = 0, b = 9; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (start * Math.exp(climb(m)) < at) a = m; else b = m; } return start * Math.exp(climb(b + rate * secs)); };
// How often somebody with a spread of s wins at each game, in N goes. (test/games.unit.test.mjs holds the README to it.) s can
// be how they guess instead: a price in, what they'd say out.
export function players(s, rnd, N) {
  const who = () => player(typeof s === 'function' ? { guess: s } : { off: s }, rnd), rate = f => { let n = 0; for (let i = 0; i < N; i++) n += f(); return n / N; };
  const go = (id, truck) => PLAYS[id](game(id).deal(rnd, undefined, truck), who()), wins = id => () => rate(() => go(id).items.length > 0);
  return {
    // How many lots of the three, and how often it's none of them.
    paddle: () => rate(() => go('paddle-up').items.length / 3),
    outbid: () => rate(() => !go('paddle-up').items.length),
    gumballs() { const all = Array.from({ length: N / 5 }, () => go('gumdrop').cash); return [all.filter(v => v >= WIN).length / all.length, all.reduce((a, b) => a + b, 0) / all.length]; },
    water: wins('high-water'), bag: wins('paper-or-plastic'), tape: wins('measure-up'), phone: wins('wrong-number'), lift: wins('going-up'),
    hens: wins('pecking-order'), // on either go
    move: () => TRUCKS.map((_, g) => { const all = Array.from({ length: N }, () => go('moving-day', g).items.length); return [all.filter(Boolean).length / N, all.filter(n => n === 6).length / N]; }),
  };
}

// Boiling Point: how much each of the two heats the kettle. With no s it's the middle of the numbers, which takes no idea of what
// anything costs.
export const heated = (s, rnd, N) => Array.from({ length: N }, () => game('boiling-point').deal(rnd).things.map(({ price }) => tries(price, s && price * exp(normal(rnd) * s)).up));
// How often that's at least one prize, and both.
export const priced = all => [1, 2].map(k => all.filter(([a, b]) => COLD + a + (k > 1 ? b : 0) < BOIL).length / all.length);
// The pump, by hands that let go within `hand` seconds of when they meant to: how often it's over, short, near enough and full.
export function hands(hand, rnd, N) {
  const n = [0, 0, 0, 0]; for (let i = 0; i < N; i++) n[PLAYS['fill-er-up'](game('fill-er-up').deal(rnd), player({ off: 0, hand }, rnd)).grade]++;
  return n.map(x => x / N);
}
// The tricks: what somebody could do every time without knowing what anything costs.
export const tricks = (rnd, N) => {
  const rate = f => { let n = 0; for (let i = 0; i < N; i++) n += f(); return n / N; }, sum = a => a.reduce((x, y) => x + y, 0);
  return {
    opening: x => rate(() => auction(rnd, (p, start) => start * x).filter(Boolean).length / 3),
    copying: late => rate(() => auction(rnd, (p, start, room, pace) => later(room[0], start, pace, late)).filter(Boolean).length / 3),
    tape: aim => rate(() => { const tape = game('measure-up').deal(rnd); return locks(tape, aim(tape.lo, tape.hi, tape.jaw), rnd).go > 0; }),
    always: v => rate(() => draw(rnd, 3, ['handy']).reduce((w, i) => (w > DEEP ? w : rise(w, v, i.price)), 0) <= DEEP),
    low: v => rate(() => { const l = ride(rnd).map(x => x.price); let f = 0, w = 0; for (let k = 1; f < 10 && w < 2; k++) if ((l[k - 1] < v) === (l[k] > l[k - 1])) f++; else w++; return f === 10; }),
    butTheDearest: g => rate(() => { const { things, limit } = game('moving-day').deal(rnd, undefined, g), p = things.map(x => x.price); return load(sum(p) - Math.max(...p), limit) !== 'over'; }),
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
  const mine = priced(heated(.2, more, N)), halves = priced(heated(0, more, N));
  console.log(`\nBoiling Point, at least one prize/both: ${[.12, .2, .35].map(s => `spread ${s} ${(s === .2 ? mine : priced(heated(s, more, N))).map(v => pct(v).trim()).join('/')}`).join(' · ')}`);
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
  beside('Boiling Point: halving, at least one prize', halves[0], mine[0]); beside('Boiling Point: halving, both', halves[1], mine[1]);
  TRUCKS.forEach(([name], g) => beside(`Moving Day: all but the dearest in ${name}, safe`, t.butTheDearest(g), average.move[g][0]));
}
