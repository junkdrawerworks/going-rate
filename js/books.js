// The books behind everything that's kept, written so that two devices' copies can be put together (drive.js) without losing or
// doubling a prize, a win or a dollar. Nothing here touches the page or what's saved: store.js does that.
//
//   { v: 2,
//     dev: { <device>: { haul, cash, garage: { sofa: 2 }, games: { gumdrop: { plays, wins, best, low } }, shows, bestShow, streak, lastDay } },
//     log: { 'day 2026-12-24': { p: [receipt, ...], t: 5200, x: 0 }, '123456': ... },
//     on: { 'day 2026-12-24': the show, as it stands (newShow in show.js), '123456': ... },
//     round: a show that's being passed round, or null }
//
// dev: games played by themselves. Each device has a section of its own that only it adds to, and nothing in one ever goes down,
//   so the larger of two copies of a number is the newer. (shows, bestShow, streak and lastDay are only from before there were
//   books: old(), below.)
// log: what came of every part of every show that's been played, by the show's seed and the part's place in it, so a part that's
//   been played on two devices is still one part. t is what the show came to, once it's over, and x how many times it has been
//   closed to make way for another. It's never thinned out, or a part could be counted again. It's about 300 bytes a show.
// on: the last two days' shows, and any other that hasn't been closed. Two copies of one go on from whichever is further along.
// round: stays on this device, and nothing in it counts.
//
// Putting copies together comes out the same in either order and as often as you like, which test/books.unit.test.mjs checks.
export const V = 2;
export const empty = () => ({ v: V, dev: {}, log: {}, on: {}, round: null });

const cents = v => Math.round(v * 100) / 100;
const max = (a, b) => Math.max(a || 0, b || 0);
// The better of two scores: the higher, unless it's one to keep low.
const better = (a, b, low) => (a == null ? b ?? null : b == null ? a : low ? Math.min(a, b) : Math.max(a, b));
const both = (a = {}, b = {}, join) => { const out = {}; for (const k of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) out[k] = !(k in a) ? b[k] : !(k in b) ? a[k] : join(a[k], b[k], k); return out; };
// As JSON with the keys in order, so two copies that say the same are the same.
export const canon = x => (Array.isArray(x) ? `[${x.map(canon)}]` : x && typeof x === 'object' ? `{${Object.keys(x).filter(k => x[k] !== undefined).sort().map(k => `${JSON.stringify(k)}:${canon(x[k])}`)}}` : JSON.stringify(x ?? null));

// ---- days, as numbers, so one can be counted from another
export const DAY = /^day (\d{4}-\d\d-\d\d)$/;
const nth = day => Date.parse(day) / 864e5, dated = n => new Date(n * 864e5).toISOString().slice(0, 10);
// Whether day `a` is one the clock hasn't come to yet because it's been put back, by a flight west or by hand. More than a week
// off, and the clock was wrong before.
const WEEK = 7;
export const ahead = (a, day) => a > day && nth(a) - nth(day) <= WEEK;
const wild = (a, day) => a > day && !ahead(a, day);

// ---- adding to them
// What came of a game: { g: which, w: 1 if it was won, s: the score, low: 1 if that's to be kept low, c: cash, p: { sofa: [how many, what for] } }.
export function receipt(g, r) {
  const p = {};
  for (const { item: { id }, price } of r.items || []) { const x = p[id] ||= [0, 0]; x[0]++; x[1] = cents(x[1] + price); }
  return { g, w: r.won ? 1 : 0, s: r.score ?? null, low: r.low ? 1 : 0, c: r.cash || 0, p };
}
const section = () => ({ haul: 0, cash: 0, garage: {}, games: {}, shows: 0, bestShow: 0, streak: 0, lastDay: '' });
// Adds a receipt to some totals, or to a device's section.
function add(t, { g, w, s, low, c, p }) {
  const x = t.games[g] ||= { plays: 0, wins: 0, best: null, low }; x.plays++; x.wins += w; x.low ||= low; x.best = better(x.best, s, x.low);
  t.cash = cents(t.cash + c); t.haul = cents(t.haul + c);
  for (const [id, [n, sum]] of Object.entries(p)) { t.garage[id] = (t.garage[id] || 0) + n; t.haul = cents(t.haul + sum); }
}
// A game played by itself.
export const alone = (d, me, got) => add(d.dev[me] ||= section(), got);
// A part of a show. If there's a receipt for it already, from a copy of the show on another device, they're put together.
export const entry = (d, seed) => d.log[seed] ||= { p: [], t: null, x: 0 };
export function filed(d, seed, at, got) { const { p } = entry(d, seed); while (p.length <= at) p.push(null); p[at] = p[at] ? one(p[at], got) : got; }

