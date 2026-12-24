// Moving Day: six prizes on the lawn and a truck with a limit in dollars. Everything you load is yours if it doesn't go over.
import { draw, r, c, l, p, PAL, picture } from '../items.js';
import { money, tag, h } from '../stage.js';
import { TRUCKS } from './fill-er-up.js';
import * as sound from '../sound.js';

export function limitFor(prices, share) {
  const sum = prices.reduce((a, b) => a + b, 0), low = Math.min(...prices);
  return Math.max(Math.ceil(low * 1.15 / 100) * 100, Math.round(sum * share / 100) * 100);
}
// 'over', 'fine', or 'full' (at least 90% of the limit, which brings the rest of the lawn along).
export const load = (total, limit) => total > limit ? 'over' : total >= limit * .9 ? 'full' : 'fine';
const truck = `<svg class="truck" viewBox="0 0 220 110" aria-hidden="true">${r(4, 10, 144, 76, PAL.W, 4)}${r(4, 56, 144, 9, PAL.O, 0)}${r(4, 65, 144, 6, PAL.M, 0)}<text x="76" y="42" font-size="18" text-anchor="middle" font-family="Shrikhand, serif" fill="${PAL.K}">GOING, GONE</text>${p('M150 34 L188 34 L206 60 L214 62 L214 86 L150 86Z', PAL.T)}${p('M160 41 L184 41 L196 60 L160 60Z', PAL.L)}${r(0, 84, 216, 6, PAL.K)}${c(40, 90, 15, PAL.K)}${c(40, 90, 7, PAL.S)}${c(178, 90, 15, PAL.K)}${c(178, 90, 7, PAL.S)}</svg>`;
export default {
  id: 'moving-day', name: 'Moving Day', hue: 'T', line: 'Load the truck, mind the limit',
  art: r(2, 24, 62, 46, PAL.W, 3) + r(2, 52, 62, 7, PAL.O, 0) + p('M66 38 L84 38 L94 54 L98 56 L98 70 L66 70Z', PAL.T) + p('M71 43 L82 43 L89 54 L71 54Z', PAL.L) + r(0, 69, 99, 5, PAL.K) + c(20, 77, 10, PAL.K) + c(20, 77, 4, PAL.S) + c(80, 77, 10, PAL.K) + c(80, 77, 4, PAL.S),
  rules: ['Six prizes on the lawn, no prices, and a truck that can only take so many dollars’ worth.', 'Tap what you want loaded, then drive off. Stay under the limit and everything on the truck is yours.', 'Go over and the axle breaks: you lose the lot. Load at least 90% of the limit and the neighbors bring over whatever you left behind.'],
  limitFor, load,
  async play(s) {
    const six = [...draw(s.rnd, 3, ['grand'], { gap: 1.1 }), ...draw(s.rnd, 3, ['good'])].sort((a, b) => a.item.name < b.item.name ? -1 : 1);
    const [name, share] = TRUCKS[s.opts.grade ?? 1 + Math.floor(s.rnd() * 3)], limit = limitFor(six.map(i => i.price), share);
    s.set.replaceChildren(h(`<div class="move"><p class="goal">Today it’s ${name}. Limit <b>${money(limit)}</b></p><div class="lawn">${six.map(it => `<button type="button" aria-pressed="false">${picture(it.item)}<b>${it.item.name}</b>${tag('$ ?', 'blank')}</button>`).join('')}</div><div class="road">${truck}</div></div>`));
    const els = [...s.set.querySelectorAll('.lawn button')], on = new Set(); let open = true;
    els.forEach((el, i) => s.listen(el, 'click', () => { if (!open) return; on.has(i) ? on.delete(i) : on.add(i); el.setAttribute('aria-pressed', on.has(i)); sound.thunk(); go.disabled = !on.size; go.textContent = on.size ? `Drive off with ${on.size}` : 'Load something'; }));
    s.say('Tap a prize to load it, and again to take it off.');
    const go = h('<button type="button" class="btn big main" disabled>Load something</button>'); s.ctl.replaceChildren(go);
    await new Promise(done => s.listen(go, 'click', done));
    open = false; s.ctl.replaceChildren(); sound.tap();
    const goal = s.set.querySelector('.goal'), mine = six.filter((_, i) => on.has(i)), all = mine.reduce((a, it) => a + it.price, 0), w = load(all, limit);
    const result = { won: w !== 'over', items: w === 'over' ? [] : w === 'full' ? six : mine, score: w === 'over' ? null : Math.round(all / limit * 100), mark: { over: '🟥', fine: '🟨', full: '🟩' }[w], line: w === 'over' ? 'Over the limit, and the axle went.' : w === 'full' ? 'A full truck, and the neighbors brought the rest.' : `${mine.length} prize${mine.length === 1 ? '' : 's'} on the truck.` };
    s.settle(result);
    let total = 0;
    s.say('Let’s see what that comes to.');
    for (const i of [...on].sort((a, b) => six[a].price - six[b].price)) {
      await s.wait(950); total += six[i].price; els[i].querySelector('.tag').outerHTML = tag(money(six[i].price), 'flip'); sound.ding();
      goal.innerHTML = `<b>${money(total)}</b> of ${money(limit)}`; goal.classList.toggle('bad', total > limit);
    }
    await s.wait(800);
    const van = s.set.querySelector('.truck');
    els.forEach((el, i) => { if (!on.has(i)) el.querySelector('.tag').outerHTML = tag(money(six[i].price), 'flip'); });
    van.classList.add(w === 'over' ? 'broke' : 'gone');
    if (w === 'over') sound.lose(); else sound.win(w === 'full');
    s.say(w === 'over' ? `${money(total - limit)} too much. That was the axle.` : w === 'full' ? (on.size === 6 ? 'Everything on the lawn, and it fits.' : 'Packed to the doors, so here come the neighbors with the rest of it.') : `${money(limit - total)} of room left. Off it goes.`);
    await s.wait(900); return s.finish(w === 'over' ? 'Call a tow' : 'Wave goodbye', result);
  },
  record: g => g.best == null ? '' : `Fullest truck: ${g.best}%`,
};
