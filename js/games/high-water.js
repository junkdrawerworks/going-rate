// High Water: the basement is flooding. Every dollar you're off is another inch, and the cat is on the highest thing there is.
import { r, c, e, l, p, PAL } from '../items.js';
import { card, reveal, money, h, wins } from '../stage.js';
import * as sound from '../sound.js';

export const DEEP = 20; // inches before the cat gets wet
export const rise = (water, guess, price) => { const off = Math.abs(guess - price); return off <= 1 ? Math.max(0, water - 3) : water + off; };
const cat = `<g class="cat">${e(0, -13, 15, 13, PAL.O)}${c(9, -31, 10, PAL.O)}${p('M1 -36 L2 -48 L9 -40Z M10 -40 L17 -47 L18 -35Z', PAL.O)}${c(6, -32, 1.6, PAL.K)}${c(13, -32, 1.6, PAL.K)}${l('M8 -27 q2 2 4 0', PAL.K, 1.2)}${l('M-13 -8 Q-28 -8 -24 -26', PAL.O, 5)}${l('M-6 -24 v5 M-1 -25 v5', '#b84a1d', 2)}</g>`;
const tiers = ['handy'];

export default {
  id: 'high-water', name: 'High Water', hue: 'T', line: 'Keep the cat dry',
  art: p('M0 64 Q12 56 25 64 T50 64 T75 64 T100 64 V96 H0Z', PAL.T) + r(30, 50, 40, 30, PAL.B, 3) + `<g transform="translate(48 50)">${cat}</g>` + p('M0 72 Q12 64 25 72 T50 72 T75 72 T100 72 V96 H0Z', '#1f7f78cc'),
  rules: ['Three things from the basement. Say what each one costs, between $12 and $65.', 'Every dollar you’re off, either way, the water comes up an inch. The cat is sitting at 20.', 'Get within a dollar and the pump kicks in: 3 inches back out. Keep the cat dry and you keep all three.'],
  rise, tiers,
  async play(s) {
    const things = s.draw(3, tiers);
    const Y = v => 214 - v * 6.8; // inches to the drawing's height
    s.set.replaceChildren(h(`<div class="basement"><div class="view"><svg viewBox="0 0 340 236" class="scene" aria-hidden="true"><rect width="340" height="236" fill="#d9b98a"/>${[0, 1, 2, 3, 4].map(i => l(`M0 ${24 + i * 46} H340`, '#c7a472', 1.500)).join('')}
      <rect x="28" y="20" width="58" height="32" rx="3" fill="${PAL.L}"/><path d="M57 20 V52" stroke="${PAL.B}" stroke-width="3"/>${l('M300 0 V60 H340', PAL.S, 11)}${l('M300 62 v10', PAL.T, 5)}
      <rect y="214" width="340" height="22" fill="${PAL.D}"/>${r(132, 160, 92, 54, PAL.S, 5)}${c(178, 187, 17, PAL.D)}${c(178, 187, 13, PAL.L)}${r(144, 124, 68, 36, '#c98645', 2)}${l('M144 138 H212 M172 124 v14 h12 v-14', PAL.B, 1.5)}${r(154, 78, 48, 46, PAL.G, 4)}${l('M166 78 q12 -14 24 0', PAL.K, 4)}
      <g class="perch" transform="translate(178 78)">${cat}</g>
      <g class="water"><path d="M-40 0 Q-20 -9 0 0 T40 0 T80 0 T120 0 T160 0 T200 0 T240 0 T280 0 T320 0 T360 0 T400 0 V260 H-40Z" fill="#1f7f78c8"/></g>
      ${[5, 10, 15, 20].map(v => `<path d="M0 ${Y(v)} h12" stroke="${PAL.K}" stroke-width="2.5"/><text x="16" y="${Y(v) + 5}" fill="${PAL.K}">${v}″</text>`).join('')}</svg></div><div class="thing"></div></div>`));
    const water = s.set.querySelector('.water'), perch = s.set.querySelector('.perch'), slot = s.set.querySelector('.thing');
    let deep = 0; const put = v => water.setAttribute('transform', `translate(0 ${Y(v)})`); put(0);
    for (let i = 0; i < 3; i++) {
      const it = things[i];
      slot.innerHTML = card(it, { cls: 'side' });
      s.say(`${i ? `${deep} inches so far, ${DEEP - deep} to spare. What does it cost?` : 'What does it cost? Somewhere from $12 to $65.'}`);
      const guess = await s.keypad(2).next();
      const was = deep; deep = rise(deep, guess, it.price);
      const result = deep > DEEP ? { won: false, items: [], score: deep, low: true, mark: '🟥', line: `The water got to ${deep} inches.` }
        : i === 2 ? { won: true, items: things, score: deep, low: true, mark: '🟩', line: `The cat is dry, with ${DEEP - deep} inch${DEEP - deep === 1 ? '' : 'es'} to spare.` } : null;
      if (result) s.settle(result);
      reveal(slot, it.price, Math.abs(guess - it.price) <= 5);
      const off = Math.abs(guess - it.price);
      s.say(off <= 1 ? `${money(it.price)}! ${off ? 'Within a dollar' : 'On the nose'}. The pump’s running.` : `You said ${money(guess)}. It’s ${money(it.price)}, so ${off} inches.`);
      if (off <= 1) sound.ding(); else sound.splash();
      await s.glide(was, Math.min(deep, 23), .5 + Math.min(2, off * .09), put);
      if (deep > DEEP) {
        sound.lose(); perch.classList.add('afloat');
        s.say('That’s one wet cat. It would like you to know this was your fault.');
        s.loop((dt, sum) => { perch.setAttribute('transform', `translate(${178 + sum * 16} ${Y(23) + 8 + Math.sin(sum * 3) * 3}) rotate(${Math.sin(sum * 2) * 7})`); return sum > 14; });
        return s.finish('Fetch a towel', result);
      }
      if (result) return s.finish('Phew', result);
      await s.choose([['Next thing', 1, 'main']]);
    }
  },
  record: g => g.best == null ? wins(g) : `Lowest water: ${g.best}″`,
};
