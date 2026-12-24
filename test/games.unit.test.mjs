import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ITEMS, about, byId, draw, tagged, priceOf } from '../js/items.js';
import { mulberry, hashSeed, exp, ln, cosine } from '../js/rng.js';
import { GAMES, MIDDLE, from, game } from '../js/games/index.js';
import { hammer, nerve, rivals, opening, pace, climb, CLOSE, BONUS } from '../js/games/paddle-up.js';
import { pairs, dearer, drop, ball, going, landed, aimed, CUPS, WIN, BALLS } from '../js/games/gumdrop.js';
import { rise, DEEP, PUMPED, PRIZE as DRY } from '../js/games/high-water.js';
import { heat, narrowed, LEAST, MOST, COLD, BOIL } from '../js/games/boiling-point.js';
import { where, WIDE, STOPS, PRIZE } from '../js/games/paper-or-plastic.js';
import { layout, swing } from '../js/games/measure-up.js';
import { placed, flock } from '../js/games/pecking-order.js';
import { extension, hits, caller, angle, turn, clicks, CALLS, FIRST } from '../js/games/wrong-number.js';
import { ride, TOP, WRONG, FARE } from '../js/games/going-up.js';
import { flow, pumped, drip, grade, FULL, NEAR, PAYS } from '../js/games/fill-er-up.js';
import { limitFor, load, best, FULL as PACKED } from '../js/games/moving-day.js';
import { lineup, newShow, advance, prices, compared, shareText, goes, part, points, standings } from '../js/show.js';
import { Stage, aloud, money } from '../js/stage.js';
import { dayAfter } from '../js/store.js';
import { link, opened, print, same, sendText } from '../js/send.js';
import { regulars, totals, REGULARS } from '../js/regulars.js';
import { players, tricks, heated, priced } from './players.mjs';

const seeds = (n, f) => { for (let i = 0; i < n; i++) f(mulberry(i * 7919 + 1), i); };

