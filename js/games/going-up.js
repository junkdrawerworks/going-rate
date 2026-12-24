// Going Up: a department-store elevator. Does the next thing cost more or less? Right goes up a floor, wrong frays the cable.
import { ITEMS, draw, r, c, l, p, PAL } from '../items.js';
import { calm, card, reveal, money, sr, h, wins } from '../stage.js';
import * as sound from '../sound.js';

export const TOP = 10, WRONG = 2;
// What's on each floor. Each thing's price is near the last one's, but never so near it's a coin toss: 1.1 to 1.7 times
// it, or as close as is left. Nothing comes up twice.
export function ride(rnd, price) {
  const bag = draw(rnd, ITEMS.length, ['shelf', 'handy', 'good', 'grand'], { price }), line = [bag.splice(bag.findIndex(i => i.price > 20 && i.price < 800), 1)[0]];
  const far = it => { const a = it.price, b = line.at(-1).price; return Math.max(a, b) / Math.min(a, b); };
  while (line.length < TOP + WRONG + 1) {
    const near = bag.filter(i => far(i) > 1.1).sort((a, b) => Math.max(1.7, far(a)) - Math.max(1.7, far(b)));
    line.push(bag.splice(bag.indexOf(near[0]), 1)[0]);
  }
  return line;
}
const NAMES = ['Lobby', 'Notions', 'Housewares', 'Hardware', 'Luggage', 'Toys', 'Appliances', 'Furniture', 'Sporting goods', 'Lost and found', 'Roof'];
export default {
  id: 'going-up', name: 'Going Up', hue: 'N', line: 'More or less, floor by floor',
  art: r(20, 12, 60, 80, PAL.K, 3) + r(26, 26, 23, 66, PAL.S, 0) + r(51, 26, 23, 66, PAL.S, 0) + p('M50 14 l6 8 h-12Z', PAL.M) + r(30, 34, 15, 26, PAL.D, 1) + r(55, 34, 15, 26, PAL.D, 1) + c(88, 52, 4, PAL.O) + c(88, 64, 4, PAL.S),
  rules: ['You’re in a department-store elevator, and the last price is showing.', 'Say if the next thing costs more or less than that. Right goes up a floor, and every floor is $50.', 'The cable takes one wrong answer. The second one and it goes. Reach the roof, ten floors up, and you keep the dearest thing you saw.'],
  // What the dearest thing on the way up can be. The rest are never that, or once in thousands of rides.
  ride, WRONG, tiers: ['handy', 'good', 'grand'], not: ['jigsaw', 'car', 'pickup', 'camper', 'boat'],
  async play(s) {
    const line = ride(s.rnd, s.opts.price);
    s.set.replaceChildren(h(`<div class="lift"><div class="shaft"><ol>${NAMES.map((n, i) => `<li><i>${i || 'L'}</i>${n}</li>`).reverse().join('')}</ol><div class="cable"></div><div class="car"><span></span></div></div><div class="doors"><div class="was"></div><div class="next"></div></div></div>`));
    const [shaft, was, next] = ['.shaft', '.was', '.next'].map(q => s.set.querySelector(q)), car = s.set.querySelector('.car'), cable = s.set.querySelector('.cable');
    let floor = 0, wrong = 0, i = 1;
    const levels = [...shaft.querySelectorAll('li')].reverse(), here = (at = floor) => levels.forEach((x, f) => { if (f === at) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current'); }); here();
    const put = f => { shaft.style.setProperty('--f', f); }; put(0);
    was.innerHTML = card(line[0], { price: line[0].price, blurb: false, cls: 'side' });
    while (true) {
      const a = line[i - 1], b = line[i];
      next.innerHTML = card(b); next.classList.remove('open'); void next.offsetWidth; next.classList.add('open');
      s.say(`More or less than ${money(a.price)}?`);
      const more = await s.choose([['▼ Less', false], ['▲ More', true]]);
      const ok = more === b.price > a.price;
      reveal(next, b.price, ok);
      if (ok) { floor++; here(); sound.ding(); s.say(floor === TOP ? 'Roof.' : `${money(b.price)}. Going up: ${NAMES[floor]}.`); s.glide(floor - 1, floor, .7, put); }
      else { wrong++; sound.twang(); cable.style.setProperty('--at', floor); cable.dataset.frayed = wrong === WRONG ? 'gone' : wrong; cable.innerHTML = sr(wrong === WRONG ? 'The cable’s gone' : 'The cable’s frayed'); s.say(`${money(b.price)}. ${wrong < WRONG ? 'Something up there went twang. One more and it goes.' : 'And there goes the cable.'}`); }
      const best = line.slice(0, i + 1).reduce((x, y) => (y.price > x.price ? y : x));
      const result = floor === TOP ? { head: 'The roof', won: true, items: [best], cash: TOP * 50, score: TOP, mark: wrong ? '🟨' : '🟩', line: `All the way up with ${wrong ? 'one' : 'nothing'} wrong.` }
        : wrong === WRONG ? { head: 'Going down', won: false, items: [], cash: floor * 50, score: floor, mark: floor > 5 ? '🟨' : '🟥', line: floor ? `You got to floor ${floor}, and the cable went.` : 'You never left the lobby.' } : null;
      if (result) s.settle(result);
      await s.wait(wrong === WRONG ? 600 : 1700);
      if (floor === TOP) {
        sound.win(true); s.say(`The roof, and ${best.item.name[0].toLowerCase() + best.item.name.slice(1)} to go with the view.`);
        return s.finish('Take in the view', result);
      }
      if (wrong === WRONG) {
        // It hangs there a moment, then drops, faster all the way, and bounces once at the bottom.
        if (floor) { car.classList.add('falling'); await s.glide(floor, 0, .35 + .28 * Math.sqrt(floor), put, k => k * k); car.classList.remove('falling'); here(0); }
        sound.thunk(); if (!calm()) await s.glide(0, 1, .4, k => put(k * (1 - k) * (floor ? 1.1 : .4)), k => k); put(0);
        await s.wait(floor > 4 && !calm() ? 200 : 700); sound.lose();
        s.say(floor ? `Ground floor. Everybody out. The doorman hands you your cab fare, ${money(floor * 50)}.` : 'Lobby. The doors never really closed. No fare for that.');
        return s.finish('Take the stairs', result);
      }
      was.innerHTML = card(b, { price: b.price, blurb: false, cls: 'side' }); i++;
    }
  },
  record: g => g.best == null ? wins(g) : g.best === TOP ? 'Best: the roof' : `Best: floor ${g.best}`,
};
