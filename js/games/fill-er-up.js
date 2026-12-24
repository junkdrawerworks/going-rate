// Fill ’Er Up: hold the pump and stop on the dollar. Two squeezes, and the hose always drips a little.
import { r, c, l, p, PAL } from '../items.js';
import { aloud, cents, h, holdTo } from '../stage.js';
import * as sound from '../sound.js';

// Dollars a second, t seconds into a squeeze: a trickle that opens right up.
export const flow = t => 1 + 7 * Math.min(1, t / 2.5) ** 1.5;
// What that comes to after t seconds, however many frames they were drawn in.
export const pumped = t => t < 2.5 ? t + 7 * (t / 2.5) ** 2.5 : 9.5 + 8 * (t - 2.5);
// What the nozzle lets go after you do.
export const drip = (t, rnd) => Math.round(flow(t) * (.01 + rnd() * .035) * 100) / 100;
export const grade = left => left < 0 ? 0 : left <= .1 ? 3 : left <= 1 ? 2 : 1;
export const TRUCKS = [['a hatchback', .35], ['a pickup', .5], ['a box truck', .65], ['an eighteen-wheeler', .8]];
export default {
  id: 'fill-er-up', name: 'Fill ’Er Up', hue: 'R', line: 'Stop the pump on the dollar',
  art: r(18, 10, 44, 80, PAL.R, 5) + r(24, 18, 32, 20, PAL.W) + `<text x="40" y="32" font-size="10" text-anchor="middle" font-family="Shrikhand, serif" fill="${PAL.K}">20.00</text>` + r(12, 88, 56, 5, PAL.K) + c(40, 60, 11, PAL.M) + l('M62 30 Q78 28 76 50 V72 Q76 82 84 80 Q92 78 90 62 L86 40', PAL.K, 5) + p('M80 30 L94 26 L94 40 L84 44Z', PAL.D),
  rules: ['Hold the button to pump, and let go to stop. It starts slow and opens up.', 'Get as close to the number on the sign as you can without a cent over. The nozzle drips a bit after you let go.', 'You have two squeezes. Within ten cents fills the tank: $1,000. Within a dollar is $250.'],
  showRule: 'The closer you stop, the bigger the truck you get for the last part.',
  flow, drip, grade,
  async play(s) {
    // Both squeezes' drips are rolled now, so today's pump is the same pump for everyone.
    const goal = 20 + Math.floor(s.rnd() * 6) * 5, drips = [s.rnd(), s.rnd()];
    s.set.replaceChildren(h(`<div class="station"><div class="pump"><p class="sign">Stop at <b>${cents(goal)}</b></p><div class="wheels" aria-live="off"></div><p class="gal"><span>0.000</span> gallons</p><svg viewBox="0 20 200 108" aria-hidden="true">${c(70, 66, 42, PAL.M)}${c(70, 66, 35, PAL.W)}${p('M70 38 q-18 26 -18 38 a18 18 0 0 0 36 0 q0 -12 -18 -38Z', PAL.O)}<g class="hose">${l('M150 0 V70 Q150 120 176 108 Q196 98 186 60', PAL.K, 9)}${p('M170 44 L196 34 L200 60 L180 68Z', PAL.D)}</g><g class="drops">${[0, 1, 2].map(i => p(`M168 ${64 + i * 16} q-5 7 0 10 q5 -3 0 -10Z`, PAL.O)).join('')}</g></svg></div></div>`));
    const wheels = s.set.querySelector('.wheels'), gal = s.set.querySelector('.gal span'), pump = s.set.querySelector('.pump');
    let v = 0;
    const show = () => { const str = v.toFixed(2).padStart(5, '0'); wheels.innerHTML = '<i>$</i>' + [...str].map(ch => ch === '.' ? '<i>.</i>' : `<b>${ch}</b>`).join(''); gal.textContent = (v / 3.199).toFixed(3); }; show();
    for (let go = 0; go < 2; go++) {
      const had = v; let off = Infinity, t = 0, clicks = 0, slipped, answer;
      s.say(go ? `${aloud(goal - v)} to go. One more squeeze, or leave it there.` : `Stop at ${cents(goal)}, and not a cent over. ${holdTo('pump')}`);
      const start = () => { off = Infinity; slipped = false; pump.classList.add('running'); s.say(''); answer(true); }, stop = at => { off = at; };
      // The button that pumps is in the same place both times, so a thumb that's still there pumps again. Somebody who holds
      // the other one down meant to pump too.
      if (go) { const leave = h('<button type="button" class="btn plain">Leave it there</button>'); s.press(leave, () => answer(false), () => s.say('A tap leaves it there. To pump, hold the one below.')); s.hold('Hold to top it off', start, stop, { above: leave, down: 'Stop' }); }
      // A tap on the first one isn't a squeeze: the pump goes back to nothing. A short second one is a real top-up.
      else s.hold('Hold to pump', start, stop, { above: h('<p>Two squeezes</p>'), down: 'Stop', slip() { slipped = true; v = t = clicks = 0; show(); pump.classList.remove('running'); s.say('Hold it down to pump.'); } });
      let pressed;
      do {
        pressed = await new Promise(done => { answer = done; });
        if (pressed) await s.loop(dt => { if (slipped) return true; t += dt; v = had + pumped(t); show(); const k = Math.floor(v * 4); if (k !== clicks) { clicks = k; sound.tick(.07, 1800); } return v > goal + 6; }, () => off);
      } while (slipped);
      if (!pressed) break;
      s.ctl.replaceChildren(); pump.classList.remove('running'); pump.classList.add('dripping'); sound.thunk();
      v = Math.round((v + drip(t, () => drips[go])) * 100) / 100; show();
      await s.wait(900); pump.classList.remove('dripping');
      if (v >= goal) break;
    }
    s.ctl.replaceChildren();
    const left = Math.round((goal - v) * 100) / 100, g = grade(left), cash = [0, 0, 250, 1000][g];
    if (g > 1) sound.win(g === 3); else sound.lose();
    const [to, driving] = s.opts.show ? [` That gets you ${TRUCKS[g][0]}.`, ` You’re driving ${TRUCKS[g][0]}.`] : ['', ''];
    s.say(g === 0 ? `${aloud(-left)} over. It’s on your shoes.${to}` : left === 0 ? `On the dot.${to}` : `${aloud(left)} short.${to}`);
    return s.finish('Hang up the hose', { won: g > 1, items: [], cash, score: g ? left : null, low: true, grade: g, mark: ['🟥', '🟨', '🟩', '🟩'][g], line: `${g === 0 ? `${aloud(-left)} over.` : left === 0 ? 'Stopped on the dot.' : `Stopped ${aloud(left)} short.`}${driving}` });
  },
  record: g => g.best == null ? '' : g.best ? `Closest: ${aloud(g.best)}` : 'Closest: on the dot',
};