test('every prize has its own id, a name, a line, a price in its tier and a picture', () => {
  assert.equal(new Set(ITEMS.map(i => i.id)).size, ITEMS.length);
  const range = { shelf: [1, 15], handy: [15, 65], good: [80, 999], grand: [1000, 50000] };
  for (const i of ITEMS) {
    assert.ok(i.name && i.blurb && i.art.startsWith('<'), i.id);
    seeds(60, rnd => { const v = priceOf(i, rnd); assert.ok(v >= range[i.tier][0] * .85 && v <= range[i.tier][1] * 1.1, `${i.id} ${v}`); });
  }
});
test('prices suit the pads: two digits for High Water, 80 to 999 for Boiling Point', () => {
  for (const i of ITEMS) seeds(200, rnd => {
    const v = priceOf(i, rnd);
    if (i.tier === 'handy') assert.ok(Number.isInteger(v) && v >= 12 && v <= 65, `${i.id} ${v}`);
    if (i.tier === 'good' && i.id !== 'washer') assert.ok(Number.isInteger(v) && v >= 80 && v <= 999, `${i.id} ${v}`);
    if (i.tier === 'shelf') assert.match(v.toFixed(2), /9$/);
  });
});
test('the garage’s labels go down along the shelves, and are near the usual price', () => {
  const shelf = [...ITEMS].sort((a, b) => b.base - a.base);
  shelf.forEach((x, i) => { assert.ok(!i || about(x) <= about(shelf[i - 1]), `${x.id} at ${about(x)}`); assert.ok(Math.abs(about(x) / x.base - 1) < .03, x.id); });
  assert.deepEqual(['car', 'pooltable', 'jigsaw', 'milk', 'tissue'].map(id => about(byId[id])), [25000, 3200, 18, 4.19, 12.49]);
});
test('a draw never repeats and keeps its gap', () => seeds(300, rnd => {
  const five = draw(rnd, 5, ['good'], { gap: 1.1 }).map(i => i.price).sort((a, b) => a - b);
  for (let i = 1; i < 5; i++) assert.ok(five[i] / five[i - 1] >= 1.1);
  assert.equal(new Set(draw(rnd, 8, ['shelf']).map(i => i.item.id)).size, 8);
}));
test('Paddle Up: the highest bid that is not over', () => {
  assert.equal(hammer([400, 450, 510, 390], 500), 1);
  assert.equal(hammer([500, 499, 2, 3], 500), 0);
  assert.equal(hammer([501, 600, 700, 800], 500), -1);
});
test('Paddle Up: the rivals go over nearly half the time, and don’t know much', () => {
  const bids = []; seeds(4000, rnd => bids.push(nerve(1000, rnd))); const share = (lo, hi) => bids.filter(b => b > lo && b <= hi).length / bids.length;
  assert.ok(Math.abs(share(1000, Infinity) - .46) < .03, `${share(1000, Infinity)}`); assert.ok(Math.abs(share(900, 1100) - .165) < .03, `within a tenth: ${share(900, 1100)}`);
});
test('Paddle Up: one more rival each lot, and an opening from a tenth to six tenths', () => {
  assert.deepEqual([0, 1, 2].map(rivals), [1, 2, 3]);
  const all = []; seeds(4000, rnd => all.push(opening(10000, rnd) / 10000)); assert.ok(Math.min(...all) >= .1 && Math.max(...all) <= .6);
  const share = (lo, hi) => all.filter(v => v >= lo && v < hi).length / all.length; for (const lo of [.1, .15, .2, .3]) assert.ok(Math.abs(share(lo, lo * 2) - .387) < .03, `${lo} to ${lo * 2}: ${share(lo, lo * 2)}`);
});
test('Paddle Up: the climb sets off at twice the pace, never jumps, and even the longest is over soon', () => {
  const steep = t => (climb(t + 1e-6) - climb(t)) / 1e-6; assert.equal(climb(0), 0); assert.ok(Math.abs(steep(0) - 2) < .001);
  for (let t = 0; t < 3; t += .01) assert.ok(climb(t + .01) - climb(t) < .0201 && steep(t) > .999 && steep(t + .01) <= steep(t) + 1e-6, `at ${t}`);
  // From a tenth of the price up to the price, at the slowest it goes.
  let t = 0; while (climb(t) < Math.log(10)) t += .001; assert.ok(t / pace(() => 0) < 13, `${t / pace(() => 0)} s`);
});
test('Paddle Up: neither copying the first rival out nor multiplying the opening beats knowing what things cost', () => {
  // The two together do take more than the fair player here, about 50%. But that player lets go at .95 of their guess, and at
  // .8 of it they'd take about 57%.
  const N = 30000, fair = players(.2, mulberry(7), N).paddle(), t = tricks(mulberry(8), N), copying = t.copying(.3), opening = Math.max(...[1.4, 1.5, 1.6, 1.7, 1.8, 2, 2.2, 2.5].map(t.opening));
  assert.ok(copying < fair + .005, `letting go just after the first paddle takes ${copying} of lots, and the fair player ${fair}`); assert.ok(opening < fair - .03, `a multiple of the opening takes ${opening}, and the fair player ${fair}`);
});
test('Gumdrop: no pair is a coin toss', () => seeds(3000, (rnd, i) => {
  const eight = pairs(rnd), p = eight.map(x => x.price); assert.equal(new Set(eight.map(x => x.item.id)).size, 8);
  for (let k = 0; k < 8; k += 2) assert.ok(Math.max(p[k], p[k + 1]) / Math.min(p[k], p[k + 1]) > 1.1, `seed ${i}: ${p[k]} and ${p[k + 1]}`);
}));
test('Gumdrop: every ball gets down to a cup, and soon', () => seeds(1500, (rnd, i) => {
  const { cup, secs } = drop(i / 1500 * 320, rnd); assert.ok(cup >= 0 && cup < CUPS.length && secs < 9, `dropped at ${i / 1500 * 320}: cup ${cup} after ${secs}s`);
}));
test('Gumdrop: a ball that does get caught slips free', () => {
  // The first board. Its end pegs stood closer to the walls than a ball is wide, and one ball in five stopped there.
  const old = Array.from({ length: 8 }, (_, row) => Array.from({ length: row % 2 ? 7 : 8 }, (_, i) => [(row % 2 ? 40 : 20) + i * 40, 70 + row * 33])).flat();
  seeds(1000, (rnd, i) => assert.ok(drop(i / 1000 * 320, rnd, old).cup >= 0, `dropped at ${i / 1000 * 320}`));
});
test('Gumdrop: a ball falls the same however fast the screen is drawn', () => seeds(200, (rnd, i) => {
  const x = i / 200 * 320, ends = [30, 60, 120].map(fps => { const b = ball(x, mulberry(i)); let t = 0; while (!going(b, 1 / fps)) t += 1 / fps; assert.ok(landed(b) && t < 9, `dropped at ${x}, at ${fps} a second: ${t}s`); return [b.x, b.y]; });
  assert.deepEqual(ends[0], ends[1]); assert.deepEqual(ends[1], ends[2]);
}));
// How many of n balls land in each cup, from each place on the left half of the board. (The right half is its mirror.)
const landing = (x, n) => { const cups = CUPS.map(() => 0); seeds(n, rnd => cups[drop(x, rnd).cup]++); return cups; };
test('Gumdrop: where it’s aimed matters', () => {
  // From near a wall it mostly stays on that side, and a cup that pays well is worth aiming at.
  const left = n => (n[0] + n[1] + n[2]) / 600, worth = n => n.reduce((a, v, i) => a + v * CUPS[i] / 600, 0), [wall, by, over] = [30, 45, 114].map(x => landing(x, 600));
  assert.ok(left(wall) > .8 && left(by) > .8, `${wall}, and ${by}`); assert.ok(worth(over) > worth(by) * 1.1, `$${worth(over)} over the $250 cup, and $${worth(by)} by the wall`);
});
// How often every ball at one spot wins, going by how it shares them out. A cup that pays is worth double after.
const wins = (cups, balls, cash = 0, pay = CUPS) => (cash >= WIN ? 1 : balls ? cups.reduce((a, p, i) => a + (p && p * wins(cups, balls - 1, cash + pay[i], pay.map((v, k) => (k === i ? v * 2 : v)))), 0) : 0);
test('Gumdrop: no spot to aim at is a sure thing', () => {
  // Not for the cup it lands in and, since a cup that pays is worth double after, not for winning with every ball at that spot.
  for (let x = aimed(0); x <= 162; x += 9) { const n = landing(x, 300).map(v => v / 300); assert.ok(Math.max(...n) < .6, `dropped at ${x}: ${n}`); const w = wins(n, BALLS); assert.ok(w < .95, `every ball at ${x} wins ${w}`); }
});
test('Gumdrop: leaving the aim as far over as it goes is no trick', () => {
  const w = wins(landing(aimed(0), 2000).map(v => v / 2000), BALLS); assert.ok(w < .89, `every ball there wins ${w}`);
});
test('Boiling Point: a miss is hotter the further off, and says no more than that', () => {
  assert.deepEqual([1, 25, 26, 100, 101, 919].map(off => heat(off).add), [10, 10, 30, 30, 40, 40]);
  assert.deepEqual([narrowed([80, 999], 300, 350), narrowed([80, 999], 300, 310), narrowed([80, 999], 300, 150), narrowed([80, 999], 90, 85), narrowed([326, 400], 380, 350)], [[326, 400], [301, 325], [80, 199], [80, 89], [326, 354]]);
  seeds(400, rnd => { const price = 80 + Math.floor(rnd() * 920); let left = [80, 999]; for (let n = 0; n < 40 && left[0] < left[1]; n++) { const v = 80 + Math.floor(rnd() * 920); if (v === price) break; left = narrowed(left, v, price); assert.ok(left[0] <= price && price <= left[1], `${price} isn't in ${left} after ${v}`); } });
});
test('Boiling Point: knowing prices gets both, and splitting the difference doesn’t', () => {
  const both = s => priced(heated(s, mulberry(11), 700))[1], [sharp, fair, poor, halving] = [.12, .2, .35, 0].map(both);
  assert.ok(Math.abs(fair - .73) < .06, `${fair}`); assert.ok(sharp > fair + .06 && poor < fair - .15, `${sharp}, ${fair}, ${poor}`); assert.ok(halving < .06, `${halving}`);
});
test('High Water: an inch a dollar, and the pump within one', () => { assert.equal(rise(4, 30, 36), 10); assert.equal(rise(4, 36, 30), 10); assert.equal(rise(4, 30, 31), 1); assert.equal(rise(2, 30, 30), 0); });
test('Paper or Plastic: both ends of the sign count', () => { assert.deepEqual([29.99, 30, 32, 32.01].map(t => where(t, 30)), ['under', 'in', 'in', 'over']); });
test('Measure Up: the price can always be caught', () => seeds(500, rnd => {
  const { price } = draw(rnd, 1, ['grand'])[0], { lo, hi, jaw } = layout(price, rnd); assert.ok(jaw / price > .09 && jaw / price < .26 && jaw < (hi - lo) / 2, `the jaws are ${jaw} of ${hi - lo}, for ${price}`);
  assert.ok(price > lo + 1 && price < hi - 1 && jaw > 0, `${price} in ${lo}-${hi}`);
  assert.equal(swing(0), 0); assert.equal(swing(1), 1); assert.equal(swing(1.75), .25);
}));
test('Measure Up: neither the tape nor the jaws give the price away', () => {
  const N = 8000, fair = players(.2, mulberry(7), N).tape(), t = tricks(mulberry(8), N), best = (by, ks) => Math.max(...ks.map(k => t.tape((lo, hi, jaw) => by(lo, hi, jaw) * k)));
  const tape = best((lo, hi) => hi - lo, [.5, .6, .7, .75, .8, .9, 1]), jaws = best((lo, hi, jaw) => jaw, [4, 5, 5.5, 6, 7, 8]), middle = best((lo, hi) => (lo + hi) / 2, [1]);
  for (const [what, got] of Object.entries({ tape, jaws, middle })) assert.ok(got < fair - .05, `going by the ${what} wins ${got}, and the fair player ${fair}`);
});
test('Pecking Order', () => { assert.deepEqual(placed([2, 0, 1], [20, 30, 10]), [true, true, true]); assert.deepEqual(placed([0, 2, 1], [20, 30, 10]), [false, false, true]); seeds(1000, (rnd, i) => { const five = flock(rnd).map(x => x.price).sort((a, b) => a - b); assert.equal(five.length, 5); for (let k = 1; k < 5; k++) assert.ok(five[k] / five[k - 1] >= 1.1, `seed ${i}: ${five[k - 1]} and ${five[k]}`); }); });
test('Wrong Number: four different digits, no zero', () => {
  for (const i of ITEMS.filter(x => x.base >= 1100 && x.base < 9000)) seeds(100, rnd => { const v = extension(i.base, rnd); assert.match(String(v), /^[1-9]{4}$/); assert.equal(new Set(String(v)).size, 4); assert.ok(v / i.base > .84 && v / i.base < 1.16, `${i.id} ${v}`); });
  assert.deepEqual(hits([1, 9, 4, 8], 1849), [true, false, true, false]);
});
test('Wrong Number: the dial is a real one', () => {
  const ten = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0], at = d => (angle(d) + 360) % 360;
  assert.deepEqual([1, 4, 7, 0].map(at), [60, 330, 240, 150]); // upper right, and counterclockwise from there
  ten.forEach((d, i) => {
    if (i) assert.ok(turn(d) > turn(ten[i - 1]), `${d} turns no further than ${ten[i - 1]}`);
    let heard = 0, n = 0; for (let v = turn(d); v > -1; v--) { const k = clicks(d, Math.max(0, v)); if (k > heard) n++; assert.ok(k - heard <= 1); heard = k; }
    assert.equal(n, i + 1); assert.equal(heard, i + 1); assert.equal(at(d) + turn(d) - 360 * Math.floor((at(d) + turn(d)) / 360), 120);
  });
});
test('Going Up: enough floors, nothing twice, never a coin toss', () => seeds(200, rnd => {
  const l = ride(rnd); assert.ok(l.length >= TOP + WRONG); assert.equal(new Set(l.map(i => i.item.id)).size, l.length);
  for (let i = 1; i < l.length; i++) assert.ok(Math.max(l[i].price, l[i - 1].price) / Math.min(l[i].price, l[i - 1].price) > 1.1);
}));
test('Fill ’Er Up: it opens up, and the drip is small', () => { assert.ok(flow(0) === 1 && flow(1) < flow(2) && flow(9) === 8); seeds(100, rnd => { const d = drip(3, rnd); assert.ok(d > 0 && d < .5); }); assert.deepEqual([-.01, 0, .1, .11, 1, 1.01].map(grade), [0, 3, 3, 2, 2, 1]); });
test('Fill ’Er Up: what’s been pumped is the flow, added up', () => { for (const end of [.5, 2.5, 6]) { let v = 0; for (let t = .0005; t < end; t += .001) v += flow(t) * .001; assert.ok(Math.abs(pumped(end) - v) < .005, `${end}: ${v}`); } });
test('Moving Day: something always fits, and the edges are right', () => {
  seeds(500, rnd => { const p = draw(rnd, 6, ['good', 'grand']).map(i => i.price); for (const s of [.35, .5, .65, .8]) assert.ok(limitFor(p, s) >= Math.min(...p)); });
  assert.deepEqual([1000, 1001, 900, 899].map(t => load(t, 1000)), ['full', 'over', 'full', 'fine']);
});
test('Moving Day: the most that fits', () => {
  assert.equal(best([500, 400, 300], 750), 700); assert.equal(best([500, 400, 300], 900), 900); assert.equal(best([500, 400, 300], 299), 0); assert.equal(best([500, 400, 300], 5000), 1200);
});
test('small change is said in cents', () => assert.deepEqual([.19, .01, 0, .995, 1, 1.3, 15.840000000000002, 32].map(aloud), ['19 cents', '1 cent', '0 cents', '$1', '$1', '$1.30', '$15.84', '$32']));
test('a line with understudies isn’t said the same way twice running, and the show’s dice don’t pick it', () => {
  const s = { rnd() { throw new Error('the show’s dice'); } }, say = ways => Stage.prototype.one.call(s, ways), ways = ['one', 'two', 'three'], heard = Array.from({ length: 300 }, () => say(ways));
  heard.forEach((w, i) => assert.ok(ways.includes(w) && w !== heard[i - 1], `${w} after ${heard[i - 1]}`)); assert.equal(new Set(heard).size, 3);
  assert.deepEqual(new Set([say(['this', 'that']), say(['this', 'that'])]), new Set(['this', 'that']));
});
test('a show: same seed, same show; five parts; the pump picks the truck', () => {
  assert.deepEqual(lineup('day 2026-12-24'), lineup('day 2026-12-24'));
  const seen = new Set();
  for (let i = 0; i < 200; i++) { const l = lineup(i).map(x => x.id); assert.equal(l.length, 5); assert.equal(new Set(l).size, 5); assert.deepEqual([l[0], l[3], l[4]], ['paddle-up', 'fill-er-up', 'moving-day']); seen.add(l[1]); }
  assert.equal(seen.size, MIDDLE.length);
  const s = newShow('x', '2026-12-24');
  const it = { item: byId.sofa, price: 1300 };
  advance(s, { mark: '🟩', items: [it] }, 1300); advance(s, null, 0); advance(s, { mark: '🟥' }, 0); advance(s, { mark: '🟩', grade: 3, cash: 1000 }, 1000);
  assert.equal(s.grade, 3); assert.equal(s.over, false);
  advance(s, { mark: '🟨' }, 0);
  assert.ok(s.over); assert.equal(s.total, 2300);
  assert.equal(shareText(s), 'Going Rate, December 24\n🟩⬛🟥🟩🟨 $2,300 won\nhttps://going-rate.junkdrawer.works/');
  assert.equal(shareText({ ...s, regulars: [9000, 2299, 0] }), 'Going Rate, December 24\n🟩⬛🟥🟩🟨 $2,300 won\nBeat 2 of 3 regulars\nhttps://going-rate.junkdrawer.works/');
});
test('today’s show takes turns through the eight middle games', () => {
  const on = Array.from({ length: 4000 }, (_, i) => lineup(`day ${dayAfter('2025-12-31', i)}`).slice(1, 3).map(x => x.id)), last = {}, away = [];
  on.forEach((two, i) => { assert.equal(new Set(two).size, 2); for (const id of two) { if (id in last) away.push(i - last[id] - 1); last[id] = i; } });
  assert.equal(Math.min(...away), 1); assert.equal(Math.max(...away), 6); // days off between one turn and the next: never none
  // Each comes up once in the same four days, all the way along, and not in the same order every time.
  const from = [0, 1, 2, 3].filter(k => { for (let i = k; i + 4 <= on.length; i += 4) if (new Set(on.slice(i, i + 4).flat()).size < 8) return false; return true; }); assert.equal(from.length, 1);
  assert.ok(new Set(on.map(two => [...two].sort().join())).size > 25, 'the same pairs keep coming up');
  // Another show still picks freely: the odds of a game that was in the last one are what they'd be by chance, 13 in 28.
  const other = Array.from({ length: 4000 }, (_, i) => lineup(i).slice(1, 3).map(x => x.id)), again = other.filter((two, i) => i && two.some(id => other[i - 1].includes(id))).length / 4000; assert.ok(Math.abs(again - 13 / 28) < .04, `${again}`);
});
test('Going Up’s record goes on counting after the first time on the roof', () => {
  const says = (plays, wins, best) => game('going-up').record({ plays, wins, best });
  assert.deepEqual([says(1, 0, 4), says(1, 1, 10), says(5, 1, 10), says(33, 23, 10)], ['Best: floor 4', 'Reached the roof', 'The roof, 1 time of 5', 'The roof, 23 times of 33']);
});
test('every game says how to play and has a record line', () => { for (const g of GAMES) { assert.ok(g.rules.length === 3 && g.art && g.hue && g.line, g.id); for (const best of [null, 0, 3]) assert.ok(g.record({ plays: 1, wins: 0, best }), `${g.id} says nothing after a play`); } assert.ok(hashSeed('a') !== hashSeed('b') && tagged(ITEMS[0], mulberry(1)).price > 0); });

