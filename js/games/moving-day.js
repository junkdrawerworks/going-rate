// Moving Day: six prizes on the lawn and a truck with a limit in dollars. Everything you load is yours if it doesn't go over.
import { draw, r, c, l, p, PAL, picture } from '../items.js';
import { calm, money, tag, h, wins } from '../stage.js';
import { TRUCKS } from './fill-er-up.js';
import * as sound from '../sound.js';

export function limitFor(prices, share) {
  const sum = prices.reduce((a, b) => a + b, 0), low = Math.min(...prices);
  return Math.max(Math.ceil(low * 1.15 / 100) * 100, Math.round(sum * share / 100) * 100);
}
// 'over', 'fine', or 'full' (at least 90% of the limit, which brings the rest of the lawn along).
export const FULL = .9;
export const load = (total, limit) => total > limit ? 'over' : total >= limit * FULL ? 'full' : 'fine';
// The most that can be loaded without going over.
export const best = (prices, limit) => { let top = 0; for (let m = 1; m < 1 << prices.length; m++) { const t = prices.reduce((a, v, k) => a + (m >> k & 1 ? v : 0), 0); if (t <= limit && t > top) top = t; } return top; };

const wheels = (q, ...xs) => xs.map(x => c(x, 105 - q, q, PAL.K) + c(x, 105 - q, q * .47, PAL.S)).join('');
const lettering = (x, y) => `<text x="${x}" y="${y}" font-size="18" text-anchor="middle" font-family="Shrikhand, serif" fill="${PAL.K}">GOING, GONE</text>`;
// What the pump got you, smallest first, as in TRUCKS.
const DRAWN = [
  p('M28 84 V60 L46 32 H118 L146 58 L184 63 Q194 65 194 76 V84Z', PAL.O) + r(28, 70, 166, 5, PAL.M, 0) + p('M55 39 H80 V58 H42Z', PAL.L) + p('M86 39 H115 L135 58 H86Z', PAL.L) + r(186, 66, 8, 6, PAL.W, 1) + r(22, 82, 176, 6, PAL.K) + wheels(15, 62, 160),
  r(8, 50, 98, 36, PAL.M, 3) + r(4, 47, 104, 6, PAL.K) + p('M102 86 V28 H146 L168 54 L202 59 Q210 61 210 70 V86Z', PAL.M) + p('M111 36 H142 L157 54 H111Z', PAL.L) + r(8, 66, 202, 7, PAL.O, 0) + r(202, 61, 8, 6, PAL.W, 1) + r(2, 84, 212, 6, PAL.K) + wheels(15, 46, 174),
  r(4, 10, 144, 76, PAL.W, 4) + r(4, 56, 144, 9, PAL.O, 0) + r(4, 65, 144, 6, PAL.M, 0) + lettering(76, 42) + p('M150 34 L188 34 L206 60 L214 62 L214 86 L150 86Z', PAL.T) + p('M160 41 L184 41 L196 60 L160 60Z', PAL.L) + r(0, 84, 216, 6, PAL.K) + wheels(15, 40, 178),
  r(2, 18, 152, 64, PAL.W, 3) + r(2, 58, 152, 8, PAL.O, 0) + r(2, 66, 152, 5, PAL.M, 0) + lettering(78, 46) + r(158, 12, 5, 40, PAL.S, 2) + p('M160 84 V34 H188 L194 56 L214 60 Q218 61 218 68 V84Z', PAL.R) + p('M168 41 H184 L189 57 H168Z', PAL.L) + r(0, 81, 219, 5, PAL.K) + wheels(10, 14, 36, 142, 164, 204),
];
const truck = g => `<svg class="truck" viewBox="0 0 220 110" aria-hidden="true">${DRAWN[g]}</svg>`;
export default {
  id: 'moving-day', name: 'Moving Day', hue: 'T', line: 'Load the truck, mind the limit',
  art: r(2, 24, 62, 46, PAL.W, 3) + r(2, 52, 62, 7, PAL.O, 0) + p('M66 38 L84 38 L94 54 L98 56 L98 70 L66 70Z', PAL.T) + p('M71 43 L82 43 L89 54 L71 54Z', PAL.L) + r(0, 69, 99, 5, PAL.K) + c(20, 77, 10, PAL.K) + c(20, 77, 4, PAL.S) + c(80, 77, 10, PAL.K) + c(80, 77, 4, PAL.S),
  rules: ['Six prizes on the lawn, no prices, and a truck that can only take so many dollars’ worth.', 'Tap what you want loaded, then drive off. Stay under the limit and everything on the truck is yours.', 'Go over and the axle breaks: you lose the lot. Load at least 90% of the limit, if the lawn can do it, and the neighbors bring over whatever you left behind.'],
  showRule: 'A thing costs the same all through a show, so a price you’ve been told tonight still holds. The best load there is gets the green square, even under 90%.',
  limitFor, load, best, tiers: ['good', 'grand'],
  // `grade` is how the pump went, which picks the truck. By itself it's any but the smallest.
  deal(rnd, price, grade) {
    const things = [...draw(rnd, 3, ['grand'], { gap: 1.1, price }), ...draw(rnd, 3, ['good'], { price })].sort((a, b) => a.item.name < b.item.name ? -1 : 1);
    const g = grade ?? 1 + Math.floor(rnd() * 3); return { things, g, limit: limitFor(things.map(i => i.price), TRUCKS[g][1]) };
  },
  async play(s) {
    const { things: six, g, limit } = this.deal(s.rnd, s.opts.price, s.opts.grade), [name] = TRUCKS[g];
    s.set.replaceChildren(h(`<div class="move"><p class="goal ${g === 3 ? 'long' : ''}">${s.opts.show ? `You got the ${name.slice(name.indexOf(' ') + 1)}` : `Today it’s ${name}`}. Limit <b>${money(limit)}</b></p><div class="gauge" role="img"><i></i><b>90%</b></div><div class="lawn">${six.map(it => `<button type="button" aria-pressed="false">${picture(it.item)}<b>${it.item.name}</b>${tag('$ ?', 'blank')}</button>`).join('')}</div><div class="road">${truck(g)}</div></div>`));
    // How full the truck is, with a mark where the neighbors come. The mark's the same on every lawn, whether or not this one
    // can get there: knowing which would be a hint about the prices. That's owned up to once the count is over.
    const gauge = s.set.querySelector('.gauge'), fill = v => {
      const w = v ? load(v, limit) : ''; gauge.firstElementChild.style.transform = `scaleX(${Math.min(1, v / limit)})`;
      gauge.classList.toggle('made', w === 'full'); gauge.classList.toggle('bad', w === 'over'); gauge.setAttribute('aria-label', `${Math.floor(v * 100 / limit)}% of the limit. The neighbors come at ${FULL * 100}%.`);
    }; fill(0);
    const els = [...s.set.querySelectorAll('.lawn button')], on = new Set(); let open = true;
    els.forEach((el, i) => s.listen(el, 'click', () => { if (!open) return; on.has(i) ? on.delete(i) : on.add(i); el.setAttribute('aria-pressed', on.has(i)); sound.thunk(); s.sketch([...on]); ready(); }));
    s.say('Tap a prize to load it, and again to take it off.');
    const go = h('<button type="button" class="btn big main" disabled>Load something</button>'), ready = () => { go.disabled = !on.size; go.textContent = on.size ? `Drive off with ${on.size}` : 'Load something'; };
    // The move is what's on the truck. Until it's off, it can be left half loaded.
    const some = v => v?.length > 0 && v.every(i => els[i]), put = v => v.forEach(i => { on.add(i); els[i].setAttribute('aria-pressed', true); });
    const loaded = await s.move(async () => { if (some(s.draft)) put(s.draft); ready(); s.ctl.replaceChildren(go); await new Promise(done => s.listen(go, 'click', done)); return [...on]; }, some);
    put(loaded);
    open = false; s.ctl.replaceChildren(); sound.tap();
    const goal = s.set.querySelector('.goal'), mine = six.filter((_, i) => on.has(i)), all = mine.reduce((a, it) => a + it.price, 0), w = load(all, limit), top = best(six.map(it => it.price), limit), packed = w === 'fine' && all === top;
    // How full it is, and the fullest it could have been. Never rounded up to 90 when it isn't. On about half the lawns nothing
    // gets there, and once the truck's been counted it says so.
    const [filled, most] = [all, top].map(v => Math.floor(v * 100 / limit)), short = w === 'fine' && !packed && load(top, limit) !== 'full';
    const result = { head: { over: 'Broken axle', fine: 'Off it goes', full: 'The whole lawn' }[w], won: w !== 'over', items: w === 'over' ? [] : w === 'full' ? six : mine, score: w === 'over' ? null : filled, mark: w === 'over' ? '🟥' : w === 'full' || packed ? '🟩' : '🟨', line: w === 'over' ? 'Over the limit, and the axle went.' : w === 'full' ? `${filled}% full, and the neighbors brought the rest.` : `${mine.length} prize${mine.length === 1 ? '' : 's'} on the truck, ${filled}% of the limit${packed ? ', and no other load would have come closer' : short ? `. The most this lawn could do was ${most}%` : ''}.` };
    s.settle(result);
    let total = 0;
    const van = s.set.querySelector('.truck'), road = s.set.querySelector('.road'), left = els.map((_, i) => i).filter(i => !on.has(i));
    const show = i => { els[i].querySelector('.tag').outerHTML = tag(money(six[i].price), 'flip'); };
    // A small copy of the picture goes from the lawn to the back of the truck, and what's left on the lawn is its price.
    const aboard = i => {
      els[i].classList.add('aboard'); if (calm()) return;
      const pic = els[i].querySelector('.pic'), [a, b, z] = [pic, van, s.set.firstElementChild].map(x => x.getBoundingClientRect()), k = .22;
      const fly = pic.cloneNode(true); fly.setAttribute('class', 'fly'); Object.assign(fly.style, { left: `${a.left - z.left}px`, top: `${a.top - z.top}px`, width: `${a.width}px`, height: `${a.height}px` }); s.set.firstElementChild.append(fly);
      const x = b.left + b.width * .36 - a.left - a.width / 2, y = b.top + b.height * .5 - a.top - a.height / 2;
      fly.animate([{ transform: 'none' }, { transform: `translate(${x * .4}px, ${y * .4 - 26}px) scale(.8)`, offset: .45 }, { transform: `translate(${x}px, ${y}px) scale(${k})` }], { duration: 350, easing: 'ease-in', fill: 'forwards' });
      s.wait(350).then(() => { fly.remove(); van.classList.remove('sinks'); void van.getBoundingClientRect(); van.classList.add('sinks'); });
    };
    s.say('Let’s see what that comes to.'); s.fromTop();
    for (const i of [...on].sort((a, b) => six[a].price - six[b].price)) {
      await s.wait(950); total += six[i].price; show(i); sound.ding(); aboard(i);
      goal.classList.remove('long'); goal.innerHTML = `<b>${money(total)}</b> of ${money(limit)}`; goal.classList.toggle('bad', total > limit); fill(total); s.tell(`${money(total)}, ${Math.floor(total * 100 / limit)}% of the limit.`);
    }
    await s.wait(800);
    if (load(top, limit) !== 'full') {
      const mark = gauge.lastElementChild; mark.innerHTML = `<span>Most: </span>${most}%`; gauge.style.setProperty('--at', `${top * 100 / limit}%`); mark.classList.toggle('after', most < 50);
      gauge.classList.toggle('made', packed); gauge.setAttribute('aria-label', `${filled}% of the limit. The most this lawn could do was ${most}%.`);
    }
    if (w === 'over') sound.lose(); else sound.win(w === 'full');
    s.say(w === 'over' ? `${money(total - limit)} too much. ${s.one(['That was the axle.', 'And that was the sound of the axle.', 'The axle has handed in its notice.'])}` : w === 'full' ? 'Packed to the doors. Here come the neighbors with the rest of it.' : packed ? 'No other load would have come closer. Nicely packed.' : `${money(limit - total)} of room left. ${short ? `The most this lawn could do was ${most}%.` : 'Off it goes.'}`);
    if (w === 'full') {
      // It waits for the rest of the lawn, one at a time.
      for (const i of left) { await s.wait(420); show(i); els[i].setAttribute('aria-pressed', true); sound.thunk(); aboard(i); }
      await s.wait(700);
    } else left.forEach(show);
    van.classList.remove('sinks'); van.classList.add(w === 'over' ? 'broke' : 'gone');
    // Over the limit, it all slides out of the back as the box tips.
    if (w === 'over') road.append(h(`<div class="spill">${[...on].map(i => picture(six[i].item)).join('')}</div>`));
    await s.wait(900); return s.finish(w === 'over' ? 'Call a tow' : 'Wave goodbye', result);
  },
  record: g => wins(g) + (g.best == null ? '' : `, fullest truck ${g.best}%`),
};
