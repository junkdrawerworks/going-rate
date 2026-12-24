// Measure Up: a hook runs up and down a tape measure marked in dollars. Lock it when the price is between its jaws.
import { draw, r, c, l, p, PAL } from '../items.js';
import { card, reveal, money, h, control, when, wins } from '../stage.js';
import { exp, ln } from '../rng.js';
import * as sound from '../sound.js';

// The tape is anywhere from 0.6 to 1.8 times as long as the price, and the jaws from a tenth of it to a quarter, whatever the
// tape is. Neither goes by the other, and both vary, or a sum would do instead of knowing what the thing costs.
export function layout(price, rnd) {
  const some = (from, to) => price * from * exp(ln(to / from) * rnd()), span = Math.round(some(.6, 1.8) / 100) * 100 || 100, jaw = Math.round(some(.1, .25) / 10) * 10, at = .15 + rnd() * .7;
  const lo = Math.max(0, Math.round((price - span * at) / 50) * 50);
  return { lo, hi: lo + span, jaw };
}
// Where the hook is, 0 to 1 and back, after t passes.
export const swing = t => { const k = t % 2; return k < 1 ? k : 2 - k; };
// And where its jaws open then, in dollars, to the nearest ten.
export const hooked = ({ lo, hi, jaw }, t) => Math.round((lo + swing(t) * (hi - lo - jaw)) / 10) * 10;
const LATE = 150; // ms: how far back a lock can reach
const tiers = ['grand'], not = ['car', 'pickup', 'camper', 'boat'];
export default {
  id: 'measure-up', name: 'Measure Up', hue: 'M', line: 'Stop the tape on the price',
  art: r(6, 30, 50, 52, PAL.M, 12) + c(31, 56, 17, PAL.K) + c(31, 56, 11, PAL.O) + r(50, 68, 46, 14, '#f7d774', 1) + l('M60 68 v7 M68 68 v5 M76 68 v7 M84 68 v5', PAL.K, 2) + r(92, 62, 5, 26, PAL.S, 1),
  rules: ['One prize, and a tape measure marked in dollars instead of inches.', 'The hook slides up the tape and back. Press Lock when you think the price is between its jaws.', 'You get two locks. Miss the first and you’ll hear which way the price is. Catch it with either and the prize is yours.'],
  leaving: 'Leave before you lock it, and the hook sets off again.',
  layout, swing, tiers, not, timed: true,
  deal(rnd, price) { const things = draw(rnd, 1, tiers, { not, price }); return { things, ...layout(things[0].price, rnd) }; },
  async play(s) {
    const { things: [it], ...tape } = this.deal(s.rnd, s.opts.price), { lo, hi, jaw } = tape;
    const X = v => 14 + (v - lo) / (hi - lo) * 312, wide = X(lo + jaw) - X(lo), ticks = [];
    const big = [100, 200, 500, 1000, 2000].find(b => (hi - lo) / b <= 6) || 5000;
    for (let v = Math.ceil(lo / (big / 5)) * (big / 5); v <= hi; v += big / 5) ticks.push(v % big ? l(`M${X(v)} 40 v10`, PAL.K, 1.4) : l(`M${X(v)} 40 v18`, PAL.K, 2) + `<text x="${X(v)}" y="76" font-size="13" font-weight="800" text-anchor="middle" fill="${PAL.K}">${v >= 1000 ? `${v / 1000}K` : v}</text>`);
    s.set.replaceChildren(h(`<div class="bench">${card(it)}<svg class="ruler" viewBox="0 0 340 116"><rect x="2" y="40" width="336" height="46" fill="#f7d774"/><rect x="2" y="82" width="336" height="4" fill="${PAL.M}"/><g class="missed"></g>
      <g class="hook"><rect x="0" y="32" width="${wide}" height="62" fill="#e2622b55" stroke="${PAL.O}" stroke-width="3" rx="3"/>${[-5, wide - 4].map(x => r(x, 20, 9, 38, PAL.D) + r(x, 88, 9, 14, PAL.D)).join('')}</g>${ticks.join('')}<g class="marks"></g></svg><p class="reading"></p></div>`));
    const hook = s.set.querySelector('.hook'), reading = s.set.querySelector('.reading'), marks = s.set.querySelector('.marks');
    // Where the price was all along, over the top of everything.
    const point = hue => { const x = X(it.price); marks.innerHTML = `<g class="here">${l(`M${x} 40 V86`, PAL.W, 6)}${l(`M${x} 40 V86`, hue, 3)}<path d="M${x} 44 l-14 -22 h8 v-14 h12 v14 h8Z" fill="${hue}" stroke="${PAL.W}" stroke-width="3" stroke-linejoin="round"/></g>`; };
    let t = 0, from = lo;
    // The hook, t passes along.
    const put = () => { const at = lo + swing(t) * (hi - lo - jaw); from = hooked(tape, t); hook.setAttribute('transform', `translate(${X(at)} 0)`); reading.textContent = `${money(from)} to ${money(from + jaw)}`; };
    const run = async go => {
      let locked = Infinity, clicks = 0;
      const b = h('<button type="button" class="btn big main">Lock</button>'), lock = ev => { ev.preventDefault(); locked = Math.min(locked, Math.max(when(ev), performance.now() - LATE)); s.hurry?.(); };
      s.show(b);
      // It locks as the finger comes down, not when it's lifted, and where the hook was then, not where it has got to by the
      // time the phone says so.
      s.listen(b, 'pointerdown', ev => { if (!(ev.button > 0) && !s.early(ev)) lock(ev); }); s.press(b, lock);
      s.listen(window, 'keydown', ev => { if (ev.key === ' ' && b.isConnected && (control(ev) || b) === b) lock(ev); });
      if (!go) s.say('Out it goes. Lock it when the price is between the jaws.');
      await s.loop(dt => {
        t += dt * s.pace / (4.2 - go * .4); put();
        const k = Math.floor(t * 30); if (k > clicks) { clicks = k; sound.tick(.05); }
      }, () => locked);
      return t;
    };
    for (let go = 0; go < 2; go++) {
      // The move is how far it had run when it was locked.
      const from0 = t; t = await s.move(() => run(go), v => v >= from0); put();
      sound.thunk(); s.ctl.replaceChildren(); s.say(`Locked at ${money(from)} to ${money(from + jaw)}.`);
      const off = it.price < from ? from - it.price : it.price - from - jaw, got = off <= 0, near = off < (hi - lo) / 10;
      const result = got ? { head: 'It measures up', won: true, items: [it], score: null, mark: go ? '🟨' : '🟩', line: `Locked on ${go ? 'the second try' : 'the first try'}.` } : go ? { head: 'It didn’t measure up', won: false, items: [], score: null, mark: '🟥', line: `The price was ${money(it.price)}.${near ? ` You missed it by ${money(off)}.` : ''}` } : null;
      if (result) s.settle(result);
      await s.wait(1100);
      if (got) {
        reveal(s.set, it.price, true); point('#4d7a1f');
        sound.win(true); s.say(`${money(it.price)}. It measures up.`);
        return s.finish('Wrap it up', result);
      }
      if (go) {
        reveal(s.set, it.price, false); point(PAL.R);
        sound.lose(); s.say(`It was ${money(it.price)}${near ? `. You missed it by ${money(off)}.` : ', right there.'}`);
        return s.finish('Reel it in', result);
      }
      // The first lock stays on the tape, crossed out, so the second needn't go there again.
      s.set.querySelector('.missed').innerHTML = `<rect x="${X(from)}" y="40" width="${wide}" height="46" fill="#fff6e2d9"/>${l(`M${X(from) + 3} 83 L${X(from) + wide - 3} 43`, '#b3301f88', 2.5)}`;
      sound.lose(); s.say(`Not in there. The price is ${it.price > from ? 'higher' : 'lower'}. One more lock.`); await s.choose([['Let it run', 1, 'main']]);
    }
  },
  record: wins,
};