test('the amounts in the rules are the ones the games go by', () => {
  const words = { 2: 'two', 3: 'Three', 5: 'five', 7: 'Seven', 10: 'ten' }, says = (id, ...all) => { const text = game(id).rules.join(' '); for (const x of all) assert.ok(text.includes(x), `${id} doesn’t say "${x}"`); };
  says('paddle-up', `within ${CLOSE * 100}% of its price and there’s ${money(BONUS)} on top`);
  says('gumdrop', `start with ${words[BALLS]} gumballs`, 'costs more and it’s yours', `${money(WIN)} or more from the cups is a win`, 'worth double');
  says('high-water', 'comes up an inch', `sitting at ${DEEP}.`, 'within a dollar', `${PUMPED} inches back out`, `all three, with ${money(DRY)} on top`);
  says('boiling-point', `between ${money(LEAST)} and ${money(MOST)}`, `${heat(25).add}° if you were within $25`, `${heat(26).add}° if you were within $100`, `${heat(101).add}° if you weren’t`, `starts at ${COLD}° and whistles at ${BOIL}°`, 'takes both to win');
  says('paper-or-plastic', `${words[STOPS]} groceries`, `${money(WIDE)} apart`, `win ${money(PRIZE)}`);
  says('wrong-number', `${words[CALLS]} calls`, `on the first and there’s ${money(FIRST)} on top`);
  says('going-up', `every floor is ${money(FARE)}`, `${words[TOP]} floors up`, 'takes one wrong answer. The second'); assert.equal(WRONG, 2);
  says('fill-er-up', `Within ${aloud(FULL).replace(/\d+/, n => words[n])} fills the tank: ${money(PAYS[3])}`, `Within a dollar is ${money(PAYS[2])}`); assert.equal(NEAR, 1);
  says('moving-day', `at least ${PACKED * 100}% of the limit`);
  // And High Water's things cost what it says they do.
  const [lo, hi] = game('high-water').rules[0].match(/\$\d+/g).map(x => +x.slice(1)); for (const i of ITEMS.filter(x => x.tier === 'handy')) for (const end of [0, .999999]) { const v = priceOf(i, () => end); assert.ok(v >= lo && v <= hi, `${i.id} at ${v}`); }
});
test('the fair player wins about as often as the README says', () => {
  const p = players(.2, mulberry(5), 700), about = { water: .75, hens: .75, tape: .78, lift: .77, bag: .43, paddle: .45, phone: .83 };
  for (const [k, want] of Object.entries(about)) { const got = p[k](); assert.ok(Math.abs(got - want) < .06, `${k}: ${got.toFixed(2)}, not about ${want}`); }
});

