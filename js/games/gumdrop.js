// Gumdrop: hang on to five gumballs by knowing which costs more, then drop them through the pegs of a gumball machine.
import { draw, r, c, l, p, PAL } from '../items.js';
import { mulberry } from '../rng.js';
import { card, reveal, money, h, control, wins } from '../stage.js';
import * as sound from '../sound.js';

export const W = 320, H = 400, R = 10, PEG = 4, CUPS = [100, 50, 250, 25, 250, 50, 100], CUP_TOP = 342;
// Six rows: with more, a ball forgets where it was dropped from. Six pegs to a row and seven to the next, half a gap over, which
// puts the end pegs of the seven in the walls. A gap a ball can get into has to be one it can get out of: the narrowest, from
// an end peg to the wall, is 22.7 for a ball 20 across.
const GAP = W / 6, EDGE = GAP / 2, ROWS = 6, TOP = 70, APART = 44;
export const PEGS = Array.from({ length: ROWS }, (_, row) => Array.from({ length: row % 2 ? 6 : 7 }, (_, i) => [(row % 2 ? EDGE : 0) + i * GAP, TOP + row * APART])).flat();
const DIV = W / CUPS.length;
// A ball can be dropped from anywhere but the last bit by each wall. From the middle of the end gap it runs down the side into the
// same three cups, so pushing the aim as far as it went, and leaving it there, won more often than aiming at anything.
const STOP = 36;
export const aimed = x => Math.max(STOP, Math.min(W - STOP, x));
// One step of the ball's fall. Returns 'peg' when it hits one.
export function step(b, dt, pegs = PEGS) {
  let hit = '';
  // It's slowed on its way across, not on its way down, so a bounce doesn't carry it far from where it was aimed. Any more of
  // that and it can be aimed too well: one spot by the wall that keeps finding the same cup, for double every time.
  b.vy += 1000 * dt; b.vx *= 1 - 3.5 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
  const bounce = (px, py, rad) => {
    const dx = b.x - px, dy = b.y - py, d = Math.sqrt(dx * dx + dy * dy), min = R + rad;
    if (d >= min) return;
    const nx = d ? dx / d : 1, ny = d ? dy / d : 0, vn = b.vx * nx + b.vy * ny;
    b.x = px + nx * min; b.y = py + ny * min;
    if (vn < 0) { b.vx -= 1.55 * vn * nx; b.vy -= 1.55 * vn * ny; b.vx += (b.rnd() - .5) * 40; hit = 'peg'; }
  };
  if (!(b.y < b.slip)) for (const [x, y] of pegs) if (Math.abs(y - b.y) < 20) bounce(x, y, PEG);
  for (let i = 1; i < CUPS.length; i++) if (b.y > CUP_TOP - R) bounce(i * DIV, Math.max(CUP_TOP, Math.min(b.y, H)), 2);
  if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx) * .5; }
  if (b.x > W - R) { b.x = W - R; b.vx = -Math.abs(b.vx) * .5; }
  // Whatever has caught it, a ball that's been no lower for a second slips past the pegs that are holding it.
  if (!(b.y < (b.low ?? 0) + .5)) { b.low = b.y; b.still = 0; } else if ((b.still += dt) > 1) { b.still = 0; b.slip = b.y + R + PEG * 2; }
  return hit;
}
const DOWN = H - R - 4, STEP = 1 / 240, LONGEST = 12 / STEP;
export const cupAt = x => Math.max(0, Math.min(CUPS.length - 1, Math.floor(x / DIV)));
// A ball let go at x, with dice of its own for the wobble, a slight push to one side and the bounces. It falls a step at a time and stops on the
// step that gets it down, so the same aim and the same dice are the same fall, however fast the screen is drawn.
export const ball = (x, rnd) => ({ x: aimed(x) + (rnd() - .5) * 2, y: 14, vx: (rnd() - .5) * 80, vy: 0, rnd, steps: 0, spare: 0 });
export const landed = b => b.y > DOWN || b.steps >= LONGEST;
export const onward = (b, pegs) => { b.steps++; return step(b, STEP, pegs); };
// As much of a fall as there is in dt seconds, whole steps at a time. Calls hit each time a peg's hit, and returns true once it's down.
export function going(b, dt, hit) { for (b.spare += dt; b.spare > STEP && !landed(b); b.spare -= STEP) if (onward(b)) hit?.(); return landed(b); }
// A whole fall: the cup it lands in and the seconds it takes, or no cup (-1) if it isn't down in 12.
export function drop(x, rnd, pegs) { const b = ball(x, rnd); while (!landed(b)) onward(b, pegs); return { cup: b.y > DOWN ? cupAt(b.x) : -1, secs: b.steps * STEP }; }
export const fall = (x, rnd) => drop(x, rnd).cup;

