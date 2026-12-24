// A whole show: the auction, two games off the floor, then the pump, which decides how big a truck you get for the last one. And one
// for two to four people with the one phone: three games off the floor, a round of each.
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
  return priced(seed, set);
}
const priced = (seed, set) => item => set[item.id] ?? tagged(item, mulberry(hashSeed(`${seed}/price/${item.id}`))).price;

// ---- passing the phone
// Everybody has the same game in a round, with prizes of their own, or whoever's last would have been told what theirs cost. There
// aren't groceries enough for more than this many.
export const ROUNDS = 3, MOST = 4;
const SHARED = { gumdrop: 2, 'paper-or-plastic': 3 };
// Every go of a show for so many players, in the order the phone goes round: the game, its dice, whose go it is (counting from 0)
// and in which round, and the prices, which know what the others in the round have been dealt. A thing still costs the same all
// through, so out of a dozen deals each go takes the one with the fewest things that come up in another round. Wrong Number is dealt first,
// because it settles what its prizes cost.
export function goes(seed, players) {
  const key = `${seed}/${players}`; if (dealt.key === key) return dealt.all;
  const games = shuffle(mulberry(hashSeed(`${seed}/pass`)), MIDDLE.filter(g => players <= (SHARED[g.id] ?? MOST))).slice(0, ROUNDS), set = {}, price = priced(seed, set), seen = new Set(), all = [];
  for (const g of [...games].sort((a, b) => !!b.sets - !!a.sets)) {
    const round = games.indexOf(g), gone = [];
    for (let who = 0; who < players; who++) {
      const mine = Object.assign(item => price(item), { gone: [...gone] }); let best = null;
      for (let k = 0; k < 12 || !best; k++) {
        if (k > 500) throw new Error(`not enough prizes for ${players} at ${g.name}`);
        const dice = hashSeed(`${seed}/pass/${round}/${who}/${k}`); let ids;
        try { ids = g.deal(mulberry(dice), mine).things.map(x => x.item.id); } catch { continue; } // a shelf that hasn't enough left on it
        if (ids.some(id => gone.includes(id))) continue;
        const again = ids.filter(id => seen.has(id)).length; if (!best || again < best.again) best = { dice, ids, again }; if (!again) break;
      }
      const it = g.sets?.(mulberry(best.dice)); if (it) set[it.item.id] = it.price;
      gone.push(...best.ids); all[round * players + who] = { id: g.id, seed: best.dice, round, who, price: mine };
    }
    for (const id of gone) seen.add(id);
  }
  dealt = { key, all }; return all;
}
let dealt = {}; // the last one that was asked for
// What a go is worth goes by its square, so one lucky camper doesn't settle it.
export const points = mark => ({ '🟩': 2, '🟨': 1 })[mark] || 0;
// How everybody's doing, best first: who, the squares they've had and what those come to.
export const standings = s => Array.from({ length: s.players }, (_, who) => { const marks = s.marks.filter((_, i) => i % s.players === who); return { who, marks, points: marks.reduce((a, m) => a + points(m), 0) }; }).sort((a, b) => b.points - a.points);
// All the parts there are: `players` is on a show that's passed round, and not on any other.
export const parts = s => (s.players ? goes(s.seed, s.players) : lineup(s.seed));
// `moves` is what the player has settled in the part they're in the middle of, and `draft` what they were part-way through
// (Stage.move and Stage.sketch), so it can be gone on with later, or by another tab. There are none until a part's begun.
export const newShow = (seed, today = '', players = 1) => ({ ...(players > 1 && { players }), seed, today, at: 0, total: 0, marks: [], prizes: [], grade: 1, playing: '', moves: null, draft: null, left: '', over: false });