// What a part of a show has on its shelves.
const dealt = ({ id, seed }, price) => game(id).deal(mulberry(seed), price).things;
test('every prize can be won somewhere, and the garage knows where', () => {
  // What each game gives away, going by what it deals. Going Up gives the dearest thing on the way, and Gumdrop the dearer of
  // each pair, not counting what turns out to be that in fewer than 1 game in 200.
  const gives = Object.fromEntries(GAMES.map(g => [g.id, new Set()])), dear = {};
  for (const g of GAMES) if (g.tiers.length) for (let seed = 0; seed < (g.id === 'going-up' ? 12000 : 900); seed++) {
    const items = dealt({ id: g.id, seed: seed * 7919 + 1 });
    if (g.id === 'gumdrop') for (let k = 0; k < 8; k += 2) { const { id } = dearer(items[k], items[k + 1]).item; dear[id] = (dear[id] || 0) + 1; if (dear[id] > 900 / 200) gives.gumdrop.add(id); }
    else if (g.id !== 'going-up') for (const x of items) gives[g.id].add(x.item.id);
    else for (const n of [TOP + 1, TOP + WRONG]) gives[g.id].add(items.slice(0, n).reduce((a, b) => (b.price > a.price ? b : a)).item.id);
  }
  for (const i of ITEMS) {
    const at = from(i).map(g => g.id); assert.ok(at.length, `${i.id} can't be won`);
    assert.deepEqual(at.filter(id => !gives[id].has(i.id)), [], `${i.id} never comes up there`);
    assert.deepEqual(GAMES.filter(g => g.id !== 'going-up' && gives[g.id].has(i.id)).map(g => g.id), at.filter(id => id !== 'going-up'), i.id);
  }
  assert.deepEqual(from(byId.eggs).map(g => g.name), ['Gumdrop', 'Paper or Plastic']);
});
test('a show has one price for each prize, from the first part to the last', () => {
  let again = 0; const seen = new Set();
  for (let i = 0; i < 500; i++) {
    const price = prices(`show ${i}`), told = {};
    for (const x of lineup(`show ${i}`)) {
      const items = dealt(x, price); seen.add(x.id); assert.ok(items.length || x.id === 'fill-er-up', x.id);
      for (const it of items) {
        assert.equal(it.price, price(it.item)); if (it.item.id in told) again++;
        assert.equal(told[it.item.id] ??= it.price, it.price, `show ${i}: ${it.item.id} is ${told[it.item.id]}, then ${it.price} in ${x.id}`);
        if (x.id === 'boiling-point') assert.ok(it.price >= 80 && it.price <= 999); if (x.id === 'high-water') assert.ok(it.price >= 12 && it.price <= 65);
        if (x.id === 'wrong-number') assert.match(String(it.price), /^[1-9]{4}$/);
      }
      if (x.id === 'gumdrop') for (let k = 0; k < 8; k += 2) assert.ok(Math.max(items[k].price, items[k + 1].price) / Math.min(items[k].price, items[k + 1].price) > 1.1);
      if (x.id === 'moving-day') { const g = items.filter(v => v.item.tier === 'grand').map(v => v.price).sort((a, b) => a - b); assert.ok(g[1] / g[0] >= 1.1 && g[2] / g[1] >= 1.1); }
    }
  }
  assert.equal(seen.size, GAMES.length); assert.ok(again > 300, `${again} prizes came up twice`);
  // And a price moves from one show to the next.
  assert.notEqual(prices('a')(byId.sofa), prices('b')(byId.sofa));
});