// Eight groceries, a pair at a time. No pair's a coin toss: it's dealt again until one of each costs more than 1.1 times the other.
export function pairs(rnd, price) {
  const near = (a, b) => Math.max(a.price, b.price) / Math.min(a.price, b.price) <= 1.1;
  let got; do got = draw(rnd, 8, ['shelf'], { price }); while ([0, 2, 4, 6].some(i => near(got[i], got[i + 1])));
  return got;
}
export const dearer = (a, b) => (a.price > b.price ? a : b);
export const WIN = 500, BALLS = 5; // what wins, and the gumballs you start with
const HUE = [PAL.R, PAL.T, PAL.M, PAL.G, PAL.O];
// A cup's color goes by what it pays now, so it's hotter each time it doubles. The cup, and the number on it.
const heat = v => (v < 50 ? [PAL.W, PAL.K] : v < 100 ? ['#f7d774', PAL.K] : v < 200 ? [PAL.M, PAL.K] : v < 500 ? ['#ee8c3a', PAL.K] : v < 1000 ? [PAL.O, PAL.K] : [PAL.R, PAL.W]);
const cup = (v, i) => { const [fill, ink] = heat(v); return `<rect x="${i * DIV + 1.5}" y="${CUP_TOP}" width="${DIV - 3}" height="${H - CUP_TOP + 1}" rx="5" fill="${fill}"/><text ${v < 1000 ? '' : `class="rich" textLength="${DIV - 6}" lengthAdjust="spacingAndGlyphs"`} x="${(i + .5) * DIV}" y="${CUP_TOP + 23}" text-anchor="middle" font-family="Shrikhand, serif" fill="${ink}">${money(v)}</text>`; };
export default {
  id: 'gumdrop', name: 'Gumdrop', hue: 'R', line: 'Keep your gumballs, then drop them',
  art: r(26, 66, 48, 26, PAL.R, 4) + c(50, 42, 32, PAL.K) + c(50, 42, 28, PAL.L) + [[36, 50, 'R'], [50, 56, 'M'], [63, 49, 'T'], [44, 38, 'G'], [58, 34, 'O']].map(([x, y, f]) => c(x, y, 7.5, PAL[f])).join('') + r(38, 6, 24, 9, PAL.R, 3) + r(42, 74, 16, 12, PAL.K, 2),
  rules: ['You start with five gumballs. Four pairs come off the shelf. Pick the one that costs more and it’s yours. Pick wrong and a gumball rolls away.', 'Slide to aim, then let go. The ball bounces down the pegs into a cup, and the cup pays what it says.', 'Each time a cup pays, it’s worth double to the next ball. $500 or more from the cups is a win.'],
  leaving: 'Leave with a ball in the air, and it falls again the same way.',
  step, fall, tiers: ['shelf'], not: ['bananas', 'macaroni'], // which are all but never the dearer of two
  // Dice for all five balls, whether they're kept or not, so that nothing the player does changes another ball's.
  deal: (rnd, price) => ({ things: pairs(rnd, price), dice: Array.from({ length: BALLS }, () => Math.floor(rnd() * 2 ** 32)) }),
  async play(s) {
    const { things, dice } = this.deal(s.rnd, s.opts.price), won = []; let balls = BALLS;
    const bowl = () => `${'●'.repeat(balls)}<span>${'●'.repeat(BALLS - balls)}</span>`;
    for (let i = 0; i < 4; i++) {
      const [a, b] = things.slice(i * 2, i * 2 + 2);
      s.set.replaceChildren(h(`<div class="pair"><p class="count" role="img" aria-label="${balls} of ${BALLS} gumballs">${bowl()}</p><div class="two">${[a, b].map(it => `<button type="button" class="pickme" aria-label="${it.item.name}. ${it.item.blurb}">${card(it)}</button>`).join('')}</div></div>`));
      s.ctl.replaceChildren(); s.say('Which one costs more?');
      const els = [...s.set.querySelectorAll('.pickme')];
      // By keyboard they have the focus as they come up, and an Enter that was for the last button isn't for them.
      s.up = s.clock(); s.focus(els[0]);
      const got = await s.move(() => new Promise(done => els.forEach((el, j) => s.listen(el, 'click', ev => { if (!s.early(ev)) done(j); }))), v => v === 0 || v === 1);
      const right = [a, b][got] === dearer(a, b);
      els.forEach((el, j) => { el.disabled = true; el.setAttribute('aria-label', `${el.getAttribute('aria-label')} ${money([a, b][j].price)}`); reveal(el, [a, b][j].price, (j === 0) === (a.price > b.price)); });
      els[got].classList.add('chosen');
      if (right) { won.push([a, b][got]); sound.ding(); } else { balls--; sound.lose(); const count = s.set.querySelector('.count'); count.setAttribute('aria-label', `${balls} of ${BALLS} gumballs`); count.innerHTML = bowl(); count.classList.add('lost'); }
      const [mine, other] = got ? [b, a] : [a, b];
      s.say(right ? `Right, ${money(mine.price)} to ${money(other.price)}. ${s.one(['That’s yours to take home.', 'Into your basket it goes.', 'It’s going home with you.'])}` : `Other one. That’s ${money(mine.price)} to ${money(other.price)}, and there goes a gumball.`);
      await s.choose([[i < 3 ? 'Next pair' : `Drop ${balls === 1 ? 'your gumball' : balls === 2 ? 'both gumballs' : `all ${balls} gumballs`}`, 1, 'main']]);
    }
    const pay = [...CUPS]; let cash = 0, got = 0;
    s.set.replaceChildren(h(`<svg class="machine" viewBox="-14 -30 ${W + 28} ${H + 44}"><rect x="-14" y="-6" width="${W + 28}" height="${H + 20}" rx="26" fill="${PAL.R}"/><rect x="60" y="-28" width="200" height="30" rx="10" fill="${PAL.K}"/>
      <rect x="0" y="6" width="${W}" height="${H - 2}" rx="16" fill="#e3f1ea"/><path d="M14 30 Q18 18 34 18 L80 18" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none"/>
      <g class="pegs">${PEGS.map(([x, y]) => c(x, y, PEG, PAL.B)).join('')}</g><g class="cups">${CUPS.map((v, i) => `<g>${cup(v, i)}</g>`).join('')}</g>
      <text class="till" x="160" y="-7" font-size="20" text-anchor="middle" font-family="Shrikhand, serif" fill="${PAL.M}">$0 of $${WIN}</text><g class="waiting">${HUE.slice(0, balls).map((f, i) => c(268 + (i - 1) * 14, -13, 6.5, f)).join('')}</g><g class="balls"></g><g class="aim"><path d="M0 34 l-6 -9 h12Z" fill="${PAL.K}"/><circle cy="14" r="${R}"/></g></svg>`));
    const svg = s.set.firstElementChild, aim = svg.querySelector('.aim'), cups = [...svg.querySelectorAll('.cups g')], layer = svg.querySelector('.balls'), pegs = svg.querySelector('.pegs').children, waiting = [...svg.querySelector('.waiting').children], till = svg.querySelector('.till');
    // The peg the ball has just come off: the one it's touching. (A wall between two cups isn't one.)
    const flash = b => { const i = PEGS.findIndex(([x, y]) => Math.hypot(b.x - x, b.y - y) < R + PEG + .5); if (i < 0) return; pegs[i].classList.add('hit'); s.wait(120).then(() => pegs[i].classList.remove('hit')); return Math.round((PEGS[i][1] - TOP) / APART); };
    let x = W / 2;
    const place = v => { x = aimed(v); aim.setAttribute('transform', `translate(${x} 0)`); };
    for (let n = 0; n < balls; n++) {
      const f = HUE[n % 5];
      aim.querySelector('circle').setAttribute('fill', f); aim.style.display = ''; place(x); waiting[n].remove();
      const how = matchMedia('(pointer: fine)').matches ? 'Slide along the glass or use the arrow keys, then drop it.' : 'Slide along the glass to aim, and let go to drop.';
      s.say(`${balls - n === 1 ? 'Last one' : `${balls - n} to go`}.${n ? '' : ` ${how}`}`); // how it's done is said once
      // The move is where it was let go. Its dice are its own, so it always falls the same way from there.
      place(await s.move(() => new Promise(done => {
        s.show(h('<div class="row n1"><button type="button" class="btn main">Drop it</button></div>'));
        const one = new AbortController(), o = { signal: one.signal }, go = () => { one.abort(); done(x); };
        const to = ev => { const q = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(svg.getScreenCTM().inverse()); place(q.x); };
        // One finger aims, and letting go of that one drops. It may have been on the glass since before the ball was ready.
        let held = null;
        const take = ev => { held = ev.pointerId; try { svg.setPointerCapture(held); } catch { /* a made-up pointer */ } to(ev); };
        svg.addEventListener('pointerdown', ev => { if (held == null && !(ev.button > 0)) take(ev); }, o);
        svg.addEventListener('pointermove', ev => { if (held == null && ev.buttons & 1) take(ev); else if (held === ev.pointerId || (held == null && ev.pointerType === 'mouse')) to(ev); }, o);
        svg.addEventListener('pointerup', ev => { if (held === ev.pointerId) go(); }, o);
        svg.addEventListener('pointercancel', ev => { if (held === ev.pointerId) held = null; }, o);
        s.press(s.ctl.querySelector('button'), go);
        addEventListener('keydown', ev => { const way = { ArrowLeft: -8, ArrowRight: 8 }[ev.key]; if (way) { const was = cupAt(x); place(x + way); if (cupAt(x) !== was) s.tell(`Over the ${money(pay[cupAt(x)])} cup, ${cupAt(x) + 1} of ${CUPS.length}.`); } if (ev.key === ' ' && (!control(ev) || s.ctl.contains(control(ev)))) { ev.preventDefault(); go(); } }, o);
        s.off.signal.addEventListener('abort', () => one.abort());
      }), Number.isFinite));
      s.ctl.replaceChildren(); aim.style.display = 'none'; s.say('');
      const b = ball(x, mulberry(dice[n]));
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('r', R); dot.setAttribute('fill', f); layer.append(dot);
      await s.loop(dt => {
        const down = going(b, dt, () => { const row = flash(b); if (b.vy < 400) sound.peg(row); });
        dot.setAttribute('cx', b.x); dot.setAttribute('cy', Math.min(b.y, H - R - 2));
        return down;
      });
      const k = cupAt(b.x);
      const made = cash < WIN && cash + pay[k] >= WIN;
      got = pay[k]; cash += got; pay[k] *= 2;
      till.textContent = cash < WIN ? `${money(cash)} of $${WIN}` : money(cash);
      cups[k].innerHTML = cup(pay[k], k); cups[k].classList.add('hit');
      // What it takes to win gets its due when it's reached, however many are left.
      if (made) { sound.win(); till.classList.add('won'); } else sound.ding();
      if (n === balls - 1) break;
      s.say(made ? `${money(cash)}. That’s a win, and there${balls - n - 1 === 1 ? '’s one' : ` are ${balls - n - 1}`} left.` : `${money(got)}. That cup pays ${money(pay[k])} now.`);
      await s.wait(made ? 2000 : 1100);
      dot.remove();
    }
    const short = cash < WIN ? `${money(WIN - cash)} short` : '';
    s.say(balls === 1 ? `${money(cash)}, and that was the only gumball you had left. ${short}.` : `${money(got)}. That’s ${money(cash)} in all${short ? `, ${short}` : cash - got < WIN ? ', and a win' : ''}.`);
    return s.finish('Cash out', { head: cash >= WIN ? 'Sweet' : 'Small change', won: cash >= WIN, items: won, cash, score: cash, mark: cash >= WIN ? '🟩' : '🟨', line: `${balls} gumball${balls === 1 ? '' : 's'} paid ${money(cash)}.${short && ` ${short}.`}` });
  },
  record: g => g.best == null ? wins(g) : `Best: ${money(g.best)}`,
};
