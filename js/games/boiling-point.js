// Boiling Point: say prices until you hit it. Every miss heats the kettle, more the further off it is, and one kettle has to
// do for both prizes.
import { draw, r, c, l, p, PAL } from '../items.js';
import { card, reveal, money, h, wins } from '../stage.js';
import * as sound from '../sound.js';

export const LEAST = 80, MOST = 999, COLD = 68, BOIL = 212;
// How far off a guess can be, and what that adds. In steps, not by the dollar, or the kettle would say what the price was.
const HEATS = [[25, 10], [100, 30], [Infinity, 40]];
// What a guess that's `off` by so much adds, and the least and the most it can have been off by to add that.
export const heat = off => { const k = HEATS.findIndex(([most]) => off <= most); return { add: HEATS[k][1], least: k ? HEATS[k - 1][0] + 1 : 1, most: HEATS[k][0] }; };
// What's left of the range from lo to hi after a guess of v for something that's `price`: which way, and what the heat says.
export function narrowed([lo, hi], v, price) {
  const { least, most } = heat(Math.abs(v - price));
  return v < price ? [Math.max(lo, v + least), Math.min(hi, v + most)] : [Math.max(lo, v - most), Math.min(hi, v - least)];
}
const tiers = ['good'], not = ['washer']; // which can cost more than $999
export default {
  id: 'boiling-point', name: 'Boiling Point', hue: 'O', line: 'Every miss heats the kettle',
  art: p('M26 44 L72 44 L80 86 L18 86Z', PAL.O) + p('M22 60 L4 44 L12 38 L26 52Z', PAL.O) + l('M32 44 Q50 14 68 44', PAL.K, 6) + r(18, 86, 62, 6, PAL.K) + r(44, 50, 10, 26, PAL.W, 5) + c(49, 75, 8, PAL.W) + c(49, 75, 5, PAL.R) + l('M49 75 L49 61', PAL.R, 4) + l('M8 32 q-6 -8 0 -14 M18 30 q-5 -8 1 -15', PAL.S, 4),
  rules: [`Two prizes, one kettle. Type a price between $${LEAST} and $${MOST}, and keep going until you hit it to the dollar.`, 'Miss and you’ll hear higher or lower, and the kettle gets hotter: 10° if you were within $25, 30° if you were within $100, 40° if you weren’t.', `It starts at ${COLD}° and whistles at ${BOIL}°. A prize you’ve priced by then is yours, but it takes both to win.`],
  tiers, not,
  deal: (rnd, price) => ({ things: draw(rnd, 2, tiers, { not, price }) }),
  async play(s) {
    const two = this.deal(s.rnd, s.opts.price).things;
    s.set.replaceChildren(h(`<div class="stove"><div class="thing"></div><div class="hob"><svg viewBox="0 0 120 130" aria-hidden="true"><g class="steam">${l('M10 40 q-8 -10 0 -18 t0 -18', PAL.D, 4)}${l('M22 36 q-8 -10 0 -18 t0 -18', PAL.D, 4)}</g>${p('M36 62 L92 62 L102 116 L26 116Z', PAL.O)}${p('M32 84 L10 62 L20 54 L37 72Z', PAL.O)}${l('M44 62 Q64 22 84 62', PAL.K, 7)}${r(48, 54, 32, 9, PAL.K, 4)}${r(20, 116, 88, 8, PAL.K)}<text class="deg" x="64" y="98" font-size="20" text-anchor="middle" font-family="Shrikhand, serif" fill="${PAL.W}"></text></svg>
      <div class="gone-up" aria-hidden="true"><div class="mercury"><i></i></div><p class="ends"><span>${COLD}°</span><span>${BOIL}°</span></p><p class="heats"><em>Miss by</em>${HEATS.map(([most, add], k) => `<span>${k === 0 ? `$1–${most}` : k === 1 ? `$${HEATS[0][0] + 1}–${most}` : `$${HEATS[1][0] + 1}+`}<b>+${add}°</b></span>`).join('')}</p></div></div><ol class="tries"></ol></div>`));
    const thing = s.set.querySelector('.thing'), deg = s.set.querySelector('.deg'), bar = s.set.querySelector('.mercury i'), tries = s.set.querySelector('.tries'), steam = s.set.querySelector('.steam'), heats = [...s.set.querySelectorAll('.heats span')];
    const got = []; let at = COLD, guesses = 0;
    const show = add => {
      const k = Math.min(1, (at - COLD) / (BOIL - COLD)); deg.textContent = `${at}°`; bar.style.transform = `scaleX(${k})`; steam.style.opacity = Math.max(0, k * 1.6 - .6);
      heats.forEach((x, i) => x.classList.toggle('lit', HEATS[i][1] === add));
    };
    show();
    const pad = s.keypad(3);
    for (let i = 0; i < 2 && at < BOIL; i++) {
      const it = two[i]; let left = [LEAST, MOST];
      thing.innerHTML = card(it, { cls: 'side' }); tries.replaceChildren(); show();
      s.say(i ? `And this one? The kettle’s still on, at ${at}°.` : `The kettle’s on, at ${COLD}°. Somewhere from $${LEAST} to $${MOST}.`);
      for (;;) {
        const v = await pad.next(); guesses++;
        // The first is only half of it, so the tune for a win waits for the second.
        if (v === it.price) { got.push(it); reveal(thing, it.price, true); if (i) sound.win(true); else sound.ding(); s.say(`${money(v)}. ${i ? 'That’s both, and it never got to whistle.' : 'That’s it exactly.'}`); break; }
        const up = v < it.price, { add } = heat(Math.abs(v - it.price)); left = narrowed(left, v, it.price); at = Math.min(BOIL, at + add); show(add);
        tries.prepend(h(`<li>${money(v)} <b>${up ? '▲' : '▼'}</b></li>`));
        while (tries.scrollWidth > tries.clientWidth) tries.lastChild.remove(); // the latest few, as many as there's room for
        if (at === BOIL) { sound.whistle(); reveal(thing, it.price, false); s.root.classList.add('whistling'); s.say(`${s.one(['And it’s whistling.', 'There’s the whistle.', 'And off it goes, whistling.'])} The going rate was ${money(it.price)}.`); break; }
        sound.sizzle(up, add);
        s.say(`${up ? 'Higher' : 'Lower'} than ${money(v)}, and ${add}° hotter. ${left[0] === left[1] ? `It has to be ${money(left[0])}.` : `Between ${money(left[0])} and ${money(left[1])}.`}`); s.tell(`The kettle’s at ${at}°.`);
      }
      if (i === 0 && got.length) await s.wait(1500);
    }
    pad.stop();
    const spare = BOIL - at;
    const result = { head: ['Boiled over', 'Half a pot', 'Kept its cool'][got.length], won: got.length === 2, items: got, score: got.length === 2 ? spare : null, mark: ['🟥', '🟨', '🟩'][got.length], line: got.length === 2 ? `Both prizes in ${guesses} guesses, with ${spare}° to spare.` : got.length ? 'One prize before the whistle. It takes both to win.' : 'It whistled first.' };
    s.settle(result); await s.wait(900); return s.finish('Take it off the heat', result);
  },
  record: g => g.best == null ? wins(g) : `Best: both, ${g.best}° to spare`,
};
