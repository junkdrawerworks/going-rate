// Paper or Plastic: groceries come down the belt one at a time. Bag none, one, two or three, and make the total come out right.
import { draw, r, c, l, p, PAL, picture } from '../items.js';
import { aloud, cents, tag, h, wins } from '../stage.js';
import * as sound from '../sound.js';

// What the register calls things, where the name on the shelf is too long for a receipt.
const SHORT = { icecream: 'ice cream', peanut: 'peanut butter', macaroni: 'mac & cheese', dishsoap: 'dish soap', tissue: 'toilet paper', dogtreats: 'dog biscuits', bulbs: 'light bulbs', tape: 'duct tape' };
export const WIDE = 2, STOPS = 7, PRIZE = 500;
export const where = (total, lo) => total < lo ? 'under' : total <= lo + WIDE ? 'in' : 'over';
const tiers = ['shelf'];

// The bags, on 100 x 136 with the counter at 132. What's in one stands behind its front and pokes out of the top: the last few
// kinds of thing, higher the more there is, from `floor`. `burst` is how each gives out: paper tears down the side and it all tumbles onto
// the counter, and plastic stretches (that's in the style sheet) until the handles go.
const KINDS = ['paper', 'plastic'], FILM = '#d5e9e0', FOLD = '#b9d6cb', KRAFT = '#c98645', INSIDE = '#a9672f';
const small = (it, x, y, k, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k}) translate(-50 -92)">${it.item.art}</g>`; // standing on (x, y)
const kinds = (took, n) => [...new Set(took)].slice(-n);
const inside = (took, y) => kinds(took, 4).map((it, i) => small(it, [36, 63, 49, 70][i], y - Math.min(14, took.length * 1.4) - (i % 2) * 5, .44, [-6, 7, 0, 11][i])).join('');
const loop = x => l(`M${x - 9} 76 V46 Q${x - 9} 33 ${x} 33 Q${x + 9} 33 ${x + 9} 46 V76`, FILM, 7);
const thanks = y => `<text x="50" y="${y}" font-size="10.500" text-anchor="middle" font-family="Shrikhand, serif" fill="${PAL.T}">THANK YOU</text>`;
const BAGS = {
  paper: {
    floor: 80,
    back: p('M14 50 L24 43 L34 50 L44 43 L54 50 L64 43 L74 50 L86 43 L86 80 L14 80Z', INSIDE),
    front: p('M14 60 L24 54 L34 60 L44 54 L54 60 L64 54 L74 60 L86 54 L86 132 L14 132Z', KRAFT),
    burst: took => p('M14 50 L24 43 L34 50 L44 43 L54 50 L64 43 L74 50 L86 43 L86 132 L14 132Z', INSIDE)
      + p('M14 60 L24 54 L34 60 L44 54 L53 59 L60 69 L52 78 L61 88 L53 98 L62 108 L55 118 L63 132 L14 132Z', KRAFT)
      + `<g class="flap">${p('M57 60 L64 54 L74 60 L86 54 L86 132 L73 132 L65 118 L72 108 L63 98 L71 88 L62 78 L69 69Z', KRAFT)}</g>`
      + [...kinds(took, 6), ...took].slice(0, Math.min(6, took.length)).map((it, i) => { const [x, turn] = [[82, 78], [101, 14], [62, -96], [90, -24], [73, 9], [45, 100]][i]; return `<g class="tumble" style="--i: ${i}; --x: ${50 - x}px">${small(it, x, 133, .32, 0).replace(' scale', ` translate(0 -13) rotate(${turn}) translate(0 13) scale`)}</g>`; }).join(''),
  },
  plastic: {
    floor: 97,
    back: loop(23) + loop(77) + p('M10 66 Q30 60 50 60 Q70 60 90 66 L90 90 H10Z', FOLD),
    front: p('M10 66 Q30 79 50 79 Q70 79 90 66 L94 124 Q94 132 86 132 H14 Q6 132 6 124Z', FILM) + thanks(127),
    burst: took => `<g transform="translate(0 26)">${inside(took, 90)}</g>` + p('M4 102 Q20 88 35 97 Q50 104 65 97 Q80 88 96 102 L99 125 Q99 132 91 132 H9 Q1 132 1 125Z', FILM) + thanks(129)
      + l('M17 98 Q15 84 4 85', FILM, 7) + l('M28 97 Q31 82 24 76', FILM, 7) + l('M83 98 Q85 84 97 83', FILM, 7) + l('M72 97 Q70 82 78 77', FILM, 7),
  },
};
const drawn = (kind, took = [], burst = false) => { const b = BAGS[kind]; return `<svg viewBox="0 0 100 136" aria-hidden="true"><g class="whole">${b.back}${inside(took, b.floor)}${b.front}</g>${burst ? `<g class="burst">${b.burst(took)}</g>` : ''}</svg>`; };
// Seen from the end, so that it shows when it's rolling.
const CAN = `<svg class="can" viewBox="0 0 30 30" aria-hidden="true">${c(15, 15, 15, PAL.D)}${c(15, 15, 12.5, PAL.S)}<circle cx="15" cy="15" r="9.500" fill="none" stroke="${PAL.W}" stroke-width="1.500"/>${r(12.5, 5, 5, 11, PAL.D, 2.5)}${c(15, 8.5, 1.4, PAL.S)}</svg>`;
export default {
  id: 'paper-or-plastic', name: 'Paper or Plastic', hue: 'G', line: 'Bag exactly enough',
  art: p('M22 34 L30 28 L38 34 L46 28 L54 34 L62 28 L70 34 L78 28 L78 92 L22 92Z', '#c98645') + p('M30 30 Q26 10 38 12 Q44 18 42 34Z', PAL.G) + r(52, 6, 14, 28, PAL.R, 4) + r(54, 2, 10, 7, PAL.W) + l('M36 56 H64 M36 66 H64 M36 76 H54', PAL.B, 4),
  rules: ['Seven groceries come down the belt, one at a time, with no prices on them.', 'Bag up to three of each, or let it go by. The register rings each one up after you’ve bagged it.', 'The sign gives two prices, $2 apart. Land the total between them and you win $500 and the groceries. Go over and the bag gives out, paper or plastic.'],
  where, tiers,
  deal: (rnd, price) => ({ things: draw(rnd, STOPS, tiers, { price }), lo: 24 + Math.floor(rnd() * 13) }),
  async play(s) {
    const { things: belt, lo } = this.deal(s.rnd, s.opts.price);
    s.set.replaceChildren(h(`<div class="checkout"><p class="goal">Between <b>$${lo}</b> and <b>$${lo + WIDE}</b></p><div class="lane"><div class="on-belt"><div class="rolling"><b>First things first</b><span>They hold the same, so it’s up to you.</span><div class="look which">${KINDS.map(k => drawn(k)).join('')}</div></div></div><div class="belt"></div></div>
      <div class="till"><div class="bag"><svg viewBox="0 0 100 136" aria-hidden="true"></svg></div><div class="receipt"><ol></ol><p>Total <b>$0.00</b></p></div></div></div>`));
    const slot = s.set.querySelector('.on-belt'), list = s.set.querySelector('.receipt ol'), sum = s.set.querySelector('.receipt p b'), bag = s.set.querySelector('.bag');
    let total = 0; const took = [], gap = () => `${aloud(lo - total)} to ${aloud(lo + WIDE - total)} more`;
    s.say('Paper or plastic?');
    const kind = await s.move(async () => KINDS[await s.ask([['Paper'], ['Plastic']])], v => KINDS.includes(v));
    const pack = over => { bag.innerHTML = `${drawn(kind, took, over)}<b>${took.length}</b>`; }; pack(); bag.classList.add(kind, 'bump');
    for (let i = 0; i < STOPS; i++) {
      const it = belt[i];
      slot.innerHTML = `<div class="rolling"><b>${it.item.name}</b><span>${it.item.blurb}</span><div class="look">${picture(it.item)}${tag('$ ?', 'blank')}</div></div>`;
      s.say(i ? `${gap()}, ${i === STOPS - 1 ? 'and this is the last thing' : `${STOPS - i} things left`}.` : `You need ${gap()}, with ${STOPS} things left. How many go in the bag?`);
      const n = await s.choose([['Pass', 0, 'plain'], ['1', 1], ['2', 2], ['3', 3]]);
      slot.querySelector('.tag').outerHTML = tag(cents(it.price), 'flip');
      if (n) {
        total = Math.round((total + n * it.price) * 100) / 100; took.push(...Array(n).fill(it));
        list.append(h(`<li><span>${n} × ${SHORT[it.item.id] || it.item.id}</span> ${cents(n * it.price)}</li>`));
        sum.textContent = cents(total); pack(); bag.classList.remove('bump'); void bag.offsetWidth; bag.classList.add('bump'); sound.ding();
      } else sound.tick();
      const w = where(total, lo);
      if (w === 'in') {
        sound.win(); s.root.classList.add('good'); s.say(`${cents(total)}. Right on the sign.`);
        return s.finish('Carry it out', { head: 'Bagged it', won: true, items: took, cash: PRIZE, score: null, mark: '🟩', line: `${cents(total)}, and $500 with the groceries.` });
      }
      if (w === 'over') {
        const paper = kind === 'paper'; pack(true); bag.classList.remove('bump'); bag.classList.add('split'); if (paper) sound.rip(); else { s.set.querySelector('.belt').innerHTML = CAN; sound.snap(); }
        sound.lose(); s.say(`${cents(total)} is over ${cents(lo + WIDE)}. ${paper ? 'There goes the side of the bag.' : 'There go the handles.'}`);
        return s.finish('Clean-up on four', { head: paper ? 'Split bag' : 'Handles gone', won: false, items: [], score: null, mark: '🟥', line: `${cents(total)} went over, and ${paper ? 'the bag tore down the side' : 'the handles went'}.` });
      }
      s.say(`${n ? `${cents(it.price)} each.` : `That was ${cents(it.price)}.`} You need ${gap()}.`);
      await s.wait(1400);
    }
    sound.lose(); s.say(`The belt’s empty at ${cents(total)}. The sign says $${lo}.`);
    return s.finish('Oh well', { head: 'Light bag', won: false, items: [], score: null, mark: '🟥', line: `${cents(total)} came up short of $${lo}.` });
  },
  record: wins,
};
