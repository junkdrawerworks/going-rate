// High Water: the basement is flooding. Every dollar you're off is another inch, and the cat is on the highest thing there is.
import { draw, r, c, e, l, p, PAL } from '../items.js';
import { calm, card, reveal, money, h, wins } from '../stage.js';
import * as sound from '../sound.js';

export const LEAST = 12, MOST = 65; // dollars, for anything in the basement
export const DEEP = 20, PUMPED = 3, PRIZE = 500; // inches before the cat gets wet, how many the pump takes out, and what a dry cat pays with the three things
export const rise = (water, guess, price) => { const off = Math.abs(guess - price); return off <= 1 ? Math.max(0, water - PUMPED) : water + off; };
// The cat, sitting on (0, 0). It keeps an eye on the water: calm, wary, on its feet, and wet.
const MOODS = {
  calm: { tail: 'M-13 -8 Q-28 -8 -24 -26', face: c(6, -32, 1.6, PAL.K) + c(13, -32, 1.6, PAL.K) + l('M8 -27 q2 2 4 0', PAL.K, 1.2) },
  wary: { tail: 'M-12 -8 Q-25 -12 -20 -40', face: c(6, -32, 2.8, PAL.W) + c(14, -32, 2.8, PAL.W) + c(6.8, -30.7, 1.5, PAL.K) + c(14.8, -30.7, 1.5, PAL.K) + l('M8.5 -26 h4', PAL.K, 1.2) },
  alarmed: { up: 9, tail: 'M-12 -10 Q-22 -16 -19 -34', puff: 9, face: c(5, -33, 4, PAL.W) + c(14, -33, 4, PAL.W) + c(5.6, -32, 1.4, PAL.K) + c(14.6, -32, 1.4, PAL.K) + e(10, -25.5, 1.6, 2.2, PAL.K) },
  wet: { flat: true, tail: 'M-12 -6 Q-26 -2 -30 -12', face: l('M2.5 -36.5 L8 -34 M17.5 -36.5 L12.5 -34', PAL.K, 1.8) + c(6, -31.5, 1.6, PAL.K) + c(14, -31.5, 1.6, PAL.K) + l('M7 -25 q3 -3.5 6 0', PAL.K, 1.4) },
};
const cat = mood => {
  const { up = 0, tail, puff = 5, flat, face } = MOODS[mood];
  return `<g class="cat">${up ? l('M-9 -8 V0 M-3 -8 V0 M5 -8 V0 M11 -8 V0', PAL.O, 4.5) : ''}<g transform="translate(0 ${-up})">${l(tail, PAL.O, puff)}${up ? e(0, -11, 16, 10, PAL.O) : e(0, -13, 15, 13, PAL.O)}${c(9, -31, 10, PAL.O)}${p(flat ? 'M4 -39 L-7 -39 L0 -31Z M14 -39 L25 -39 L18 -31Z' : 'M1 -36 L2 -48 L9 -40Z M10 -40 L17 -47 L18 -35Z', PAL.O)}${face}${l(up ? 'M-6 -20 v5 M-1 -21 v5' : 'M-6 -24 v5 M-1 -25 v5', '#b84a1d', 2)}</g></g>`;
};
export const mood = deep => (deep > DEEP ? 'wet' : deep >= 16 ? 'alarmed' : deep >= 10 ? 'wary' : 'calm');
const inches = v => `${v} inch${v === 1 ? '' : 'es'}`;
// On the basement floor, with its hose up and out of the window. It only spouts when it's running.
const PUMP = `<g class="pump-up">${l('M92 196 Q70 196 72 160 T62 60 Q60 44 52 40', PAL.K, 6)}${l('M92 196 Q70 196 72 160 T62 60 Q60 44 52 40', PAL.G, 3)}<g class="motor">${r(90, 184, 32, 24, PAL.R, 5)}${r(86, 206, 40, 8, PAL.K)}${c(106, 196, 7, PAL.W)}${l('M106 196 l4 -4', PAL.K, 2)}${r(98, 178, 16, 7, PAL.D)}</g><g class="spout">${l('M50 38 q-10 -4 -13 12 M52 41 q-7 0 -8 9', PAL.T, 3.5)}</g></g>`;
const tiers = ['handy'];

