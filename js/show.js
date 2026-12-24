// A whole show: the auction, two games off the floor, then the pump, which decides how big a truck you get for the last one.
import { hashSeed, mulberry, shuffle } from './rng.js';
import { MIDDLE, game } from './games/index.js';

// The running order for a seed. The same seed is the same show for everyone.
export function lineup(seed) {
  const two = shuffle(mulberry(hashSeed(`${seed}/order`)), MIDDLE).slice(0, 2);
  return ['paddle-up', ...two.map(g => g.id), 'fill-er-up', 'moving-day'].map((id, i) => ({ id, seed: hashSeed(`${seed}/${i}/${id}`) }));
}
export const newShow = (seed, today = '') => ({ seed, today, at: 0, total: 0, marks: [], prizes: [], grade: 1, over: false });

// Files away part `at`, once it's been played.
export function advance(show, r, worth) {
  const id = lineup(show.seed)[show.at].id;
  show.at++; show.playing = false;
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