// Files away part `at`, once it's been played, or when it went wrong and can't be (no r). `left` is the game that just did,
// until the next one starts. `first` is what the garage didn't have before, and is marked on the prize that was the first.
export function advance(show, r, worth, first = []) {
  const all = parts(show), { id } = all[show.at];
  show.at++; show.playing = ''; show.moves = show.draft = null; show.left = r ? '' : id;
  show.total = Math.round((show.total + worth) * 100) / 100;
  show.marks.push(r ? r.mark : '⬛'); if (show.at >= all.length) show.over = true;
  const news = new Set(first);
  for (const { item: { id }, price } of r?.items || []) show.prizes.push(news.delete(id) ? { id, price, first: true } : { id, price });
  if (id === 'fill-er-up') show.grade = r ? r.grade : 0;
  return show;
}
export const SITE = 'https://going-rate.junkdrawer.works/';
// How a day's show compares with the regulars' (js/regulars.js), whose totals are put with it once it's over. It goes by whole
// dollars, as they're shown. Beating none of them isn't being beaten by them all, if one came to the same.
export function compared({ total, regulars: all }) {
  const mine = Math.round(total), n = all.filter(v => mine > Math.round(v)).length, all3 = n === all.length;
  if (!n && all.every(v => Math.round(v) > mine)) return { n, told: `All ${all.length} regulars beat you`, shared: `Beaten by all ${all.length} regulars` };
  return { n, told: `You beat ${all3 ? 'all' : n || 'none'}${all3 ? '' : ' of the'} ${all.length} regulars`, shared: `Beat ${all3 ? 'all' : `${n || 'none'} of`} ${all.length} regulars` };
}
export const shareText = show => `Going Rate, ${store.dayName(show.today)}\n${show.marks.join('')} $${Math.round(show.total).toLocaleString('en-US')} won\n${show.regulars ? `${compared(show).shared}\n` : ''}${SITE}`;
export const part = (show, i = show.at) => { const x = parts(show)[i]; return { ...x, game: game(x.id) }; };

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
export const moved = (s, t) => s.seed !== t.seed || s.at !== t.at || s.playing !== t.playing || !s.moves !== !t.moves || s.over !== t.over;
// The next part begins, or goes on from where it was left. `id` names whoever's playing it: once somebody else is, what the
// one before does no longer counts.
export function begin(s, id) {
  const slot = slotOf(s), { moves, draft } = store.update(d => {
    const t = d[slot], { left, ...now } = t?.seed === s.seed && t.at === s.at ? t : s;
    return d[slot] = { ...now, playing: id, moves: now.moves || [], draft: now.draft ?? null, left: '' };
  });
  return { slot, seed: s.seed, at: s.at, sent: s.beat != null, passed: !!s.players, game: part(s).id, id, moves, draft };
}
// Keeps how far it's got.
export const jot = ({ slot, id }, moves, draft) => store.update(d => { const s = d[slot]; if (s?.playing === id) Object.assign(s, { moves, draft }); });
// Leaves it where it is, for later. With `anew` it starts from the beginning. True if it was theirs to leave.
export const release = ({ slot, id }, anew) => store.update(d => { const s = d[slot]; if (s?.playing !== id) return false; s.playing = ''; if (anew) s.moves = s.draft = null; return true; });
// Whether somebody else has gone on with it.
export const taken = ({ slot, seed, id }) => { const s = store.get()[slot]; return s?.seed === seed && s.playing !== id; };
// A show that came by a link (one with a total to `beat`) can be opened again, and so can one that was sent. What's in it goes in the
// garage once all the same: this is how many of its parts have counted. The last 500 shows are remembered.
export const had = (d, seed) => d.sent.find(([x]) => x === seed)?.[1] || 0;
export const counted = (d, seed, parts) => { d.sent = [...d.sent.filter(([x]) => x !== seed), [seed, Math.max(parts, had(d, seed))]].slice(-500); };
// Files what came of a part: r, or nothing when it went wrong. Returns the show as it stands now, or nothing if
// another tab had gone on with that part, and then r doesn't count. (If the whole show has made way for a new one,
// the game counts by itself.) With the phone being passed round nothing's anybody's to keep: it's the squares that count.
export function settle({ slot, seed, at, sent, passed, game: id, id: go }, r) {
  return store.update(d => {
    const s = d[slot], mine = s?.playing === go, over = sent && at < had(d, seed), counts = r && !over && !passed && (mine || s?.seed !== seed), first = counts ? store.count(d, id, r) : [];
    if (counts && sent) counted(d, seed, at + 1);
    if (!mine) return null;
    if (over) s.again = true;
    advance(s, passed && r ? { ...r, items: [] } : r, r && !passed ? store.worth(r) : 0, first); file(d, s);
    return structuredClone(s);
  });
}
// What the regulars came home with, put with the day's show it was. A new version may play them differently, and this one's been told.
export const seat = (s, totals) => store.update(d => { const t = d.today; return t?.seed === s.seed ? t.regulars ??= totals : totals; });
// The closing card has been up, and has said what there was to say.
export const bow = s => store.update(d => { const t = d[slotOf(s)]; if (t?.seed === s.seed) { t.left = ''; t.bowed = true; } });
// Another show makes way for a new one.
export const clear = () => store.update(d => { d.other = null; });
// The show somebody sent, for the other one: { seed, beat, print } (send.js). If that's the one that's on already it goes on from
// where it was, with the new total to beat. One you've played yourself and are only looking at again stays as it is.
export const take = ({ seed, beat, print }) => store.update(d => {
  const t = d.other; if (t?.seed !== seed) d.other = { ...newShow(seed), beat, print }; else if (t.beat != null) t.beat = beat;
});
// A show that's over goes on the record, once, unless some of it has been played before or it was passed round.
function file(d, s) {
  if (!s.over || s.filed) return;
  s.filed = true; if (s.again || s.players) return; d.shows++; d.bestShow = Math.max(d.bestShow, s.total);
  // The streak goes by the shows' own days, not by when they were finished.
  if (s.today && s.today !== d.lastDay && !ahead(d.lastDay, s.today)) { d.streak = d.lastDay === store.dayBefore(s.today) ? d.streak + 1 : 1; d.lastDay = s.today; }
}