// ---- what they come to
export function totals(d, day) {
  const t = section(), days = new Set();
  for (const s of Object.values(d.dev)) {
    t.haul = cents(t.haul + s.haul); t.cash = cents(t.cash + s.cash); t.shows += s.shows; t.bestShow = max(t.bestShow, s.bestShow);
    for (const [id, n] of Object.entries(s.garage)) t.garage[id] = (t.garage[id] || 0) + n;
    for (const [id, g] of Object.entries(s.games)) { const x = t.games[id] ||= { plays: 0, wins: 0, best: null, low: 0 }; x.plays += g.plays; x.wins += g.wins; x.low ||= g.low; x.best = better(x.best, g.best, x.low); }
    if (s.lastDay && !wild(s.lastDay, day)) for (let i = 0; i < s.streak; i++) days.add(nth(s.lastDay) - i);
  }
  for (const [seed, { p, t: sum }] of Object.entries(d.log)) {
    for (const got of p) if (got) add(t, got);
    if (sum == null) continue;
    t.shows++; t.bestShow = max(t.bestShow, sum); const on = DAY.exec(seed)?.[1]; if (on && !wild(on, day)) days.add(nth(on));
  }
  // The streak goes by the shows' own days, wherever and whenever they were played.
  if (days.size) { let n = Math.max(...days); t.lastDay = dated(n); while (days.has(n)) { t.streak++; n--; } }
  return t;
}
// The day's show that's the last there's been, and the other one that was played last.
const last = d => Object.keys(d.on).filter(k => DAY.test(k)).sort().reverse();
export const latest = (d, day) => d.on[last(d).find(k => !wild(k.slice(4), day))] || null;
export const other = d => Object.entries(d.on).filter(([k]) => !DAY.test(k)).map(([, s]) => s).sort((a, b) => (b.when || 0) - (a.when || 0) || b.seed - a.seed)[0] || null;
// Lets go of the shows that are done with: days before the last two, and others that have been closed.
export function tidy(d, day) {
  const keep = last(d).filter(k => !wild(k.slice(4), day)).slice(0, 2);
  for (const k of Object.keys(d.on)) if (DAY.test(k) ? !keep.includes(k) : (d.on[k].n || 0) < (d.log[k]?.x || 0)) delete d.on[k];
  return d;
}

// ---- putting two copies together
// Two receipts for the same part of the same show are one go at it: a prize that's on both was won once, and one that's on either was won.
function one(a, b) {
  const low = a.low || b.low;
  return { g: a.g < b.g ? a.g : b.g, w: max(a.w, b.w), s: better(a.s, b.s, low), low, c: max(a.c, b.c), p: both(a.p, b.p, (x, y) => [max(x[0], y[0]), max(x[1], y[1])]) };
}
const sections = (a, b) => ({
  haul: max(a.haul, b.haul), cash: max(a.cash, b.cash), garage: both(a.garage, b.garage, max),
  games: both(a.games, b.games, (x, y) => { const low = x.low || y.low; return { plays: max(x.plays, y.plays), wins: max(x.wins, y.wins), best: better(x.best, y.best, low), low }; }),
  shows: max(a.shows, b.shows), bestShow: max(a.bestShow, b.bestShow), ...(a.lastDay > b.lastDay || (a.lastDay === b.lastDay && a.streak > b.streak) ? { streak: a.streak, lastDay: a.lastDay } : { streak: b.streak, lastDay: b.lastDay }),
});
const logs = (a, b) => ({ p: Array.from({ length: max(a.p.length, b.p.length) }, (_, i) => (a.p[i] && b.p[i] ? one(a.p[i], b.p[i]) : a.p[i] || b.p[i] || null)), t: better(a.t, b.t), x: max(a.x, b.x) });
// How far along a show is: how often it's been opened, the parts that are settled, how often this one has had to start again, and the
// moves in it.
const along = s => [s.n || 0, s.at, s.redo || 0, s.moves ? s.moves.length : -1];
const further = (a, b) => { const x = along(a), y = along(b), i = x.findIndex((v, i) => v !== y[i]); return i < 0 ? 0 : x[i] - y[i]; };
// The copy to go on from: the one that's further along, or the later if there's nothing in it.
function copies(a, b) {
  const by = further(a, b) || (a.when || 0) - (b.when || 0) || (canon(a) > canon(b) ? 1 : -1), [s, t] = by > 0 ? [a, b] : [b, a];
  return { ...s, ...(s.regulars || t.regulars ? { regulars: s.regulars || t.regulars } : {}), ...(s.over && t.over && (s.bowed || t.bowed) ? { bowed: true } : {}) };
}
// Puts b with a. A show in a that's being played this minute (it has a `playing`) stays as it is, unless b's is further along.
export function merge(a, b, day) {
  return tidy({
    v: V, dev: both(a.dev, b.dev, sections), log: both(a.log, b.log, logs), round: a.round || null,
    on: both(a.on, b.on, (x, y) => (x.playing ? (further(y, x) > 0 ? y : x) : copies(x, y))),
  }, day);
}