test('passing the phone: the same game all round, prizes of your own, and one price for each', () => {
  const seen = { 2: new Set(), 3: new Set(), 4: new Set() }; let again = 0, things = 0;
  for (const n of [2, 3, 4]) for (let i = 0; i < 400; i++) {
    const all = goes(i, n), told = {}, before = new Set(); assert.equal(all.length, 3 * n); assert.equal(new Set(all.map(x => x.id)).size, 3);
    for (let round = 0; round < 3; round++) {
      const mine = all.slice(round * n, round * n + n), got = mine.flatMap(x => dealt(x, x.price)); seen[n].add(mine[0].id);
      assert.deepEqual(mine.map(x => [x.id, x.round, x.who]), mine.map((x, who) => [mine[0].id, round, who]));
      assert.equal(new Set(got.map(it => it.item.id)).size, got.length, `show ${i} for ${n}: two of them were dealt the same thing at ${mine[0].id}`);
      for (const it of got) { assert.equal(told[it.item.id] ??= it.price, it.price, `show ${i}: ${it.item.id} has two prices`); things++; if (before.has(it.item.id)) again++; }
      for (const it of got) before.add(it.item.id);
      // Nobody's hens are nearer in price than they'd be by themselves.
      if (mine[0].id === 'pecking-order') for (const x of mine) { const v = dealt(x, x.price).map(it => it.price).sort((a, b) => a - b); assert.ok(v.every((p, k) => !k || p / v[k - 1] >= 1.1), `show ${i} for ${n}: ${v}`); }
    }
  }
  // There are groceries enough for two at Gumdrop and three at the checkout. Everything else is for up to four.
  assert.deepEqual(['gumdrop', 'paper-or-plastic'].map(id => [2, 3, 4].filter(n => seen[n].has(id))), [[2], [2, 3]]); assert.deepEqual([2, 3, 4].map(n => seen[n].size), [8, 7, 6]);
  assert.ok(again < things * .15, `${again} of ${things} had been up in another round`);
  assert.deepEqual(goes(7, 3).map(x => x.seed), (goes(8, 3), goes(7, 3)).map(x => x.seed));
});
test('passing the phone: two points for green, one for yellow, and best first', () => {
  const s = newShow(5, '', 3); assert.deepEqual([s.players, newShow(5).players], [3, undefined]);
  for (const mark of ['🟥', '🟨', '🟩', '🟨', '🟩', '⬛', '🟥', '🟩', '🟨']) { assert.equal(s.over, false); assert.equal(part(s).who, s.at % 3); advance(s, { mark, items: [] }, 0); }
  assert.ok(s.over); assert.deepEqual(standings(s), [{ who: 1, marks: ['🟨', '🟩', '🟩'], points: 5 }, { who: 2, marks: ['🟩', '⬛', '🟨'], points: 3 }, { who: 0, marks: ['🟥', '🟨', '🟥'], points: 1 }]);
  assert.deepEqual(['🟩', '🟨', '🟥', '⬛'].map(points), [2, 1, 0, 0]);
});

