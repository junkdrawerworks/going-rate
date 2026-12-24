import test from 'node:test';
import assert from 'node:assert/strict';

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
const fresh = () => { kept.clear(); mood.full = mood.off = false; };
const won = (id, price) => ({ won: true, items: [{ item: { id }, price }], cash: 0 });

test('two tabs: what one wins, the other keeps', async () => {
  fresh();
  const a = await tab(), b = await tab();
  b.record('gumdrop', { won: false, cash: 225 }); a.record('gumdrop', { won: true, cash: 500, score: 500 }); b.record('high-water', won('sofa', 1300));
  for (const t of [a, b, await tab()]) { const d = t.get(); assert.equal(d.haul, 2025); assert.equal(d.cash, 725); assert.equal(d.games.gumdrop.plays, 2); assert.deepEqual(d.garage, { sofa: 1 }); }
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
test('saved data that can’t be read is a fresh start', async () => { fresh(); kept.set('going-rate.v1', '{"haul": 12'); assert.equal((await tab()).get().haul, 0); });
