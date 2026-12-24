// Going Up: a department-store elevator. Does the next thing cost more or less? Right goes up a floor, wrong frays the cable.
import { ITEMS, draw, spare, r, c, e, l, p, PAL } from '../items.js';
import { calm, card, reveal, money, sr, tag, h, wins } from '../stage.js';
import * as sound from '../sound.js';

export const TOP = 10, WRONG = 2, FARE = 50; // the floors to the roof, the wrong answers that end it, and dollars a floor
// What's on each floor. Each thing's price is near the last one's, but never so near it's a coin toss: 1.1 to 1.7 times
// it, or as close as is left. Nothing comes up twice.
export function ride(rnd, price) {
  const bag = draw(rnd, ITEMS.filter(spare(price)).length, ['shelf', 'handy', 'good', 'grand'], { price }), line = [bag.splice(bag.findIndex(i => i.price > 20 && i.price < 800), 1)[0]];
  const far = it => { const a = it.price, b = line.at(-1).price; return Math.max(a, b) / Math.min(a, b); };
  while (line.length < TOP + WRONG + 1) {
    const near = bag.filter(i => far(i) > 1.1).sort((a, b) => Math.max(1.7, far(a)) - Math.max(1.7, far(b)));
    line.push(bag.splice(bag.indexOf(near[0]), 1)[0]);
  }
  return line;
}
const NAMES = ['Lobby', 'Notions', 'Housewares', 'Hardware', 'Luggage', 'Toys', 'Appliances', 'Furniture', 'Sporting goods', 'Lost and found', 'Roof'];
// The view from up there, with what you've won on the ledge. It's drawn on 200 x 200 with the ledge at 158, and goes on
// past the edges, so it fills whatever room there is.
const block = (x, y, w, f, lit) => r(x, y, w, 200 - y, f, 0) + lit.map(([a, b]) => r(x + a, y + b, 5, 7, PAL.M, 0)).join('');
const TOWN = r(-600, -600, 1400, 1400, PAL.T, 0) + c(100, 100, 80, '#3f958b') + c(100, 100, 66, PAL.M) + c(100, 100, 52, '#fbe3a4')
  + block(-180, 96, 60, '#175f5a', [[10, 14], [36, 30]]) + block(-112, 72, 46, PAL.N, [[8, 12], [26, 12], [8, 46]]) + block(-60, 112, 56, '#175f5a', [[12, 14], [34, 32]]) + block(-8, 84, 30, PAL.N, [[6, 12], [18, 30], [6, 48]]) + block(24, 122, 34, '#175f5a', [[8, 12], [22, 28]])
  + block(144, 128, 30, PAL.N, [[6, 14], [19, 14]]) + block(174, 106, 44, '#175f5a', [[30, 18]]) + block(224, 76, 40, PAL.N, [[8, 14], [24, 34], [8, 54]]) + block(272, 104, 62, '#175f5a', [[12, 14], [40, 32]]) + block(340, 84, 60, PAL.N, [[10, 16], [34, 40]])
  + l('M165 128 L170 90 M193 106 L188 90 M168 106 L190 122 M190 104 L168 124', PAL.K, 3) + r(161, 62, 36, 29, PAL.B, 2) + l('M161 71 H197 M161 82 H197', '#6d3a21', 2) + p('M157 63 L179 46 L201 63Z', PAL.O)
  + r(-600, 160, 1400, 60, PAL.B, 0) + r(-600, 154, 1400, 9, '#c98645', 0);
