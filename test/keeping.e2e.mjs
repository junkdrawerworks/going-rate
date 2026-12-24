// What's kept, and when, in Chromium:  node test/keeping.e2e.mjs  (needs Playwright)
import assert from 'node:assert/strict';
import { site, saved, text, playOn } from './site.mjs';

const { base, phone, problems, close } = await site();
const now = (p, sel) => p.waitForSelector(sel, { timeout: 5000 });
const parts = {
  async 'two tabs each play a game, and both count'(a, c) {
    const b = await c.newPage();
    await a.goto(base); await b.goto(base);
    for (const [p, id] of [[b, 'high-water'], [a, 'fill-er-up'], [b, 'moving-day']]) { await p.goto(`${base}#${id}`); await p.click('#play'); await playOn(p, '#again'); await p.click('.back'); }
    const s = await saved(a);
    assert.deepEqual(Object.entries(s.games).map(([id, g]) => [id, g.plays]).sort(), [['fill-er-up', 1], ['high-water', 1], ['moving-day', 1]]);
    // The floor showing in the other tab is up to date without a touch.
    await a.waitForFunction(() => document.querySelector('.g-moving-day i')?.textContent !== undefined || document.querySelectorAll('.games i').length === 3);
    assert.equal(await text(a, '.haul b'), await text(b, '.haul b'));
  },
  async 'two tabs on today’s show play it once between them'(a, c) {
    const b = await c.newPage();
    await a.goto(`${base}#today`); await b.goto(`${base}#today`);
    await a.click('#play'); await now(a, '.lot');
    // The other tab says where it is, and leaves the part alone.
    await now(b, '#take'); assert.match(await text(b, 'main p'), /another tab/);
    await b.click('.back'); assert.match(await text(b, '.ticket.today p'), /part 1 of 5 in another tab/);
    await playOn(a, '#next');
    await b.waitForFunction(() => /part 2 of 5, with/.test(document.querySelector('.ticket.today p').textContent));
    await b.click('.ticket.today'); assert.equal(await b.locator('.strip').getAttribute('aria-label'), 'Part 2 of 5');
    // The second tab plays part 2 while the first is still on the way to it: the first lands on part 3.
    await b.click('#play'); await playOn(b, '#next'); const t = (await saved(b)).today;
    await a.click('#next'); assert.equal(await a.locator('.strip').getAttribute('aria-label'), 'Part 3 of 5');
    assert.deepEqual((await saved(a)).today, t); assert.equal(t.at, 2);
    // Two tabs on the same card: whichever goes first plays it.
    await b.click('#next'); await now(b, '#play');
    await a.click('#play'); await now(a, '.stage'); await now(b, '#take');
    // Going on from the other tab gives the part up, so what comes of it in the first doesn't count.
    const before = await saved(a); await b.click('#take'); await now(b, '#play');
    assert.equal((await saved(b)).today.marks[2], '⬛');
    await playOn(a, '#play');
    const after = await saved(a); assert.equal(after.haul, before.haul); assert.deepEqual(after.games, before.games); assert.equal(after.today.at, 3);
    for (const [p, stop] of [[a, '#next'], [b, '#next']]) { await now(p, '#play'); await p.click('#play'); await playOn(p, stop); }
    const s = await saved(a);
    assert.equal(s.shows, 1); assert.equal(s.streak, 1); assert.equal(s.today.marks.length, 5);
    assert.equal(Object.values(s.games).reduce((n, g) => n + g.plays, 0), 4);
    assert.equal(s.today.prizes.length, Object.values(s.garage).reduce((n, x) => n + x, 0)); assert.equal(s.today.total, s.haul);
    await a.click('#next'); await now(a, '.curtain'); assert.equal((await saved(a)).shows, 1);
  },
  async 'a tab that’s closed in the middle of a part has walked out of it'(a, c) {
    const b = await c.newPage();
    await a.goto(`${base}#today`); await b.goto(base); await a.click('#play'); await now(a, '.lot');
    await b.waitForFunction(() => /another tab/.test(document.querySelector('.ticket.today').textContent));
    await a.close();
    await b.waitForFunction(() => !/another tab/.test(document.querySelector('.ticket.today').textContent));
    const t = (await saved(b)).today; assert.equal(t.at, 1); assert.deepEqual(t.marks, ['⬛']);
  },
};
const only = process.argv[2], t0 = Date.now();
try {
  await Promise.all(Object.entries(parts).filter(([name]) => !only || name.includes(only)).map(async ([name, fn]) => {
    try { await phone(fn); } catch (err) { err.message = `${name}: ${err.message}`; throw err; }
    if (process.env.TIMES) console.log(`${Date.now() - t0} ms  ${name}`);
  }));
  assert.deepEqual(problems, [], 'problems while using it');
} finally { await close(); }
console.log('all good');
