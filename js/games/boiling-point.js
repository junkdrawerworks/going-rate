// Boiling Point: say prices until you hit it, higher, lower, before the kettle whistles.
import { r, c, l, p, PAL } from '../items.js';
import { card, reveal, money, h, wins } from '../stage.js';
import * as sound from '../sound.js';

export const SECS = 50, LEAST = 80, MOST = 999;
const tiers = ['good'], not = ['washer']; // which can cost more than $999
export default {
  id: 'boiling-point', name: 'Boiling Point', hue: 'O', line: 'Higher, lower, before it whistles',
  art: p('M26 44 L72 44 L80 86 L18 86Z', PAL.O) + p('M22 60 L4 44 L12 38 L26 52Z', PAL.O) + l('M32 44 Q50 14 68 44', PAL.K, 6) + r(18, 86, 62, 6, PAL.K) + c(49, 66, 11, PAL.W) + l('M49 66 L55 60', PAL.K, 3) + l('M8 32 q-6 -8 0 -14 M18 30 q-5 -8 1 -15', PAL.S, 4),
  rules: ['The kettle goes on with your first guess, and it whistles in 50 seconds.', 'Type a price between $80 and $999. You’ll hear higher or lower. Keep going until you hit it to the dollar.', 'There are two prizes. Whatever you’ve priced when it whistles is yours.'],
  tiers, not,
  async play(s) {
    const two = s.draw(2, tiers, { not });
    s.set.replaceChildren(h(`<div class="stove"><div class="thing"></div><div class="hob"><svg viewBox="0 0 120 130" aria-hidden="true"><g class="steam">${l('M10 40 q-8 -10 0 -18 t0 -18', PAL.D, 4)}${l('M22 36 q-8 -10 0 -18 t0 -18', PAL.D, 4)}</g>${p('M36 62 L92 62 L102 116 L26 116Z', PAL.O)}${p('M32 84 L10 62 L20 54 L37 72Z', PAL.O)}${l('M44 62 Q64 22 84 62', PAL.K, 7)}${r(48, 54, 32, 9, PAL.K, 4)}${r(20, 116, 88, 8, PAL.K)}<text class="deg" x="64" y="98" font-size="20" text-anchor="middle" font-family="Shrikhand, serif" fill="${PAL.W}">68°</text></svg><div class="mercury"><i></i></div></div><ol class="tries"></ol></div>`));
    const thing = s.set.querySelector('.thing'), deg = s.set.querySelector('.deg'), bar = s.set.querySelector('.mercury i'), tries = s.set.querySelector('.tries'), steam = s.set.querySelector('.steam');
    const got = []; let left = SECS, state = 'wait', guesses = 0, over;
    const whistled = new Promise(done => { over = done; });
    const pad = s.keypad(3);
    const clock = () => s.loop(dt => {
      if (state === 'done') return true;
      const was = left; if (state === 'run') left -= dt;
      for (const t of [25, 10]) if (was > t && left <= t) s.tell(`${t} seconds left.`);
      const k = 1 - Math.max(0, left) / SECS;
      deg.textContent = `${Math.round(68 + 144 * k)}°`; bar.style.transform = `scaleX(${k})`; steam.style.opacity = Math.max(0, k * 1.6 - .6);
      if (left <= 0) { state = 'done'; over('whistle'); return true; }
    });
    clock();
    for (let i = 0; i < 2 && state !== 'done'; i++) {
      const it = two[i]; let lo = LEAST, hi = MOST;
      thing.innerHTML = card(it, { cls: 'side' }); tries.replaceChildren();
      s.say(i ? 'And this one? The kettle’s still on.' : 'The kettle goes on with your first guess. Somewhere from $80 to $999.');
      if (i) state = 'run';
      while (state !== 'done') {
        const v = await Promise.race([pad.next(), whistled]);
        if (v === 'whistle') break;
        state = 'run'; guesses++;
        if (v === it.price) { got.push(it); reveal(thing, it.price, true); state = 'wait'; sound.win(i > 0); s.say(`${money(v)}. ${i ? 'That’s both, and it never got to whistle.' : 'That’s it exactly.'}`); break; }
        if (v < it.price) lo = Math.max(lo, v + 1); else hi = Math.min(hi, v - 1);
        sound.tick(.2, v < it.price ? 3400 : 1500);
        s.say(`${v < it.price ? 'Higher' : 'Lower'} than ${money(v)}. ${lo === hi ? `It has to be ${money(lo)}.` : `Between ${money(lo)} and ${money(hi)}.`}`);
        tries.prepend(h(`<li>${money(v)} <b>${v < it.price ? '▲' : '▼'}</b></li>`));
      }
      if (i === 0 && got.length) await s.wait(1500);
      if (state === 'done') { sound.whistle(); reveal(thing, it.price, false); s.root.classList.add('whistling'); s.say(`${s.one(['And it’s whistling.', 'There’s the whistle.', 'And off it goes, whistling.'])} The going rate was ${money(it.price)}.`); }
    }
    const spare = Math.max(0, Math.round(left)); state = 'done'; pad.stop();
    const result = { head: ['Boiled over', 'Half a pot', 'Just in time'][got.length], won: got.length > 0, items: got, score: got.length === 2 ? spare : null, mark: ['🟥', '🟨', '🟩'][got.length], line: got.length === 2 ? `Both prizes in ${guesses} guesses, with ${spare} second${spare === 1 ? '' : 's'} left.` : got.length ? 'One prize before the whistle.' : 'It whistled first.' };
    s.settle(result); await s.wait(900); return s.finish('Take it off the heat', result);
  },
  record: g => g.best == null ? wins(g) : `Best: both, ${g.best}s left`,
};
