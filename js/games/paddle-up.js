// Paddle Up: an auction. The price climbs while you hold your paddle up; let go before it passes the going rate.
import { r, c, l, p, PAL } from '../items.js';
import { normal, shuffle } from '../rng.js';
import { card, reveal, money, sr, h, holdTo, wins } from '../stage.js';
import * as sound from '../sound.js';

const CROWD = ['Dot', 'Walt', 'Marge', 'Gus', 'Fern', 'Lou', 'Opal', 'Hank', 'Trudy', 'Vern', 'Bev', 'Stan'];
const HUES = ['O', 'T', 'G', 'M'];
const paddle = (n, f) => `<svg viewBox="0 0 60 90" aria-hidden="true">${r(26, 48, 8, 40, PAL.B, 4)}${c(30, 30, 26, PAL.K)}${c(30, 30, 23, f)}<text x="30" y="40" font-size="26" text-anchor="middle" font-family="Shrikhand, serif" fill="${PAL.W}">${n}</text></svg>`;

// Where each rival lets go: the going rate give or take, a shade on the careful side.
export const nerve = (price, rnd) => Math.max(1, Math.round(price * Math.exp(normal(rnd) * .24 - .05)));
// The lot goes to the highest bid that isn't over. bids: numbers. Returns its index, or -1 when they're all over.
export function hammer(bids, price) {
  let best = -1;
  bids.forEach((b, i) => { if (b <= price && (best < 0 || b > bids[best])) best = i; });
  return best;
}

const tiers = ['good', 'grand'];
export default {
  id: 'paddle-up', name: 'Paddle Up', hue: 'O', line: 'An auction with a catch',
  art: r(45, 58, 10, 34, PAL.B, 5) + c(50, 38, 32, PAL.K) + c(50, 38, 28, PAL.O) + `<text x="50" y="51" font-size="36" text-anchor="middle" font-family="Shrikhand, serif" fill="${PAL.W}">7</text>` + l('M10 20 L18 26 M90 20 L82 26 M8 44 H15 M92 44 H85', PAL.M, 4),
  rules: ['Hold the button to put your paddle up. The bidding climbs until you let go, and that’s your bid.', 'The highest bid that isn’t over the going rate takes the lot. Everyone over it gets nothing.', 'Three lots, three rivals. Watch when they drop out: they’re guessing too. Take a lot within 1% of its price and there’s $500 on top.'],
  nerve, hammer, tiers,
  async play(s) {
    const lots = s.draw(3, tiers);
    const crowd = shuffle(s.rnd, CROWD).slice(0, 3), won = [];
    let cash = 0, best = null;
    for (let i = 0; i < 3; i++) {
      const it = lots[i], limits = crowd.map(() => nerve(it.price, s.rnd));
      const start = Math.max(1, Math.round(it.price * (.22 + s.rnd() * .25))), rate = .15 + s.rnd() * .07;
      s.set.replaceChildren(h(`<div class="lot"><p class="lot-n">Lot ${i + 1} of 3</p>${card(it)}<p class="whose">The bidding</p><p class="ask" aria-live="off">${money(start)}</p>
        <ol class="paddles">${['You', ...crowd].map((n, j) => `<li class="${j ? 'up' : ''}">${paddle(j ? 12 + j * 7 : 7, PAL[HUES[j]])}<b>${n}</b><i></i>${sr(j ? 'in' : 'not in yet')}</li>`).join('')}</ol></div>`));
      const ask = s.set.querySelector('.ask'), seats = [...s.set.querySelectorAll('.paddles li')], bids = [null, null, null, null];
      s.say(`Bidding opens at ${money(start)}. ${i ? 'Hold to get in.' : holdTo('get in')}`);
      const is = (j, how) => { seats[j].querySelector('.sr').textContent = how; };
      let off = Infinity, slipped, at = start, chant = 0, go;
      // A rival's bid is the limit, not wherever the price has got to when the screen is next drawn.
      const drop = j => { bids[j] = j ? Math.max(start, limits[j - 1]) : Math.floor(at); while (bids.some((b, k) => k !== j && b === bids[j])) bids[j]--; seats[j].classList.remove('up'); seats[j].classList.add('down'); seats[j].querySelector('i').textContent = money(bids[j]); is(j, 'out'); sound.thunk(); };
      s.hold('Hold your paddle up', () => { off = Infinity; slipped = false; seats[0].classList.add('up'); is(0, 'in'); s.say('Going up…'); go(); }, when => { off = when; }, { down: 'Let go', slip() {
        // A tap isn't a bid: the lot's put back as it opened.
        slipped = true; at = start; ask.textContent = money(start); bids.fill(null);
        seats.forEach((el, j) => { el.className = j ? 'up' : ''; el.querySelector('i').textContent = ''; is(j, j ? 'in' : 'not in yet'); });
        s.say('Keep holding. Letting go is your bid.');
      } });
      do {
        await new Promise(f => { go = f; });
        await s.loop(dt => {
          if (slipped) return true;
          at *= Math.exp(rate * dt);
          ask.textContent = money(Math.floor(at));
          if ((chant += dt) > .22) { chant = 0; sound.tick(.08, 2600 + Math.random() * 900); }
          limits.forEach((m, j) => { if (bids[j + 1] == null && at >= m) drop(j + 1); });
          return at > it.price * 2.2;
        }, () => off);
      } while (slipped);
      // You're out, and the rest of the room settles quickly.
      for (const j of [0, 1, 2, 3]) if (bids[j] == null) drop(j);
      s.ctl.replaceChildren();
      s.set.querySelector('.whose').textContent = 'Your bid'; ask.textContent = money(bids[0]);
      s.say('Going once. Going twice…');
      await s.wait(1300);
      sound.gavel();
      const w = hammer(bids, it.price), close = bids[0] <= it.price && it.price - bids[0] <= it.price * .01;
      reveal(s.set, it.price, w === 0);
      seats.forEach((el, j) => { const how = bids[j] > it.price ? 'over' : j === w ? 'took' : 'short'; el.classList.add(how); is(j, how === 'took' ? 'took it' : how); });
      if (bids[0] <= it.price) best = Math.min(best ?? Infinity, it.price - bids[0]);
      if (w === 0) { won.push(it); if (close) cash += 500; sound.win(); s.say(close ? `Sold to you, within ${money(it.price - bids[0])}. That’s $500 on top.` : `Sold to you for ${money(bids[0])}. It goes for ${money(it.price)}.`); }
      else { sound.lose(); s.say(bids[0] > it.price ? `${w > 0 ? 'Over.' : 'Over, and so was everybody.'} The going rate is ${money(it.price)}.${w > 0 ? ` ${crowd[w - 1]} takes it.` : ''}` : `${crowd[w - 1]} was closer, at ${money(bids[w])}.`); }
      if (i < 2) await s.choose([['Next lot', 1, 'main']]);
    }
    return s.finish('That’s all three', { won: won.length > 0, items: won, cash, score: best, low: true, mark: won.length ? '🟩' : '🟥', line: won.length === 3 ? 'You took all three lots.' : won.length ? `You took ${won.length === 1 ? 'one' : 'two'} of the three lots.` : 'All three lots went to somebody else.' });
  },
  record: g => g.best == null ? wins(g) : `Closest bid: ${money(g.best)} off`,
};
