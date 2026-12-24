// Measure Up: a hook runs up and down a tape measure marked in dollars. Lock it when the price is between its jaws.
import { r, c, l, p, PAL } from '../items.js';
import { card, reveal, money, h, control } from '../stage.js';
import * as sound from '../sound.js';

export function layout(price, rnd) {
  const span = Math.round(price * (1.1 + rnd() * .3) / 100) * 100 || 100, at = .15 + rnd() * .7;
  const lo = Math.max(0, Math.round((price - span * at) / 50) * 50);
  return { lo, hi: lo + span, jaw: Math.round(span * .13 / 10) * 10 };
}
// Where the hook is, 0 to 1 and back, after t passes.
export const swing = t => { const k = t % 2; return k < 1 ? k : 2 - k; };
const tiers = ['grand'], not = ['car', 'pickup', 'camper', 'boat'];
export default {
  id: 'measure-up', name: 'Measure Up', hue: 'M', line: 'Stop the tape on the price',
  art: r(6, 30, 50, 52, PAL.M, 12) + c(31, 56, 17, PAL.K) + c(31, 56, 11, PAL.O) + r(50, 68, 46, 14, '#f7d774', 1) + l('M60 68 v7 M68 68 v5 M76 68 v7 M84 68 v5', PAL.K, 2) + r(92, 62, 5, 26, PAL.S, 1),
  rules: ['One prize, and a tape measure marked in dollars instead of inches.', 'The hook slides up the tape and back. Press Lock when you think the price is between its jaws.', 'You get two locks. Miss the first and you’ll hear which way the price is. Catch it with either and the prize is yours.'],
  layout, swing, tiers, not,
  async play(s) {
    const it = s.draw(1, tiers, { not })[0], { lo, hi, jaw } = layout(it.price, s.rnd);
    const X = v => 14 + (v - lo) / (hi - lo) * 312, ticks = [];
    const big = [100, 200, 500, 1000, 2000].find(b => (hi - lo) / b <= 6) || 5000;
    for (let v = Math.ceil(lo / (big / 5)) * (big / 5); v <= hi; v += big / 5) ticks.push(v % big ? l(`M${X(v)} 40 v10`, PAL.K, 1.4) : l(`M${X(v)} 40 v18`, PAL.K, 2) + `<text x="${X(v)}" y="76" font-size="13" font-weight="800" text-anchor="middle" fill="${PAL.K}">${v >= 1000 ? `${v / 1000}K` : v}</text>`);
    s.set.replaceChildren(h(`<div class="bench">${card(it)}<svg class="ruler" viewBox="0 0 340 116"><rect x="2" y="40" width="336" height="46" fill="#f7d774"/><rect x="2" y="82" width="336" height="4" fill="${PAL.M}"/>${ticks.join('')}<g class="marks"></g>
      <g class="hook"><rect x="0" y="30" width="${X(lo + jaw) - X(lo)}" height="66" fill="#e2622b55" stroke="${PAL.O}" stroke-width="4" rx="3"/><rect x="-5" y="24" width="9" height="78" rx="2" fill="${PAL.D}"/><rect x="${X(lo + jaw) - X(lo) - 4}" y="24" width="9" height="78" rx="2" fill="${PAL.D}"/></g></svg><p class="reading"></p></div>`));
    const hook = s.set.querySelector('.hook'), reading = s.set.querySelector('.reading'), marks = s.set.querySelector('.marks');
    let t = 0;
    for (let go = 0; go < 2; go++) {
      let locked = false, from = lo, clicks = 0;
      const b = h('<button type="button" class="btn big main">Lock</button>'), lock = ev => { ev.preventDefault(); locked = true; };
      s.show(b);
      // It locks as the finger comes down, not when it's lifted.
      s.listen(b, 'pointerdown', ev => { if (!(ev.button > 0) && !s.early()) lock(ev); }); s.press(b, lock);
      s.listen(window, 'keydown', ev => { if (ev.key === ' ' && b.isConnected && (control(ev) || b) === b) lock(ev); });
      if (!go) s.say('Out it goes. Lock it when the price is between the jaws.');
      await s.loop(dt => {
        t += dt / (4.2 - go * .4);
        from = Math.round((lo + swing(t) * (hi - lo - jaw)) / 10) * 10;
        hook.setAttribute('transform', `translate(${X(lo + swing(t) * (hi - lo - jaw))} 0)`);
        reading.textContent = `${money(from)} to ${money(from + jaw)}`;
        const k = Math.floor(t * 30); if (k !== clicks) { clicks = k; sound.tick(.05); }
        return locked;
      });
      sound.thunk(); s.ctl.replaceChildren(); s.say(`Locked at ${money(from)} to ${money(from + jaw)}.`);
      await s.wait(1100);
      if (it.price >= from && it.price <= from + jaw) {
        reveal(s.set, it.price, true); marks.innerHTML = p(`M${X(it.price)} 38 l-8 -14 h16Z`, PAL.G);
        sound.win(true); s.say(`${money(it.price)}. It measures up.`);
        return s.finish('Wrap it up', { won: true, items: [it], score: null, mark: go ? '🟨' : '🟩', line: `Locked on ${go ? 'the second try' : 'the first try'}.` });
      }
      if (!go) { sound.lose(); s.say(`Not in there. The price is ${it.price > from ? 'higher' : 'lower'}. One more lock.`); await s.choose([['Let it run', 1, 'main']]); }
    }
    reveal(s.set, it.price, false); marks.innerHTML = p(`M${X(it.price)} 38 l-8 -14 h16Z`, PAL.R);
    sound.lose(); s.say(`It was ${money(it.price)}, right there.`);
    return s.finish('Reel it in', { won: false, items: [], score: null, mark: '🟥', line: `The price was ${money(it.price)}.` });
  },
  record: g => `Won ${g.wins} of ${g.plays}`,
};