const PIGEON = l('M21 164 V158 M26 164 V158', PAL.O, 2) + p('M4 150 L16 143 L18 154Z', PAL.K) + e(23, 150, 11, 8, PAL.S) + p('M14 148 Q24 146 30 151 Q22 158 14 148Z', PAL.D) + c(33, 140, 5.5, PAL.D) + p('M38 139 l5 2 l-5 2Z', PAL.M) + c(34.5, 139, 1.2, PAL.W);
const roof = it => `<div class="skyline"><svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${TOWN}<g transform="translate(0 -10)">${PIGEON}</g><g transform="translate(47 60) scale(1.06)">${it.item.art}</g></svg>${sr(it.item.name)}${tag(money(it.price))}</div>`;
export default {
  id: 'going-up', name: 'Going Up', hue: 'N', line: 'More or less, floor by floor',
  art: r(20, 12, 60, 80, PAL.K, 3) + r(26, 26, 23, 66, PAL.S, 0) + r(51, 26, 23, 66, PAL.S, 0) + p('M50 14 l6 8 h-12Z', PAL.M) + r(30, 34, 15, 26, PAL.D, 1) + r(55, 34, 15, 26, PAL.D, 1) + c(88, 52, 4, PAL.O) + c(88, 64, 4, PAL.S),
  rules: ['You’re in a department-store elevator, and the last price is showing.', 'Say if the next thing costs more or less than that. Right goes up a floor, and every floor is $50.', 'The cable takes one wrong answer. The second one and it goes. Reach the roof, ten floors up, and you keep the dearest thing you saw.'],
  // What the dearest thing on the way up can be. The rest are never that, or once in thousands of rides.
  ride, WRONG, tiers: ['handy', 'good', 'grand'], not: ['jigsaw', 'car', 'pickup', 'camper', 'boat'],
  deal: (rnd, price) => ({ things: ride(rnd, price) }),
  async play(s) {
    const line = this.deal(s.rnd, s.opts.price).things;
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
      if (ok) { floor++; here(); sound.ding(); s.say(floor === TOP ? `${money(b.price)}, and that’s the roof.` : `${money(b.price)}. Going up: ${NAMES[floor]}.`); s.glide(floor - 1, floor, .7, put); }
      else { wrong++; sound.twang(); cable.style.setProperty('--at', floor); cable.dataset.frayed = wrong === WRONG ? 'gone' : wrong; cable.innerHTML = sr(wrong === WRONG ? 'The cable’s gone' : 'The cable’s frayed'); s.say(`${money(b.price)}. ${wrong < WRONG ? `${s.one(['Something up there went twang.', 'That was a noise you don’t want in an elevator.', 'The cable has let go of a strand.'])} One more and it goes.` : 'And there goes the cable.'}`); }
      const best = line.slice(0, i + 1).reduce((x, y) => (y.price > x.price ? y : x));
      const result = floor === TOP ? { head: 'The roof', won: true, items: [best], cash: TOP * FARE, score: TOP, mark: wrong ? '🟨' : '🟩', line: `All the way up with ${wrong ? 'one' : 'nothing'} wrong.` }
        : wrong === WRONG ? { head: 'Going down', won: false, items: [], cash: floor * FARE, score: floor, mark: floor ? '🟨' : '🟥', line: floor ? `You got to floor ${floor}, and the cable went.` : 'You never left the lobby.' } : null;
      if (result) s.settle(result);
      await s.wait(wrong === WRONG ? 600 : 1700);
      if (floor === TOP) {
        // The doors open once more, on the view. The last thing keeps its room, so nothing moves.
        next.classList.remove('open'); next.insertAdjacentHTML('beforeend', roof(best)); void next.offsetWidth; next.classList.add('open', 'out');
        sound.win(true); s.say(`The roof, and ${best.item.name[0].toLowerCase() + best.item.name.slice(1)} to go with the view.`);
        return s.finish('Take in the view', result);
      }
      if (wrong === WRONG) {
        // It hangs there a moment, then drops, faster all the way, and bounces once at the bottom.
        if (floor) { car.classList.add('falling'); await s.glide(floor, 0, .35 + .28 * Math.sqrt(floor), put, k => k * k); car.classList.remove('falling'); here(0); }
        sound.thunk(); if (!calm()) await s.glide(0, 1, .4, k => put(k * (1 - k) * (floor ? 1.1 : .4)), k => k); put(0);
        await s.wait(floor > 4 && !calm() ? 200 : 700); sound.lose();
        s.say(floor ? `Ground floor. Everybody out. The doorman hands you your cab fare, ${money(floor * FARE)}.` : 'Lobby. The doors never really closed. No fare for that.');
        return s.finish('Take the stairs', result);
      }
      was.innerHTML = card(b, { price: b.price, blurb: false, cls: 'side' }); i++;
    }
  },
  record: g => g.best == null ? wins(g) : g.best === TOP ? g.plays === 1 ? 'Reached the roof' : `The roof, ${g.wins} time${g.wins === 1 ? '' : 's'} of ${g.plays}` : `Best: floor ${g.best}`,
};
