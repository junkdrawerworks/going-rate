// What's kept, and when, in Chromium:  node test/keeping.e2e.mjs [part of a name]  (needs Playwright)
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root, site, saved, text, playOn, press } from './site.mjs';
import { lineup } from '../js/show.js';

const { base, phone, problems, close } = await site();
// A show with each game second.
const SEEDS = {}; for (let seed = 0; Object.keys(SEEDS).length < 8; seed++) SEEDS[lineup(seed)[1].id] ??= seed;
const now = (p, sel) => p.waitForSelector(sel, { timeout: 5000 });
// The card's up, with this on its button.
const offers = (p, what) => p.waitForFunction(what => document.querySelector('#play')?.textContent === what, what, { timeout: 5000 });
const parts = {
  async 'two tabs each play a game, and both count'(a, c) {
    const b = await c.newPage();
    await a.goto(base); await b.goto(base);
    for (const [p, id] of [[b, 'high-water'], [a, 'fill-er-up'], [b, 'moving-day']]) { await p.goto(`${base}#${id}`); await press(p, '#play'); await playOn(p, '#again'); await p.click('.back'); }
    const s = await saved(a);
    assert.deepEqual(Object.entries(s.games).map(([id, g]) => [id, g.plays]).sort(), [['fill-er-up', 1], ['high-water', 1], ['moving-day', 1]]);
    // The floor showing in the other tab is up to date without a touch.
    await a.waitForFunction(() => document.querySelectorAll('.games i').length === 3);
    assert.equal(await text(a, '.haul b'), await text(b, '.haul b'));
  },
  async 'two tabs on today’s show play it once between them'(a, c) {
    const b = await c.newPage();
    await a.goto(`${base}#today`); await b.goto(`${base}#today`);
    await press(a, '#play'); await now(a, '.lot');
    // The other tab says where it is, and leaves the part alone.
    await offers(b, 'Go on from here'); assert.match(await text(b, '.title .note'), /another tab/);
    await b.click('.back'); assert.match(await text(b, '.ticket.today p'), /part 1 of 5 in another tab/);
    await playOn(a, '#next');
    await b.waitForFunction(() => /part 2 of 5, with/.test(document.querySelector('.ticket.today p').textContent));
    await b.click('.ticket.today'); assert.equal(await b.locator('.strip').getAttribute('aria-label'), 'Part 2 of 5');
    // The second tab plays part 2 while the first is still on the way to it: the first lands on part 3.
    await press(b, '#play'); await playOn(b, '#next'); const t = (await saved(b)).today;
    await press(a, '#next'); assert.equal(await a.locator('.strip').getAttribute('aria-label'), 'Part 3 of 5');
    assert.deepEqual((await saved(a)).today, t); assert.equal(t.at, 2);
    // Two tabs on the same card: whichever goes first plays it.
    await press(b, '#next'); await now(b, '#play');
    await press(a, '#play'); await now(a, '.stage'); await offers(b, 'Go on from here');
    // Going on from the other tab carries on the same part, and the first one stops where it is.
    const before = await saved(a); await press(b, '#play'); await now(b, '.stage');
    await offers(a, 'Go on from here'); assert.equal(await a.locator('.stage').count(), 0); assert.deepEqual((await saved(b)).today.marks, before.today.marks);
    // And back again. It counts once, for whoever finishes it.
    await press(a, '#play'); await now(a, '.stage'); await offers(b, 'Go on from here');
    await playOn(a, '#next'); assert.equal((await saved(a)).today.at, 3); assert.doesNotMatch((await saved(a)).today.marks.join(''), /⬛/); await press(a, '#next');
    for (const [p, stop] of [[b, '#next'], [a, '#next']]) { await offers(p, 'Play'); await press(p, '#play'); await playOn(p, stop); }
    const s = await saved(a);
    assert.equal(s.shows, 1); assert.equal(s.streak, 1); assert.equal(s.today.marks.length, 5);
    assert.equal(Object.values(s.games).reduce((n, g) => n + g.plays, 0), 5);
    assert.equal(s.today.prizes.length, Object.values(s.garage).reduce((n, x) => n + x, 0)); assert.equal(s.today.total, s.haul);
    await press(a, '#next'); await now(a, '.curtain'); assert.equal((await saved(a)).shows, 1);
  },
  async 'a tab that’s closed in the middle of a part leaves it to be gone on with'(a, c) {
    const b = await c.newPage();
    await a.goto(`${base}#today`); await b.goto(base); await press(a, '#play'); await now(a, '.lot');
    await b.waitForFunction(() => /another tab/.test(document.querySelector('.ticket.today').textContent));
    await a.close();
    await b.waitForFunction(() => !/another tab/.test(document.querySelector('.ticket.today').textContent));
    const t = (await saved(b)).today; assert.equal(t.at, 0); assert.equal(t.playing, ''); assert.deepEqual(t.marks, []);
    assert.match(await text(b, '.ticket.today p'), /^You’re in the middle of Paddle Up, part 1 of 5, with \$0 so far\.$/);
    await b.click('.ticket.today'); await offers(b, 'Go on');
  },
  async 'a first card left up overnight plays the new day'(p, c) {
    const card = () => p.locator('.strip').innerHTML(), wake = () => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await c.clock.setFixedTime(new Date('2026-12-24T22:00')); await p.goto(`${base}#today`); await now(p, '#play'); const eve = await card();
    // Back to it in the morning: the card has changed.
    await c.clock.setFixedTime(new Date('2026-12-25T08:00')); await wake(); assert.notEqual(await card(), eve);
    // Never away, and pressed after midnight.
    await c.clock.setFixedTime(new Date('2026-12-26T00:01')); await press(p, '#play'); await now(p, '.lot');
    assert.equal((await saved(p)).today.today, '2026-12-26');
  },
  async 'a show that runs past midnight is finished, under its own date'(p, c) {
    await c.clock.setFixedTime(new Date('2026-12-24T23:58')); await p.goto(`${base}#today`);
    await press(p, '#play'); await playOn(p, '#next'); assert.equal(await text(p, '.bar h1'), 'Today’s show'); await press(p, '#next'); await now(p, '#play');
    await c.clock.setFixedTime(new Date('2026-12-25T00:02')); await p.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
    assert.equal(await p.locator('.strip').getAttribute('aria-label'), 'Part 2 of 5');
    for (let i = 1; i < 5; i++) { await press(p, '#play'); await playOn(p, '#next'); assert.equal(await text(p, '.bar h1'), 'December 24’s show'); await press(p, '#next'); }
    assert.equal(await text(p, '.bar h1'), 'December 24’s show');
    const s = await saved(p); assert.equal(s.lastDay, '2026-12-24'); assert.equal(s.shows, 1);
    await p.click('.back'); assert.match(await text(p, '.ticket.today p'), /^Five games/);
  },
  async 'leaving says what it does, before and after'(p) {
    await p.goto(`${base}#today`); assert.deepEqual(await p.locator('.title .note').allTextContents(), ['One go a day. Leave whenever you like, even in the middle of a game, and it’s kept until midnight.', 'Leave with your paddle up, and that’s your bid.']);
    await press(p, '#play'); await now(p, '.lot'); await p.click('.back');
    assert.match(await text(p, '.ticket.today'), /You’re in the middle of Paddle Up, part 1 of 5, with \$0 so far\.Back to it$/);
    await p.click('.ticket.today'); await offers(p, 'Go on'); assert.equal(await p.locator('.rules li').count(), 3);
    assert.equal(await text(p, '.title .note'), 'You’re in the middle of this one, and it’s as you left it.');
    // Played, a part is just played: the next one's card is as it always was.
    await press(p, '#play'); await playOn(p, '#next'); await press(p, '#next'); await offers(p, 'Play');
    for (let i = 1; i < 4; i++) { await press(p, '#play'); await playOn(p, '#next'); await press(p, '#next'); }
    // Out of the last part: the show isn't over, and nothing's filed until it is.
    await press(p, '#play'); await now(p, '.stage'); await p.click('.back');
    assert.match(await text(p, '.ticket.today p'), /^You’re in the middle of Moving Day, part 5 of 5, with \$[\d,]+ so far\.$/); assert.equal((await saved(p)).shows, 0);
    await p.click('.ticket.today'); await offers(p, 'Go on'); await press(p, '#play'); await playOn(p, '#next'); await press(p, '#next'); await now(p, '.curtain');
    const s = await saved(p); assert.equal(s.shows, 1); assert.equal(s.streak, 1); assert.doesNotMatch(s.today.marks.join(''), /⬛/); assert.deepEqual([s.today.moves, s.today.draft], [null, null]);
    await p.goto(`${base}#show`); assert.equal(await text(p, '.title .note'), 'Leave whenever you like, even in the middle of a game, and it’s kept.');
  },
  async 'a last part cut off can be finished until midnight'(p, c) {
    const kept = { seed: 'day 2026-12-24', today: '2026-12-24', at: 4, total: 5200, marks: ['🟩', '🟩', '🟩', '🟩'], prizes: [], grade: 1, playing: 'a tab that’s gone', moves: [], draft: [2], left: '', over: false }, put = () => p.evaluate(today => localStorage.setItem('going-rate.v1', JSON.stringify({ streak: 6, lastDay: '2026-12-23', shows: 6, today })), kept);
    await c.clock.setFixedTime(new Date('2026-12-24T22:00')); await p.goto(base); await put(); await p.goto(`${base}#today`); await p.reload(); await offers(p, 'Go on');
    await press(p, '#play'); await now(p, '.lawn [aria-pressed=true]'); await p.click('.ctl button'); await playOn(p, '#next');
    const s = await saved(p); assert.equal(s.shows, 7); assert.equal(s.streak, 7); assert.equal(s.lastDay, '2026-12-24');
    await put(); await c.clock.setFixedTime(new Date('2026-12-25T00:01')); await p.goto(base); await p.reload(); assert.match(await text(p, '.ticket.today p'), /^Five games/);
  },
  async 'a streak shows until a day has been missed'(p, c) {
    await c.clock.setFixedTime(new Date('2026-12-24T12:00')); await p.goto(base);
    for (const [lastDay, streak, says] of [['2026-12-24', 5, '5 days in a row'], ['2026-12-23', 5, '5 days in a row'], ['2026-12-22', 5, ''], ['2026-11-24', 40, ''], ['2026-12-23', 1, '']]) {
      await p.evaluate(d => localStorage.setItem('going-rate.v1', JSON.stringify(d)), { streak, lastDay, shows: 9 }); await p.reload(); await now(p, '.hero');
      assert.equal((await p.locator('.ticket.today em').allTextContents()).join(), says, `${streak} days, the last on ${lastDay}`);
    }
  },
  async 'another show carries on after a reload, on a card or in the middle of a game'(p) {
    await p.goto(`${base}#show`); await press(p, '#play'); await playOn(p, '#next'); await press(p, '#next'); await now(p, '#play');
    const s = (await saved(p)).other, strip = await p.locator('.strip').innerHTML();
    await p.reload(); await now(p, '#play'); assert.equal(await p.locator('.strip').innerHTML(), strip); assert.deepEqual((await saved(p)).other, s);
    await p.click('.back'); assert.match(await text(p, '.ticket.other p'), /^You’re on part 2 of 5, with \$[\d,]+ so far\.$/);
    assert.equal(await p.locator('.ticket.other a button').count(), 0);
    await p.click('.ticket.other a'); await press(p, '#play'); await now(p, '.stage'); await p.reload(); await now(p, '#play');
    assert.equal(await p.locator('.strip').getAttribute('aria-label'), 'Part 2 of 5'); await offers(p, 'Go on');
    await p.click('.back'); assert.match(await text(p, '.ticket.other p'), /^You’re in the middle of .+, part 2 of 5, with /); await p.click('.ticket.other a');
    for (let i = 1; i < 5; i++) { await press(p, '#play'); await playOn(p, '#next'); await press(p, '#next'); }
    await now(p, '.curtain'); assert.equal((await saved(p)).shows, 1);
    await p.reload(); await now(p, '.curtain'); const t = await saved(p); assert.equal(t.shows, 1); assert.equal(t.bestShow, t.other.total); assert.equal(t.haul, t.other.total);
    // Its closing card has been up, so the floor has a new one.
    await p.click('.back'); assert.match(await text(p, '.ticket.other p'), /^A new one every time/); assert.equal((await saved(p)).other, null);
    assert.equal((await saved(p)).today, null);
  },
  async 'another show can be dropped for a new one'(p) {
    await p.goto(`${base}#show`); await press(p, '#play'); await now(p, '.lot'); await p.click('.back');
    const { seed } = (await saved(p)).other; await p.click('#new'); await now(p, '#play');
    assert.equal(await p.locator('.strip').getAttribute('aria-label'), 'Part 1 of 5'); await offers(p, 'Start the show');
    await press(p, '#play'); await now(p, '.lot'); assert.notEqual((await saved(p)).other.seed, seed);
    // Finished, and left at the last button: it's on the record, and its closing card is still to come.
    await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('going-rate.v1')); Object.assign(d.other, { at: 4, marks: ['🟩', '🟩', '🟩', '🟩'], total: 900, moves: null, playing: '' }); localStorage.setItem('going-rate.v1', JSON.stringify(d)); });
    await p.reload(); await press(p, '#play'); await playOn(p, '.last'); await p.click('.back'); assert.match(await text(p, '.ticket.other p'), /You took home \$[\d,]+\. See how it went\./); assert.equal((await saved(p)).shows, 1);
    await p.click('.ticket.other a'); await now(p, '.curtain'); await press(p, '#more'); await now(p, '#play'); assert.equal((await saved(p)).shows, 1); assert.equal((await saved(p)).other, null);
  },
  async 'taking your time from part-way through a show changes the pace, and nothing that’s been settled'(p) {
    const hold = async ms => { const b = await p.locator('.hold').boundingBox(); await p.mouse.move(b.x + 60, b.y + 20); await p.mouse.down(); await p.waitForTimeout(ms); await p.mouse.up(); }, wheels = async () => Number((await text(p, '.wheels')).slice(1)), other = async () => (await saved(p)).other;
    await p.goto(`${base}#garage`); await p.evaluate(async () => { const { newShow } = await import('/js/show.js'); localStorage.setItem('going-rate.v1', JSON.stringify({ other: { ...newShow(5), at: 3, total: 1200, marks: ['🟥', '🟩', '🟥'] } })); });
    await p.goto(`${base}#show`); await press(p, '#play'); await now(p, '.hold'); const sign = await text(p, '.sign'); await hold(120); await now(p, '.ctl .plain'); const was = await wheels(), { moves, seed } = await other(); assert.equal(moves.length, 1);
    await p.click('.back'); await p.click('#easy'); assert.match(await text(p, '.ticket.other p'), /in the middle of Fill ’Er Up/); await p.click('.ticket.other a'); await offers(p, 'Go on'); assert.match(await text(p, '.how'), /half speed/); await press(p, '#play');
    await now(p, '.ctl .plain'); assert.equal(await wheels(), was); assert.equal(await text(p, '.sign'), sign); assert.deepEqual((await other()).moves, moves);
    // And back again with the hose hung up: it's filed as it would have been, with nothing about the pace kept with it.
    await press(p, '.ctl .plain'); await now(p, '.last'); assert.equal(await wheels(), was); await press(p, '.last'); await now(p, '#next'); const s = await other(); assert.deepEqual([s.at, s.seed, s.marks.length], [4, seed, 4]); assert.doesNotMatch(JSON.stringify(await saved(p)), /easy|pace/);
    await p.click('.back'); await p.click('#easy'); assert.equal(await text(p, '#easy'), 'Take your time: off'); await p.click('.ticket.other a'); await offers(p, 'Play');
  },
  async 'a prize that’s gone from the shelves is left off the closing card'(p, c) {
    await c.clock.setFixedTime(new Date('2026-12-24T12:00')); await p.goto(base);
    await p.evaluate(() => localStorage.setItem('going-rate.v1', JSON.stringify({ shows: 1, today: { seed: 'day 2026-12-24', today: '2026-12-24', at: 5, total: 5200, marks: ['🟩', '🟩', '🟩', '🟩', '🟩'], prizes: [{ id: 'sofa', price: 1200 }, { id: 'gone', price: 4000 }], grade: 1, playing: '', left: '', over: true, filed: true } })));
    await p.goto(`${base}#today`); await p.reload(); await now(p, '.curtain'); assert.equal(await p.locator('.won li').count(), 1); assert.equal(await text(p, '.sum'), '$5,200');
  },
  async 'a browser that saves nothing says so, and the games go on'(p, c) {
    await p.goto(base); await now(p, '.hero'); assert.equal(await p.locator('.warn').count(), 0);
    await c.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
    await p.reload(); assert.match(await text(p, '.warn'), /isn’t saving anything/);
    await p.click('.ticket.today'); await press(p, '#play'); await playOn(p, '#next'); await press(p, '#next');
    assert.equal(await p.locator('.strip').getAttribute('aria-label'), 'Part 2 of 5');
    await p.click('.back'); assert.match(await text(p, '.ticket.today p'), /part 2 of 5/); assert.match(await text(p, '.warn'), /isn’t saving anything/);
  },
  async 'a game that’s been played three times starts without its card'(p) {
    const put = async (plays, at = 0) => { await p.goto(`${base}#garage`); await p.evaluate(([plays, at, ids]) => localStorage.setItem('going-rate.v1', JSON.stringify({ games: Object.fromEntries(ids.map(id => [id, { plays, wins: 1, best: null }])), other: { seed: 7, today: '', at, total: 0, marks: Array(at).fill('🟥'), prizes: [], grade: 1, playing: '', left: '', over: false } })), [plays, at, GAMES]); await p.goto(`${base}#show`); };
    // Played twice, the next one has its card.
    await put(2); await offers(p, 'Start the show'); await press(p, '#play'); await playOn(p, '#next'); await press(p, '#next'); await offers(p, 'Play');
    // Three times, and only the first does. Coming back to one brings the card, and so does coming from the floor.
    await put(3); await offers(p, 'Start the show'); await press(p, '#play');
    await playOn(p, '#next'); const on = (await text(p, '#next')).replace('On to ', ''); await press(p, '#next'); await now(p, '.stage'); assert.equal(await text(p, '.bar h1'), on);
    assert.equal(await p.locator('#play').count(), 0); assert.deepEqual([(await saved(p)).other.at, (await saved(p)).other.moves], [1, []]);
    await p.click('.back'); await p.click('.ticket.other a'); await offers(p, 'Go on'); assert.equal(await p.locator('.rules li').count(), 3); await press(p, '#play'); await playOn(p, '#next');
    await p.click('.back'); await p.click('.ticket.other a'); await offers(p, 'Play'); await press(p, '#play');
    for (let i = 2; i < 5; i++) { await playOn(p, '#next'); await press(p, '#next'); } await now(p, '.curtain'); assert.equal((await saved(p)).shows, 1);
  },
  async 'a clock put back shows the day that’s been played'(p, c) {
    await c.clock.setFixedTime(new Date('2026-12-24T12:00')); await p.goto(base);
    await p.evaluate(() => localStorage.setItem('going-rate.v1', JSON.stringify({ shows: 2, streak: 2, lastDay: '2026-12-24', today: { seed: 'day 2026-12-24', today: '2026-12-24', at: 5, total: 5200, marks: ['🟩', '🟩', '🟩', '🟩', '🟩'], prizes: [], grade: 1, playing: '', over: true, filed: true } })));
    await p.reload(); assert.match(await text(p, '.ticket.today p'), /A new one at midnight/);
    await c.clock.setFixedTime(new Date('2026-12-23T18:00')); await p.reload();
    assert.match(await text(p, '.ticket.today'), /December 24’s show 2 days in a row.*\$5,200\. A new one on December 25\./);
    await p.click('.ticket.today'); await now(p, '.curtain'); assert.equal((await saved(p)).shows, 2);
  },
};
// Every game counts as soon as it's settled: at the last button it's on the record, and nothing after that changes it.
const GAMES = ['paddle-up', 'gumdrop', 'high-water', 'boiling-point', 'paper-or-plastic', 'measure-up', 'pecking-order', 'wrong-number', 'going-up', 'fill-er-up', 'moving-day'];
GAMES.forEach((id, i) => {
  parts[`${id} counts at its last button`] = async p => {
    await p.goto(`${base}#${id}`); await press(p, '#play'); await playOn(p, '.last');
    const s = await saved(p); assert.equal(s?.games[id]?.plays, 1);
    if (i % 2) { await p.click('.back'); await now(p, '.hero'); } else { await p.reload(); await now(p, '#play'); }
    assert.deepEqual(await saved(p), s);
    await p.goto(`${base}#${id}`); await now(p, '#play'); await press(p, '#play'); await playOn(p, '.last');
    const t = await saved(p); await press(p, '.last'); await now(p, '#again');
    assert.deepEqual(await saved(p), t); assert.equal(t.games[id].plays, 2);
    const sum = await p.locator('.sum').count() ? Number((await text(p, '.sum')).replace(/[$,]/g, '')) : 0;
    assert.ok(Math.abs(t.haul - s.haul - sum) < .01, `kept ${t.haul - s.haul}, and the card says ${sum}`);
  };
});
parts['a part of the show counts at its last button too'] = async p => {
  await p.goto(`${base}#today`);
  for (let i = 0; i < 5; i++) {
    await press(p, '#play'); await playOn(p, '.last'); const s = await saved(p);
    assert.equal(s.today.at, i + 1); assert.notEqual(s.today.marks[i], '⬛'); assert.equal(s.shows, i === 4 ? 1 : 0);
    if (i % 2) { await p.click('.back'); await p.click('.ticket.today'); } else { await p.reload(); }
    await now(p, i < 4 ? '#play' : '.curtain'); assert.deepEqual((await saved(p)).today.marks, s.today.marks);
  }
  const s = await saved(p); assert.equal(s.today.total, s.haul); assert.equal(s.shows, 1);
};
parts['a screen that can’t be drawn gives way to the floor'] = async (p, c) => {
  await c.clock.setFixedTime(new Date('2026-12-24T12:00')); await p.goto(base);
  await p.evaluate(() => localStorage.setItem('going-rate.v1', JSON.stringify({ today: { seed: 'day 2026-12-24', today: '2026-12-24', at: 5, marks: [], over: true, filed: true, total: 0 } })));
  await p.goto(`${base}#today`); await p.reload(); assert.match(await text(p, '.warn'), /^Something went wrong/);
  await p.click('.g-gumdrop'); await now(p, '#play');
  // Nor does a show with something missing keep the page from opening.
  await p.evaluate(() => localStorage.setItem('going-rate.v1', JSON.stringify({ today: { seed: 'day 2026-12-24', today: '2026-12-24', at: 1, playing: 'a tab that’s gone', total: 0 } })));
  await p.goto(base); await p.reload(); await now(p, '.hero');
  // And a game that falls over in the middle does too.
  await p.route('**/js/games/high-water.js', async r => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replace('const was = deep;', 'throw new Error("oh no");') }); });
  await p.goto(`${base}#high-water`); await p.reload(); await press(p, '#play'); await now(p, '.pad'); await p.keyboard.type('30'); await p.keyboard.press('Enter');
  assert.match(await text(p, '.warn'), /^Something went wrong/); assert.ok(await p.locator('.games a').count());
  // In a show, the part is given up, so the show can go on.
  const other = more => p.evaluate(other => localStorage.setItem('going-rate.v1', JSON.stringify({ other })), { seed: SEEDS['high-water'], today: '', at: 1, total: 0, marks: ['🟥'], prizes: [], grade: 1, playing: '', left: '', over: false, ...more });
  await p.goto(base); await other(); await p.goto(`${base}#show`); await press(p, '#play'); await now(p, '.pad'); await p.keyboard.type('30'); await p.keyboard.press('Enter'); await now(p, '.warn');
  assert.match(await text(p, '.ticket.other p'), /^High Water went wrong, so that part’s gone\. Part 3 of 5 is next, with \$0 so far\.$/); await p.click('.ticket.other a'); assert.equal(await text(p, '.gone'), 'High Water went wrong, so that part’s gone.');
  // One that only can't be caught up to where it was left starts from the beginning, and what makes no sense in it is let go.
  await p.goto(base); await other({ moves: [30, 0, 30], draft: null }); await p.goto(`${base}#show`); await offers(p, 'Go on'); await press(p, '#play'); await now(p, '.warn'); assert.deepEqual([(await saved(p)).other.at, (await saved(p)).other.moves], [1, null]);
  await p.goto(base); await other({ moves: ['a paddle'], draft: 7 }); await p.goto(`${base}#show`); await press(p, '#play'); await now(p, '.pad:not(.idle)'); await p.click('.back'); assert.deepEqual([(await saved(p)).other.at, (await saved(p)).other.playing], [1, '']);
  for (const said of [/reading 'filter'/, /oh no/]) { assert.ok(problems.some(x => said.test(x)), `${said} was never said`); for (let i; (i = problems.findIndex(x => said.test(x))) >= 0;) problems.splice(i, 1); }
};
parts['a show that won nothing says so, and what there is to beat'] = async p => {
  for (const [bestShow, line] of [[0, 'You came with nothing and you kept all of it.'], [14876, 'You came with nothing and you kept all of it. Your best is $14,876.']]) {
    await p.goto(`${base}#garage`); await p.evaluate(bestShow => localStorage.setItem('going-rate.v1', JSON.stringify({ shows: 3, bestShow, other: { seed: 7, today: '', at: 5, total: 0, marks: ['🟥', '🟥', '🟥', '🟥', '🟥'], prizes: [], grade: 0, playing: '', left: '', over: true, filed: true } })), bestShow);
    await p.goto(`${base}#show`); await now(p, '.curtain'); assert.equal(await text(p, '#how'), line); assert.equal(await p.locator('.curtain h3, .to-garage').count(), 0);
  }
};
parts['the closing card goes by how the show went, and so does its tune'] = async (p, c) => {
  await p.addInitScript(() => { localStorage.setItem('going-rate.sound', 'on'); globalThis.notes = 0; const make = AudioContext.prototype.createOscillator; AudioContext.prototype.createOscillator = function () { globalThis.notes++; return make.call(this); }; });
  // Into the last part with so much, and off with a truck that's over its limit, so that's what the show comes to.
  const ends = async (total, shows, bestShow) => {
    await p.goto(`${base}#garage`); await p.evaluate(d => localStorage.setItem('going-rate.v1', JSON.stringify(d)), { shows, bestShow, other: { seed: 7, today: '', at: 4, total, marks: ['🟥', '🟥', '🟥', '🟥'], prizes: [], grade: 1, playing: '', left: '', over: false } });
    await p.goto(`${base}#show`); await press(p, '#play'); for (const b of await p.locator('.lawn button').all()) await b.click(); await p.click('.ctl button'); await playOn(p, '#next'); assert.equal(await text(p, '.result h2'), 'Broken axle');
    const was = await p.evaluate(() => globalThis.notes); assert.ok(was, 'the sound isn’t on'); await press(p, '#next'); await now(p, '.curtain');
    return [await text(p, '.curtain h2'), await text(p, '#how'), await p.locator('.curtain.good').count(), (await p.evaluate(() => globalThis.notes)) - was];
  };
  assert.deepEqual(await ends(0, 0, 0), ['So that was the show', 'Your first show. It only goes up from here.', 0, 0]);
  assert.deepEqual(await ends(0, 3, 900), ['So that was the show', 'You came with nothing and you kept all of it. Your best is $900.', 0, 0]);
  assert.deepEqual(await ends(700, 0, 0), ['That’s the show', 'Your first show. That’s the one to beat.', 1, 8]);
  assert.deepEqual(await ends(700, 3, 900), ['That’s the show', 'Your best is $900.', 1, 8]);
  assert.deepEqual(await ends(950, 3, 900), ['What a show', 'Your best show yet.', 1, 16]);
};
parts['in a show, Moving Day says the prices you’ve been told still hold'] = async p => {
  await p.goto(base); await p.evaluate(() => localStorage.setItem('going-rate.v1', JSON.stringify({ other: { seed: 7, today: '', at: 4, total: 0, marks: ['🟥', '🟥', '🟥', '🟥'], prizes: [], grade: 1, playing: '', left: '', over: false } })));
  await p.goto(`${base}#show`); assert.equal(await text(p, '.title .note'), 'A thing costs the same all through a show, so a price you’ve been told tonight still holds. The best load there is gets the green square, even under 90%.');
  await p.goto(`${base}#moving-day`); await p.waitForFunction(() => document.querySelector('#play') && !document.querySelector('.strip')); assert.equal(await p.locator('.title .note').count(), 0);
};
parts['a card comes in once, with its buttons there from the start'] = async p => {
  // What moves on the card that `press` brings up and when the last of it is done, from its first frame, and whether the button is pressed where it is then.
  const comes = (press, sel) => p.evaluate(async ([press, sel]) => {
    const q = s => document.querySelector(s), box = () => { const { left, top, width, height } = q(sel).getBoundingClientRect(); return [left, top, width, height].map(Math.round).join(); }, turn = () => new Promise(done => setTimeout(done));
    if (press === 'wake') document.dispatchEvent(new Event('visibilitychange')); else if (press.startsWith('#') && q(press)) q(press).click(); else location.hash = press;
    while (!q(sel)) await turn();
    const [x, y, w, h] = box().split(',').map(Number), on = q(sel).contains(document.elementFromPoint(x + w / 2, y + h / 2)), at = box(), all = document.getAnimations().map(a => [a.effect.target.closest('li, h2, .sum, .art, .on, .btn').className.split(' ')[0] || a.effect.target.localName, a.effect.getComputedTiming().endTime]);
    await new Promise(done => setTimeout(done, 700)); return { on, still: at === box(), what: [...new Set(all.map(a => a[0]))].sort().join(), rows: all.filter(a => a[0] === 'li').length, last: Math.max(0, ...all.map(a => a[1])), left: document.getAnimations().length };
  }, [press, sel]);
  const lots = () => p.evaluate(async () => { const { game } = await import('/js/games/index.js'), { byId } = await import('/js/items.js'); game('moving-day').play = async s => { const r = { head: 'The whole lawn', won: true, items: ['sofa', 'tent', 'piano', 'drums', 'kayak', 'car', 'scooter'].map(id => ({ item: byId[id], price: byId[id].base })), cash: 500, mark: '🟩', line: 'All of it.' }; s.settle(r); return r; }; });
  await p.goto(base); await now(p, '.hero'); await lots();
  assert.deepEqual(await comes('#moving-day', '#play'), { on: true, still: true, what: 'art', rows: 0, last: 200, left: 0 });
  const { rows, ...won } = await comes('#play', '#again'); assert.ok(rows > 6); assert.deepEqual(won, { on: true, still: true, what: 'cash,h2,li,sum', last: 500, left: 0 });
  // The next part's card comes up because another tab played this one: it's there, and nothing plays again.
  await p.evaluate(() => localStorage.setItem('going-rate.v1', JSON.stringify({ other: { seed: 7, today: '', at: 1, total: 0, marks: ['🟥'], prizes: [], grade: 1, playing: '', left: '', over: false } }))); await comes('#show', '#play');
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('going-rate.v1')); Object.assign(d.other, { at: 2, marks: ['🟥', '🟥'] }); localStorage.setItem('going-rate.v1', JSON.stringify(d)); document.querySelector('.strip').remove(); });
  assert.deepEqual(await comes('wake', '.strip'), { on: true, still: true, what: '', rows: 0, last: 0, left: 0 }); assert.equal(await p.locator('.strip').getAttribute('aria-label'), 'Part 3 of 5');
  // With less motion it's all there at once.
  await p.emulateMedia({ reducedMotion: 'reduce' }); await p.goto('about:blank'); await p.goto(base); await now(p, '.hero'); await lots(); await comes('#moving-day', '#play'); assert.equal((await comes('#play', '#again')).last, 10);
};
parts['a card says what each thing is worth, and they come to the total'] = async p => {
  // Three things, one of them twice, and some cash. The garage has the milk already.
  await p.goto(`${base}#garage`); await now(p, '.shelf'); await p.evaluate(async () => {
    const { game } = await import('/js/games/index.js'), { byId } = await import('/js/items.js');
    game('moving-day').play = async s => { const r = { head: 'Bagged it', won: true, items: [['bread', 3.19], ['milk', 4.29], ['bread', 3.19], ['sofa', 1312]].map(([id, price]) => ({ item: byId[id], price })), cash: 500, mark: '🟩', line: 'All of it.' }; s.settle(r); return r; };
    localStorage.setItem('going-rate.v1', JSON.stringify({ garage: { milk: 2 }, other: { seed: 7, today: '', at: 4, total: 1000, marks: ['🟩', '🟩', '🟩', '🟩'], prizes: [], grade: 1, playing: '', left: '', over: false } }));
  });
  const card = async () => [await p.locator('.won li').evaluateAll(a => a.map(x => [x.querySelector('b').textContent, x.querySelector('.tag').textContent])), await text(p, '.sum')];
  const won = [['2 × A loaf of sandwich bread New', '$6.38'], ['A gallon of milk', '$4.29'], ['A three-seat sofa New', '$1,312'], ['In cash', '$500']];
  await p.evaluate(() => { location.hash = '#show'; }); await press(p, '#play'); await now(p, '#next'); assert.deepEqual(await card(), [won, '$1,822.67']); assert.equal(await text(p, '.bar .right'), '$2,823');
  // On the closing card the dearest comes first, and the cash is what the other parts paid too.
  await press(p, '#next'); await now(p, '.curtain'); assert.deepEqual(await card(), [[won[2], won[0], won[1], ['In cash', '$1,500']], '$2,823']);
  await p.evaluate(() => { location.hash = '#moving-day'; }); await press(p, '#play'); await now(p, '#again'); assert.deepEqual(await card(), [won.map(([b, v]) => [b.replace(' New', ''), v]), '$1,822.67']);
};
parts['the floor is where you left it, and one Back from there leaves'] = async p => {
  const at = () => p.evaluate(() => scrollY), hero = () => now(p, '.hero'), home = async y => { await hero(); assert.equal(await at(), y); }, leaves = async () => { await p.goBack(); assert.equal(p.url(), 'about:blank'); };
  const down = async sel => { await p.locator(sel).evaluate(a => a.scrollIntoView({ block: 'center' })); const y = await at(); assert.ok(y > 100, `the floor only scrolls ${y}`); await p.click(sel); await p.waitForFunction(() => !document.querySelector('.hero')); assert.equal(await at(), 0); return y; };
  await p.goto('about:blank'); await p.goto(base); await home(0);
  let y = await down('.g-moving-day'); await p.click('.back'); await home(y); assert.equal(await p.title(), 'Going Rate');
  y = await down('.g-high-water'); await p.goBack(); await home(y);
  // From the middle of a game, and from how it went.
  y = await down('.g-fill-er-up'); await press(p, '#play'); await now(p, '.stage'); await p.click('.back'); await home(y);
  y = await down('.g-fill-er-up'); await press(p, '#play'); await playOn(p, '#again'); await p.click('.on .plain'); await home(y);
  // From a page that was come to from another, and after a reload, which starts the floor from the top.
  y = await down('.g-high-water'); await press(p, '#play'); await playOn(p, '.last'); await p.evaluate(() => { document.querySelector('.bar .right').innerHTML = '<a href="#garage" class="in">in</a>'; }); await p.click('.in'); await now(p, '.shelf'); await p.click('.back'); await home(y);
  await down('.g-moving-day'); await p.reload(); await now(p, '#play'); await p.click('.back'); await home(0);
  // By keyboard it still starts from the heading.
  y = await down('.g-moving-day'); await p.focus('.back'); await p.keyboard.press('Enter'); await home(y); assert.equal(await p.evaluate(() => document.activeElement.className), 'logo');
  await leaves();
  // Opened by a shortcut, the floor takes the page's place.
  await p.goto(`${base}#garage`); await now(p, '.shelf'); await p.click('.back'); await home(0); await p.click('.haul'); await now(p, '.shelf'); await p.click('.back'); await hero(); await leaves();
};
parts['the way back leaves a part as it is, and the show starts the floor from the top'] = async (p, c) => {
  await c.clock.setFixedTime(new Date('2026-12-24T12:00')); await p.goto('about:blank'); await p.goto(base); await p.click('.ticket.today'); await press(p, '#play'); await now(p, '.lot');
  // Two presses are one step.
  await p.evaluate(() => { const b = document.querySelector('.back'); b.click(); b.click(); }); await now(p, '.hero'); await p.waitForTimeout(100); assert.ok(p.url().startsWith(base));
  assert.match(await text(p, '.ticket.today p'), /^You’re in the middle of Paddle Up/); const { today } = await saved(p); assert.deepEqual([today.at, today.playing, today.moves], [0, '', []]); await p.goForward(); await offers(p, 'Go on'); assert.deepEqual((await saved(p)).today, today);
  // The phone's Back is the same.
  await press(p, '#play'); await now(p, '.stage'); await p.goBack(); await now(p, '.hero'); assert.deepEqual((await saved(p)).today, today);
  await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('going-rate.v1')); Object.assign(d.today, { at: 5, marks: ['🟩', '🟩', '🟩', '🟩', '🟩'], total: 900, over: true, filed: true, moves: null }); localStorage.setItem('going-rate.v1', JSON.stringify(d)); scrollTo(0, 1e4); });
  await p.locator('.ticket.today').evaluate(a => a.click()); await now(p, '.curtain'); await p.click('.back'); await now(p, '.hero'); assert.equal(await p.evaluate(() => scrollY), 0);
  // Another show takes the place of the one that closed.
  await p.click('.ticket.today'); await now(p, '.curtain'); await p.click('.curtain a[href="#show"]'); await now(p, '#play'); assert.ok(p.url().endsWith('#show')); await p.click('.back'); await now(p, '.hero'); await p.goBack(); assert.equal(p.url(), 'about:blank');
};
parts['an address that isn’t a page is the floor, and says so'] = async p => {
  for (const to of ['__proto__', 'constructor', 'nope']) { await p.goto(`${base}#${to}`); await now(p, '.hero'); await p.waitForFunction(() => document.title === 'Going Rate', null, { timeout: 3000 }); }
};
parts['the shortcuts on the icon open what they say'] = async p => {
  const { shortcuts } = JSON.parse(await readFile(join(root, 'manifest.webmanifest'), 'utf8'));
  for (const { name, url } of shortcuts) { await p.goto('about:blank'); await p.goto(new URL(url, base).href); await p.waitForFunction(name => document.title === `${name} · Going Rate`, name, { timeout: 3000 }).catch(() => assert.fail(`"${name}" opens ${p.url()}`)); assert.equal(await p.locator('.hero').count(), 0); }
};
parts['Back out of a game and Forward into it is its card, with nothing left running'] = async p => {
  // Frames asked for since the last time of asking, and what a game still has listening to the window.
  await p.addInitScript(() => {
    globalThis.frames = 0; const ask = requestAnimationFrame; globalThis.requestAnimationFrame = f => { globalThis.frames++; return ask(f); };
    globalThis.heard = new Set(); const add = EventTarget.prototype.addEventListener; EventTarget.prototype.addEventListener = function (type, fn, o) { if ((this === window || this === document) && o?.signal && !o.signal.aborted) { const it = [type]; globalThis.heard.add(it); add.call(o.signal, 'abort', () => globalThis.heard.delete(it)); } return add.call(this, type, fn, o); };
  });
  const still = async what => { await p.waitForTimeout(60); await p.evaluate(() => { globalThis.frames = 0; }); await p.waitForTimeout(250); assert.deepEqual(await p.evaluate(() => [globalThis.frames, [...globalThis.heard].join()]), [0, ''], `${what}: something's still running`); };
  await p.goto(base); await now(p, '.hero');
  const middle = { 'measure-up': () => now(p, '.reading:not(:empty)'), 'boiling-point': async () => { await p.keyboard.type('85'); await p.keyboard.press('Enter'); await now(p, '.tries li'); }, 'paddle-up': async () => { const b = await p.locator('.hold').boundingBox(); await p.mouse.move(b.x + 50, b.y + 20); await p.mouse.down(); await now(p, '.paddles .down'); }, 'wrong-number': async () => { await p.locator('.spot:not(.dead)').first().click(); } };
  for (const [id, play] of Object.entries(middle)) {
    await p.locator(`.g-${id}`).click(); await press(p, '#play'); await now(p, '.stage'); await play(); assert.ok(await p.evaluate(() => globalThis.heard.size));
    await p.goBack(); await now(p, '.hero'); await still(`${id}, back on the floor`); await p.mouse.up();
    await p.goForward(); await now(p, '#play'); assert.equal(await text(p, '.bar h1'), await text(p, '.title h2')); assert.equal(await p.locator('.stage').count(), 0); await still(`${id}, on its card again`);
    await press(p, '#play'); await now(p, '.stage'); await p.click('.back'); await now(p, '.hero');
  }
  assert.deepEqual((await saved(p))?.games ?? {}, {}); // and nobody was charged with a go they didn't finish
};
parts['the garage keeps its way out in sight, and nothing tabbed to is behind it'] = async p => {
  for (const [width, height] of [[390, 844], [844, 390]]) {
    await p.setViewportSize({ width, height }); await p.goto(`${base}#garage`); await now(p, '.shelf'); await p.evaluate(() => scrollTo(0, 1e6));
    const top = await p.locator('.back').boundingBox(); assert.ok(top.y >= 0 && top.y < 20, `it's at ${top.y}`); assert.equal(await text(p, '.bar .right'), '0 of 88');
    // Down the shelf by Tab, and back up it.
    const seen = async key => { for (let n = 0; n < 40; n++) { await p.keyboard.press(key); const r = await p.evaluate(() => { const box = e => e.getBoundingClientRect(), a = document.activeElement; return a.closest('.shelf') && [box(a).top - box(document.querySelector('.bar')).bottom, box(document.querySelector('.tell')).top - box(a).bottom]; }); if (r) assert.ok(r[0] >= 0 && r[1] >= 0, `${width} x ${height}, ${key} ${n}: ${r}`); } };
    await p.evaluate(() => scrollTo(0, 0)); await p.focus('.back'); await seen('Tab'); await p.focus('.shelf li:last-child button'); await seen('Shift+Tab');
  }
};
// ---- a show somebody sent
const link = async p => { await p.evaluate(() => { globalThis.pasted = ''; Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { globalThis.pasted = t; } }, configurable: true }); }); await press(p, '#send'); await p.waitForFunction(() => globalThis.pasted); const t = await p.evaluate(() => globalThis.pasted); assert.match(t, /^Going Rate\n\S+ \$[\d,]+ won\nSame games, .+\nhttps:\/\/going-rate\.junkdrawer\.works\/#show-[0-9a-z-]+$/); return t.split('/').pop(); };
const wins = s => { const { haul, cash, garage, games, shows, bestShow } = s; return { haul, cash, garage, games, shows, bestShow }; };
// From the end of the first part to the end of the show, by way of the last one.
const last = async p => { await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('going-rate.v1')); Object.assign(d.other, { at: 4, marks: [...d.other.marks, '🟥', '🟥', '🟥'] }); localStorage.setItem('going-rate.v1', JSON.stringify(d)); }); await press(p, '#next'); await press(p, '#play'); await playOn(p, '#next'); await press(p, '#next'); await now(p, '.curtain'); };
// A link to show 5, with so much to beat, as this version would send it.
const linkTo = (p, beat, seed = 5) => p.evaluate(async ([beat, seed]) => (await import('/js/send.js')).print(seed).replace(/^/, `#show-${seed.toString(36)}-${beat}-`), [beat, seed]);
parts['a show that’s sent is the same show on the other phone, and only goes in the garage once'] = async p => {
  await p.goto(`${base}#show`); await press(p, '#play'); await playOn(p, '#next'); await last(p); const mine = (await saved(p)).other, to = await link(p), was = wins(await saved(p));
  // The sender's own link, opened again: what's in it has counted.
  await p.click('.back'); await now(p, '.hero'); await p.evaluate(to => { location.hash = to; }, to); await offers(p, 'Start the show'); assert.match(await text(p, '.how'), /played it before/);
  await press(p, '#play'); await playOn(p, '#next'); const own = await saved(p); assert.deepEqual(wins(own), was); assert.equal(own.other.again, true);
  await phone(async q => {
    await q.goto(base + to); await offers(q, 'Start the show'); assert.ok(q.url().endsWith('/#show')); assert.equal(await q.title(), 'Another show · Going Rate');
    const dollars = `$${Math.round(mine.total).toLocaleString('en-US')}`; assert.match(await text(q, '.how'), new RegExp(`They came home with \\${dollars}, `)); assert.doesNotMatch(await text(q, '.how'), /played it before/);
    // Waiting on the floor, and after a reload.
    await q.click('.back'); assert.equal(await text(q, '.ticket.other p'), `Somebody sent you this one, with ${dollars} to beat.`); await q.reload(); await now(q, '.hero'); await q.click('.ticket.other a'); await offers(q, 'Start the show');
    await press(q, '#play'); await playOn(q, '#next'); const { other } = await saved(q); assert.deepEqual([other.seed, other.print, other.beat], [mine.seed, mine.print, Math.round(mine.total)]);
    await press(q, '#next'); await q.click('.back'); assert.match(await text(q, '.ticket.other p'), new RegExp(` so far and \\${dollars} to beat\\.$`)); await q.click('.ticket.other a'); await now(q, '#play');
    // The same prices, for whatever they both won.
    for (let i = 1; i < 5; i++) { if (await q.locator('#play').count()) await press(q, '#play'); await playOn(q, '#next'); await press(q, '#next'); } await now(q, '.curtain');
    const s = await saved(q), costs = Object.fromEntries(mine.prizes.map(x => [x.id, x.price])); for (const x of s.other.prizes) if (costs[x.id]) assert.equal(x.price, costs[x.id]);
    const by = Math.round(s.other.total) - s.other.beat, is = v => `$${Math.abs(v).toLocaleString('en-US')}`; assert.equal(await text(q, '.curtain h2'), by > 0 ? 'You beat it' : by ? 'Not this time' : 'Dead even');
    assert.ok((await text(q, '#how')).startsWith(`They had ${dollars}. ${by > 0 ? `You beat it by ${is(by)}.` : by ? `You came up ${is(by)} short.` : 'So did you'}`), await text(q, '#how')); assert.equal(s.shows, 1); assert.deepEqual(s.sent, [[mine.seed, 5]]);
    // They can send it on, with their own total, and opening the first link again changes nothing they've won.
    const next = await link(q); assert.equal(next.split('-')[1], to.split('-')[1]); assert.equal(+next.split('-')[2], Math.round(s.other.total));
    await q.click('.back'); await now(q, '.hero'); await q.evaluate(to => { location.hash = to; }, to); assert.equal(await q.waitForSelector('#play').then(() => q.locator('.strip .done').count()), 0); await press(q, '#play'); await playOn(q, '#next'); await last(q);
    const t = await saved(q); assert.deepEqual(wins(t), wins(s)); assert.equal(await q.locator('#send').count(), 0); assert.match(await text(q, '.curtain .note'), /garage twice/); assert.ok(await q.locator('#more.main').count());
  });
};
parts['a show that’s sent and left part-way gives the rest when it’s opened again, and nothing twice'] = async p => {
  await p.goto(base); const to = await linkTo(p, 900); await p.goto('about:blank'); await p.goto(base + to); await press(p, '#play'); await playOn(p, '#next'); await press(p, '#next'); await press(p, '#play'); await playOn(p, '#next'); const two = await saved(p); assert.deepEqual(two.sent, [[5, 2]]);
  await p.click('.back'); await p.click('#new'); await now(p, '#play'); await p.click('.back'); await p.evaluate(to => { location.hash = to; }, to); await offers(p, 'Start the show'); await press(p, '#play'); await playOn(p, '#next'); await press(p, '#next'); await press(p, '#play'); await playOn(p, '#next'); assert.deepEqual(wins(await saved(p)), wins(two));
  await press(p, '#next'); await press(p, '#play'); await playOn(p, '#next'); const three = await saved(p); assert.deepEqual(three.sent, [[5, 3]]); assert.equal(Object.values(three.games).reduce((n, g) => n + g.plays, 0), 3);
};
parts['the regulars turn up on the closing card when it’s there before they are'] = async p => {
  // A phone that hasn't a moment to spare until it's let go.
  await p.addInitScript(() => { const held = []; let free = false; globalThis.requestIdleCallback = f => (free ? setTimeout(f) : held.push(f)); globalThis.spare = () => { free = true; held.splice(0).forEach(f => setTimeout(f)); }; });
  await p.goto(base); await p.evaluate(async () => { const [{ newShow }, { day }] = await Promise.all(['/js/show.js', '/js/store.js'].map(f => import(f))); localStorage.setItem('going-rate.v1', JSON.stringify({ today: { ...newShow(`day ${day()}`, day()), at: 4, marks: Array(4).fill('🟥') } })); });
  await p.goto(`${base}#today`); await press(p, '#play'); await playOn(p, '#next'); await press(p, '#next'); await now(p, '.curtain'); assert.equal(await p.locator('.board').count(), 0);
  await p.evaluate(() => spare()); await now(p, '.board'); assert.equal(await p.locator('.board li').count(), 4); assert.equal((await saved(p)).today.regulars.length, 3);
  await p.evaluate(() => { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { globalThis.pasted = t; } }, configurable: true }); }); await press(p, '#share'); await p.waitForFunction(() => globalThis.pasted); assert.match(await p.evaluate(() => globalThis.pasted), /\n(Beat|Beaten by) .*3 regulars\n/);
};
parts['a link that isn’t all there, or is to a show from before the prices changed, says so on the floor'] = async p => {
  await p.goto(base); const to = await linkTo(p, 900), seen = async () => { await now(p, '.hero'); const t = await text(p, '[role=alert]'); assert.equal(new URL(p.url()).hash, ''); assert.equal(await p.title(), 'Going Rate'); assert.equal((await saved(p))?.other ?? null, null); return t; };
  for (const bad of [to.slice(0, -1), '#show-', '#show-5', `${to}xx`]) { await p.goto('about:blank'); await p.goto(base + bad); assert.match(await seen(), /^That link has a piece missing/); }
  await p.goto('about:blank'); await p.goto(base + to.replace(/.$/, c => (c === 'a' ? 'b' : 'a'))); assert.match(await seen(), /^That show has closed\. The prices here have changed/);
  // With no signal it may be this copy that's old, so it doesn't say the show has closed.
  await p.context().setOffline(true); await p.evaluate(to => { location.hash = to; }, '#show-5-900-before0'); await p.waitForFunction(() => /you’re offline.+Open the link again/.test(document.querySelector('[role=alert]')?.textContent)); await seen(); await p.context().setOffline(false);
  // And from a page that's already open.
  await p.evaluate(to => { location.hash = to; }, to.slice(0, -2)); await p.waitForFunction(() => /piece missing/.test(document.querySelector('[role=alert]')?.textContent));
  // A page that's been open a while may be the one that's old, so it's loaded again before anything's said.
  await p.clock.install(); await p.goto('about:blank'); await p.goto(`${base}#garage`); await now(p, '.shelf'); const old = '#show-5-900-before0'; await p.evaluate(() => { globalThis.old = true; }); await p.clock.fastForward(12e4);
  await p.evaluate(to => { location.hash = to; }, old); await p.waitForFunction(() => !globalThis.old && /has closed/.test(document.querySelector('[role=alert]')?.textContent)); await p.evaluate(() => { globalThis.old = true; }); await p.evaluate(to => { location.hash = to; }, old); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => globalThis.old), true); await seen();
  // One that was waiting when they changed closes too. One that was under way goes on, but there's nothing to put it beside.
  const put = other => p.evaluate(async other => { const { newShow } = await import('/js/show.js'); localStorage.setItem('going-rate.v1', JSON.stringify({ other: { ...newShow(5), beat: 900, print: 'before0', ...other } })); }, other);
  await put({}); await p.goto('about:blank'); await p.goto(`${base}#show`); assert.match(await seen(), /^That show has closed/);
  await put({ at: 5, total: 1000, marks: Array(5).fill('🟩'), over: true, filed: true }); await p.goto('about:blank'); await p.goto(`${base}#show`); await now(p, '.curtain'); assert.equal(await text(p, '#how'), 'The prices changed after it was sent, so it can’t be put beside their $900.'); assert.equal(await p.locator('#send').count(), 0);
};
parts['a link doesn’t take the place of a show that’s under way without asking'] = async p => {
  const state = other => p.evaluate(async other => { const { newShow } = await import('/js/show.js'); localStorage.setItem('going-rate.v1', JSON.stringify({ haul: 1200, other: { ...newShow(7), ...other } })); }, other), open = async to => { await p.goto('about:blank'); await p.goto(base + to); };
  await p.goto(base); const to = await linkTo(p, 14310);
  for (const [other, says] of [[{ at: 2, total: 1200, marks: ['🟩', '🟥'] }, /Yours: You’re on part 3 of 5, with \$1,200 so far\./], [{ moves: [300] }, /Yours: You’re in the middle of Paddle Up/], [{ at: 5, total: 1200, marks: Array(5).fill('🟩'), over: true, filed: true }, /Yours:.* You took home \$1,200\./]]) {
    await state(other); const { other: was } = await saved(p); await open(to); await now(p, '#mine'); assert.match(await text(p, 'main'), says); assert.match(await text(p, '#how'), /\$14,310 to beat/); assert.deepEqual((await saved(p)).other, was);
    // Asked again after a reload, and going on with theirs leaves it as it was.
    await p.reload(); await now(p, '#mine'); await press(p, '#mine'); await now(p, other.over ? '.curtain' : '#play'); assert.ok(p.url().endsWith('#show')); assert.equal((await saved(p)).other.seed, 7);
  }
  // The way back leaves it too, and the link still works after that.
  await state({ at: 2, total: 1200, marks: ['🟩', '🟥'] }); await open(to); await now(p, '#mine'); await p.click('.back'); await now(p, '.hero'); assert.equal((await saved(p)).other.seed, 7);
  await open(to); await press(p, '#theirs'); await offers(p, 'Start the show'); const s = await saved(p); assert.deepEqual([s.other.seed, s.other.beat, s.haul], [5, 14310, 1200]);
  // Opening the one that's on already goes on with it, with the latest total to beat.
  await press(p, '#play'); await playOn(p, '#next'); await open(await linkTo(p, 99)); await offers(p, 'Play'); const t = (await saved(p)).other; assert.deepEqual([t.at, t.beat], [1, 99]);
};
// ---- passing the phone
parts['a show for three: a card for each of them, the scores after each round, and nothing kept but the show'] = async p => {
  await p.goto(`${base}#show`); await offers(p, 'Start the show'); assert.deepEqual(await p.locator('.players button').allTextContents(), ['Just me', '2', '3', '4']);
  const on = () => p.locator('.players [aria-pressed=true]').textContent(), h2 = () => text(p, 'main h2'), up = async to => { await p.waitForFunction(to => document.querySelector('main h2')?.textContent === to, to, { timeout: 5000 }); };
  // It can be changed until it's begun, and nothing's saved by that. By keyboard the focus stays put.
  assert.equal(await on(), 'Just me'); await p.locator('#n4').focus(); await p.keyboard.press('Enter'); await up('Player 1 goes first'); assert.equal(await on(), '4'); assert.equal(await p.evaluate(() => document.activeElement.id), 'n4'); assert.equal(await p.locator('.strip li').count(), 4);
  await press(p, '#n1'); await up('Paddle Up'); await press(p, '#n3'); await up('Player 1 goes first'); assert.equal((await saved(p))?.other ?? null, null);
  const names = ['Player 1', 'Player 2', 'Player 3'], games = [];
  for (let i = 0; i < 9; i++) {
    const who = names[i % 3], round = Math.floor(i / 3) + 1; if (i) await up(`Pass it to ${who}`); assert.equal(await p.locator('.players').count(), i ? 0 : 1);
    assert.equal(await p.locator('.strip').getAttribute('aria-label'), `Round ${round} of 3`); assert.equal(await p.locator('.strip .done').count(), i % 3); games.push((await text(p, '.best')).replace(/^.+: /, ''));
    await offers(p, `I’m ${who}`); await press(p, '#play'); await now(p, '.stage'); assert.equal(await text(p, '.bar .right'), who);
    // Left in the middle of a go, it's kept, and it's the same person's go.
    if (i === 1) {
      const seed = (await saved(p)).other.seed; await p.click('.back'); assert.match(await text(p, '.ticket.other p'), /^ ?Round 1 of 3\. Player 2 is in the middle of /);
      await p.click('.ticket.other a'); await up('Back to Player 2'); await p.reload(); await up('Back to Player 2'); await offers(p, 'Go on'); assert.equal((await saved(p)).other.seed, seed); await press(p, '#play'); await now(p, '.stage');
    }
    await playOn(p, '#next'); const { marks } = (await saved(p)).other; assert.equal(marks.length, i + 1); assert.equal(await text(p, '.sum'), { '🟩': '2 points', '🟨': '1 point', '🟥': 'No points' }[marks[i]]);
    assert.equal(await text(p, '#next'), i === 8 ? 'Who won?' : i % 3 < 2 ? 'Pass it on' : 'The scores'); await press(p, '#next');
    if (i % 3 < 2) continue;
    // Whoever's got the most is at the top, and the marks add up.
    await now(p, '.scores'); if (i < 8) assert.equal(await h2(), `After round ${round}`);
    const rows = await p.locator('.scores li').evaluateAll(a => a.map(x => [x.querySelector('b').textContent, parseInt(x.lastElementChild.textContent)])), mine = names.map((n, who) => [n, marks.filter((_, k) => k % 3 === who).reduce((a, m) => a + ({ '🟩': 2, '🟨': 1 }[m] || 0), 0)]);
    assert.deepEqual(Object.fromEntries(rows), Object.fromEntries(mine)); assert.deepEqual(rows.map(x => x[1]), mine.map(x => x[1]).sort((a, b) => b - a));
    if (i === 2) { await p.click('.back'); assert.match(await text(p, '.ticket.other p'), /Round 2 of 3\. Player 1 is next\./); await p.click('.ticket.other a'); await up('After round 1'); await p.reload(); await up('After round 1'); }
    if (i < 8) await press(p, '#next');
  }
  assert.equal(new Set(games).size, 3); assert.equal(new Set(games.slice(0, 3)).size, 1);
  const s = await saved(p); assert.deepEqual([s.haul, s.cash, s.garage, s.games, s.shows, s.bestShow, s.streak], [0, 0, {}, {}, 0, 0, 0]);
  // Again, for as many, and then it's gone from the floor.
  await press(p, '#more'); await up('Player 1 goes first'); assert.equal(await on(), '3'); await p.click('.back'); assert.match(await text(p, '.ticket.other p'), /^A new one every time, for one to four of you\.$/);
};
parts['who won: one of them, some of them or nobody'] = async p => {
  await p.goto(base);
  for (const [players, marks, says, how] of [[2, '🟩🟥🟩🟨🟩🟥', 'Player 1 wins', '6 points out of 6.'], [2, '🟩🟩🟥🟥🟥🟥', 'Dead even', '2 points out of 6 each.'], [2, '🟥🟥🟥🟥🟥🟥', 'Nobody got a point', 'The prices win this one.'], [3, '🟥🟩🟨🟨🟥🟨🟥🟥🟥', 'Players 2 and 3 share it', '2 points out of 6 each.']]) {
    await p.goto(`${base}#garage`); await p.evaluate(async ([marks, players]) => { const { newShow } = await import('/js/show.js'); localStorage.setItem('going-rate.v1', JSON.stringify({ other: { ...newShow(5, '', players), at: marks.length, marks, over: true, filed: true } })); }, [[...marks], players]);
    await p.goto(base); await p.waitForFunction(says => document.querySelector('.ticket.other p')?.textContent.includes(`${says}. See how it went.`), says); await p.click('.ticket.other a'); await now(p, '.podium'); assert.equal(await text(p, 'main h2'), says); assert.equal(await text(p, '#how'), how);
  }
};
parts['a show that’s being passed round, begun in another tab or waiting when a link comes'] = async (p, c) => {
  await p.goto(`${base}#show`); await press(p, '#n2'); const q = await c.newPage(); await q.goto(`${base}#show`); await press(q, '#n2'); await press(q, '#play'); await now(q, '.stage');
  // This tab goes on with that one rather than starting its own.
  await offers(p, 'Go on from here'); assert.equal(await text(p, 'main h2'), 'Back to Player 1'); await press(p, '#play'); await now(p, '.stage'); await q.waitForFunction(() => !document.querySelector('.stage')); await q.close();
  const { seed } = (await saved(p)).other, to = await linkTo(p, 900); await p.goto('about:blank'); await p.goto(base + to); await now(p, '#mine'); assert.match(await text(p, 'main'), /Yours:\s*Round 1 of 3\. Player 1 is in the middle of .+yours is gone\. Or/s);
  await press(p, '#mine'); await offers(p, 'Go on'); assert.equal((await saved(p)).other.seed, seed);
  // The one that was sent is for one: there's nobody to pass it to.
  await p.goto('about:blank'); await p.goto(base + to); await press(p, '#theirs'); await offers(p, 'Start the show'); assert.equal(await p.locator('.players').count(), 0);
};
const only = process.argv[2];
try {
  const turns = Object.entries(parts).filter(([name]) => !only || name.includes(only));
  const lane = async () => {
    for (let turn; (turn = turns.shift());) {
      const [name, fn] = turn, t0 = Date.now();
      try { await phone(fn); } catch (err) { err.message = `${name}: ${err.message}`; throw err; }
      if (process.env.TIMES) console.log(`${Date.now() - t0} ms  ${name}`);
    }
  };
  await Promise.all([lane(), lane(), lane(), lane(), lane()]);
  assert.deepEqual(problems, [], 'problems while using it');
} finally { await close(); }
console.log('all good');
