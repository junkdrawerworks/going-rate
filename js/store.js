// What this browser remembers: the garage (every prize ever won), the running total, each game's record, today's
// show and the other one, and which shows came by a link or went out by one (see had in show.js).
const KEY = 'going-rate.v1';
const empty = () => ({ haul: 0, cash: 0, garage: {}, games: {}, shows: 0, bestShow: 0, today: null, other: null, sent: [], streak: 0, lastDay: '' });
// Another tab may have saved since this one last looked, so it's read again every time. `seen` is what `data` was read
// from. When a save doesn't take (storage is full or off), what's in memory is ahead of it, and that's what counts.
let data = empty(), seen = null, ahead = false;
function read() {
  if (ahead) return;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw && raw !== seen) { data = { ...empty(), ...JSON.parse(raw) }; seen = raw; }
  } catch { /* can't be read: play on with what's in memory */ }
}
function save() {
  const raw = JSON.stringify(data);
  try { localStorage.setItem(KEY, raw); seen = raw; ahead = false; } catch { ahead = true; }
}

// Whether anything is being kept, tried once at the start and then with every save.
read();
try { localStorage.setItem(`${KEY}.try`, ''); localStorage.removeItem(`${KEY}.try`); } catch { ahead = true; }
export const keeps = () => !ahead;

// Good for one look: ask again rather than hold on to it, and change it only in update(). That changes a copy of its own, so
// what a screen was drawn from can still be told from what there is now.
export const get = () => { read(); return data; };
export const update = fn => { seen = null; read(); seen = null; const out = fn(data); save(); return out; };
// Calls fn when another tab saves.
export const onChange = fn => addEventListener('storage', ev => { if (ev.key === KEY || ev.key === null) fn(); });
export const worth = r => Math.round(((r.items || []).reduce((a, i) => a + i.price, 0) + (r.cash || 0)) * 100) / 100;

// Whether somebody's asked to take their time, which stage.js goes by. It's kept beside the rest rather than with it, since it
// has nothing to do with what's been won, and it's read again every time, as another tab may have changed it.
const EASY = 'going-rate.easy'; let unkept = null; // what it was last set to, if that couldn't be saved
export const easy = () => { try { return unkept ?? localStorage.getItem(EASY) === 'on'; } catch { return false; } };
export const setEasy = v => { try { localStorage.setItem(EASY, v ? 'on' : 'off'); unkept = null; } catch { unkept = v; } };

// Adds a finished game to d: its record, the money and the prizes. Returns the ids of the ones the garage didn't have.
export function count(d, id, r) {
  const g = d.games[id] ||= { plays: 0, wins: 0, best: null };
  g.plays++;
  if (r.won) g.wins++;
  if (r.score != null && (g.best == null || (r.low ? r.score < g.best : r.score > g.best))) g.best = r.score;
  d.haul = Math.round((d.haul + worth(r)) * 100) / 100;
  d.cash += r.cash || 0;
  const first = [];
  for (const { item: { id } } of r.items || []) { if (!d.garage[id]) first.push(id); d.garage[id] = (d.garage[id] || 0) + 1; }
  return first;
}
// A finished game, played by itself. Returns what count does.
export const record = (id, r) => update(d => count(d, id, r));
// Days are written 2026-12-24, by the clock on the wall. Counting from one to another goes by noon, so the days the
// clocks change are days like any other.
const noon = day => new Date(`${day}T12:00`);
const written = t => [t.getFullYear(), t.getMonth() + 1, t.getDate()].map(v => String(v).padStart(2, '0')).join('-');
export const day = () => written(new Date());
export const dayAfter = (day, n = 1) => { const t = noon(day); t.setDate(t.getDate() + n); return written(t); };
export const dayBefore = day => dayAfter(day, -1);
export const daysTo = (from, to) => Math.round((noon(to) - noon(from)) / 864e5);
export const dayName = day => noon(day).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
