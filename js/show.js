// A whole show: the auction, two games off the floor, then the pump, which decides how big a truck you get for the last one.
import { hashSeed, mulberry, shuffle } from './rng.js';
import { tagged } from './items.js';
import { MIDDLE, game } from './games/index.js';
import * as store from './store.js';

// Today's two middle games. The eight take turns: every four days they're shuffled into four pairs, so each comes up once.
// A pair with a game from the day before waits its turn. It's never the last pair that moves, so the last day of the four
// before can be told from their own shuffle.
const DAYS = MIDDLE.length / 2;
function turns(day) {
  const n = Math.floor(Date.parse(day) / 864e5), four = Math.floor(n / DAYS), pairs = k => { const all = shuffle(mulberry(hashSeed(`days ${k}/order`)), MIDDLE); return Array.from({ length: DAYS }, (_, i) => all.slice(i * 2, i * 2 + 2)); };
  const before = pairs(four - 1).at(-1), now = pairs(four), first = now.findIndex(two => !two.some(g => before.includes(g)));
  now.unshift(...now.splice(first, 1)); return now[n - four * DAYS];
}
// The running order for a seed. The same seed is the same show for everyone. Today's is `day 2026-12-24`, and any other seed
// picks its two games freely.
export function lineup(seed) {
  const [, day] = /^day (\d{4}-\d\d-\d\d)$/.exec(seed) || [], two = day ? turns(day) : shuffle(mulberry(hashSeed(`${seed}/order`)), MIDDLE).slice(0, 2);
  return ['paddle-up', ...two.map(g => g.id), 'fill-er-up', 'moving-day'].map((id, i) => ({ id, seed: hashSeed(`${seed}/${i}/${id}`) }));
}
// What things cost in a show: one price for each, all the way through, so one you've been told is worth remembering. Wrong
// Number has to stretch its prize's price to get four different digits, so when it's on, that's the price of that prize.
export function prices(seed) {
  const set = {};
  for (const x of lineup(seed)) { const it = game(x.id).sets?.(mulberry(x.seed)); if (it) set[it.item.id] = it.price; }
  return item => set[item.id] ?? tagged(item, mulberry(hashSeed(`${seed}/price/${item.id}`))).price;
}
export const newShow = (seed, today = '') => ({ seed, today, at: 0, total: 0, marks: [], prizes: [], grade: 1, playing: '', left: '', over: false });

// Files away part `at`, once it's been played, or walked out of (no r). `left` is the game the player has just walked out
// of, until the next one starts. `first` is what the garage didn't have before, and is marked on the prize that was the first.
export function advance(show, r, worth, first = []) {
  const id = lineup(show.seed)[show.at].id;
  show.at++; show.playing = ''; show.left = r ? '' : id;
  show.total = Math.round((show.total + worth) * 100) / 100;
  show.marks.push(r ? r.mark : '⬛');
  const news = new Set(first);
  for (const { item: { id }, price } of r?.items || []) show.prizes.push(news.delete(id) ? { id, price, first: true } : { id, price });
  if (id === 'fill-er-up') show.grade = r ? r.grade : 0;
  if (show.at >= 5) show.over = true;
  return show;
}
export const shareText = show => {
  return `Going Rate, ${store.dayName(show.today)}\n${show.marks.join('')} $${Math.round(show.total).toLocaleString('en-US')} won\nhttps://going-rate.junkdrawer.works/`;
};
export const part = (show, i = show.at) => ({ ...lineup(show.seed)[i], game: game(lineup(show.seed)[i].id) });

// Two shows are kept: today's, and another one. The kept one is the one that counts, because another tab may have taken
// it further than the copy this tab last drew: every change below is made to it, and a part is filed only once.
export const slotOf = s => (s.today ? 'today' : 'other');
// Whether day `a` is one the clock hasn't come to yet because it's been put back, by a flight west or by hand. More than
// a week off, and the clock was wrong before.
const ahead = (a, day) => a > day && store.daysTo(day, a) <= 7;
// The show to go on with, given the last one drawn, if any. With the clock put back, that's still the last day's: a day
// that's been played isn't offered twice.
export function current(slot, s) {
  const t = store.get()[slot];
  if (slot === 'other') return t || (s && !s.at ? s : newShow((Math.random() * 2 ** 32) >>> 0));
  const day = store.day();
  return t && (t.today === day || ahead(t.today, day) || t.seed === s?.seed) ? t : newShow(`day ${day}`, day);
}
export const moved = (s, t) => s.seed !== t.seed || s.at !== t.at || s.playing !== t.playing || s.over !== t.over;
// The next part begins. `id` names this go at it.
export function begin(s, id) {
  store.update(d => { d[slotOf(s)] = { ...s, playing: id, left: '' }; });
  return { slot: slotOf(s), seed: s.seed, game: part(s).id, id };
}
// Files what came of a part: r, or nothing when the player walked out. Returns the show as it stands now, or nothing if
// that part had been given up in another tab, and then r doesn't count. (If the whole show has made way for a new one,
// the game counts by itself.)
export function settle({ slot, seed, game: id, id: go }, r) {
  return store.update(d => {
    const s = d[slot], mine = s?.playing === go, first = r && (mine || s?.seed !== seed) ? store.count(d, id, r) : [];
    if (!mine) return null;
    advance(s, r, r ? store.worth(r) : 0, first); file(d, s);
    return structuredClone(s);
  });
}
// The closing card has been up, and has said what there was to say.
export const bow = s => store.update(d => { const t = d[slotOf(s)]; if (t?.seed === s.seed) { t.left = ''; t.bowed = true; } });
// Another show makes way for a new one.
export const clear = () => store.update(d => { d.other = null; });
// A show that's over goes on the record, once.
function file(d, s) {
  if (!s.over || s.filed) return;
  s.filed = true; d.shows++; d.bestShow = Math.max(d.bestShow, s.total);
  // The streak goes by the shows' own days, not by when they were finished.
  if (s.today && s.today !== d.lastDay && !ahead(d.lastDay, s.today)) { d.streak = d.lastDay === store.dayBefore(s.today) ? d.streak + 1 : 1; d.lastDay = s.today; }
}
