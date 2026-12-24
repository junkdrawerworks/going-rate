// Wrong Number: the price is a four-digit extension on a rotary phone. You have the digits; dial them in the right order.
import { ITEMS, r, c, l, p, PAL } from '../items.js';
import { pick, shuffle } from '../rng.js';
import { card, reveal, money, h } from '../stage.js';
import * as sound from '../sound.js';

export const CALLS = 2;
// A price near the usual with four different digits and no zero, so there's one right way to dial it.
export function extension(base, rnd) {
  for (let i = 0; i < 500; i++) { const v = Math.round(base * (.85 + rnd() * .3)), d = String(v); if (d.length === 4 && !d.includes('0') && new Set(d).size === 4) return v; }
  return 1849;
}
// The prize behind the number.
export const caller = rnd => { const item = pick(rnd, ITEMS.filter(i => i.base >= 1100 && i.base < 9000)); return { item, price: extension(item.base, rnd) }; };
export const hits = (dialled, price) => [...String(price)].map((d, i) => +d === dialled[i]);
const angle = d => (d === 0 ? 10 : d) * 27 - 87; // where each hole sits, in degrees round from the top
export default {
  id: 'wrong-number', name: 'Wrong Number', hue: 'K', line: 'Dial the price',
  art: p('M10 34 Q10 16 50 16 Q90 16 90 34 L90 42 L72 42 L68 32 L32 32 L28 42 L10 42Z', PAL.R) + p('M26 44 L74 44 L88 90 L12 90Z', PAL.R) + c(50, 66, 19, PAL.W) + Array.from({ length: 8 }, (_, i) => c(50 + 13 * Math.cos(i * .7 - 1), 66 + 13 * Math.sin(i * .7 - 1), 3, PAL.K)).join('') + c(50, 66, 5, PAL.O),
  rules: ['The price is four digits, and you’re given all four, scrambled.', 'Dial them in the order you think is right. The lamps show which digits are in the right place.', 'You get two calls, so make the first one count.'],
  extension, hits, sets: caller,
  async play(s) {
    const it = caller(s.rnd);
    let mixed = shuffle(s.rnd, [...String(it.price)].map(Number)); if (hits(mixed, it.price).every(Boolean)) mixed = mixed.reverse();
    const holes = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(d => { const a = angle(d) * Math.PI / 180; return [d, 100 + 68 * Math.sin(a), 100 - 68 * Math.cos(a)]; });
    s.set.replaceChildren(h(`<div class="phone">${card(it, { cls: 'side' })}<ol class="calls">${Array.from({ length: CALLS }, () => `<li>${'<span></span>'.repeat(4)}</li>`).join('')}</ol>
      <svg class="dial" viewBox="0 0 200 200" role="group" aria-label="Dial">${c(100, 100, 98, PAL.R)}${c(100, 100, 90, PAL.W)}${holes.map(([d, x, y]) => `<text x="${x}" y="${y + 7}" font-size="20" font-weight="800" text-anchor="middle" fill="${mixed.includes(d) ? PAL.K : '#d9cdb4'}">${d}</text>`).join('')}
      <g class="wheel"><path fill-rule="evenodd" fill="#2b171026" d="M100 10 a90 90 0 1 0 .01 0Z ${holes.map(([, x, y]) => `M${x} ${y - 16} a16 16 0 1 0 .01 0Z`).join(' ')}"/>${holes.map(([d, x, y]) => `<circle class="hole ${mixed.includes(d) ? '' : 'dead'}" data-d="${d}" cx="${x}" cy="${y}" r="16.500" ${mixed.includes(d) ? `tabindex="0" role="button" aria-label="${d}"` : ''}/>`).join('')}</g>${c(100, 100, 34, PAL.O)}<text x="100" y="107" font-size="19" text-anchor="middle" font-family="Shrikhand, serif" fill="${PAL.W}">$?</text>${p('M170 146 l18 6 l-16 14Z', PAL.D)}</svg></div>`));
    const wheel = s.set.querySelector('.wheel'), calls = [...s.set.querySelectorAll('.calls li')];
    let ring = null; const queue = [], tell = d => { if (ring) { const f = ring; ring = null; f(d); } else if (queue.length < 1) queue.push(d); };
    const press = () => queue.length ? Promise.resolve(queue.shift()) : new Promise(done => { ring = done; });
    s.set.querySelectorAll('.hole:not(.dead)').forEach(o => { s.listen(o, 'click', () => tell(+o.dataset.d)); s.listen(o, 'keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); tell(+o.dataset.d); } }); });
    s.listen(window, 'keydown', ev => { if (/^\d$/.test(ev.key) && mixed.includes(+ev.key)) tell(+ev.key); });
    s.say(`Your digits are ${mixed.join(', ')}. What’s the price?`);
    for (let n = 0; n < CALLS; n++) {
      const got = [], cells = [...calls[n].children]; calls[n].classList.add('live');
      while (got.length < 4) {
        cells.forEach((x, i) => x.classList.toggle('next', i === got.length));
        const d = await press();
        if (got.includes(d)) { s.say(`You’ve used the ${d}. Each digit goes in once.`); continue; }
        const turn = 128 - angle(d) + (angle(d) > 128 ? 360 : 0); let clicks = 0;
        await s.glide(0, turn, .16 + turn / 1500, v => wheel.setAttribute('transform', `rotate(${v} 100 100)`));
        await s.glide(turn, 0, .2 + turn / 1100, v => { wheel.setAttribute('transform', `rotate(${v} 100 100)`); const k = Math.floor(v / 27); if (k !== clicks) { clicks = k; sound.tick(.18, 2200); } });
        got.push(d); cells[got.length - 1].textContent = d; cells[got.length - 1].classList.add('in');
      }
      calls[n].classList.remove('live'); queue.length = 0;
      const ok = hits(got, it.price);
      for (let i = 0; i < 4; i++) { cells[i].classList.remove('next'); cells[i].classList.add(ok[i] ? 'good' : 'bad'); if (ok[i]) sound.ding(); else sound.thunk(); await s.wait(260); }
      if (ok.every(Boolean)) {
        reveal(s.set, it.price, true); sound.win(true); s.say(`${money(it.price)}. You got through.`);
        return s.finish('Hang up', { won: true, items: [it], score: n + 1, low: true, mark: n < 1 ? '🟩' : '🟨', line: `Through on call ${n + 1}.` });
      }
      const k = ok.filter(Boolean).length;
      if (!n) s.say(`${k ? `${k} in the right place` : 'None in the right place'}. One more call.`);
    }
    reveal(s.set, it.price, false); sound.lose(); s.say(`Wrong number. It was ${money(it.price)}.`);
    return s.finish('Hang up', { won: false, items: [], score: null, mark: '🟥', line: `Two wrong numbers. It was ${money(it.price)}.` });
  },
  record: g => g.best == null ? `Won ${g.wins} of ${g.plays}` : `Won ${g.wins} of ${g.plays}, best in ${g.best}`,
};