// ---- the regulars
const DAYS = Array.from({ length: 1000 }, (_, i) => `day ${dayAfter('2026-12-23', i)}`), days = DAYS.map(regulars);
test('the regulars: sharp, fair and years since they’ve been to a shop, and none of them a sure thing', () => {
  assert.deepEqual(REGULARS.map(x => x.name), ['Marge', 'Walt', 'Gus']);
  const beats = (a, b) => days.filter(d => d[a].total > d[b].total).length / days.length, [mw, wg, mg] = [beats(0, 1), beats(1, 2), beats(0, 2)];
  assert.ok(mw > .57 && mw < .75 && wg > .55 && wg < .75 && mg > .68 && mg < .85, `Marge over Walt ${mw}, Walt over Gus ${wg}, Marge over Gus ${mg}`);
  for (const d of days) for (const x of d) { assert.deepEqual(x.parts.map(p => p.id), lineup(DAYS[days.indexOf(d)]).map(p => p.id)); assert.ok(x.total >= 0 && x.parts.every(p => p.moves.length && WENT.includes(p.mark))); }
});
const WENT = ['🟩', '🟨', '🟥'];
test('the regulars’ totals come to the same a part at a time', async () => assert.deepEqual(await Promise.all(DAYS.slice(0, 5).map(totals)), days.slice(0, 5).map(d => d.map(x => x.total))));
test('how you did against them goes by the dollars on the card, and a tie’s nobody’s', () => {
  const says = (total, ...regulars) => { const { told, shared } = compared({ total, regulars }); return [told, shared]; };
  assert.deepEqual(says(100, 1, 2, 3), ['You beat all 3 regulars', 'Beat all 3 regulars']); assert.deepEqual(says(100, 1, 200, 3), ['You beat 2 of the 3 regulars', 'Beat 2 of 3 regulars']); assert.deepEqual(says(100, 300, 200, 3), ['You beat 1 of the 3 regulars', 'Beat 1 of 3 regulars']);
  assert.deepEqual(says(0, 1, 2, 3), ['All 3 regulars beat you', 'Beaten by all 3 regulars']); assert.deepEqual(says(100.4, 100.1, 200, 300), ['You beat none of the 3 regulars', 'Beat none of 3 regulars']); assert.deepEqual(says(100.1, 100.4, 5, 5), ['You beat 2 of the 3 regulars', 'Beat 2 of 3 regulars']);
});
test('a show and its regulars come out the same in every browser: none of it goes by what a browser may round its own way', async () => {
  const loose = ['exp', 'expm1', 'log', 'log2', 'log10', 'log1p', 'pow', 'sin', 'cos', 'tan', 'atan', 'atan2', 'hypot', 'cbrt', 'sinh', 'cosh', 'tanh'], was = Object.fromEntries(loose.map(k => [k, Math[k]]));
  try { for (const k of loose) Math[k] = () => { throw new Error(`it used Math.${k}`); }; assert.deepEqual(DAYS.slice(0, 200).map(regulars), days.slice(0, 200)); } finally { Object.assign(Math, was); }
  // ** is the same thing by another name, and there's no catching that as it runs.
  for (const f of ['rng', 'items', 'show', 'regulars', ...GAMES.map(g => `games/${g.id}`)]) assert.doesNotMatch((await readFile(new URL(`../js/${f}.js`, import.meta.url), 'utf8')).replace(/^ *\/\/.*|2 \*\* 32/gm, ''), /\*\*/, `js/${f}.js has a ** in it`);
});
test('the sums that are the same everywhere are the right ones', () => {
  const near = (a, b, what) => assert.ok(Math.abs(a - b) <= 4e-15 * Math.max(1, Math.abs(b)), `${what}: ${a}, not ${b}`);
  for (let x = -20; x <= 20; x += .037) near(exp(x), Math.exp(x), `exp ${x}`); for (let x = 1e-10; x < 1e6; x *= 1.07) near(ln(x), Math.log(x), `ln ${x}`); for (let t = 0; t < 1; t += .0013) near(cosine(t), Math.cos(2 * Math.PI * t), `cosine ${t}`);
});

