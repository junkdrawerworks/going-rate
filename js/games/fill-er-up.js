// Fill ’Er Up: hold the pump and stop on the dollar. Two squeezes, and the hose always drips a little.
import { r, c, l, p, PAL } from '../items.js';
import { aloud, calm, cents, h, holdTo, wins } from '../stage.js';
import * as sound from '../sound.js';

// What a gallon of regular goes for in late 2026, and how a gas station writes it. It only turns the gallons over.
export const GALLON = 3.459;
const GAS = `Regular, ${cents(Math.floor(GALLON * 100) / 100)} ${Math.round(GALLON * 1000) % 10}/10 a gallon`;
// Dollars a second, t seconds into a squeeze: a trickle that opens right up.
export const flow = t => { const k = Math.min(1, t / 2.5); return 1 + 7 * k * Math.sqrt(k); };
// What that comes to after t seconds, however many frames they were drawn in.
export const pumped = t => { const k = t / 2.5; return k < 1 ? t + 7 * k * k * Math.sqrt(k) : 9.5 + 8 * (t - 2.5); };
// What the nozzle lets go after you do.
export const drip = (t, rnd) => Math.round(flow(t) * (.01 + rnd() * .035) * 100) / 100;
// How near the sign is a full tank, how near is near enough, and what each comes to.
export const FULL = .1, NEAR = 1, PAYS = [0, 0, 250, 1000];
export const grade = left => left < 0 ? 0 : left <= FULL ? 3 : left <= NEAR ? 2 : 1;
export const TRUCKS = [['a hatchback', .35], ['a pickup', .5], ['a box truck', .65], ['an eighteen-wheeler', .8]];
export default {
  id: 'fill-er-up', name: 'Fill ’Er Up', hue: 'R', line: 'Stop the pump on the dollar',
  art: r(18, 10, 44, 80, PAL.R, 5) + r(24, 18, 32, 20, PAL.W) + `<text x="40" y="32" font-size="10" text-anchor="middle" font-family="Shrikhand, serif" fill="${PAL.K}">20.00</text>` + r(12, 88, 56, 5, PAL.K) + c(40, 60, 11, PAL.M) + l('M62 30 Q78 28 76 50 V72 Q76 82 84 80 Q92 78 90 62 L86 40', PAL.K, 5) + p('M80 30 L94 26 L94 40 L84 44Z', PAL.D),
  rules: ['Hold the button to pump, and let go to stop. It starts slow and opens up.', 'Get as close to the number on the sign as you can without a cent over. The nozzle drips a bit after you let go.', 'You have two squeezes. Within ten cents fills the tank: $1,000. Within a dollar is $250.'],
  leaving: 'Leave with the pump running, and it stops there.',
  showRule: 'The closer you stop, the bigger the truck you get for the last part.',
  flow, drip, grade, timed: true, tiers: [], // it pays in cash, and a truck
  // Both squeezes' drips are rolled at the start, so today's pump is the same pump for everyone.
  deal: rnd => ({ things: [], goal: 20 + Math.floor(rnd() * 6) * 5, drips: [rnd(), rnd()] }),
  async play(s) {
    const { goal, drips } = this.deal(s.rnd);
    s.set.replaceChildren(h(`<div class="station"><div class="pump"><p class="sign">Stop at <b>${cents(goal)}</b></p><div class="wheels" aria-live="off"></div><p class="gal"><span>0.000</span> gallons<br>${GAS}</p><svg viewBox="0 20 200 108" aria-hidden="true">${c(70, 66, 42, PAL.M)}${c(70, 66, 35, PAL.W)}${p('M70 38 q-18 26 -18 38 a18 18 0 0 0 36 0 q0 -12 -18 -38Z', PAL.O)}${l('M134 128 V54 Q134 28 153 28 Q172 28 172 50', PAL.K, 9)}${r(122, 121, 24, 7, PAL.K, 1)}${l('M164 60 Q152 66 163 76', PAL.K, 3)}${p('M162 46 H182 L179 76 H165Z', PAL.D)}${r(168, 74, 8, 12, PAL.S, 1)}<g class="drops">${[0, 1, 2].map(i => p(`M172 ${88 + i * 13} q-7 11 0 11 q7 0 0 -11Z`, PAL.M)).join('')}</g></svg></div></div>`));
    const wheels = s.set.querySelector('.wheels'), gal = s.set.querySelector('.gal span'), pump = s.set.querySelector('.pump');
    let v = 0;
    const show = () => { const str = v.toFixed(2).padStart(5, '0'); wheels.innerHTML = '<i>$</i>' + [...str].map(ch => ch === '.' ? '<i>.</i>' : `<b>${ch}</b>`).join(''); gal.textContent = (v / GALLON).toFixed(3); }; show();
    // What it comes to with this much on the pump.
    const outcome = v => {
      const left = Math.round((goal - v) * 100) / 100, g = grade(left), truck = s.opts.show ? TRUCKS[g][0] : '';
      const to = truck && ` That gets you ${truck}.`, driving = truck && (PAYS[g] ? ` You’re driving ${truck}.` : ' That’s your truck for the last part.');
      // When it pays nothing in a show, what it got you is the truck.
      const head = PAYS[g] || !truck ? ['Overfilled', 'Running low', 'Close enough', 'Full tank'][g] : truck[0].toUpperCase() + truck.slice(1);
      // What's in hand, for somebody deciding whether to leave it there.
      const pay = ['', '', '$250', 'the full $1,000'][g], hand = [pay, truck].filter(Boolean).join(' and ');
      const so = `${aloud(left)} to go. ${hand ? `That’s ${hand}${g === 3 ? '' : ' as it stands'}.` : 'One more squeeze, or leave it there.'}`;
      return { left, g, to, so, hand, result: { head, won: g > 1, items: [], cash: PAYS[g], score: g ? left : null, low: true, grade: g, mark: ['🟥', '🟥', '🟨', '🟩'][g],
        line: `${g === 0 ? `${aloud(-left)} over.` : left === 0 ? 'Stopped on the dot.' : `Stopped ${aloud(left)} short.`}${driving}` } };
    };
    // One squeeze: how many seconds it lasted, or false for leaving it there.
    const squeeze = async go => {
      const had = v; let off = Infinity, t = 0, clicks = 0, slipped, answer;
      s.say(go ? outcome(v).so : `Stop at ${cents(goal)}, and not a cent over. ${holdTo('pump')}`);
      const start = () => { off = Infinity; slipped = false; s.mark(0, true); pump.classList.add('running'); s.say(''); answer(true); }, stop = at => { off = at; };
      // The button that pumps is in the same place both times, so a thumb that's still there pumps again. Somebody who holds
      // the other one down meant to pump too.
      if (go) { const leave = h('<button type="button" class="btn plain">Leave it there</button>'); s.press(leave, () => answer(false), () => s.say('A tap leaves it there. To pump, hold the one below.')); s.hold('Hold to top it off', start, stop, { above: leave, down: 'Stop' }); }
      // A tap on the first one isn't a squeeze: the pump goes back to nothing. A short second one is a real top-up.
      else s.hold('Hold to pump', start, stop, { above: h('<p>Two squeezes</p>'), down: 'Stop', slip() { slipped = true; s.mark(); v = t = clicks = 0; show(); pump.classList.remove('running'); s.say('Hold it down to pump.'); } });
      let pressed;
      do {
        pressed = await new Promise(done => { answer = done; });
        if (pressed) await s.loop(dt => { if (slipped) return true; t += dt * s.pace; v = had + pumped(t); s.mark(t); show(); const k = Math.floor(v * 4); if (k !== clicks) { clicks = k; sound.tick(.07, 1800); } return v > goal + 6; }, () => off);
      } while (slipped);
      return pressed && t;
    };
    for (let go = 0; go < 2; go++) {
      // While it's running, leaving stops it.
      const had = v, t = await s.move(() => squeeze(go), x => (typeof x === 'number' && x >= 0) || (go > 0 && x === false)); if (t === false) break;
      v = had + pumped(t); show();
      s.ctl.replaceChildren(); pump.classList.remove('running'); pump.classList.add('dripping'); sound.thunk();
      // The drip goes on the wheels a cent at a time, slower and slower. What it comes to is known from the start.
      const end = Math.round((v + drip(t, () => drips[go])) * 100) / 100, last = go > 0 || end >= goal; let shown = -1, quiet = 0;
      if (last) s.settle(outcome(end).result);
      s.say('Drip…');
      if (!calm()) await s.glide(v, end, .9, x => { v = x; show(); const k = Math.round(v * 100); if (k !== shown && s.clock() > quiet) { shown = k; quiet = s.clock() + 70; sound.drop(); } });
      v = end; show(); await s.wait(calm() ? 900 : 250); pump.classList.remove('dripping');
      if (last) break;
    }
    s.ctl.replaceChildren(); const { left, g, to, hand, result } = outcome(v);
    if (g !== 1) pump.classList.add(g ? 'good' : 'bad');
    if (g > 1) sound.win(g === 3); else sound.lose();
    s.say(g === 0 ? `${aloud(-left)} over. ${s.one(['It’s on your shoes.', 'The attendant is getting the sand.', 'That’s in the gutter now.'])}${to}` : g === 3 ? `${left ? `${aloud(left)} short. Call that full.` : 'On the dot. That’s a full tank.'}${to}` : `${aloud(left)} short.${g === 2 ? ` That’s good for ${hand}.` : to}`);
    return s.finish('Hang up the hose', result);
  },
  record: g => g.best == null ? wins(g) : g.best ? `Closest: ${aloud(g.best)}` : 'Closest: on the dot',
};
