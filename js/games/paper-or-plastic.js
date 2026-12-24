// Paper or Plastic: groceries come down the belt one at a time. Bag none, one, two or three, and make the total come out right.
import { r, c, l, p, PAL, picture } from '../items.js';
import { aloud, cents, tag, h, wins } from '../stage.js';
import * as sound from '../sound.js';

// What the register calls things, where the name on the shelf is too long for a receipt.
const SHORT = { icecream: 'ice cream', peanut: 'peanut butter', macaroni: 'mac & cheese', dishsoap: 'dish soap', tissue: 'toilet paper', dogtreats: 'dog biscuits', bulbs: 'light bulbs', tape: 'duct tape' };
export const WIDE = 2, STOPS = 7, PRIZE = 500;
export const where = (total, lo) => total < lo ? 'under' : total <= lo + WIDE ? 'in' : 'over';
const tiers = ['shelf'];
export default {
  id: 'paper-or-plastic', name: 'Paper or Plastic', hue: 'G', line: 'Bag exactly enough',
  art: p('M22 34 L30 28 L38 34 L46 28 L54 34 L62 28 L70 34 L78 28 L78 92 L22 92Z', '#c98645') + p('M30 30 Q26 10 38 12 Q44 18 42 34Z', PAL.G) + r(52, 6, 14, 28, PAL.R, 4) + r(54, 2, 10, 7, PAL.W) + l('M36 56 H64 M36 66 H64 M36 76 H54', PAL.B, 4),
  rules: ['Seven groceries come down the belt, one at a time, with no prices on them.', 'Bag up to three of each, or let it go by. The register rings each one up after you’ve bagged it.', 'The sign gives two prices, $2 apart. Land the total between them and you win $500 and the groceries. Go over and the bag splits.'],
  where, tiers,
  async play(s) {
    const belt = s.draw(STOPS, tiers), lo = 24 + Math.floor(s.rnd() * 13);
    s.set.replaceChildren(h(`<div class="checkout"><p class="goal">Between <b>$${lo}</b> and <b>$${lo + WIDE}</b></p><div class="lane"><div class="on-belt"></div><div class="belt"></div></div>
      <div class="till"><div class="bag"><svg viewBox="0 0 100 100" aria-hidden="true">${p('M14 14 L24 8 L34 14 L44 8 L54 14 L64 8 L74 14 L86 8 L86 98 L14 98Z', '#c98645')}${p('M14 14 L24 8 L34 14 L44 8 L54 14 L64 8 L74 14 L86 8 L86 26 L14 26Z', '#b57438')}</svg><b>0</b></div><div class="receipt"><ol></ol><p>Total <b>$0.00</b></p></div></div></div>`));
    const slot = s.set.querySelector('.on-belt'), list = s.set.querySelector('.receipt ol'), sum = s.set.querySelector('.receipt p b'), bag = s.set.querySelector('.bag');
    let total = 0, count = 0; const took = [], gap = () => `${aloud(lo - total)} to ${aloud(lo + WIDE - total)} more`;
    for (let i = 0; i < STOPS; i++) {
      const it = belt[i];
      slot.innerHTML = `<div class="rolling"><b>${it.item.name}</b><span>${it.item.blurb}</span><div class="look">${picture(it.item)}${tag('$ ?', 'blank')}</div></div>`;
      s.say(i ? `${gap()}, ${i === STOPS - 1 ? 'and this is the last thing' : `${STOPS - i} things left`}.` : `You need ${gap()}, with ${STOPS} things left. How many go in the bag?`);
      const n = await s.choose([['Pass', 0, 'plain'], ['1', 1], ['2', 2], ['3', 3]]);
      slot.querySelector('.tag').outerHTML = tag(cents(it.price), 'flip');
      if (n) {
        total = Math.round((total + n * it.price) * 100) / 100; count += n; took.push(...Array(n).fill(it));
        list.append(h(`<li><span>${n} × ${SHORT[it.item.id] || it.item.id}</span> ${cents(n * it.price)}</li>`));
        sum.textContent = cents(total); bag.querySelector('b').textContent = count; bag.classList.remove('bump'); void bag.offsetWidth; bag.classList.add('bump'); sound.ding();
      } else sound.tick();
      const w = where(total, lo);
      if (w === 'in') {
        sound.win(); s.root.classList.add('good'); s.say(`${cents(total)}. Right on the sign.`);
        return s.finish('Carry it out', { head: 'Bagged it', won: true, items: took, cash: PRIZE, score: null, mark: '🟩', line: `${cents(total)}, and $500 with the groceries.` });
      }
      if (w === 'over') {
        sound.lose(); bag.classList.add('split'); s.say(`${cents(total)} is over ${cents(lo + WIDE)}. There goes the bag.`);
        return s.finish('Clean-up on four', { head: 'Split bag', won: false, items: [], score: null, mark: '🟥', line: `${cents(total)} went over, and the bag split.` });
      }
      s.say(`${n ? `${cents(it.price)} each.` : `That was ${cents(it.price)}.`} You need ${gap()}.`);
      await s.wait(1400);
    }
    sound.lose(); s.say(`The belt’s empty at ${cents(total)}. The sign says $${lo}.`);
    return s.finish('Oh well', { head: 'Light bag', won: false, items: [], score: null, mark: '🟥', line: `${cents(total)} came up short of $${lo}.` });
  },
  record: wins,
};