// ---- a show that's sent
test('a link says which show it was and what there is to beat, and one with a piece missing says nothing', () => {
  // Links people have been sent look like this. They have to go on opening.
  assert.deepEqual(opened('show-1xk9f2a-14310-0q3v81z'), { seed: parseInt('1xk9f2a', 36), beat: 14310, print: '0q3v81z' });
  for (const seed of [0, 7, 4294967295, 2863311530]) { const s = { ...newShow(seed), total: 14309.6, print: print(seed) }, to = link(s); assert.match(to, /^https:\/\/going-rate\.junkdrawer\.works\/#show-[0-9a-z-]+$/); for (const end of ['', '.', ')', '…']) assert.deepEqual(opened(to.split('#')[1] + end), { seed, beat: 14310, print: s.print }); assert.ok(same(s)); }
  for (const bad of ['show-', 'show-1xk9f2a', 'show-1xk9f2a-14310', 'show-1xk9f2a-14310-0q3v8', 'show-1xk9f2a--0q3v81z', 'show-zzzzzzz-5-0q3v81z', 'show-1xk9f2a-14310-0q3v81z-more', 'show-1xk9f2a-1e9-0q3v81z', 'show-%3Cb%3E-1-0q3v81z']) assert.equal(opened(bad), null, bad);
  assert.equal(sendText({ ...newShow(7), marks: ['🟩', '🟨', '🟥', '🟩', '🟩'], total: 14309.6, print: '0q3v81z' }), 'Going Rate\n🟩🟨🟥🟩🟩 $14,310 won\nSame games, same prizes, same prices. Your turn:\nhttps://going-rate.junkdrawer.works/#show-7-14310-0q3v81z');
});
test('a new version that changes a price in a show closes it, and one that only changes a drawing or a name doesn’t', async () => {
  const again = async () => (await import(`../js/send.js?${Math.random()}`)).print, seeds = [11, 12, 13], was = seeds.map(print), now = async () => { const p = await again(); return seeds.map(p); };
  assert.deepEqual(await now(), was); assert.equal(new Set(Array.from({ length: 200 }, (_, i) => print(i))).size, 200);
  const grand = game('paddle-up').deal(mulberry(lineup(11)[0].seed), prices(11)).things[0].item, { base, name, art } = grand;
  try {
    grand.name = 'Something else'; grand.art = ''; assert.deepEqual(await now(), was);
    grand.base = Math.round(base * 1.2); assert.notEqual((await now())[0], was[0]);
  } finally { Object.assign(grand, { base, name, art }); }
  assert.deepEqual(await now(), was);
});
