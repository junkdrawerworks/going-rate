// What every ending of every game pays, and that today's show is one show, from the games' own play() in Chromium:
//   node test/games.e2e.mjs  (needs Playwright). test/quick.mjs is the player.
import assert from 'node:assert/strict';
import { site, saved, TALL, SHORT } from './site.mjs';
import { mulberry } from '../js/rng.js';
import { pairs, dearer, drop } from '../js/games/gumdrop.js';
import { best } from '../js/games/moving-day.js';
import { heat, COLD, BOIL } from '../js/games/boiling-point.js';
import { prices } from '../js/show.js';
import { regulars } from '../js/regulars.js';

const { base, phone, problems, close } = await site();
const sum = a => Math.round(a.reduce((x, y) => x + y, 0) * 100) / 100, dollars = t => Number(t.match(/^\$([\d,]+)/)[1].replace(/,/g, ''));
const num = t => Number(t.replace(/,/g, ''));
// What an ending should pay is worked out here, from the prices and what the player did, and not from what the game says it pays.
// Each lot: what you bid, what it's worth, and whether the gavel said it was yours.
const lots = x => { const bids = x.said.filter(t => t.startsWith('You’re out at')).map(t => num(t.match(/\$([\d,]+)/)[1])), ends = x.said.filter(t => /The going rate is|^Sold/.test(t)); return ends.map((t, k) => ({ said: t, bid: bids[k], price: x.dealt[k].price, sold: t.startsWith('Sold to you') })); };
const sold = x => lots(x).filter(l => l.sold), near = x => sold(x).filter(l => l.price - l.bid <= l.price / 100).length;
const auction = x => ({ n: sold(x).length, cash: 500 * near(x), mark: ['🟥', '🟨', '🟨', '🟩'][sold(x).length] });
// What each gumball paid. The one that wins it is told by what's in the till.
const drops = x => { let till = 0; return x.said.filter(t => /^\$/.test(t)).map(t => { const v = dollars(t), paid = t.includes('That’s a win') ? v - till : v; till += paid; return paid; }); };
// What they should have: the same dice, let go over the middle, into the cups the machine has painted on it. Each one that pays is worth double after.
const fell = (seed, balls, price) => { const rnd = mulberry(seed), cups = [100, 50, 250, 25, 250, 50, 100]; pairs(rnd, price); return Array.from({ length: 5 }, () => mulberry(Math.floor(rnd() * 2 ** 32))).slice(0, balls).map(dice => { const { cup } = drop(160, dice), v = cups[cup]; cups[cup] *= 2; return v; }); };
const machine = x => { const paid = fell(x.seed, { right: 5, 'miss one': 4, wrong: 1 }[x.how], x.inShow ? prices('a show') : undefined), cash = sum(paid); assert.deepEqual(drops(x), paid, `gumdrop, seed ${x.seed}`); return { n: { right: 4, 'miss one': 3, wrong: 0 }[x.how], cash, mark: cash >= 500 ? '🟩' : '🟨', won: cash >= 500 }; };
// how to play, what's said when that comes off, and what it pays: n prizes, some cash, a mark. It's a win if it pays,
// unless it says otherwise.
const ENDINGS = {
  'paddle-up': [['sharp', x => near(x) > 1, auction], ['first', x => !sold(x).length, auction], ['greedy', /^Over/, auction]],
  gumdrop: [['right', x => drops(x).length === 5 && sum(drops(x)) >= 500, machine], ['miss one', x => drops(x).length === 4, machine], ['wrong', /the only gumball you had left/, machine]],
  'high-water': [['dry', /On the nose/, { n: 3, cash: 500, mark: '🟩' }], ['damp', x => x.score === 18, { n: 3, cash: 500, mark: '🟩' }], [[7, 7, 6], /nothing to spare/, { n: 3, cash: 500, mark: '🟩' }], [[6, 7, 8], /wet cat/, { n: 0, mark: '🟥' }], ['wet', /^(That’s o|O)ne wet cat\./, { n: 0, mark: '🟥' }]],
  'boiling-point': [['closer', /exactly/, { n: 2, mark: '🟩' }], [2, /exactly/, { n: 2, mark: '🟩' }], [1, /whistl.*The going rate was/, { n: 1, mark: '🟨', won: false }], [0, /whistl.*The going rate was/, { n: 0, mark: '🟥' }]],
  'paper-or-plastic': [['in', /Right on the sign/, x => ({ n: x.items.length, cash: 500, mark: '🟩' })], ['over', /There goes the side of the bag|There go the handles/, { n: 0, mark: '🟥' }], ['short', /belt’s empty/, { n: 0, mark: '🟥' }]],
  'measure-up': [[1, /measures up/, { n: 1, mark: '🟩' }], [2, /measures up/, { n: 1, mark: '🟨' }], [0, /^It was \$/, { n: 0, mark: '🟥' }]],
  'pecking-order': [[1, /whole coop/, { n: 5, mark: '🟩' }], [2, /is yours/, { n: 1, mark: '🟨', top: true }], [0, /^\d of 5\. ./, { n: 0, mark: '🟥' }]],
  'wrong-number': [[1, /got through, first time\. That’s \$1,000 on top\.$/, { n: 1, cash: 1000, mark: '🟩' }], [2, /got through\.$/, { n: 1, mark: '🟨' }], [0, /Wrong number/, { n: 0, mark: '🟥' }]],
  'going-up': [[[], /The roof/, { n: 1, cash: 500, mark: '🟩', top: true }], [[4], /The roof/, { n: 1, cash: 500, mark: '🟨', top: true }], [[1, 2], /never really closed/, { n: 0, cash: 0, mark: '🟥' }], [[7, 8], /cab fare/, { n: 0, cash: 300, mark: '🟨', won: false }], [[6, 7], /cab fare/, { n: 0, cash: 250, mark: '🟨', won: false }]],
  'fill-er-up': [['full', x => x.score != null && x.score <= .1, { n: 0, cash: 1000, mark: '🟩' }], ['near', x => x.score > .1 && x.score <= 1, { n: 0, cash: 250, mark: '🟨' }], ['short', x => x.score > 1, { n: 0, cash: 0, mark: '🟥' }], ['over', /^\S+( cents?)? over\. ./, { n: 0, cash: 0, mark: '🟥' }]],
  'moving-day': [['full', /neighbors/, { n: 6, mark: '🟩' }], ['some', /room left/, { n: 1, mark: '🟨' }], ['best', /Nicely packed/, x => ({ n: x.items.length, mark: '🟩' })], ['over', /^\$[\d,]+ too much\. .* axle/, { n: 0, mark: '🟥' }]],
};
// What the card says over each: a game has its own words, and none of a game's are for winning and for losing both. In a
// show, when the pump pays nothing, it's the truck.
const HEADS = {
  'paddle-up': x => ['Outbid', 'Sold', 'Sold', 'Clean sweep'][x.items.length], gumdrop: x => (x.won ? 'Sweet' : 'Small change'), 'high-water': x => (x.won ? 'One dry cat' : 'One wet cat'),
  'boiling-point': x => ['Boiled over', 'Half a pot', 'Kept its cool'][x.items.length], 'paper-or-plastic': (x, how) => ({ in: 'Bagged it', over: x.seed % 2 ? 'Handles gone' : 'Split bag', short: 'Light bag' })[how],
  'measure-up': x => (x.won ? 'It measures up' : 'It didn’t measure up'), 'pecking-order': x => (x.won ? 'Rules the roost' : 'Ruffled feathers'), 'wrong-number': x => (x.won ? 'You got through' : 'Nobody home'),
  'going-up': x => (x.won ? 'The roof' : 'Going down'), 'fill-er-up': (x, how, inShow) => ({ full: 'Full tank', near: 'Close enough', short: inShow ? 'A pickup' : 'Running low', over: inShow ? 'A hatchback' : 'Overfilled' })[how],
  'moving-day': (x, how) => ({ full: 'The whole lawn', over: 'Broken axle' })[how] || 'Off it goes',
};
// The last tune of each win is a win's, by the pitch it ends on: a short one, or the big one for the best there is. (An
// auction can end on somebody else's lot, a gumball after the one that won, and Moving Day with the neighbors.)
const SHORT_TUNE = 1047, BIG_TUNE = 1568;
const TUNES = { 'high-water': x => x.score >= 15, 'boiling-point': () => true, 'paper-or-plastic': () => false, 'measure-up': () => true, 'pecking-order': (x, how) => how === 1, 'wrong-number': () => true, 'going-up': () => true, 'fill-er-up': (x, how) => how === 'full' };
const quick = (p, name, ...args) => p.evaluate(async ([name, args]) => (await import('/test/quick.mjs'))[name](...args), [name, args]);
// The games that take a while to show how it went. It counts before that, not after.
const SLOW = ['paddle-up', 'high-water', 'measure-up', 'boiling-point', 'pecking-order', 'wrong-number', 'going-up', 'moving-day'];
const open = async p => { await p.goto(base); await p.waitForSelector('.hero'); };