export default {
  id: 'high-water', name: 'High Water', hue: 'T', line: 'Keep the cat dry',
  art: p('M0 64 Q12 56 25 64 T50 64 T75 64 T100 64 V96 H0Z', PAL.T) + r(30, 50, 40, 30, PAL.B, 3) + `<g transform="translate(48 50)">${cat('calm')}</g>` + p('M0 72 Q12 64 25 72 T50 72 T75 72 T100 72 V96 H0Z', '#1f7f78cc'),
  lost: p('M0 46 Q12 38 25 46 T50 46 T75 46 T100 46 V96 H0Z', PAL.T) + `<g transform="rotate(-16 14 46)">${r(3, 36, 20, 20, PAL.B, 2)}${l('M3 42 H23', '#6d3a21', 1.5)}</g><g transform="translate(54 74) rotate(-6) scale(1.25)">${cat('wet')}</g>` + p('M0 56 Q12 48 25 56 T50 56 T75 56 T100 56 V96 H0Z', '#1f7f78e6'),
  rules: [`Three things from the basement. Say what each one costs, between $${LEAST} and $${MOST}.`, 'Every dollar you’re off, either way, the water comes up an inch. The cat is sitting at 20.', 'Get within a dollar and the pump kicks in: 3 inches back out. Keep the cat dry and you keep all three, with $500 on top.'],
  rise, tiers,
  deal: (rnd, price) => ({ things: draw(rnd, 3, tiers, { price }) }),
  async play(s) {
    const { things } = this.deal(s.rnd, s.opts.price);
    const Y = v => 214 - v * 6.8; // inches to the drawing's height
    s.set.replaceChildren(h(`<div class="basement"><div class="view"><svg viewBox="0 0 340 236" class="scene" aria-hidden="true"><rect width="340" height="236" fill="#d9b98a"/>${[0, 1, 2, 3, 4].map(i => l(`M0 ${24 + i * 46} H340`, '#c7a472', 1.5)).join('')}
      <rect x="28" y="20" width="58" height="32" rx="3" fill="${PAL.L}"/><path d="M57 20 V52" stroke="${PAL.B}" stroke-width="3"/>${l('M300 0 V60 H340', PAL.S, 11)}${l('M300 62 v10', PAL.T, 5)}
      <rect y="214" width="340" height="22" fill="${PAL.D}"/>${PUMP}${r(132, 160, 92, 54, PAL.S, 5)}${c(178, 187, 17, PAL.D)}${c(178, 187, 13, PAL.L)}${r(144, 124, 68, 36, '#c98645', 2)}${l('M144 138 H212 M172 124 v14 h12 v-14', PAL.B, 1.5)}${r(154, 78, 48, 46, PAL.G, 4)}${l('M166 78 q12 -14 24 0', PAL.K, 4)}
      <g class="perch" transform="translate(178 78)">${cat('calm')}</g>
      <g class="water"><path d="M-40 0 Q-20 -9 0 0 T40 0 T80 0 T120 0 T160 0 T200 0 T240 0 T280 0 T320 0 T360 0 T400 0 V260 H-40Z" fill="#1f7f78c8"/></g>
      ${[5, 10, 15, 20].map(v => `<path d="M0 ${Y(v)} h12" stroke="${PAL.K}" stroke-width="2.5"/><text x="16" y="${Y(v) + 5}" fill="${PAL.K}">${v}″</text>`).join('')}</svg></div><div class="thing"></div></div>`));
    const water = s.set.querySelector('.water'), perch = s.set.querySelector('.perch'), slot = s.set.querySelector('.thing'), scene = s.set.querySelector('.scene');
    // Up to 20 the tops of the waves are at the depth it says, so at 20 the cat's still dry. Over that the water is.
    let deep = 0, top = 0, now = 'calm'; const put = v => { top = Y(v) + 5 * Math.max(0, Math.min(1, DEEP + 1 - v)); water.setAttribute('transform', `translate(0 ${top})`); if (v > DEEP) perch.setAttribute('transform', `translate(178 ${Math.min(78, top + 14)})`); if (mood(v) !== now) { now = mood(v); perch.innerHTML = cat(now); } }; put(0);
    const misses = [];
    for (let i = 0; i < 3; i++) {
      const it = things[i];
      slot.innerHTML = card(it, { cls: 'side' });
      s.say(`${!i ? `What does it cost? Somewhere from $${LEAST} to $${MOST}.` : `${deep ? `${inches(deep)} so far, ${DEEP - deep || 'none'} to spare` : 'Dry as a bone so far'}. What does it cost?`}`);
      const guess = await s.keypad(2).next();
      const was = deep; deep = rise(deep, guess, it.price);
      const off = Math.abs(guess - it.price); misses.push(off ? `${money(off)} off` : 'on the nose');
      const result = deep > DEEP ? { head: 'One wet cat', won: false, items: [], score: deep, low: true, mark: '🟥', line: `The water got to ${deep} inches: ${misses.join(', ')}.` }
        : i === 2 ? { head: 'One dry cat', won: true, items: things, cash: PRIZE, score: deep, low: true, mark: '🟩', line: `The cat is dry, with ${inches(DEEP - deep)} to spare, and there’s ${money(PRIZE)} on top.` } : null;
      if (result) s.settle(result);
      reveal(slot, it.price, off <= 5);
      s.say(off <= 1 ? `${money(it.price)}! ${off ? 'Within a dollar' : 'On the nose'}. The pump’s running${was ? '' : ', with nothing to pump'}.` : `You said ${money(guess)}. It’s ${money(it.price)}, so ${off} inches.`);
      const from = s.clock();
      if (off <= 1) { sound.ding(); sound.pump(); scene.classList.add('pumping'); await s.glide(was, deep, 1.2, put); await s.wait(300); scene.classList.remove('pumping'); }
      else { sound.splash(); await s.glide(was, Math.min(deep, 23), .5 + Math.min(2, off * .09), put); }
      // How it ended comes after there's been time to read the price.
      if (result) await s.wait(Math.max(600, 2000 - (s.clock() - from)));
      if (deep > DEEP) {
        sound.lose();
        s.say(s.one(['That’s one wet cat. It would like you to know this was your fault.', 'One wet cat. It’s going to sit on your pillow.', 'That’s one wet cat. It isn’t going to discuss it.']));
        // Up to its middle in it, and off across the basement, but it stays put for somebody who's asked for less to move.
        const float = (x, y, turn) => perch.setAttribute('transform', `translate(${x} ${y}) rotate(${turn})`), low = top + 14, high = Math.min(78, low);
        if (calm()) float(178, low, 0); else s.loop((dt, sum) => { const k = Math.max(0, Math.min(1, sum, (30 - sum) / 3)); float(178 + 76 * (1 - Math.exp(-sum / 5)), high + (low - high) * Math.min(1, sum) + Math.sin(sum * 3) * 3 * k, Math.sin(sum * 2) * 7 * k); return sum > 30; });
        return s.finish('Fetch a towel', result);
      }
      if (result) {
        sound.win(DEEP - deep <= 5); s.say(`${deep ? `Dry, with ${DEEP - deep ? inches(DEEP - deep) : 'nothing'} to spare` : 'Dry as a bone'}. It will never mention this again.`);
        return s.finish('Phew', result);
      }
      await s.choose([['Next thing', 1, 'main']]);
    }
  },
  record: g => g.best == null ? wins(g) : `Lowest water: ${g.best}″`,
};
