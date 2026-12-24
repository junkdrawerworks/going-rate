import test, { mock } from 'node:test';
import assert from 'node:assert/strict';

process.env.TZ = 'America/New_York'; // somewhere the clocks change

// Storage the way a browser has it. `full` refuses to save, `off` refuses everything.
const kept = new Map(), mood = { full: false, off: false };
globalThis.localStorage = {
  getItem: k => { if (mood.off) throw new Error('off'); return kept.get(k) ?? null; },
  setItem: (k, v) => { if (mood.off || mood.full) throw new Error('full'); kept.set(k, String(v)); },
  removeItem: k => { kept.delete(k); },
};
// Another tab: the same code with a memory of its own.
let tabs = 0;
const tab = () => import(`../js/store.js?tab=${++tabs}`);
const fresh = () => { kept.clear(); kept.set('going-rate.v1', '{}'); mood.full = mood.off = false; };
const won = (id, price) => ({ won: true, items: [{ item: { id }, price }], cash: 0 });

test('two tabs: what one wins, the other keeps', async () => {
  fresh();
  const a = await tab(), b = await tab();
  b.record('gumdrop', { won: false, cash: 225 }); a.record('gumdrop', { won: true, cash: 500, score: 500 }); b.record('high-water', won('sofa', 1300));
  for (const t of [a, b, await tab()]) { const d = t.get(); assert.equal(d.haul, 2025); assert.equal(d.cash, 725); assert.equal(d.games.gumdrop.plays, 2); assert.deepEqual(d.garage, { sofa: 1 }); }
});
test('taking your time is remembered, in every tab, and doesn’t need anything to be saved', async () => {
  fresh();
  const a = await tab(), b = await tab(); assert.equal(a.easy(), false);
  a.setEasy(true); for (const t of [a, b, await tab()]) assert.equal(t.easy(), true); assert.equal(kept.get('going-rate.v1'), '{}');
  mood.full = true; b.setEasy(false); assert.equal(b.easy(), false); assert.equal(a.easy(), true); mood.full = false; b.setEasy(false); assert.equal(a.easy(), false);
  mood.off = true; const c = await tab(); assert.equal(c.easy(), false); c.setEasy(true); assert.equal(c.easy(), true);
});
test('the record is the best there’s been, whichever way is best', async () => {
  fresh();
  const a = await tab(), best = id => a.get().games[id].best, plays = (id, low, ...scores) => scores.map(score => { a.record(id, { won: score != null, score, low }); return best(id); });
  assert.deepEqual(plays('high-water', true, null, 9, 14, 5, 5, null, 0, 3), [null, 9, 9, 5, 5, 5, 0, 0]);
  assert.deepEqual(plays('gumdrop', undefined, null, 500, 900, 300, null, 1150), [null, 500, 900, 900, 900, 1150]);
});
test('storage that’s full or off: play on, and lose nothing already won', async () => {
  fresh();
  const a = await tab(); a.record('gumdrop', { won: false, cash: 100 });
  mood.full = true; a.record('gumdrop', { won: false, cash: 100 }); a.record('gumdrop', { won: false, cash: 100 });
  assert.equal(a.get().haul, 300);
  mood.off = true; a.record('gumdrop', { won: false, cash: 100 }); assert.equal(a.get().haul, 400);
  mood.full = mood.off = false; a.record('gumdrop', { won: false, cash: 100 });
  assert.equal((await tab()).get().haul, 500);
});
test('what a screen was drawn from stays as it was', async () => {
  fresh();
  const a = await tab(); a.record('gumdrop', { won: false, cash: 100 }); const drawn = a.get(); a.record('gumdrop', { won: false, cash: 100 });
  assert.equal(drawn.haul, 100); assert.equal(a.get().haul, 200);
});
test('saved data that can’t be read is a fresh start', async () => { fresh(); kept.set('going-rate.v1', '{"haul": 12'); assert.equal((await tab()).get().haul, 0); });

test('what’s new to the garage is said once, the first time it’s won', async () => {
  fresh();
  const a = await tab(), b = await tab(), bag = { won: true, items: ['bread', 'milk', 'bread'].map(id => ({ item: { id }, price: 3 })), cash: 500 };
  assert.deepEqual(a.record('paper-or-plastic', bag), ['bread', 'milk']); assert.deepEqual(b.record('paper-or-plastic', bag), [], 'another tab knows');
  assert.deepEqual(a.record('gumdrop', { won: true, cash: 500 }), []); assert.deepEqual(b.record('high-water', won('sofa', 1300)), ['sofa']);
  assert.deepEqual(a.get().garage, { bread: 4, milk: 2, sofa: 1 });
});

