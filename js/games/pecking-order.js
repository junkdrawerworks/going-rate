// Pecking Order: five hens, each minding a prize. Put them on the ladder from cheapest to dearest.
import { draw, r, c, e, l, p, PAL, picture } from '../items.js';
import { pick } from '../rng.js';
import { calm, money, nth, tag, h, wins } from '../stage.js';
import * as sound from '../sound.js';

// Five from one end of the shop, so the prices are near enough to argue about.
export const flock = (rnd, price) => draw(rnd, 5, [pick(rnd, ['handy', 'good', 'good'])], { gap: 1.1, price });
export const placed = (order, prices) => { const best = [...prices].sort((a, b) => a - b); return order.map((k, i) => prices[k] === best[i]); };
const hen = f => `<svg class="hen" viewBox="0 0 60 60" aria-hidden="true">${l('M26 48 v8 M34 48 v8', PAL.M, 2.5)}${p('M6 22 Q14 34 24 26 Q40 22 44 14 Q54 20 50 36 Q46 50 30 50 Q10 48 6 22Z', f)}${c(44, 15, 8, f)}${p('M38 9 q2 -7 5 -2 q3 -6 5 0 q5 -3 3 4Z', PAL.R)}${p('M51 14 l8 3 l-8 3Z', PAL.M)}${c(46, 13, 1.7, PAL.K)}${p('M20 32 Q30 28 36 36 Q28 44 20 32Z', '#0000001f')}</svg>`;
const EGG = `<svg class="egg" viewBox="0 0 20 24" aria-hidden="true"><path d="M10 2 Q18 9 18 15 A8 7.5 0 0 1 2 15 Q2 9 10 2Z" fill="${PAL.W}" stroke="${PAL.K}" stroke-width="1.5"/></svg>`;
const FLOCK = [PAL.W, PAL.B, PAL.O, PAL.S, PAL.D]; // none of them the color a picked perch goes
export default {
  id: 'pecking-order', name: 'Pecking Order', hue: 'B', line: 'Five hens, cheapest to dearest',
  art: `<g transform="translate(14 2) scale(1.2)">${hen(PAL.W).replace(/<\/?svg[^>]*>/g, '')}</g>` + r(6, 68, 88, 7, PAL.B) + r(14, 75, 6, 18, PAL.B) + r(80, 75, 6, 18, PAL.B),
  rules: ['Five hens, each minding a prize. Cheapest goes on the top perch, dearest on the bottom.', 'Tap one hen, then another, to swap them.', 'All five right the first time wins all five prizes. If not, you’re told how many are right and get one more go. Get it then and you win the dearest.'],
  flock, placed, tiers: ['handy', 'good'],
  deal: (rnd, price) => ({ things: flock(rnd, price) }),
  async play(s) {
    const five = this.deal(s.rnd, s.opts.price).things, prices = five.map(i => i.price);
    let order = [0, 1, 2, 3, 4], picked = -1, tried = null, line = '', swapped = false;
    const say = text => { line = text; s.say(text); };
    s.set.replaceChildren(h('<div class="coop"><p class="end">Cheapest</p><ol class="perches"></ol><p class="end">Dearest</p></div>'));
    const list = s.set.querySelector('.perches');
    const rows = five.map((it, k) => h(`<li><button type="button" aria-pressed="false">${hen(FLOCK[k])}${picture(it.item)}<b>${it.item.name}</b>${tag('$ ?', 'blank')}</button></li>`));
    // After a go, a hen that has moved since shows it on her chip.
    const lay = () => { list.append(...order.map(k => rows[k])); if (tried) rows.forEach((x, k) => x.classList.toggle('moved', tried[k] !== order.indexOf(k))); }; lay();
    const pick1 = k => { if (picked >= 0) { rows[picked].classList.remove('picked'); rows[picked].firstElementChild.setAttribute('aria-pressed', false); } picked = k; if (k >= 0) { rows[k].classList.add('picked'); rows[k].firstElementChild.setAttribute('aria-pressed', true); } };
    // Puts them in the order they're in now, each sliding from where it was.
    const slide = ms => {
      const was = rows.map(x => x.getBoundingClientRect().top); lay();
      rows.forEach((x, i) => { const d = was[i] - x.getBoundingClientRect().top; if (d && !calm()) x.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: ms, easing: 'ease-out' }); });
    };
    let open = true;
    // The second go is for another order than the first.
    const offer = () => { const b = s.ctl.querySelector('button'); if (!tried || !b) return; b.disabled = order.every((k, i) => tried[k] === i); b.textContent = b.disabled ? 'Move a hen first' : 'Final order'; };
    rows.forEach((row, k) => s.listen(row, 'click', () => {
      if (!open) return; sound.cluck();
      // Until there's been a swap, the line says what the second tap is for.
      if (picked < 0) { pick1(k); if (!swapped) s.say('Now tap the one she trades with.'); return; }
      const other = picked; pick1(-1); if (!swapped) s.say(line);
      if (other === k) return;
      const a = order.indexOf(other), b = order.indexOf(k);
      [order[a], order[b]] = [order[b], order[a]]; swapped = true; s.sketch([...order]); slide(260); offer();
      rows[k].querySelector('button').focus({ preventScroll: true });
      s.tell([[Math.min(a, b)], [Math.max(a, b)]].map(([i]) => `${nth(i)}: ${five[order[i]].item.name}.`).join(' '));
    }));
    for (let go = 0; go < 2; go++) {
      if (!go) say('Tap two hens to swap them. Cheapest up top.');
      // The move is the order they're in. Until then they can be left half sorted.
      const all = v => v?.length === 5 && [0, 1, 2, 3, 4].every(k => v.includes(k));
      order = [...await s.move(async () => {
        if (all(s.draft)) { order = [...s.draft]; swapped = true; lay(); }
        const said = s.ask([['That’s the order', 1, 'main']]); offer();
        if (go) s.focus(rows[order[0]].querySelector('button'));
        await said; return [...order];
      }, all)]; lay();
      pick1(-1);
      const ok = placed(order, prices), n = ok.filter(Boolean).length;
      if (n === 5 || go) {
        open = false;
        const ranked = [...five].sort((a, b) => a.price - b.price), top = ranked[4];
        const result = { head: n === 5 ? 'Rules the roost' : 'Ruffled feathers', won: n === 5, items: n < 5 ? [] : go ? [top] : ranked, score: null, mark: n < 5 ? '🟥' : go ? '🟨' : '🟩', line: n === 5 ? `All five in order on the ${go ? 'second' : 'first'} go.` : `${n} of the 5 on the right perch.` };
        s.settle(result);
        s.say('Let’s see what they’re sitting on.'); s.fromTop(); await s.wait(700);
        for (let i = 0; i < 5; i++) {
          const row = rows[order[i]]; row.querySelector('.tag').outerHTML = tag(money(prices[order[i]]), `flip ${ok[i] ? 'good' : 'bad'}`);
          if (ok[i]) { row.classList.add('laid'); row.firstElementChild.insertAdjacentHTML('beforeend', EGG); sound.ding(); } else sound.thunk();
          await s.wait(520);
        }
        if (n === 5) sound.win(!go); else sound.lose();
        s.say(n === 5 ? (go ? `All five. ${top.item.name} is yours.` : 'All five, first time. The whole coop is yours.') : `${n} of 5. ${s.one(['The hens are not impressed.', 'There’s been some clucking.', 'One of them has turned her back.'])}`);
        // How they should have stood.
        if (n < 5) { await s.wait(900); order.sort((a, b) => prices[a] - prices[b]); slide(600); await s.wait(300); }
        return s.finish(n === 5 ? 'Collect the eggs' : 'Leave the coop', result);
      }
      sound.lose(); say(`${n === 0 ? 'None' : n} of them ${n === 1 ? 'was' : 'were'} on the right perch. Swap some, and have one more go.`);
      // Where everybody was, by hen: a number on each perch, and one that stays with the hen who was on it.
      tried = five.map((_, k) => order.indexOf(k)); list.classList.add('told');
      rows.forEach((x, k) => { const t = x.querySelector('.tag'); t.classList.add('was'); t.setAttribute('aria-label', `on perch ${tried[k] + 1} the first go, no price yet`); t.innerHTML = `<b aria-hidden="true">1st go: ${tried[k] + 1}</b>`; }); lay();
    }
  },
  record: wins,
};
