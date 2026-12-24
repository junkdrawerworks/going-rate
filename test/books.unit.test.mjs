// The books (js/books.js) put together from several devices: nothing lost, nothing doubled, in whatever order they're synced.
import test from 'node:test';
import assert from 'node:assert/strict';
import { alone, canon, clean, empty, entry, filed, merge, old, other, latest, outgoing, receipt, tidy, together, totals } from '../js/books.js';
import { lineup, newShow } from '../js/show.js';
import { mulberry } from '../js/rng.js';

const DAY = '2026-12-24', won = (...items) => ({ won: true, items: items.map(([id, price]) => ({ item: { id }, price })), cash: 0 }), of = d => totals(d, DAY);
// What a device with this on it has, as Drive would hold it, and a sync: read, put together, written and brought back.
const file = d => outgoing(d, DAY), sync = (d, drive) => { const all = drive ? together(file(d), clean(JSON.parse(drive)), DAY) : file(d); return [merge(d, all, DAY), JSON.stringify(all)]; };
const seed = 'day 2026-12-24', put = (d, at, more = {}) => { d.on[more.seed || seed] = { ...newShow(seed, DAY), at, marks: Array(at).fill('🟩'), ...more }; return d; };
const settled = d => canon(outgoing(d, DAY));

test('a game by itself counts once, whichever device it was played on, however often they’re synced', () => {
  let a = empty(), b = empty(), drive; alone(a, 'a', receipt('gumdrop', won(['sofa', 1299.5], ['eggs', 2.29]))); alone(b, 'b', receipt('gumdrop', { won: false, cash: 225, score: 225 })); alone(b, 'b', receipt('high-water', { ...won(['sofa', 1310]), score: 9, low: true }));
  for (let i = 0; i < 3; i++) { [a, drive] = sync(a, drive); [b, drive] = sync(b, drive); }
  [a] = sync(a, drive); assert.equal(settled(a), settled(b)); const t = of(a); assert.deepEqual([t.haul, t.cash, t.garage, t.games.gumdrop.plays, t.games.gumdrop.wins, t.games['high-water'].best], [2836.79, 225, { eggs: 1, sofa: 2 }, 2, 1, 9]);
  // A device that had been out of touch with an old copy changes nothing.
  const was = structuredClone(a); alone(a, 'a', receipt('gumdrop', won(['tent', 180]))); assert.equal(settled(merge(a, was, DAY)), settled(a)); assert.equal(settled(merge(was, a, DAY)), settled(a));
});
test('a part of a show that’s been played on two devices is one part, with what was won on either', () => {
  const a = empty(), b = empty();
  filed(a, seed, 0, receipt('paddle-up', { ...won(['sofa', 1300], ['tent', 180]), score: 12, low: true })); filed(b, seed, 0, receipt('paddle-up', { ...won(['sofa', 1300], ['drums', 640]), score: 4, low: true }));
  filed(a, seed, 1, receipt('gumdrop', { won: false, cash: 100, score: 100 })); filed(b, seed, 1, receipt('gumdrop', { won: true, cash: 500, score: 500 }));
  const t = of(merge(a, b, DAY)); assert.deepEqual([t.garage, t.haul, t.cash], [{ drums: 1, sofa: 1, tent: 1 }, 2620, 500]);
  assert.deepEqual(t.games, { 'paddle-up': { plays: 1, wins: 1, best: 4, low: 1 }, gumdrop: { plays: 1, wins: 1, best: 500, low: 0 } });
});
test('a show goes on from the device that’s furthest along, and its closing takes it off all of them', () => {
  const [a, b, c] = [put(empty(), 2), put(empty(), 1, { when: 99 }), put(empty(), 2, { moves: [1, 0], when: 1 })];
  assert.equal(latest(merge(a, b, DAY), DAY).at, 2); assert.equal(latest(merge(b, a, DAY), DAY).at, 2); assert.deepEqual(latest(merge(a, c, DAY), DAY).moves, [1, 0]); assert.deepEqual(latest(merge(c, a, DAY), DAY).moves, [1, 0]);
  // The same number of moves: the later. One that had to be started again doesn't get the old moves back.
  assert.deepEqual(latest(merge(c, put(empty(), 2, { moves: [1, 3], when: 2 }), DAY), DAY).moves, [1, 3]); assert.equal(latest(merge(c, put(empty(), 2, { moves: null, redo: 1 }), DAY), DAY).moves, null);
  // Two other shows, one from each: both are kept, the last that was played is up, and one that's closed stays closed until it's opened anew.
  const x = put(empty(), 3, { seed: 7, today: '', when: 5 }), y = put(empty(), 1, { seed: 8, today: '', when: 6 }), both = merge(x, y, DAY); assert.equal(other(both).seed, 8);
  entry(both, 8).x = 1; delete both.on[8]; const after = merge(y, both, DAY); assert.deepEqual(Object.keys(after.on), ['7']); assert.equal(other(merge(after, put(empty(), 0, { seed: 8, today: '', n: 1, when: 7 }), DAY)).seed, 8);
});
test('which show was played last, and which copy of one is the later, gets through the file', () => {
  const at = Date.parse('2026-12-24T12:00'), prize = id => ({ prizes: [{ id, price: 9 }] });
  let a = put(put(empty(), 1, { seed: 7, today: '', when: at }), 1, { when: at, ...prize('tent') }), b = put(put(empty(), 1, { seed: 8, today: '', when: at + 6e4 }), 1, { when: at + 6e4, ...prize('eggs') }), drive;
  for (let i = 0; i < 2; i++) { [a, drive] = sync(a, drive); [b, drive] = sync(b, drive); }
  for (const d of [a, b]) { assert.equal(other(d).seed, 8); assert.equal(latest(d, DAY).prizes[0].id, 'eggs'); } assert.equal(settled(a), settled(b));
});
test('a part that’s being played is left alone here, and goes in the file as it was when it began', () => {
  const a = put(empty(), 1, { playing: 'me', moves: [4, 5, 37], from: 2, draft: [1] }), sent = file(a).on[seed]; assert.deepEqual([sent.moves, sent.draft, sent.playing], [[4, 5], null, '']);
  assert.deepEqual(outgoing(a, DAY, 'me').on[seed].moves, [4, 5, 37]); assert.equal(file(put(empty(), 1, { playing: 'me', moves: [], from: 0 })).on[seed].moves, null);
  const same = put(empty(), 1, { moves: [4, 5, 37], when: 1e9 }); assert.equal(merge(a, same, DAY).on[seed].playing, 'me'); assert.equal(merge(a, put(empty(), 2), DAY).on[seed].at, 2);
});
test('a show that’s passed round stays where it is', () => {
  const a = { ...empty(), round: newShow(3, '', 2) }; assert.ok(!('round' in file(a))); assert.ok(!('round' in together(file(a), file(empty()), DAY))); assert.equal(merge(a, file(empty()), DAY).round.players, 2); assert.equal(merge(empty(), a, DAY).round, null);
});
test('the streak goes by the shows’ own days, whichever device each was played on and whenever it was synced', () => {
  const done = (...days) => { const d = empty(); for (const x of days) entry(d, `day ${x}`).t = 100; return d; }, streak = (a, b, day = DAY) => { const t = totals(merge(a, b, day), day); return [t.streak, t.lastDay, t.shows]; };
  assert.deepEqual(streak(done('2026-12-22', '2026-12-24'), done('2026-12-23')), [3, DAY, 3]); assert.deepEqual(streak(done('2026-12-22', '2026-12-24'), done('2026-12-24')), [1, DAY, 2]);
  assert.deepEqual(streak(done('2026-12-30', '2026-12-31'), done('2027-01-01'), '2027-01-01'), [3, '2027-01-01', 3]); assert.deepEqual(streak(done('2027-03-13', '2027-03-15'), done('2027-03-14'), '2027-03-15'), [3, '2027-03-15', 3], 'the clocks change');
  // A clock that was years out counts for nothing until then, and doesn't take today's place.
  assert.deepEqual(streak(done('2031-01-01'), done('2026-12-23', DAY)), [2, DAY, 3]); const wild = put(empty(), 1, { seed: 'day 2031-01-01', today: '2031-01-01' }); assert.equal(latest(merge(wild, put(empty(), 1), DAY), DAY).today, DAY);
});
test('what was saved before there were books is all still there', () => {
  const was = { haul: 61240.5, cash: 3150, garage: { sofa: 1, kayak: 2 }, games: { 'high-water': { plays: 4, wins: 3, best: 9 } }, shows: 4, bestShow: 22310, streak: 3, lastDay: '2026-12-23', sent: [[5, 2]], today: newShow(seed, DAY), other: { ...newShow(7), at: 1, marks: ['🟩'] } };
  const d = old(structuredClone(was), 'a'), t = of(d); for (const k of ['haul', 'cash', 'garage', 'shows', 'bestShow', 'streak', 'lastDay']) assert.deepEqual(t[k], was[k], k); assert.equal(t.games['high-water'].plays, 4);
  assert.equal(latest(d, DAY).seed, seed); assert.equal(other(d).seed, 7); assert.equal(d.log[5].p.length, 2); entry(d, seed).t = 9; assert.deepEqual([of(d).streak, of(d).shows], [4, 5]); assert.equal(old({ other: newShow(3, '', 3) }, 'a').round.players, 3);
  const back = clean(JSON.parse(JSON.stringify(file(d)))); assert.equal(of(back).haul, was.haul);
});
test('a file that’s been spoiled loses what doesn’t belong, and one that isn’t ours or is from a later version isn’t taken', () => {
  for (const x of [null, [], 'no', {}, { app: 'something else' }]) assert.equal(clean(x), null); assert.deepEqual(clean({ app: 'going-rate', v: 99, dev: {} }), { newer: true });
  const bad = JSON.parse('{"app":"going-rate","v":2,"dev":{"__proto__":{"haul":5},"a":{"haul":"lots","cash":-4,"garage":{"sofa":2,"<b>":1,"tent":"x"},"games":{"gumdrop":null}},"b":7},"log":{"day 2026-99-99":{},"nope":{},"7":{"p":[1,{"g":"gumdrop","w":true,"c":50,"p":{"sofa":[1,10],"tent":[]}}],"t":"x"}},"on":{"7":{"seed":7,"at":2,"marks":["<b>"]},"8":{"seed":9,"at":0},"day 2026-12-24":{"seed":"day 2026-12-24","at":1,"marks":["🟩"],"prizes":[{"id":"sofa","price":5},{"id":"<b>","price":5}],"beat":"x"}}}');
  const d = clean(bad); assert.equal({}.haul, undefined); assert.deepEqual(Object.keys(d.on), [seed]); assert.equal(d.on[seed].prizes.length, 1); assert.deepEqual(Object.keys(d.log), ['7']); assert.equal(totals(d, DAY).haul, 60); assert.equal(clean(JSON.parse(JSON.stringify(d))).app, 'going-rate');
});
// Devices that play at random, together and apart, and sync when they feel like it. `truth` is what a single list of everything that has
// ever been won would say.
test('a year of shows and games on four devices comes to exactly what was won', () => {
  for (let run = 0; run < 3; run++) {
    const rnd = mulberry(run + 1), n = k => Math.floor(rnd() * k), names = ['a', 'b', 'c', 'd'], ds = names.map(empty), truth = { games: 0, shows: new Set(), parts: new Map() }, IDS = ['sofa', 'tent', 'eggs', 'kayak', 'piano', 'drums']; let drive = null;
    const result = () => ({ won: rnd() < .5, cash: n(3) * 100, score: n(20), items: Array.from({ length: n(4) }, () => { const i = n(6); return { item: { id: IDS[i] }, price: 100 + i * 7.25 }; }) }), solo = { haul: 0, cash: 0, garage: {} };
    for (let i = 0; i < 1500; i++) {
      const k = n(4), what = rnd();
      if (what < .35) { const r = result(); alone(ds[k], names[k], receipt('gumdrop', r)); truth.games++; solo.haul += r.cash + r.items.reduce((a, x) => a + x.price, 0); solo.cash += r.cash; for (const x of r.items) solo.garage[x.item.id] = (solo.garage[x.item.id] || 0) + 1; }
      else if (what < .75) {
        // The next part of whatever show it's on, which another may be playing too.
        const t = Math.floor(i / 4), day = new Date(Date.UTC(2026, 0, 1 + Math.floor(t / 1.1))).toISOString().slice(0, 10), key = rnd() < .5 ? `day ${day}` : String(Math.floor(i / 30)), s = ds[k].on[key] ||= { ...newShow(DAYS(key), key.startsWith('day') ? day : ''), n: 0 }; if (s.over) continue;
        const r = result(), got = receipt(lineup(s.seed)[s.at].id, r), list = truth.parts.get(`${key}/${s.at}`) || []; list.push(got); truth.parts.set(`${key}/${s.at}`, list); filed(ds[k], key, s.at, got);
        s.at++; s.marks.push('🟩'); s.when = i; if (s.at === 5) { s.over = s.filed = true; s.total = 1000 + i; entry(ds[k], key).t = s.total; truth.shows.add(key); }
      } else if (what < .78) { const s = other(ds[k]); if (s) { entry(ds[k], s.seed).x = (s.n || 0) + 1; delete ds[k].on[s.seed]; } } else [ds[k], drive] = sync(ds[k], drive);
      if (i % 100 === 0) assert.ok(of(ds[k]).haul >= 0);
    }
    for (let i = 0; i < 2; i++) for (let k = 0; k < 4; k++) [ds[k], drive] = sync(ds[k], drive);
    for (const d of ds) assert.equal(settled(d), settled(ds[0])); // all four have the same
    const want = { haul: solo.haul, cash: solo.cash, garage: { ...solo.garage } };
    for (const list of truth.parts.values()) { const p = {}; for (const r of list) for (const [id, [m, sum]] of Object.entries(r.p)) p[id] = [Math.max(m, p[id]?.[0] || 0), Math.max(sum, p[id]?.[1] || 0)]; const c = Math.max(...list.map(r => r.c)); want.cash += c; want.haul += c; for (const [id, [m, sum]] of Object.entries(p)) { want.garage[id] = (want.garage[id] || 0) + m; want.haul += sum; } }
    const t = totals(ds[0], '2030-01-01'), plays = Object.values(t.games).reduce((a, g) => a + g.plays, 0);
    assert.ok(Math.abs(t.haul - want.haul) < .01, `${t.haul}, not ${want.haul}`); assert.equal(t.cash, want.cash); assert.deepEqual(Object.entries(t.garage).sort(), Object.entries(want.garage).sort()); assert.equal(plays, truth.games + truth.parts.size); assert.equal(t.shows, truth.shows.size); assert.ok([...truth.parts.values()].some(x => x.length > 1), 'nothing was ever played twice');
    // Put together in any order, and in any grouping, it's the same.
    const [a, b, c] = ds.map((d, k) => { d = structuredClone(d); alone(d, names[k], receipt('gumdrop', result())); return d; }); assert.equal(settled(merge(merge(a, b, DAY), c, DAY)), settled(merge(a, merge(c, b, DAY), DAY))); assert.equal(settled(merge(a, a, DAY)), settled(tidy(a, DAY)));
  }
});
const DAYS = key => (key.startsWith('day') ? key : +key);
test('the books stay small: a year of a show a day, and a few games beside', () => {
  const d = empty(), r = { ...won(['cast-iron', 38], ['pressure-washer', 189]), cash: 100, score: 12 };
  for (let i = 0; i < 365; i++) { const key = `day ${new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10)}`; for (let at = 0; at < 5; at++) filed(d, key, at, receipt('paper-or-plastic', r)); entry(d, key).t = 5200; for (let k = 0; k < 5; k++) alone(d, 'a', receipt('gumdrop', r)); }
  const size = JSON.stringify(d).length; assert.ok(size < 250000, `${size} bytes`); const t0 = performance.now(); totals(d, '2026-12-31'); assert.ok(performance.now() - t0 < 200); assert.equal(totals(d, '2026-12-31').streak, 365);
});