const parts = [
  // Paper or plastic is asked first and changes nothing but how the bag goes: the same things come down the belt at the same prices, and
  // it pays the same. What's been bagged is in it, and one that gives out says how.
  [async p => {
    await open(p);
    for (const [seed, how] of [[1, 'in'], [2, 'over'], [3, 'short']]) {
      const [a, b] = await p.evaluate(async ([seed, how]) => { const { play } = await import('/test/quick.mjs'), out = []; for (const bag of ['Paper', 'Plastic']) out.push(await play('paper-or-plastic', seed, how, { bag })); return out; }, [seed, how]);
      assert.deepEqual([a.moves[0], b.moves[0]], ['paper', 'plastic']); assert.deepEqual(a.moves.slice(1), b.moves.slice(1)); for (const x of [a, b]) assert.equal(x.said[0], 'Paper or plastic?');
      const same = ({ dealt, items, cash, won, mark, score }) => ({ dealt, items, cash, won, mark, score }); assert.deepEqual(same(a), same(b));
      const has = (x, what) => x.shown.split(`class="${what}"`).length - 1, over = how === 'over'; assert.deepEqual([has(a, 'tumble') > 0, has(a, 'can'), has(b, 'tumble'), has(b, 'can')], [over, 0, 0, +over]);
      if (over) { assert.ok(a.said.at(-1).endsWith('There goes the side of the bag.') && a.line.endsWith('the bag tore down the side.'), a.line); assert.ok(b.said.at(-1).endsWith('There go the handles.') && b.line.endsWith('the handles went.'), b.line); }
      const art = await p.evaluate(async ([shown, ids]) => { const { byId } = await import('/js/items.js'), box = document.createElement('div'), bare = html => { box.innerHTML = html; return box.innerHTML; }, set = document.createElement('div'); set.innerHTML = shown; const whole = set.querySelector('.bag .whole').innerHTML; return ids.map(id => whole.includes(bare(`<svg>${byId[id].art}</svg>`).slice(5, -6))); }, [a.shown, over || how === 'short' ? [] : [...new Set(a.items.map(i => i.id))].slice(-4)]);
      assert.ok(art.every(Boolean), 'something that was bagged isn’t in the bag'); if (how === 'in') assert.ok(art.length);
    }
  }],
  // Every ending pays what the rules say, by itself and in a show, and fits the screen; then the lot of them add up.
  ...[TALL, SHORT].map(size => [async p => {
    await open(p); const paid = [];
    const gauges = new Set(); let more = false, sparse = false; // sparse: a lawn that couldn't have filled the truck
    for (const [id, endings] of Object.entries(ENDINGS)) for (const [how, reached, pays] of endings) {
      let got = 0;
      for (let seed = 1; seed <= 12 && got < 2; seed++) {
        // A show has one price for a prize, and says what truck there is.
        const inShow = size === SHORT, x = await p.evaluate(async ([id, seed, how, inShow]) => {
          const { play } = await import('/test/quick.mjs'), { prices } = await import('/js/show.js'), { byId } = await import('/js/items.js'), price = prices('a show');
          const x = await play(id, seed, how, { ...inShow && { show: true, price, grade: 2 } });
          x.right = !inShow || id === 'wrong-number' || x.items.every(i => i.price === price(byId[i.id])); return x;
        }, [id, seed, how, inShow]);
        const what = `${id}, ${how}, seed ${seed}: ${x.said.at(-1)}`; Object.assign(x, { seed, how, inShow });
        assert.deepEqual(x.settled, [{ ...x.settled[0], items: x.items, mark: x.mark, won: x.won }], `${what} (settled once, as it ended)`);
        assert.ok(x.spills[0] <= 0 && x.spills[1] <= 0, `${what}: it doesn't fit, by ${x.spills}`);
        if (SLOW.includes(id) || how === 'over' && id === 'fill-er-up') assert.ok(x.ahead >= .4, `${what}: it only counted ${x.ahead} s before the last button`);
        assert.ok(x.right, `${what}: not the show's price`);
        if (!(typeof reached === 'function' ? reached(x) : x.said.some(t => reached.test(t)))) continue;
        // Left after any of its moves and gone back to, it's the same game, and it's silent while it catches up.
        if (inShow && !got) for (const [k, r] of (await p.evaluate(async ([id, seed, moves]) => { const { again } = await import('/test/quick.mjs'), { prices } = await import('/js/show.js'), out = []; for (let k = 0; k <= moves.length; k++) out.push(await again(id, seed, moves, k, { show: true, price: prices('a show'), grade: 2 })); return out; }, [id, seed, x.moves])).entries()) {
          assert.ok(r.shown === x.shown, `${what}, left after ${k} of ${JSON.stringify(x.moves)}: the set isn’t the same`); assert.deepEqual(r.result, Object.fromEntries(Object.keys(r.result).map(k => [k, x[k]]))); assert.equal(r.loud, 0, `${what}: it was heard catching up`);
        }
        got++; const want = typeof pays === 'function' ? pays(x) : pays;
        // Nothing's given twice, but for what was bagged twice: that's worth what the register says.
        assert.equal(x.items.length, want.n, `${what}: prizes`); if (id !== 'paper-or-plastic') assert.equal(new Set(x.items.map(i => i.id)).size, want.n);
        else if (x.won) { assert.equal(sum(x.items.map(i => i.price)), Number(x.line.match(/^\$([\d.]+)/)[1]), `${what}: not what the receipt says`); more ||= x.items.length > new Set(x.items.map(i => i.id)).size; } assert.equal(x.cash || 0, want.cash || 0, `${what}: cash`);
        assert.equal(x.mark, want.mark, what); assert.equal(x.mark === '🟥', !x.items.length && !x.cash, `${what}: red is for winning nothing, and nothing else`); assert.equal(x.head, HEADS[id](x, how, inShow), what);
        if (!x.won) assert.ok(![SHORT_TUNE, BIG_TUNE].includes(x.tune), `${what}: a win's tune`); else if (TUNES[id]) assert.equal(x.tune, TUNES[id](x, how) ? BIG_TUNE : SHORT_TUNE, `${what}: the tune`); assert.equal(x.won, want.won ?? !!(want.n || want.cash), what);
        for (const i of x.items) assert.ok(x.dealt.some(y => y.id === i.id && y.price === i.price), `${what}: ${i.id} at ${i.price}`);
        if (want.top) assert.equal(x.items[0].price, Math.max(...x.dealt.slice(0, id === 'going-up' ? 11 + how.length : 5).map(i => i.price)), `${what}: not the dearest`);
        // Hens that were in the wrong order end up in the right one, and the prizes come cheapest first.
        if (id === 'pecking-order') for (const a of [[...x.shown.matchAll(/<b>\$([\d,]+)<\/b>/g)].map(m => num(m[1])), x.items.map(i => i.price)]) assert.deepEqual(a, [...a].sort((p, q) => p - q), what);
        // An egg for each hen on the right perch, and nobody's told what's under them before it's looked at.
        if (id === 'pecking-order') { assert.equal(x.shown.split('class="egg"').length - 1, how === 0 ? +x.line[0] : 5, what); assert.equal(x.said.at(-2), 'Let’s see what they’re sitting on.'); }
        // Both ends of what's still to go, on every line there's a choice to make by.
        if (id === 'paper-or-plastic') { const asked = x.said.filter(t => /things? left|the last thing/.test(t)); assert.ok(asked.length); assert.deepEqual(x.said.filter(t => t.includes('How many')), asked.slice(0, 1)); asked.forEach((t, i) => assert.ok(t.includes(i < 6 ? `${7 - i} things left` : 'the last thing'), t));
          for (const t of asked) { const [, a, b] = t.match(/^(?:You need )?\$?([\d.]+(?: cents?)?) to \$([\d.]+) more/), low = a.includes('cent') ? parseFloat(a) / 100 : +a; assert.ok(Math.abs(b - low - 2) < .001, t); } }
        // How full the truck was, and never 90% of the limit without the neighbors.
        if (id === 'moving-day' && x.won) { const [, pc] = x.line.match(/(\d+)% (?:full, and the neighbors|of the limit)/); assert.equal(+pc, x.score); assert.equal(x.score >= 90, how === 'full', x.line);
          // The best load there was is green however full it was, and a lawn that couldn't have filled the truck owns up to it.
          const limit = num(x.shown.match(/ of \$([\d,]+)</)[1]), top = Math.floor(best(x.dealt.map(i => i.price), limit) * 100 / limit), told = [x.line, x.said.at(-1)].map(t => t.match(/The most this lawn could do was (\d+)%\./)?.[1]);
          assert.equal(x.mark === '🟩', x.score === top || how === 'full', x.line); assert.deepEqual(told, how === 'some' && top < 90 ? [`${top}`, `${top}`] : [undefined, undefined], x.line); sparse ||= how === 'some' && top < 90;
          // The gauge is the same on every lawn before the truck's loaded. After, it's as full as the truck, and the mark is at 90% only if that could be done.
          gauges.add(x.start); const gauge = x.shown.match(/<div class="gauge([^"]*)".*?<\/div>/), at = gauge[0].match(/scaleX\(([\d.]+)\)/)[1]; assert.equal(Math.floor(at * 100 + 1e-9), x.score, what); assert.equal(gauge[1].trim(), x.mark === '🟩' ? 'made' : '', what);
          assert.equal(gauge[0].replace(/<[^>]+>/g, ''), top < 90 ? `Most: ${top}%` : '90%', what); assert.ok(gauge[0].includes(`aria-label="${x.score}% of the limit. The ${top < 90 ? `most this lawn could do was ${top}%` : 'neighbors come at 90%'}."`), gauge[0]);
          assert.equal(x.told.filter(t => /% of the limit\.$/.test(t)).length, how === 'full' ? x.told.length : x.items.length, what); }
        // Reaching $500 is a win there and then, and a loss says how far off it was.
        if (id === 'gumdrop') assert.equal(x.said.filter(t => t.includes('glass')).length, 1, `${what}: how to drop one is said once`), assert.equal(x.said.filter(t => t.endsWith('there goes a gumball.')).length, 5 - drops(x).length, `${what}: one goes for each wrong pick`),
          // And each right one brings home the dearer of the two.
          assert.deepEqual(x.items.map(i => [i.id, i.price]), [0, 2, 4, 6].slice(4 - x.items.length).map(k => dearer(x.dealt[k], x.dealt[k + 1])).map(i => [i.id, i.price]), `${what}: what it brings home`);
        if (id === 'gumdrop') { const at = drops(x).findIndex((v, i, a) => sum(a.slice(0, i + 1)) >= 500), all = x.said.filter(t => /^\$/.test(t)), short = `$${500 - x.cash} short.`; if (x.won) assert.match(all[at], at < all.length - 1 ? /That’s a win, and there(’s one| are \d) left\.$/ : /, and a win\.$/); else assert.ok(all.at(-1).endsWith(short) && x.line.endsWith(short), `${what} ${x.line}`); assert.doesNotMatch(x.shown, />\$\d{4}/); }
        // The first lock's miss says which way the price is from there.
        if (id === 'measure-up' && how !== 1) { const [lo, hi] = [...x.said.find(t => t.startsWith('Locked at')).matchAll(/\$([\d,]+)/g)].map(m => num(m[1])), { price } = x.dealt[0]; assert.ok(price < lo || price > hi); assert.ok(x.said.includes(`Not in there. The price is ${price > hi ? 'higher' : 'lower'}. One more lock.`), `${price}, after ${lo} to ${hi}: ${x.said}`); }
        // A near miss says how near.
        if (id === 'measure-up' && how === 0) { const [lo, hi] = [...x.said.filter(t => t.startsWith('Locked at')).at(-1).matchAll(/\$([\d,]+)/g)].map(m => num(m[1])), price = x.dealt[0].price, off = Math.max(lo - price, price - hi), told = x.said.at(-1).match(/You missed it by \$([\d,]+)\.$/); if (told) assert.equal(num(told[1]), off, what); else assert.match(x.said.at(-1), /right there\.$/); assert.equal(x.line.includes('missed'), !!told); }
        // Everybody hears which digits were right, not only how many. The player's wrong calls have the first two the wrong way round.
        if (id === 'wrong-number') { assert.deepEqual(x.said.filter(t => /One more call/.test(t)), how === 1 ? [] : ['The 3rd and 4th are right. One more call.']); assert.equal(x.said.at(-2), 'Ringing…'); assert.equal(x.shown.includes('class="hub got"'), how > 0); if (how) assert.equal(x.line, how === 1 ? 'On the first call, with $1,000 on top.' : 'On the second call.'); else assert.match(x.shown, /aria-label="\d, wrong place"/); }
        // The lamps: every digit that was dialed, against the price.
        if (id === 'wrong-number') { const lamps = [...x.shown.matchAll(/<span class="([^"]*)" role="img" aria-label="(\d), (right|wrong) place">/g)], price = String(x.dealt[0].price); assert.equal(lamps.length, how === 1 ? 4 : 8); lamps.forEach(([, cls, d, place], i) => { const right = price[i % 4] === d; assert.deepEqual([/\bgood\b/.test(cls), /\bbad\b/.test(cls), place], [right, !right, right ? 'right' : 'wrong'], `${what}: ${d} at ${i % 4 + 1} of ${price}`); }); }
        // The fare's in money, and the car's at the bottom, with nothing holding it up.
        if (id === 'going-up' && !want.top) { if (want.cash) assert.ok(x.said.at(-1).endsWith(`your cab fare, $${want.cash}.`), what); assert.match(x.shown, /--f: 0;/); assert.match(x.shown, /data-frayed="gone"/); assert.ok(!x.shown.includes('falling')); assert.ok(x.said.some(t => /^\$[\d,.]+\. .+\. One more and it goes\.$/.test(t))); }
        // On the roof the doors open on the view, with the dearest thing and its price in front. The last price is told like the rest.
        if (id === 'going-up') { const n = v => `$${v.toLocaleString('en-US', { minimumFractionDigits: v % 1 ? 2 : 0 })}`, last = x.dealt[10 + how.length]; assert.equal(x.shown.includes('class="skyline"'), !!want.top, what); if (want.top) { assert.equal(x.said.at(-2), `${n(last.price)}, and that’s the roof.`); assert.equal(x.shown.split('class="skyline"')[1].match(/<b>([^<]+)<\/b>/)[1], n(x.items[0].price), what); } }
        // By ear, every lot: the price as it climbs, who's out at what, and how far off you were.
        if (id === 'paddle-up') {
          assert.equal(lots(x).length, 3, what);
          for (const { said: t, bid, price, sold } of lots(x)) {
            const off = Math.abs(price - bid).toLocaleString('en-US'), closer = t.match(/was closer, by \$([\d,]+)\. The/); assert.ok(sold || closer ? bid <= price : bid > price, `${t} after ${bid}`);
            if (closer) assert.ok(bid + num(closer[1]) <= price && num(closer[1]) > 0, t); else if (!sold) assert.ok(t.startsWith(`Over by $${off}`), t);
            else assert.ok(price - bid <= price / 100 ? t.endsWith(' That’s $500 on top.') : t.endsWith(`. The going rate is $${price.toLocaleString('en-US')}, $${off} more.`), `${t} after ${bid}`);
          }
          // On the last lot everybody's bid is up, and it went to the highest that isn't over.
          const bids = [...x.shown.matchAll(/<li class="([^"]*)">.*?<i>\$([\d,]+)<\/i>/g)].map(m => [m[1].includes('took'), num(m[2])]), { price } = lots(x)[2], best = Math.max(0, ...bids.map(b => b[1]).filter(b => b <= price)); assert.equal(bids.length, 4); assert.deepEqual(bids.filter(b => b[0]).map(b => b[1]), best ? [best] : [], what);
          // A screen reader is told how each of the four did.
          const seats = [...x.shown.matchAll(/<li class="([^"]*)">.*?<span class="sr">([^<]*)<\/span>/g)]; assert.equal(seats.length, 4, what); for (const [, look, told] of seats) assert.equal(told, look.includes('took') ? 'took it' : look.includes('over') ? 'over' : 'short', what);
          assert.ok(x.told.every(t => /^\$[\d,]+$/.test(t)), x.told.join()); if (how === 'greedy') assert.ok(x.told.length, what), assert.equal(x.said.filter(t => t.endsWith('You’re the last one up.') || / still up\.$/.test(t)).length, 3, what);
          // One rival for the first lot, and each one after that brings in another, who's named.
          const opens = x.said.filter(t => t.startsWith('Bidding opens')), joined = opens.slice(1).map(t => t.match(/, and (\w+)’s in too\./)[1]), room = [...x.shown.matchAll(/<b>(\w+)<\/b><i>/g)].map(m => m[1]); assert.equal(opens.length, 3); assert.deepEqual([room.length, ...joined], [4, ...room.slice(2)], what);
        }
        // The cat has the last word, and a loss says what each thing was off by: together, that's how deep it got.
        if (id === 'high-water') { if (x.won) assert.ok(x.line.endsWith(', and there’s $500 on top.'), x.line), assert.match(x.said.at(-1), { dry: /^Dry as a bone\. It will never/, damp: /^Dry, with 2 inches to spare\. It will never/ }[how] || /^Dry, with nothing to spare\. It will never/); else { const [deep, ...off] = x.line.match(/\d+/g).map(Number); assert.equal(sum(off), deep, x.line); assert.equal(deep, x.score); } assert.doesNotMatch(x.said.join(), /\b1 inches/); }
        // Whichever way a hint points, that's where the price is, and it's told the same way in the list.
        if (id === 'boiling-point') {
          let k = 0, hints = 0, at = COLD; const temps = []; for (const t of x.said) { if (t.startsWith('And this one')) { k++; assert.ok(t.endsWith(` at ${at}°.`), t); } const price = x.dealt[k].price, m = t.match(/^(Higher|Lower) than \$(\d+), and (\d+)° hotter\. (?:Between \$(\d+) and \$(\d+)|It has to be \$(\d+))\.$/); if (!m) continue; hints++;
            // It's hotter by what the card says for a guess that far off, and that's told as well as drawn.
            const off = Math.abs(price - m[2]); assert.equal(+m[3], off <= 25 ? 10 : off <= 100 ? 30 : 40, `${t} It's ${price}`); temps.push(`The kettle’s at ${at += +m[3]}°.`); m.splice(3, 1);
            assert.ok(m[1] === 'Higher' ? price > m[2] : price < m[2], `${t} It's ${price}`); if (m[5]) assert.equal(+m[5], price, t); else assert.ok(price >= m[3] && price <= m[4], `${t} It's ${price}`); }
          for (const [, v, way] of x.shown.matchAll(/<li>\$(\d+) <b>(.)<\/b>/g)) assert.equal(way, +v < x.dealt[k].price ? '▲' : '▼', `${v} for ${x.dealt[k].price}`);
          assert.deepEqual(x.told, temps, what); assert.ok(at < BOIL);
          if (x.won) { assert.equal(x.score, BOIL - at); assert.equal(x.line, `Both prizes in ${hints + 2} guesses, with ${x.score}° to spare.`); assert.ok(how === 2 ? !hints : hints > 4, `${hints} hints`); }
          else { assert.equal(x.score, null); assert.ok(at + heat(999).add >= BOIL, `it boiled over from ${at}°`); assert.match(x.shown, />212°<\/text>/); }
        }
        // What went on the truck is off the lawn, prices and all: everything, if the neighbors came. It fell out again if the axle went.
        if (id === 'moving-day') { const n = s => x.shown.split(s).length - 1, on = how === 'full' ? 6 : how === 'over' ? 6 : x.items.length; assert.equal(n('class="aboard"'), on, what); assert.equal(n('aria-pressed="true"'), on, what); assert.equal(n('$ ?'), 0, what); assert.equal(n('class="spill"'), +(how === 'over'), what); assert.equal(n('class="goal bad"'), +(how === 'over'), what); }
        // The second prize isn't told like the first.
        if (id === 'boiling-point') assert.equal(x.said.filter(t => /That’s it exactly\.$/.test(t)).length, how ? 1 : 0, what); if (id === 'boiling-point' && how === 2) assert.match(x.said.at(-1), /^\$\d+\. That’s both, /);
        // How it ended is on the wheels, and in words: a full tank's a full tank, and what else pays says so.
        if (id === 'fill-er-up') { assert.equal(x.shown.match(/class="pump *([^"]*)"/)[1], { full: 'good', near: 'good', short: '', over: 'bad' }[how], what); assert.match(x.said.at(-1), { full: /^(On the dot\. That’s a full tank|\d+ cents? short\. Call that full)\./, near: inShow ? / short\. That’s good for \$250 and a box truck\.$/ : / short\. That’s good for \$250\.$/, short: / short\.( That gets you a pickup\.)?$/, over: / over\./ }[how]); }
        // What's in hand after the first squeeze.
        if (id === 'fill-er-up' && how === 'near') assert.match(x.said.join(), inShow ? /\d cents to go\. That’s \$250 and a box truck as it stands\./ : /\d cents to go\. That’s \$250 as it stands\./);
        if (id === 'fill-er-up' && how === 'short') assert.match(x.said.join(), inShow ? /to go\. That’s a pickup as it stands\./ : /to go\. One more squeeze, or leave it there\./);
        paid.push({ id, ...x });
      }
      assert.ok(got, `never got ${id} to end with ${how}`);
    }
    assert.ok(more, 'nobody bagged two of anything'); assert.ok(sparse, 'every lawn could fill the truck'); assert.equal(gauges.size, 1, 'the gauge gives something away');
    // Kept, one after another without a reload.
    await p.evaluate(async paid => { const { record } = await import('/js/store.js'); for (const { id, items, ...r } of paid) record(id, { ...r, items: items.map(i => ({ item: { id: i.id }, price: i.price })) }); }, paid);
    const s = await saved(p), items = paid.flatMap(x => x.items), tally = {}; for (const i of items) tally[i.id] = (tally[i.id] || 0) + 1;
    assert.deepEqual(s.garage, tally); assert.equal(s.cash, sum(paid.map(x => x.cash || 0))); assert.ok(Math.abs(s.haul - sum(items.map(i => i.price)) - s.cash) < .005);
    for (const id of Object.keys(ENDINGS)) { const mine = paid.filter(x => x.id === id); assert.equal(s.games[id].plays, mine.length); assert.equal(s.games[id].wins, mine.filter(x => x.won).length); const scores = mine.map(x => x.score).filter(v => v != null); assert.equal(s.games[id].best, scores.length ? Math[['paddle-up', 'high-water', 'wrong-number', 'fill-er-up'].includes(id) ? 'min' : 'max'](...scores) : null, `${id}’s best`); }
  }, { size }]),
  // $500 on top for a lot that's taken within 1% of its price: at exactly that, a dollar under it, and on the nose. A dollar over the price is over.
  [async p => {
    await open(p);
    for (const [bid, on] of [[990, true], [989, false], [1000, true], [1001, null]]) {
      let got = 0; for (let seed = 1; seed < 20 && got < 3; seed++) {
        const x = await p.evaluate(async ([seed, bid]) => (await import('/test/quick.mjs')).play('paddle-up', seed, bid, { price: () => 1000, dt: 1 / 600 }), [seed, bid]), mine = lots(x).filter(l => l.sold && l.bid === bid); got += on == null ? lots(x).filter(l => l.bid === bid).length : mine.length;
        assert.equal(x.cash, 500 * near(x)); if (on == null) assert.deepEqual([mine.length, x.items.length], [0, 0]); else for (const l of mine) assert.equal(l.said.includes('$500 on top'), on, `${bid}: ${l.said}`);
      }
      assert.ok(got, `nobody took a lot at ${bid}`);
    }
  }],
  // Today's show is the same for everyone who plays it the same: other dice in the browser change nothing, and nor does
  // a faster screen, where it isn't the player's own timing.
  [async p => {
    await open(p); const seen = new Set();
    for (let d = 1; d <= 14; d++) {
      const day = `day 2027-01-${String(d).padStart(2, '0')}`, [a, b, c] = [await quick(p, 'show', day, 1, 1 / 60), await quick(p, 'show', day, 2, 1 / 60), await quick(p, 'show', day, 3, 1 / 25)];
      assert.deepEqual(a, b, day);
      const rivals = x => [...x.shown.matchAll(/<b>(\w+)<\/b><i>([^<]*)<\/i>/g)].slice(1).map(m => m.slice(1));
      a.forEach((x, i) => {
        seen.add(x.id); assert.deepEqual(x.dealt, c[i].dealt, `${day} ${x.id}`);
        if (x.id === 'gumdrop') assert.deepEqual(c[i].said, x.said, `${day} the gumballs`);
        if (x.id === 'paddle-up') { assert.equal(rivals(x).length, 3); assert.deepEqual(rivals(c[i]), rivals(x), `${day} the rivals`); }
      });
    }
    assert.ok(seen.has('gumdrop') && seen.size > 8);
    // Each gumball has its own dice, so losing one doesn't change where the others land.
    for (let seed = 1; seed < 9; seed++) {
      const [five, four, one] = [await quick(p, 'play', 'gumdrop', seed, 'right'), await quick(p, 'play', 'gumdrop', seed, 'miss one'), await quick(p, 'play', 'gumdrop', seed, 'wrong')].map(drops);
      assert.equal(five.length, 5); assert.deepEqual(four, five.slice(0, 4)); assert.deepEqual(one, five.slice(0, 1));
    }
  }],
  // The regulars go by the real rules: what each of them did in each part of 30 days' shows, the game itself plays again from their
  // moves, and it settles it for the same. And the page has them where Node does.
  [async p => {
    await open(p); const kept = r => ({ items: r.items.map(i => [i.id ?? i.item.id, i.price]), cash: r.cash || 0, mark: r.mark }), seen = {};
    for (let d = 0; d < 30; d++) {
      const day = `day ${new Date(Date.UTC(2027, 0, 1 + d)).toISOString().slice(0, 10)}`, here = regulars(day);
      const [there, played] = await p.evaluate(async day => {
        const [{ regulars }, { prices }, { again }] = await Promise.all(['/js/regulars.js', '/js/show.js', '/test/quick.mjs'].map(f => import(f))), all = regulars(day), price = prices(day), out = [];
        for (const { parts } of all) { let grade; for (const { id, seed, moves } of parts) { const { result } = await again(id, seed, moves, moves.length, { show: true, price, grade }); grade = result.grade ?? grade; out.push(result); } }
        return [JSON.stringify(all), out];
      }, day);
      assert.equal(there, JSON.stringify(here), `${day}: it isn’t the same three in the page`);
      here.flatMap(x => x.parts.map(part => [x.name, part])).forEach(([name, part], i) => { assert.deepEqual(kept(part), kept(played[i]), `${day}: ${name} at ${part.id}, ${JSON.stringify(part.moves)}`); (seen[part.id] ||= new Set()).add(part.mark); });
    }
    assert.equal(Object.keys(seen).length, 11); for (const [id, marks] of Object.entries(seen)) assert.ok(marks.size > 1, `${id} only ever went one way`);
  }],
  // Twenty shows end to end without a reload, a few parts left and gone back to, and nothing is lost, doubled or left over.
  [async p => {
    await open(p); await quick(p, 'season', 20); const s = await saved(p), n = o => Object.values(o).reduce((a, b) => a + b, 0);
    const { shows, haul, cash, prizes, plays, best, left } = await p.evaluate(() => globalThis.SEASON);
    assert.equal(shows, 20); assert.equal(s.shows, shows); assert.equal(s.bestShow, best); assert.ok(Math.abs(s.haul - haul) < .005); assert.equal(s.cash, cash);
    assert.equal(n(s.garage), prizes); assert.equal(sum(Object.values(s.games).map(g => g.plays)), plays); assert.equal(plays, 100); assert.ok(left > 5);
    assert.equal(s.streak, 0); assert.equal(s.today, null); assert.deepEqual([s.other.playing, s.other.left, s.other.over, s.other.filed], ['', '', true, true]);
  }],
];
try {
  await Promise.all(parts.map(([fn, opts]) => phone(fn, opts)));
  assert.deepEqual(problems, [], 'problems while playing');
} finally { await close(); }
console.log('all good');
