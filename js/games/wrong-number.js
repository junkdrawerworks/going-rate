// Wrong Number: the price is a four-digit extension on a rotary phone. You have the digits; dial them in the right order.
import { pool, r, c, l, p, PAL } from '../items.js';
import { pick, shuffle } from '../rng.js';
import { card, reveal, money, nth as place, h, wins } from '../stage.js';
import * as sound from '../sound.js';

export const CALLS = 2, FIRST = 1000; // and what getting through on the first one pays, on top of the prize
// A price near the usual with four different digits and no zero, so there's one right way to dial it.
export function extension(base, rnd) {
  for (let i = 0; i < 500; i++) { const v = Math.round(base * (.85 + rnd() * .3)), d = String(v); if (d.length === 4 && !d.includes('0') && new Set(d).size === 4) return v; }
  return 1849;
}
// The prize behind the number: one that costs four digits, whatever way it's stretched.
const tiers = ['grand'], not = ['car', 'pickup', 'camper', 'boat'];
export const caller = rnd => { const item = pick(rnd, pool(...tiers).filter(i => !not.includes(i.id))); return { item, price: extension(item.base, rnd) }; };
export const hits = (dialled, price) => [...String(price)].map((d, i) => +d === dialled[i]);
// The dial is laid out as a real one is: 1 at upper right, the rest counterclockwise from there to 0, and the finger stop in
// the gap. Where each hole sits, in degrees round from the top, how far it's turned to the stop, and the clicks heard by the
// time the wheel is back to v degrees: one for 1, two for 2.
const STOP = 120, nth = d => d || 10;
export const angle = d => 60 - 30 * (nth(d) - 1);
export const turn = d => STOP - angle(d);
export const clicks = (d, v) => Math.max(0, nth(d) - Math.floor(v / 30));
// Which places are right, the way it's said: 'The 1st and 3rd are right.' Never three: that leaves one place for the fourth.
export const heard = ok => { const at = ok.flatMap((x, i) => (x ? [place(i)] : [])); return at.length ? `The ${at.join(' and ')} ${at.length > 1 ? 'are' : 'is'} right.` : 'None in the right place.'; };
export default {
  id: 'wrong-number', name: 'Wrong Number', hue: 'K', line: 'Dial the price',
  art: p('M10 34 Q10 16 50 16 Q90 16 90 34 L90 42 L72 42 L68 32 L32 32 L28 42 L10 42Z', PAL.R) + p('M26 44 L74 44 L88 90 L12 90Z', PAL.R) + c(50, 66, 19, PAL.W) + Array.from({ length: 10 }, (_, i) => { const a = angle(i) * Math.PI / 180; return c(Math.round(500 + 130 * Math.sin(a)) / 10, Math.round(660 - 130 * Math.cos(a)) / 10, 2.6, PAL.K); }).join('') + c(50, 66, 5, PAL.O),
  rules: ['The price is four digits, and you’re given all four, scrambled.', 'Dial them in the order you think is right. The digits in the right place turn green.', 'You get two calls. Get through on the first and there’s $1,000 on top.'],
  extension, hits, sets: caller, tiers, not,
  deal(rnd) {
    const it = caller(rnd), mixed = shuffle(rnd, [...String(it.price)].map(Number));
    return { things: [it], mixed: hits(mixed, it.price).every(Boolean) ? mixed.reverse() : mixed };
  },
  async play(s) {
    const { things: [it], mixed } = this.deal(s.rnd);
    const holes = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(d => { const a = angle(d) * Math.PI / 180; return [d, 100 + 68 * Math.sin(a), 100 - 68 * Math.cos(a)]; });
    s.set.replaceChildren(h(`<div class="phone">${card(it, { cls: 'side' })}<ol class="calls">${Array.from({ length: CALLS }, () => `<li>${'<span></span>'.repeat(4)}</li>`).join('')}</ol>
      <svg class="dial" viewBox="0 0 200 200" role="group" aria-label="Dial">${c(100, 100, 98, PAL.R)}${c(100, 100, 90, PAL.W)}${holes.map(([d, x, y]) => `<text x="${x}" y="${y + 7}" font-size="20" font-weight="800" text-anchor="middle" aria-hidden="true" class="num" fill="${mixed.includes(d) ? PAL.K : '#d9cdb4'}">${d}</text>`).join('')}
      <g class="wheel" transform="rotate(0 100 100)"><path fill-rule="evenodd" fill="#2b171026" d="M100 10 a90 90 0 1 0 .01 0Z ${holes.map(([, x, y]) => `M${x} ${y - 16} a16 16 0 1 0 .01 0Z`).join(' ')}"/>${holes.map(([d, x, y]) => `<circle class="hole ${mixed.includes(d) ? '' : 'dead'}" cx="${x}" cy="${y}" r="16.500"/>`).join('')}</g>${c(100, 100, 34, PAL.O)}<text aria-hidden="true" class="hub" x="100" y="107" font-size="19" text-anchor="middle" font-family="Shrikhand, serif" fill="${PAL.W}">$?</text>${l('M184 153 Q170 153 164 143', PAL.K, 9)}${l('M184 153 Q170 153 164 143', PAL.S, 5)}
      ${holes.map(([d, x, y]) => `<circle class="spot ${mixed.includes(d) ? '' : 'dead'}" data-d="${d}" cx="${x}" cy="${y}" r="15.800" ${mixed.includes(d) ? `tabindex="0" role="button" aria-label="${d}"` : ''}/>`).join('')}</svg></div>`));
    const dial = s.set.querySelector('.dial'), wheel = s.set.querySelector('.wheel'), calls = [...s.set.querySelectorAll('.calls li')];
    // The wheel turns under the fingers, so what's tapped is a ring of spots that stay where they are. A call's digits are
    // taken as fast as they come, each once, and dialed one after another. Between calls there's nothing to take them.
    const nums = [...s.set.querySelectorAll('.num')], spots = [...s.set.querySelectorAll('.spot:not(.dead)')];
    let taken = null, ring = null, at = 0, busy = false; // where the wheel is, and whether it's turning by itself
    const fade = () => { for (const o of spots) o.setAttribute('aria-disabled', taken.includes(+o.dataset.d)); for (const x of nums) x.classList.toggle('used', taken.includes(+x.textContent)); };
    const tell = d => { if (!taken || taken.length > 3 || taken.includes(d)) return false; taken.push(d); s.sketch([...taken]); if (s.line.textContent !== line) s.say(line); fade(); ring(); return true; };
    const turned = v => { at = v; wheel.setAttribute('transform', `rotate(${v} 100 100)`); };
    const run = async (to, secs, heard, ease) => { busy = true; await s.glide(at, to, secs, v => { turned(v); heard?.(v); }, ease); busy = false; };
    // Or turn it: from a digit clockwise to the stop, and let go. The wheel follows one finger, once that has gone far enough
    // not to be a tap, and only while it isn't turning by itself.
    const NEAR = 25, spin = { by: null }; let back = Promise.resolve(), line = '';
    const say = text => { line = text; s.say(text); };
    // Where a finger is round the dial's middle, in degrees from the top, and how far out.
    const round = ev => { const m = dial.getScreenCTM(), x = ev.clientX - m.a * 100 - m.e, y = ev.clientY - m.d * 100 - m.f; return { deg: Math.atan2(x, -y) * 180 / Math.PI, r: Math.hypot(x, y), hub: 20 * m.a }; };
    const px = () => spin.went * Math.PI / 180 * spin.r;
    const grab = (o, ev) => {
      const d = +o.dataset.d; if (ev.button > 0 || (spin.by != null && !ev.isPrimary)) return;
      spin.by = null; if (!taken || taken.length > 3 || taken.includes(d) || s.early(ev)) return;
      const { deg, r } = round(ev); Object.assign(spin, { by: ev.pointerId, o, d, was: deg, r, went: 0, turning: false });
    };
    const follow = ev => {
      if (spin.by !== ev.pointerId) return;
      const { deg, r, hub } = round(ev); if (r < hub) return; // too near the middle to say which way
      spin.went += (deg - spin.was + 540) % 360 - 180; spin.was = deg;
      if (!spin.turning && Math.abs(px()) > 8) { spin.turning = true; try { spin.o.setPointerCapture(spin.by); } catch { /* a made-up pointer */ } }
      if (spin.turning && !busy) turned(Math.max(0, Math.min(turn(spin.d), spin.went)));
    };
    const loose = (ev, meant) => {
      if (spin.by !== ev.pointerId) return;
      // A tap counts as the finger lifts, because after a turn a phone can swallow the next click. One that only slipped is a tap.
      const far = spin.turning && Math.abs(px()) >= 16, tap = spin.turning ? !far : document.elementFromPoint(ev.clientX, ev.clientY) === spin.o;
      spin.by = null;
      if (meant && (tap || (far && spin.went >= turn(spin.d) - NEAR)) && tell(spin.d)) return;
      if (at && !busy) back = run(0, .2);
      if (meant && far && taken?.length < 4) s.say(spin.went < 0 ? 'It turns the other way, round to the stop.' : 'Take it all the way round to the stop.');
    };
    s.listen(window, 'pointermove', follow); s.listen(window, 'pointerup', ev => loose(ev, true)); s.listen(window, 'pointercancel', ev => loose(ev, false));
    spots.forEach(o => {
      s.listen(o, 'pointerdown', ev => grab(o, ev)); s.press(o, ev => { if (!ev.detail) tell(+o.dataset.d); }); // a finger's click is the tap again, or one from before this call
      s.listen(o, 'keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); tell(+o.dataset.d); } });
    });
    s.listen(window, 'keydown', ev => { if (/^\d$/.test(ev.key) && mixed.includes(+ev.key)) tell(+ev.key); });
    s.up = s.clock(); say(`Your digits are ${mixed.join(',\u00a0')}. Tap them on the dial, or turn it.`);
    for (let n = 0; n < CALLS; n++) {
      const cells = [...calls[n].children]; calls[n].classList.add('live');
      let got = [], put = 0;
      const mark = () => cells.forEach((x, i) => x.classList.toggle('next', i === put));
      const again = () => {
        got = taken = []; put = 0; s.sketch(null); fade(); mark(); s.ctl.replaceChildren(); s.focus(spots[0]);
        cells.forEach(x => { x.textContent = ''; x.classList.remove('in'); });
      };
      const enter = d => { cells[put].textContent = d; cells[put].classList.add('in'); put++; mark(); };
      const hangUp = () => {
        if (s.ctl.firstChild) return;
        const b = h('<button type="button" class="btn plain">Hang up and start over</button>'), row = h('<div class="row n1"></div>');
        row.append(b); s.ctl.append(row); s.press(b, again);
      };
      // The move is the four digits, once they've all been dialed. One that was left part-way goes on with the digits it had, and
      // the fourth is dialed again: there's still time to hang up on it.
      const digits = v => Array.isArray(v) && new Set(v).size === v.length && v.every(d => mixed.includes(d));
      got = await s.move(async () => {
        if (digits(s.draft) && s.draft.length) { got = [...s.draft]; got.slice(0, 3).forEach(enter); hangUp(); }
        taken = got; fade(); mark();
        while (put < 4) {
          const call = got;
          if (call.length === put) { await new Promise(done => { ring = done; }); continue; }
          hangUp();
          const d = call[put], all = turn(d); let heard = 0; await back;
          await run(all, .16 + Math.abs(all - at) / 1500); // a wheel that was turned by hand is there already, or nearly
          await run(0, .1 + all / 600, v => { const k = clicks(d, v); if (k !== heard) { heard = k; sound.tick(.18, 2200); } }, k => k);
          if (call !== got) continue; // hung up on it
          enter(d);
        }
        return [...got];
      }, v => digits(v) && v.length === 4);
      taken = got; fade(); while (put < 4) enter(got[put]); // when it was dialed before
      calls[n].classList.remove('live'); taken = null; s.ctl.replaceChildren();
      const ok = hits(got, it.price), through = ok.every(Boolean);
      const result = through ? { head: 'You got through', won: true, items: [it], cash: n ? 0 : FIRST, score: n + 1, low: true, mark: n < 1 ? '🟩' : '🟨', line: n ? 'On the second call.' : `On the first call, with ${money(FIRST)} on top.` }
        : n === CALLS - 1 ? { head: 'Nobody home', won: false, items: [], score: null, mark: '🟥', line: `Two wrong numbers. It was ${money(it.price)}.` } : null;
      if (result) s.settle(result);
      s.say('Ringing…'); sound.ring(); await s.wait(1300);
      for (let i = 0; i < 4; i++) { cells[i].classList.remove('next'); cells[i].classList.add(ok[i] ? 'good' : 'bad'); cells[i].setAttribute('role', 'img'); cells[i].setAttribute('aria-label', `${got[i]}, ${ok[i] ? 'right' : 'wrong'} place`); if (ok[i]) sound.ding(); else sound.thunk(); await s.wait(260); }
      if (through) {
        const hub = dial.querySelector('.hub'); hub.textContent = money(it.price); hub.classList.add('got');
        reveal(s.set, it.price, true); sound.win(true); s.say(`Hello? ${money(it.price)}. You got through${n ? '.' : `, first time. That’s ${money(FIRST)} on top.`}`);
        return s.finish('Hang up', result);
      }
      if (!result) { sound.busy(); say(`${heard(ok)} One more call.`); continue; }
      reveal(s.set, it.price, false); sound.lose(); s.say(`Wrong number. It was ${money(it.price)}.`);
      return s.finish('Hang up', result);
    }
  },
  record: g => wins(g) + (g.best == null ? '' : `, best in ${g.best}`),
};
