// Pecking Order: five hens, each minding a prize. Put them on the ladder from cheapest to dearest.
import { draw, r, c, e, l, p, PAL, picture } from '../items.js';
import { pick } from '../rng.js';
import { calm, money, tag, h } from '../stage.js';
import * as sound from '../sound.js';

// Five from one end of the shop, so the prices are near enough to argue about.
export const flock = (rnd, price) => draw(rnd, 5, [pick(rnd, ['handy', 'good', 'good'])], { gap: 1.1, price });
export const placed = (order, prices) => { const best = [...prices].sort((a, b) => a - b); return order.map((k, i) => prices[k] === best[i]); };
const hen = f => `<svg class="hen" viewBox="0 0 60 60" aria-hidden="true">${l('M26 48 v8 M34 48 v8', PAL.M, 2.5)}${p('M6 22 Q14 34 24 26 Q40 22 44 14 Q54 20 50 36 Q46 50 30 50 Q10 48 6 22Z', f)}${c(44, 15, 8, f)}${p('M38 9 q2 -7 5 -2 q3 -6 5 0 q5 -3 3 4Z', PAL.R)}${p('M51 14 l8 3 l-8 3Z', PAL.M)}${c(46, 13, 1.7, PAL.K)}${p('M20 32 Q30 28 36 36 Q28 44 20 32Z', '#0000001f')}</svg>`;
const FLOCK = [PAL.W, PAL.B, PAL.O, PAL.S, PAL.D]; // none of them the color a picked perch goes
export default {
  id: 'pecking-order', name: 'Pecking Order', hue: 'B', line: 'Five hens, cheapest to dearest',
  art: `<g transform="translate(14 2) scale(1.2)">${hen(PAL.W).replace(/<\/?svg[^>]*>/g, '')}</g>` + r(6, 68, 88, 7, PAL.B) + r(14, 75, 6, 18, PAL.B) + r(80, 75, 6, 18, PAL.B),
  rules: ['Five hens, each minding a prize. Cheapest goes on the top perch, dearest on the bottom.', 'Tap one hen, then another, to swap them.', 'All five right the first time wins all five. After that you’re told how many are right, and get one more go, for the dearest one only.'],
  flock, placed, tiers: ['handy', 'good'],
  async play(s) {
    const five = flock(s.rnd, s.opts.price), prices = five.map(i => i.price);
    let order = [0, 1, 2, 3, 4], picked = -1, tried = '';
    s.set.replaceChildren(h('<div class="coop"><p class="end">Cheapest</p><ol class="perches"></ol><p class="end">Dearest</p></div>'));
    const list = s.set.querySelector('.perches');
    const rows = five.map((it, k) => h(`<li><button type="button">${hen(FLOCK[k])}${picture(it.item)}<b>${it.item.name}</b>${tag('$ ?', 'blank')}</button></li>`));
    const lay = () => list.append(...order.map(k => rows[k])); lay();
    // Puts them in the order they're in now, each sliding from where it was.
    const slide = ms => {
      const was = rows.map(x => x.getBoundingClientRect().top); lay();
      rows.forEach((x, i) => { const d = was[i] - x.getBoundingClientRect().top; if (d && !calm()) x.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: ms, easing: 'ease-out' }); });
    };
    let open = true;
    // The second go is for another order than the first.
    const offer = () => { const b = s.ctl.querySelector('button'); if (!tried || !b) return; b.disabled = order.join() === tried; b.textContent = b.disabled ? 'Move a hen first' : 'Final order'; };
    rows.forEach((row, k) => s.listen(row, 'click', () => {
      if (!open) return; sound.cluck();
      if (picked < 0) { picked = k; row.classList.add('picked'); return; }
      rows[picked].classList.remove('picked');
      if (picked !== k) {
        const a = order.indexOf(picked), b = order.indexOf(k);
        [order[a], order[b]] = [order[b], order[a]]; slide(260); offer();
        rows[k].querySelector('button').focus({ preventScroll: true });
      }
      picked = -1;
    }));
    for (let go = 0; go < 2; go++) {
      if (!go) s.say('Tap two hens to swap them. Cheapest up top.');
      const said = s.choose([['That’s the order', 1, 'main']]); offer();
      if (go) s.focus(rows[order[0]].querySelector('button'));
      await said;
      if (picked >= 0) rows[picked].classList.remove('picked'); picked = -1;
      const ok = placed(order, prices), n = ok.filter(Boolean).length;
      if (n === 5 || go) {
        open = false;
        const ranked = [...five].sort((a, b) => a.price - b.price), top = ranked[4];
        const result = { won: n === 5, items: n < 5 ? [] : go ? [top] : ranked, score: null, mark: n < 5 ? '🟥' : go ? '🟨' : '🟩', line: n === 5 ? `All five in order on the ${go ? 'second' : 'first'} go.` : `${n} of the 5 on the right perch.` };
        s.settle(result);
        for (let i = 0; i < 5; i++) { const row = rows[order[i]]; row.querySelector('.tag').outerHTML = tag(money(prices[order[i]]), `flip ${ok[i] ? 'good' : 'bad'}`); if (ok[i]) sound.ding(); else sound.thunk(); await s.wait(520); }
        if (n === 5) sound.win(!go); else sound.lose();
        s.say(n === 5 ? (go ? `All five. ${top.item.name} is yours.` : 'All five, first time. The whole coop is yours.') : `${n} of 5. The hens are not impressed.`);
        // How they should have stood.
        if (n < 5) { await s.wait(900); order.sort((a, b) => prices[a] - prices[b]); slide(600); await s.wait(300); }
        return s.finish(n === 5 ? 'Collect the eggs' : 'Leave the coop', result);
      }
      sound.lose(); s.say(`${n === 0 ? 'None' : n} of them ${n === 1 ? 'is' : 'are'} on the right perch. Swap some, and have one more go.`); tried = order.join();
    }
  },
  record: g => `Won ${g.wins} of ${g.plays}`,
};
