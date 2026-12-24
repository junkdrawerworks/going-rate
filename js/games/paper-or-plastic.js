// Paper or Plastic: groceries come down the belt one at a time. Bag none, one, two or three, and make the total come out right.
import { draw, r, c, l, p, PAL, picture } from '../items.js';
import { cents, tag, h } from '../stage.js';
import * as sound from '../sound.js';

// What the register calls things, where the name on the shelf is too long for a receipt.
const SHORT = { icecream: 'ice cream', peanut: 'peanut butter', macaroni: 'mac & cheese', dishsoap: 'dish soap', tissue: 'toilet paper', dogtreats: 'dog biscuits', bulbs: 'light bulbs', tape: 'duct tape' };
export const WIDE = 2, STOPS = 7;
export const where = (total, lo) => total < lo ? 'under' : total <= lo + WIDE ? 'in' : 'over';
export default {
  id: 'paper-or-plastic', name: 'Paper or Plastic', hue: 'G', line: 'Bag exactly enough',
  art: p('M22 34 L30 28 L38 34 L46 28 L54 34 L62 28 L70 34 L78 28 L78 92 L22 92Z', '#c98645') + p('M30 30 Q26 10 38 12 Q44 18 42 34Z', PAL.G) + r(52, 6, 14, 28, PAL.R, 4) + r(54, 2, 10, 7, PAL.W) + l('M36 56 H64 M36 66 H64 M36 76 H54', PAL.B, 4),
  rules: ['Seven groceries come down the belt, one at a time, with no prices on them.', 'Bag up to three of each, or let it go by. The register rings each one up after you’ve bagged it.', 'Land the total inside the $2 on the sign to win. Go over and the bag splits.'],
  where,
  async play(s) {
    const belt = draw(s.rnd, STOPS, ['shelf']), lo = 24 + Math.floor(s.rnd() * 13);
    s.set.replaceChildren(h(`<div class="checkout"><p class="goal">Between <b>$${lo}</b> and <b>$${lo + WIDE}</b></p><div class="lane"><div class="on-belt"></div><div class="belt"></div></div>
      <div class="till"><div class="bag"><svg viewBox="0 0 100 100" aria-hidden="true">${p('M14 14 L24 8 L34 14 L44 8 L54 14 L64 8 L74 14 L86 8 L86 98 L14 98Z', '#c98645')}${p('M14 14 L24 8 L34 14 L44 8 L54 14 L64 8 L74 14 L86 8 L86 26 L14 26Z', '#b57438')}</svg><b>0</b></div><div class="receipt"><ol></ol><p>Total <b>$0.00</b></p></div></div></div>`));
    const slot = s.set.querySelector('.on-belt'), list = s.set.querySelector('.receipt ol'), sum = s.set.querySelector('.receipt p b'), bag = s.set.querySelector('.bag');
    let total = 0, count = 0; const took = [];
    for (let i = 0; i < STOPS; i++) {
      const it = belt[i];
      slot.innerHTML = `<div class="rolling">${picture(it.item)}${tag('$ ?', 'blank')}<b>${it.item.name}</b></div>`;
      s.say(`${i === STOPS - 1 ? 'Last thing on the belt' : `${STOPS - i} things left on the belt`}. How many go in the bag?`);
      const n = await s.choose([['Pass', 0, 'plain'], ['1', 1], ['2', 2], ['3', 3]]);
      slot.querySelector('.tag').outerHTML = tag(cents(it.price), 'flip');
      if (n) {
        total = Math.round((total + n * it.price) * 100) / 100; count += n; took.push(it);
        list.prepend(h(`<li><span>${n} × ${SHORT[it.item.id] || it.item.id}</span> ${cents(n * it.price)}</li>`));
        sum.textContent = cents(total); bag.querySelector('b').textContent = count; bag.classList.remove('bump'); void bag.offsetWidth; bag.classList.add('bump'); sound.ding();
      } else sound.tick();
      const w = where(total, lo);
      if (w === 'in') {
        sound.win(); s.root.classList.add('good'); s.say(`${cents(total)}. Right on the sign.`); await s.choose([['Carry it out', 1, 'main']]);
        return { won: true, items: took, cash: 500, score: null, mark: '🟩', line: `${cents(total)}, and $500 with the groceries.` };
      }
      if (w === 'over') {
        sound.lose(); bag.classList.add('split'); s.say(`${cents(total)} is over ${cents(lo + WIDE)}. There goes the bag.`); await s.choose([['Clean-up on four', 1, 'main']]);
        return { won: false, items: [], score: null, mark: '🟥', line: `${cents(total)} went over, and the bag split.` };
      }
      s.say(n ? `${cents(it.price)} each. ${cents(lo - total)} to go before the sign.` : `That was ${cents(it.price)}.`);
      await s.wait(1400);
    }
    sound.lose(); s.say(`The belt’s empty at ${cents(total)}. The sign says $${lo}.`); await s.choose([['Oh well', 1, 'main']]);
    return { won: false, items: [], score: null, mark: '🟥', line: `${cents(total)} came up short of $${lo}.` };
  },
  record: g => `Won ${g.wins} of ${g.plays}`,
};
