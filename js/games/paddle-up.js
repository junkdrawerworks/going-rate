// Paddle Up: an auction. The price climbs while you hold your paddle up; let go before it passes the going rate.
import { draw, r, c, l, p, PAL } from '../items.js';
import { exp, ln, normal, shuffle } from '../rng.js';
import { card, reveal, money, sr, h, holdTo, wins } from '../stage.js';
import * as sound from '../sound.js';

const CROWD = ['Dot', 'Irma', 'Merle', 'Ned', 'Fern', 'Lou', 'Opal', 'Hank', 'Trudy', 'Vern', 'Bev', 'Stan'];
const HUES = ['O', 'T', 'G', 'M'];
const paddle = (n, f) => `<svg viewBox="0 0 60 90" aria-hidden="true">${r(26, 48, 8, 40, PAL.B, 4)}${c(30, 30, 26, PAL.K)}${c(30, 30, 23, f)}<text x="30" y="40" font-size="26" text-anchor="middle" font-family="Shrikhand, serif" fill="${PAL.W}">${n}</text></svg>`;

// Where each rival lets go: the going rate, give or take a lot, and a shade on the careful side. If they knew any better,
// bidding just over the first of them to drop would beat knowing what things cost. (test/players.mjs tries it.)
export const nerve = (price, rnd) => Math.max(1, Math.round(price * exp(normal(rnd) * .48 - .05)));
// How many of them there are for lot i, counting from 0: another one for each.
export const rivals = i => i + 1;
// Where the bidding opens: from a tenth of the going rate to six tenths, spread evenly by ratio (a tenth to a fifth comes up as
// often as a quarter to a half), so there's no number to multiply it by that says much about the price.
export const opening = (price, rnd) => Math.max(1, Math.round(price * .1 * exp(ln(6) * rnd())));
// How far it has climbed, as a power of e, after t (seconds held, times the lot's pace). It sets off at twice the pace, and has
// settled down by the time it's up by two fifths, so a low opening doesn't drag. That's the same for every lot: a climb that
// went by the going rate would give it away.
export const pace = rnd => .17 + rnd() * .05;
const EARLY = .35, SETTLED = EARLY * Math.LN2;
export const climb = t => (t < SETTLED ? 2 * EARLY * (1 - Math.exp(-t / EARLY)) : t + EARLY - SETTLED);
// The lot goes to the highest bid that isn't over. bids: numbers. Returns its index, or -1 when they're all over.
export function hammer(bids, price) {
  let best = -1;
  bids.forEach((b, i) => { if (b <= price && (best < 0 || b > bids[best])) best = i; });
  return best;
}