// ---- today's show, by the calendar
const show = async () => import('../js/show.js');
mock.timers.enable({ apis: ['Date'] });
const at = when => mock.timers.setTime(new Date(when).getTime());
const kept1 = () => JSON.parse(kept.get('going-rate.v1'));
// Plays what's left of today's show, with the last part finished at `end`.
async function play(start, end = start) {
  at(start);
  const { current, begin, settle } = await show();
  let s = current('today');
  while (!s.over) { const go = begin(s, `go ${s.at}`); if (s.at === 4) at(end); s = settle(go, { won: true, items: [{ item: { id: 'sofa' }, price: 10 }], mark: '🟩', grade: 2 }); }
  return kept1();
}
const streaks = async (...shows) => { fresh(); const out = []; for (const [a, b] of shows) { const d = await play(a, b); out.push(d.streak); assert.equal(d.shows, out.length); } return [out, kept1().lastDay]; };

test('a show keeps which of its prizes were new, one mark for each', async () => {
  fresh();
  await play('2026-12-22T20:00'); assert.deepEqual(kept1().today.prizes.map(x => !!x.first), [true, false, false, false, false]);
  await play('2026-12-23T20:00'); assert.deepEqual(kept1().today.prizes.map(x => !!x.first), [false, false, false, false, false]);
});
test('a show that’s passed round leaves the garage and the records alone, even once it has made way for another', async () => {
  fresh(); at('2026-12-22T20:00');
  const { newShow, begin, settle, clear } = await show(), won = { won: true, items: [{ item: { id: 'sofa' }, price: 1300 }], cash: 500, mark: '🟩' }; (await tab()).record('gumdrop', { won: false, cash: 100 });
  const { other: _, ...before } = kept1(); let s = newShow(5, '', 2);
  while (!s.over) s = settle(begin(s, `go ${s.at}`), won);
  assert.deepEqual([s.at, s.total, s.prizes, s.marks.join('')], [6, 0, [], '🟩'.repeat(6)]);
  clear(); const go = begin(newShow(6, '', 2), 'left'); clear(); assert.equal(settle(go, won), null);
  const { other, ...after } = kept1(); assert.equal(other, null); assert.deepEqual(after, before);
});
test('days: the one before, and how far', async () => {
  const { dayBefore, dayAfter, daysTo, day } = await tab();
  assert.deepEqual(['2026-12-23', '2027-01-01', '2027-03-01', '2028-03-01', '2027-03-15', '2027-03-14', '2026-11-02', '2026-11-01'].map(dayBefore), ['2026-12-22', '2026-12-31', '2027-02-28', '2028-02-29', '2027-03-14', '2027-03-13', '2026-11-01', '2026-10-31']);
  assert.equal(dayAfter('2026-12-31'), '2027-01-01'); assert.equal(daysTo('2027-03-13', '2027-03-15'), 2); assert.equal(daysTo('2026-11-02', '2026-10-31'), -2);
  at('2027-03-14T00:30'); assert.equal(day(), '2027-03-14');
});
test('the streak goes by the day the show was for', async () => {
  assert.deepEqual(await streaks(['2026-12-22T20:00'], ['2026-12-23T20:00'], ['2026-12-24T09:00']), [[1, 2, 3], '2026-12-24']);
  assert.deepEqual(await streaks(['2026-12-22T20:00'], ['2026-12-23T23:50', '2026-12-24T00:05'], ['2026-12-24T09:00']), [[1, 2, 3], '2026-12-24'], 'finished after midnight');
  assert.deepEqual(await streaks(['2026-12-21T20:00'], ['2026-12-23T20:00']), [[1, 1], '2026-12-23'], 'a missed day');
  assert.deepEqual(await streaks(['2026-12-31T20:00'], ['2027-01-01T20:00']), [[1, 2], '2027-01-01'], 'the end of a month');
  assert.deepEqual(await streaks(['2027-03-13T23:59'], ['2027-03-14T00:01'], ['2027-03-15T23:30']), [[1, 2, 3], '2027-03-15'], 'the clocks go forward');
  assert.deepEqual(await streaks(['2026-10-31T00:10'], ['2026-11-01T23:50'], ['2026-11-02T00:10']), [[1, 2, 3], '2026-11-02'], 'the clocks go back');
});
test('a clock put back: a day that’s been played isn’t offered again, and the streak stands', async () => {
  await streaks(['2026-12-22T20:00'], ['2026-12-23T20:00'], ['2026-12-24T09:00']);
  const { current } = await show(), before = kept.get('going-rate.v1');
  at('2026-12-23T18:00'); assert.equal(current('today').over, true); assert.equal((await play('2026-12-23T18:00')).streak, 3);
  assert.equal(kept.get('going-rate.v1'), before);
  assert.equal((await play('2026-12-25T18:00')).streak, 4);
  // A clock that was years out, and has been put right: the show goes on.
  await streaks(['2031-01-01T20:00']); const d = await play('2026-12-24T20:00'); assert.equal(d.shows, 2); assert.equal(d.lastDay, '2026-12-24');
});
