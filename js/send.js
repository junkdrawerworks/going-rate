// Sending somebody the show you've just played: a link that has which show it was, what you came home with, and a print of what
// was in it. There's nothing kept anywhere else. A link looks like this, and has to go on opening:
//   https://going-rate.junkdrawer.works/#show-1xk9f2a-14310-0q3v81z
import { hashSeed, mulberry } from './rng.js';
import { game } from './games/index.js';
import { lineup, prices, SITE } from './show.js';
import { playing, atOnce, gently } from './regulars.js';

// What's in a show, as a few letters: all that its games deal, with each truck it could be, and what the regulars would come home
// with. So a new version that changes a price, a prize or a rule gives the show another print, without anybody having to remember
// to, and a link from before says it has closed instead of opening something else. (So does one that changes how the regulars
// play. What things are called, and what they look like, doesn't come into it.)
function* printing(seed) {
  const price = prices(seed), all = yield* playing(seed), deals = [];
  for (const { id, seed: dice } of lineup(seed)) { for (const truck of id === 'moving-day' ? [0, 1, 2, 3] : [undefined]) deals.push([id, game(id).deal(mulberry(dice), price, truck)]); yield; }
  return hashSeed(JSON.stringify([deals, all.map(x => x.total)], (k, v) => (k === 'item' ? v.id : k === 'crowd' ? undefined : v))).toString(36).padStart(7, '0');
}
// It takes a slow phone a tenth of a second, so it's best got ready in between other things (ready) before it's asked for (print).
const prints = new Map(), keep = (seed, print) => { prints.set(seed, print); if (prints.size > 20) prints.delete(prints.keys().next().value); return print; };
export const print = seed => prints.get(seed) ?? keep(seed, atOnce(printing(seed)));
export const ready = async seed => { if (!prints.has(seed)) keep(seed, await gently(printing(seed))); };

// Whether a show can be sent: it's as it was when it was begun, which is when it was given its print.
export const same = s => !!s.print && s.print === print(s.seed);
export const link = s => `${SITE}#show-${s.seed.toString(36)}-${Math.round(s.total)}-${s.print}`;
export const sendText = s => `Going Rate\n${s.marks.join('')} $${Math.round(s.total).toLocaleString('en-US')} won\nSame games, same prizes, same prices. Your turn:\n${link(s)}`;
// What a link's address says, or null if it isn't all there. A full stop that got stuck to the end of it does no harm.
export function opened(address) {
  const [, seed, beat, print] = /^show-([0-9a-z]{1,7})-(\d{1,7})-([0-9a-z]{7})[^0-9a-z]*$/i.exec(address) || [], n = parseInt(seed, 36);
  return n < 2 ** 32 ? { seed: n, beat: +beat, print: print.toLowerCase() } : null;
}
