// A whole show: the auction, two games off the floor, then the pump, which decides how big a truck you get for the last one.
import { hashSeed, mulberry, shuffle } from './rng.js';
import { MIDDLE, game } from './games/index.js';
import * as store from './store.js';

// The running order for a seed. The same seed is the same show for everyone.
export function lineup(seed) {
  const two = shuffle(mulberry(hashSeed(`${seed}/order`)), MIDDLE).slice(0, 2);
  return ['paddle-up', ...two.map(g => g.id), 'fill-er-up', 'moving-day'].map((id, i) => ({ id, seed: hashSeed(`${seed}/${i}/${id}`) }));
}
export const newShow = (seed, today = '') => ({ seed, today, at: 0, total: 0, marks: [], prizes: [], grade: 1, playing: '', over: false });

// Files away part `at`, once it's been played.
export function advance(show, r, worth) {
  const id = lineup(show.seed)[show.at].id;
  show.at++; show.playing = '';
  show.total = Math.round((show.total + worth) * 100) / 100;
  show.marks.push(r ? r.mark : '⬛');
  for (const i of r?.items || []) show.prizes.push({ id: i.item.id, price: i.price });
  if (id === 'fill-er-up') show.grade = r ? r.grade : 0;
  if (show.at >= 5) show.over = true;
  return show;
}
export const shareText = show => {
  const d = new Date(`${show.today}T12:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  return `Going Rate, ${d}\n${show.marks.join('')} $${Math.round(show.total).toLocaleString('en-US')} in prizes\nhttps://going-rate.junkdrawer.works/`;
};
export const part = (show, i = show.at) => ({ ...lineup(show.seed)[i], game: game(lineup(show.seed)[i].id) });

// Two shows are kept: today's, and another one. The kept one is the one that counts, because another tab may have taken
// it further than the copy this tab last drew: every change below is made to it, and a part is filed only once.
export const slotOf = s => (s.today ? 'today' : 'other');
// The show to go on with, given the last one drawn, if any.
export function current(slot, s) {
  const t = store.get()[slot];
  if (slot === 'other') return t || s || newShow((Math.random() * 2 ** 32) >>> 0);
  const day = store.day();
  return t && (t.today === day || t.seed === s?.seed) ? t : s?.today === day ? s : newShow(`day ${day}`, day);
}
export const moved = (s, t) => s.seed !== t.seed || s.at !== t.at || s.playing !== t.playing || s.over !== t.over;
// The next part begins. `id` names this go at it.
export function begin(s, id) {
  store.update(d => { d[slotOf(s)] = { ...s, playing: id }; });
  return { slot: slotOf(s), seed: s.seed, game: part(s).id, id };
}
// Files what came of a part: r, or nothing when the player walked out. Returns the show as it stands now, or nothing if
// that part had been given up in another tab, and then r doesn't count. (If the whole show has made way for a new one,
// the game counts by itself.)
export function settle({ slot, seed, game: id, id: go }, r) {
  return store.update(d => {
    const s = d[slot], mine = s?.playing === go;
    if (r && (mine || s?.seed !== seed)) store.count(d, id, r);
    if (!mine) return null;
    advance(s, r, r ? store.worth(r) : 0); file(d, s);
    return structuredClone(s);
  });
}
// A show that's over goes on the record, once.
function file(d, s) {
  if (!s.over || s.filed) return;
  s.filed = true; d.shows++; d.bestShow = Math.max(d.bestShow, s.total);
  if (s.today) { d.streak = d.lastDay === store.day(1) ? d.streak + 1 : 1; d.lastDay = s.today; }
}
