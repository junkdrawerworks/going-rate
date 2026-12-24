// What this browser remembers: the garage (every prize ever won), the running total, each game's record, today's show.
const KEY = 'going-rate.v1';
const empty = () => ({ haul: 0, cash: 0, garage: {}, games: {}, shows: 0, bestShow: 0, today: null, streak: 0, lastDay: '' });
let data = empty();
try { data = { ...data, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* a fresh start */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* storage is full or off: play on */ } };

export const get = () => data;
export const update = fn => { fn(data); save(); };
export const worth = r => Math.round(((r.items || []).reduce((a, i) => a + i.price, 0) + (r.cash || 0)) * 100) / 100;

// A finished game, played by itself or in a show.
export function record(id, r) {
  update(d => {
    const g = d.games[id] ||= { plays: 0, wins: 0, best: null };
    g.plays++;
    if (r.won) g.wins++;
    if (r.score != null && (g.best == null || (r.low ? r.score < g.best : r.score > g.best))) g.best = r.score;
    d.haul = Math.round((d.haul + worth(r)) * 100) / 100;
    d.cash += r.cash || 0;
    for (const { item } of r.items || []) d.garage[item.id] = (d.garage[item.id] || 0) + 1;
  });
}
// The local day, as 2026-12-24. The day before it too, for the streak.
export const day = (back = 0) => { const t = new Date(); t.setDate(t.getDate() - back); return [t.getFullYear(), t.getMonth() + 1, t.getDate()].map(v => String(v).padStart(2, '0')).join('-'); };