export const CLOSE = .01, BONUS = 500; // how near a lot you take has to be, and what's on top of it then
const tiers = ['good', 'grand'];
export default {
  id: 'paddle-up', name: 'Paddle Up', hue: 'O', line: 'An auction with a catch',
  art: r(45, 58, 10, 34, PAL.B, 5) + c(50, 38, 32, PAL.K) + c(50, 38, 28, PAL.O) + `<text x="50" y="51" font-size="36" text-anchor="middle" font-family="Shrikhand, serif" fill="${PAL.W}">7</text>` + l('M10 20 L18 26 M90 20 L82 26 M8 44 H15 M92 44 H85', PAL.M, 4),
  rules: ['Hold the button to put your paddle up. The bidding climbs until you let go, and that’s your bid.', 'The highest bid that isn’t over the going rate takes the lot. Everyone over it gets nothing.', 'Three lots, and another rival joins for each one. Watch when they drop out: they’re guessing too. Take a lot within 1% of its price and there’s $500 on top.'],
  leaving: 'Leave with your paddle up, and that’s your bid.',
  nerve, hammer, tiers, timed: true,
  // Three lots, who's in the room, and for each lot where its rivals let go, where it opens and how fast it climbs.
  deal(rnd, price) {
    const things = draw(rnd, 3, tiers, { price }), crowd = shuffle(rnd, CROWD).slice(0, 3);
    return { things, crowd, lots: things.map((it, i) => ({ it, limits: Array.from({ length: rivals(i) }, () => nerve(it.price, rnd)), start: opening(it.price, rnd), rate: pace(rnd) })) };
  },
  async play(s) {
    const { crowd, lots } = this.deal(s.rnd, s.opts.price), won = [];
    let cash = 0, best = null;
    for (let i = 0; i < 3; i++) {
      const { it, limits, start, rate } = lots[i], room = crowd.slice(0, limits.length), them = room.map((_, k) => k + 1);
      s.set.replaceChildren(h(`<div class="lot"><p class="lot-n">Lot ${i + 1} of 3</p>${card(it)}<p class="whose">The bidding</p><p class="ask" aria-live="off">${money(start)}</p>
        <ol class="paddles" style="--seats: ${room.length + 1}">${['You', ...room].map((n, j) => `<li class="${j ? 'up' : ''}">${paddle(j ? 12 + j * 7 : 7, PAL[HUES[j]])}<b>${n}</b><i></i>${sr(j ? 'in' : 'not in yet')}</li>`).join('')}</ol></div>`));
      const ask = s.set.querySelector('.ask'), seats = [...s.set.querySelectorAll('.paddles li')], bids = [null, ...room.map(() => null)];
      s.say(i ? `Bidding opens at ${money(start)}, and ${room[i]}’s in too. Hold to get in.` : `Bidding opens at ${money(start)}. ${holdTo('get in')}`);
      const is = (j, how) => { seats[j].querySelector('.sr').textContent = how; };
      let off = Infinity, slipped, at = start, held = 0, chant = 0, aloud = 0, go;
      const list = who => who.map(j => room[j - 1]).join(' and ').replace(' and ', who.length > 2 ? ', ' : ' and ');
      // A rival's bid is the limit, not wherever the price has got to when the screen is next drawn.
      const bid = j => { bids[j] = j ? Math.max(start, limits[j - 1]) : Math.floor(at); while (bids.some((b, k) => k !== j && b === bids[j])) bids[j]--; };
      const out = () => { const gone = them.filter(j => bids[j] == null && at >= limits[j - 1]).sort((a, b) => limits[a - 1] - limits[b - 1]); for (const j of gone) { bid(j); down(j); } return gone; };
      const down = j => { seats[j].classList.remove('up'); seats[j].classList.add('down'); seats[j].querySelector('i').textContent = money(bids[j]); is(j, 'out'); sound.thunk(); };
      // The announcer watches the room: who has just dropped out, and who that leaves.
      const watch = gone => {
        const up = them.filter(j => bids[j] == null);
        s.say(`${gone.length > 2 ? 'They’re all out.' : gone.length > 1 ? `${list(gone)} are out.` : `${list(gone)}’s out at ${money(bids[gone[0]])}.`}${up.length > 1 ? '' : up.length ? ` Just you and ${list(up)}.` : ' You’re the last one up.'}`); aloud = 0;
      };
      // The move is the bid, in dollars. While the paddle's up, leaving lets go of it.
      at = await s.move(async () => {
        s.hold('Hold your paddle up', () => { s.mark(start, true); off = Infinity; slipped = false; aloud = 0; seats[0].classList.add('up'); is(0, 'in'); s.say('Going up…'); go(); }, when => { off = when; }, { down: 'Let go', slip() {
          // A tap isn't a bid: the lot's put back as it opened.
          slipped = true; s.mark(); at = start; held = 0; ask.textContent = money(start); bids.fill(null);
          seats.forEach((el, j) => { el.className = j ? 'up' : ''; el.querySelector('i').textContent = ''; is(j, j ? 'in' : 'not in yet'); });
          s.say('Keep holding. Letting go is your bid.');
        } });
        do {
          await new Promise(f => { go = f; });
          await s.loop(dt => {
            if (slipped) return true;
            at = start * Math.exp(climb(rate * (held += dt * s.pace)));
            ask.textContent = money(Math.floor(at));
            // It climbs with the price: how far that is from where it opened, not how near the going rate.
            if ((chant += dt) > .22) { chant = 0; sound.tick(.08, 1900 + 900 * Math.log(at / start)); }
            const gone = out(); s.mark(Math.floor(at), gone.length > 0);
            if (gone.length) watch(gone);
            // The price is only drawn, so it's said as well, now and then.
            else if ((aloud += dt) > 1.5) { aloud = 0; s.tell(money(Math.floor(at))); }
            return at > it.price * 2.2;
          }, () => off);
        } while (slipped);
        return Math.floor(at);
      }, v => v >= start);
      out();
      // You're out, and what the rest will bid is already known. The last lot counts now, before it's shown.
      const rest = them.filter(j => bids[j] == null).sort((a, b) => limits[a - 1] - limits[b - 1]);
      for (const j of [0, ...them]) if (bids[j] == null) bid(j);
      const w = hammer(bids, it.price), off1 = Math.abs(it.price - bids[0]), over = bids[0] > it.price, close = !over && off1 <= it.price * CLOSE;
      if (!over) best = Math.min(best ?? Infinity, off1);
      if (w === 0) { won.push(it); if (close) cash += BONUS; }
      const result = i < 2 ? null : { head: ['Outbid', 'Sold', 'Sold', 'Clean sweep'][won.length], won: won.length > 0, items: won, cash, score: best, low: true, mark: ['🟥', '🟨', '🟨', '🟩'][won.length], line: won.length === 3 ? 'You took all three lots.' : won.length ? `You took ${won.length === 1 ? 'one' : 'two'} of the three lots.` : 'All three lots went to somebody else.' };
      if (result) s.settle(result);
      down(0); s.ctl.replaceChildren();
      s.set.querySelector('.whose').textContent = 'Your bid'; ask.textContent = money(bids[0]);
      s.say(`You’re out at ${money(bids[0])}.${rest.length ? ` ${list(rest)} ${rest.length > 1 ? 'are' : 'is'} still up.` : ''}`);
      await s.wait(700);
      // The rest of the room, one at a time, the way they'd have gone.
      for (const j of rest) { await s.wait(380); down(j); }
      if (rest.length) await s.wait(500);
      s.say('Going once. Going twice…');
      await s.wait(1300);
      sound.gavel();
      reveal(s.set, it.price, w === 0);
      seats.forEach((el, j) => { const how = bids[j] > it.price ? 'over' : j === w ? 'took' : 'short'; el.classList.add(how); is(j, how === 'took' ? 'took it' : how); });
      if (w === 0) { sound.win(); s.say(close ? `Sold to you, ${off1 ? `within ${money(off1)}` : 'right on the nose'}. That’s $500 on top.` : `Sold to you for ${money(bids[0])}. The going rate is ${money(it.price)}, ${money(off1)} more.`); }
      else {
        sound.lose(); const rate = `The going rate is ${money(it.price)}.`;
        s.say(!over ? `${room[w - 1]} was closer, by ${money(bids[w] - bids[0])}. ${rate}` : w > 0 ? `Over by ${money(off1)}. ${rate} ${room[w - 1]} takes it.` : `Over by ${money(off1)}, and everybody else was over too. ${rate}`);
      }
      if (result) return s.finish('That’s all three', result);
      await s.choose([['Next lot', 1, 'main']]);
    }
  },
  record: g => g.best == null ? wins(g) : `Closest bid: ${money(g.best)} off`,
};