// ---- what goes in the file
// This device's copy for the file: without a show that's being passed round, or who's playing what. A part that's being played this
// minute goes in as it was when it was begun, since a paddle that's up may yet come down. `resting` is the id of one that's been let go of.
export function outgoing(d, day, resting = '') {
  const on = {};
  for (const [k, { playing, from = 0, ...s }] of Object.entries(d.on)) { on[k] = s; if (playing && playing !== resting) { s.moves = from ? s.moves?.slice(0, from) : null; s.draft = null; } }
  return tidy(clean({ app: 'going-rate', v: V, dev: d.dev, log: d.log, on }), day);
}
const plain = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), list = x => (Array.isArray(x) ? x : []);
const each = (x, fn) => { const out = {}; for (const [k, v] of Object.entries(plain(x))) { if (k in Object.prototype) continue; const y = fn(v, k); if (y) out[k] = y; } return out; };
const sum = v => (typeof v === 'number' && v > 0 && v < 1e12 ? v : 0), count = v => Math.floor(sum(v)), time = v => (Number.isSafeInteger(v) && v > 0 ? v : 0), score = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const isDay = v => typeof v === 'string' && DAY.test(`day ${v}`) && Number.isFinite(nth(v)), isSeed = k => (DAY.test(k) ? isDay(k.slice(4)) : /^\d{1,10}$/.test(k) && +k < 2 ** 32 && String(+k) === k), isId = k => typeof k === 'string' && /^[\w-]{1,40}$/.test(k);
const MARKS = ['🟩', '🟨', '🟥', '⬛'];
function show(s, k) {
  s = plain(s); const at = count(s.at), day = DAY.exec(k)?.[1] || '', marks = list(s.marks).filter(m => MARKS.includes(m));
  if (!isSeed(k) || s.players || String(s.seed) !== k || at > 5 || marks.length !== at) return null;
  return {
    seed: day ? k : +k, today: day, at, total: sum(s.total), marks, prizes: list(s.prizes).filter(x => isId(x?.id) && sum(x.price)).map(({ id, price, first }) => ({ id, price, ...(first && { first: true }) })), grade: count(s.grade),
    playing: '', moves: at < 5 && Array.isArray(s.moves) ? s.moves : null, draft: at < 5 ? s.draft ?? null : null, left: isId(s.left) ? s.left : '', over: at === 5, n: count(s.n), redo: count(s.redo), when: time(s.when),
    ...(score(s.beat) != null && { beat: s.beat }), ...(typeof s.print === 'string' && /^\w{7}$/.test(s.print) && { print: s.print }), ...(s.filed && { filed: true }), ...(s.again && { again: true }), ...(s.bowed && { bowed: true }),
    ...(list(s.regulars).length === 3 && s.regulars.every(v => score(v) != null) && { regulars: s.regulars }),
  };
}
// Anything that says it's the file, with whatever doesn't belong in one left out. Null if it isn't one. `newer` is on one from a later
// version of the game than this, which isn't to be touched.
export function clean(x) {
  if (plain(x).app !== 'going-rate') return null;
  if (x.v > V) return { newer: true };
  return {
    app: 'going-rate', v: V,
    dev: each(x.dev, (s, id) => isId(id) && {
      haul: sum(plain(s).haul), cash: sum(plain(s).cash), garage: each(plain(s).garage, count),
      games: each(plain(s).games, g => ({ plays: count(plain(g).plays), wins: count(plain(g).wins), best: score(plain(g).best), low: plain(g).low ? 1 : 0 })),
      shows: count(plain(s).shows), bestShow: sum(plain(s).bestShow), ...(isDay(plain(s).lastDay) ? { streak: Math.min(count(s.streak), 9999), lastDay: s.lastDay } : { streak: 0, lastDay: '' }),
    }),
    log: each(x.log, (e, k) => isSeed(k) && {
      p: list(plain(e).p).slice(0, 5).map(r => (isId(plain(r).g) ? { g: r.g, w: r.w ? 1 : 0, s: score(r.s), low: r.low ? 1 : 0, c: sum(r.c), p: each(r.p, y => count(list(y)[0]) && [count(y[0]), sum(y[1])]) } : null)),
      t: score(plain(e).t), x: count(plain(e).x),
    }),
    on: each(x.on, show),
  };
}
// The file to write, from two copies of it.
export const together = (a, b, day) => { const { round, ...d } = merge(a, b, day); return { app: 'going-rate', ...d }; };

// What was saved before there were books: totals, today's show and another one. All of it goes in this device's section.
export function old({ today, other, sent, ...was }, me) {
  const d = empty(), s = { ...section(), ...was };
  if (Object.keys(was).length) d.dev[me] = s;
  for (const [seed, parts] of sent || []) entry(d, seed).p = Array(parts).fill(null);
  if (today) d.on[today.seed] = today;
  if (other?.players) d.round = other; else if (other) d.on[other.seed] = other;
  return d;
}
