// What this browser remembers: the garage (every prize ever won), the running total, each game's record, today's show and the
// other one. It's kept as books (books.js), so what's on another device can be put with it (drive.js).
import { V, ahead, alone, canon, empty, entry, filed, latest, merge, old, other, outgoing, receipt, tidy, together, totals } from './books.js';

const KEY = 'going-rate.v1', ME = 'going-rate.device';
// Another tab may have saved since this one last looked, so it's read again every time. `seen` is what `data` was read
// from. When a save doesn't take (storage is full or off), what's in memory is ahead of it, and that's what counts.
let data = empty(), seen = null, unsaved = false, sums = null; // and what the books come to, until they change
function read() {
  if (unsaved) return;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw && raw !== seen) { const x = JSON.parse(raw); data = x.v === V ? { ...empty(), ...x } : old(x, me()); seen = raw; sums = null; }
  } catch { /* can't be read: play on with what's in memory */ }
}
function save() {
  const raw = JSON.stringify(data);
  try { localStorage.setItem(KEY, raw); seen = raw; unsaved = false; } catch { unsaved = true; }
}
// This device's name in the books, made up the first time it's asked for.
let mine = '';
function me() {
  try { mine = localStorage.getItem(ME) || mine; } catch { /* the one in memory */ }
  if (!mine) { mine = Math.random().toString(36).slice(2, 10).padEnd(8, '0'); try { localStorage.setItem(ME, mine); } catch { /* it does for now */ } }
  return mine;
}

// Whether anything is being kept, tried once at the start and then with every save.
read();
try { localStorage.setItem(`${KEY}.try`, ''); localStorage.removeItem(`${KEY}.try`); } catch { unsaved = true; }
export const keeps = () => !unsaved;

// Good for one look: ask again rather than hold on to it, and change it only in update(). That changes a copy of its own, so
// what a screen was drawn from can still be told from what there is now. It's what the books come to (haul, cash, garage, games,
// shows, bestShow, streak, lastDay), the shows that are on, and which of them is today's and which the other.
export function get() {
  read(); const today = day();
  if (sums?.on !== today) sums = { on: today, view: { ...totals(data, today), log: data.log, on: data.on, round: data.round, today: latest(data, today), other: other(data) } };
  return sums.view;
}
// fn is given the books themselves. It's told to whoever asked with onSave, unless it's `quiet`: a move in the middle of a game.
export function update(fn, quiet = false) {
  seen = null; read(); seen = null; sums = null; const out = fn(data); save();
  if (!quiet) for (const f of savers) f();
  return out;
}
const changers = [], savers = [];
// Calls fn when another tab saves, or something has come in from another device.
export const onChange = fn => { changers.push(fn); addEventListener('storage', ev => { if (ev.key === KEY || ev.key === null) fn(); }); };
export const onSave = fn => { savers.push(fn); };

// For drive.js. What this device has, as it goes in the file; the two put together; and what was put together brought back in here, with
// whatever has happened here in the meantime. bring() says whether there's something here now that isn't in it.
export const toFile = resting => { read(); return outgoing(data, day(), resting); };
export const joined = (a, b) => together(a, b, day());
export function bring(file) {
  read(); const next = merge(data, file, day());
  if (canon(next) !== canon(data)) { update(d => { Object.assign(d, merge(d, file, day())); }, true); for (const f of changers) f(); }
  return canon(joined(toFile(), file)) !== canon(file);
}
export const worth = r => Math.round(((r.items || []).reduce((a, i) => a + i.price, 0) + (r.cash || 0)) * 100) / 100;

// Whether somebody's asked to take their time, which stage.js goes by. It's kept beside the rest rather than with it, since it
// has nothing to do with what's been won, and it's read again every time, as another tab may have changed it.
const EASY = 'going-rate.easy'; let unkept = null; // what it was last set to, if that couldn't be saved
export const easy = () => { try { return unkept ?? localStorage.getItem(EASY) === 'on'; } catch { return false; } };
export const setEasy = v => { try { localStorage.setItem(EASY, v ? 'on' : 'off'); unkept = null; } catch { unkept = v; } };

// Files a finished game in d: its record, the money and the prizes. A part of a show goes under the show and its place in it (`seed` and
// `at`). Returns the ids of the ones the garage didn't have.
export function count(d, id, r, seed, at) {
  const { garage } = totals(d, day()), got = receipt(id, r);
  if (seed === undefined) alone(d, me(), got); else filed(d, seed, at, got);
  return Object.keys(got.p).filter(id => !garage[id]);
}
// A finished game, played by itself. Returns what count does.
export const record = (id, r) => update(d => count(d, id, r));
export { ahead, entry, tidy };
// Days are written 2026-12-24, by the clock on the wall. Counting from one to another goes by noon, so the days the
// clocks change are days like any other.
const noon = day => new Date(`${day}T12:00`);
const written = t => [t.getFullYear(), t.getMonth() + 1, t.getDate()].map(v => String(v).padStart(2, '0')).join('-');
export const day = () => written(new Date());
export const dayAfter = (day, n = 1) => { const t = noon(day); t.setDate(t.getDate() + n); return written(t); };
export const dayBefore = day => dayAfter(day, -1);
export const dayName = day => noon(day).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
