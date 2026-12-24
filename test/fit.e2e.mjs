// Whether every game fits every screen, at every moment of it:  node test/fit.e2e.mjs [game] [sizes]  (needs Playwright)
// ALL=1 lists what's wrong without failing, and SEED=n deals different prizes.
// test/quick.mjs plays each game to a few of its ends, and looks at the screen each time it changes.
import assert from 'node:assert/strict';
import { site } from './site.mjs';

const SIZES = ['390x844', '360x640', '344x700', '1280x800', '1280x720', '430x740', '412x780', '390x700', '390x664', '375x553', '320x568', '768x1024', '844x390', '750x340', '390x844 installed', '375x812 installed', '844x390 installed', '640x360', '640x304', '568x320', '667x331', '195x422', '260x443', '320x256', '390x844 print 32', '844x340 cards']; // only the cards on the last one
// The four before it are a phone zoomed to 200%, one at 150% with the browser's bars showing, a window at 400%, and a phone
// whose browser is set to type twice the size, which has to come out like the first of them.
// The notch and the bar at the bottom of an iPhone, on the home screen: top, right, bottom, left.
const EDGES = { 390: [47, 0, 34, 0], 375: [50, 0, 34, 0], 844: [0, 47, 21, 47] };
// A phone set to very big print is as good as this narrow. The hens fit it. And between a small phone on its side with the
// browser's bars and without, an auction's words are what's tight.
const NARROW = { '260x600': 'pecking-order', '568x345': 'paddle-up' };
// Deals that take the most room: long names in the coop, a cup that pays $1,000, and four bids on a pickup truck.
const HARD = { 'pecking-order': [[0, 0], [1, 0]], gumdrop: [[14, 'right']], 'paddle-up': [[2, 'sharp']] };
// Paper or Plastic goes over with each kind of bag. 'each' is one of everything at a price that never gets there, so the receipt has all seven lines.
const HOWS = {
  'paddle-up': ['sharp', 'greedy'], gumdrop: ['right', 'wrong'], 'high-water': ['damp', 'wet'], 'boiling-point': [2, 'closer', 0], 'paper-or-plastic': ['in', 'over', 'short', 'each', 'over'], 'measure-up': [1, 0],
  'pecking-order': [0, 1], 'wrong-number': [2, 0], 'going-up': [[], [7, 8]], 'fill-er-up': ['near', 'over', 'full'], 'moving-day': ['full', 'some', 'over', 'some', 'over', 'full'],
};
const only = process.argv[2], sizes = process.argv[3]?.split(',') || SIZES, { base, phone, problems, close } = await site(), wrong = [];
async function look(p, c, size) {
  const [width, height] = size.match(/\d+/g).map(Number);
  if (size.includes('installed')) { const [top, right, bottom, left] = EDGES[width]; await (await c.newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top, right, bottom, left } }); }
  const print = +size.split('print ')[1] || 16; if (print > 16) await (await c.newCDPSession(p)).send('Page.setFontSizes', { fontSizes: { standard: print } });
  await p.goto(base); await p.waitForSelector('.hero'); await p.evaluate(() => document.fonts.ready);
  if (size === '195x422' || print > 16) await bigger(p, print);
  for (const [id, hows] of Object.entries(HOWS)) if (!(only || NARROW[size]) || id === (only || NARROW[size])) for (const [seed, how] of [...hows.map((how, i) => [i + 3 + (+process.env.SEED || 0), how]), ...HARD[id] || []]) {
    const odd = await p.evaluate(async ([id, seed, how]) => { const { play, eyes } = await import('/test/quick.mjs'); return (await play(id, seed, how, { eyes: eyes(), words: 'longest', show: seed % 2 > 0, grade: id === 'moving-day' ? seed % 4 : undefined, dt: 1 / 20, price: how === 'each' ? () => 3.29 : undefined })).odd; }, [id, seed, how]);
    wrong.push(...odd.map(x => `${size}, ${id}, ${how}: ${x}`));
  }
}
// Type follows the size the browser is set to, and everything that holds it does too, so it's laid out as if it were zoomed. The page is
// longer than the screen then, and once the truck's off, what it comes to is at the top of it.
async function bigger(p, print) {
  await p.goto(`${base}#moving-day`); await p.waitForSelector('#play'); await p.locator('#play').evaluate(b => b.click()); await p.waitForSelector('.ctl .btn');
  const [type, wide, low] = await p.evaluate(() => { const px = (s, k) => parseFloat(getComputedStyle(document.querySelector(s))[k]); document.querySelector('.lawn button').click(); scrollTo(0, 1e6); const low = scrollY; document.querySelector('.ctl .btn').click(); return [px('.say', 'fontSize'), px('.lawn button', 'width'), low]; });
  assert.equal(type, 15 * print / 16); assert.ok(Math.abs(wide * 16 / print - 77.5) < 2, `a prize on the lawn is ${wide} px across`); assert.ok(low > 100, 'the page isn’t any longer'); await p.waitForFunction(() => scrollY === 0, null, { timeout: 3000 });
  await p.goto(base); await p.waitForSelector('.hero');
}
// Going Up's last price: every name there is beside its tag, neither on the other, over the floors or off the screen.
async function last(p, size) {
  await p.goto(`${base}#going-up`); await p.waitForSelector('#play'); await p.locator('#play').evaluate(b => b.click()); await p.waitForSelector('.was .prize');
  wrong.push(...(await p.evaluate(async () => {
    const { ITEMS } = await import('/js/items.js'), { card } = await import('/js/stage.js'), was = document.querySelector('.was'), out = []; await document.fonts.ready;
    for (const item of ITEMS) {
      was.innerHTML = card({ item, price: item.base }, { price: item.base, blurb: false, cls: 'side' }); const r = document.createRange(); r.selectNodeContents(was.querySelector('figcaption b'));
      const n = r.getBoundingClientRect(), t = was.querySelector('.tag').getBoundingClientRect(), floors = document.querySelector('.shaft').getBoundingClientRect(), side = was.getBoundingClientRect();
      if (t.right > n.left && t.bottom > n.top && t.top < n.bottom) out.push(`the tag is ${(t.right - n.left).toFixed(1)} px into "${item.name}"`); if (n.right > side.right + .5) out.push(`"${item.name}" is ${(n.right - side.right).toFixed(1)} px off the side`); if (t.left < floors.right) out.push(`${item.name}’s tag is ${(floors.right - t.left).toFixed(1)} px over the floors`);
    }
    return out;
  })).map(x => `${size}, going-up: ${x}`));
}
// The cards: Play is on the screen without scrolling, on a game's own card and on one in a show, and so are the buttons
// on the closing card, however much was won.
async function cards(p, c, size) {
  // In very big type the closing card's longer than the screen, and in a short window so is how a game went.
  const [across, down] = size.match(/\d+/g).map(Number), big = across < 305 || (across < 560 && down <= 552), brief = big && down <= 352;
  const kept = d => p.evaluate(d => localStorage.setItem('going-rate.v1', JSON.stringify(d)), d), low = async (what, sel) => {
    const [over, wide, small] = await p.evaluate(sel => { const b = [...document.querySelectorAll(sel)].map(x => x.getBoundingClientRect()); return [Math.max(...b.map(x => x.bottom)) - innerHeight, document.documentElement.scrollWidth - innerWidth, Math.min(...b.map(x => x.height))]; }, sel);
    if ((over > 0 && !(big && what.startsWith('the closing card')) && !(brief && / prizes on /.test(what))) || wide > 0 || small < 43.5) wrong.push(`${size}, ${what}: ${sel} is ${over} under the screen, ${wide} too wide or ${small} high`);
  };
  const show = (seed, at, more) => ({ seed, today: '', at, total: 12000, marks: Array(at).fill('🟩'), prizes: [], grade: 1, playing: '', left: 'paper-or-plastic', over: at > 4, filed: true, ...more });
  await p.goto(base); await p.waitForSelector('.hero');
  assert.ok(await p.locator('.jd-foot a').evaluateAll(a => a.every(x => x.getBoundingClientRect().height >= 44)), `${size}: a footer link is too small`);
  // Sound is on the row over the games, whole and big enough to press, or under the words where there's no room beside them.
  const [snd, head, first] = await p.evaluate(() => ['#sound', '.aisle h2', '.games a'].map(s => { const b = document.querySelector(s)?.getBoundingClientRect(); return b && { left: b.left, right: b.right, top: b.top, bottom: b.bottom }; }));
  if (!snd || !head || snd.bottom - snd.top < 43.5 || snd.bottom > first.top || snd.right > p.viewportSize().width || snd.top < head.top - 20 || (snd.left < head.right && snd.top < head.bottom)) wrong.push(`${size}: Sound isn't on the row over the games`);
  // The front page's line is clear of the stripes, and on a phone on its side today's show can be started without scrolling.
  const [button, clear] = await p.evaluate(async () => {
    await document.fonts.ready; const all = document.createRange(), line = document.querySelector('.hero p'); all.selectNodeContents(line);
    const near = (path, r) => { const m = path.getScreenCTM().inverse(), half = 10.25; for (let d = 0, len = path.getTotalLength(); d < len; d += 4) { const q = path.getPointAtLength(d); const [x, y] = [[r.left, r.top], [r.right, r.bottom]].map(([a, b]) => [a * m.a + m.e, b * m.d + m.f]); if (q.x > x[0] - half && q.x < y[0] + half && q.y > x[1] - half && q.y < y[1] + half) return true; } };
    return [document.querySelector('.ticket.today .btn').getBoundingClientRect().bottom, ![...all.getClientRects()].some(r => [...document.querySelectorAll('.stripes path')].some(x => near(x, r)))];
  });
  const tall = +size.match(/x(\d+)/)[1]; if (!clear) wrong.push(`${size}: the front page's line is on the stripes`); if (tall < 400 && !big && button > tall) wrong.push(`${size}: today's button is ${button - tall} under the screen`);
  // Every game's name and picture is inside its card, with room to spare.
  wrong.push(...(await p.evaluate(() => [...document.querySelectorAll('.games a')].flatMap(a => { const r = document.createRange(); r.selectNodeContents(a.querySelector('b')); return [r, a.querySelector('svg')].map(x => a.getBoundingClientRect().right - x.getBoundingClientRect().right).filter(spare => spare < 3).map(spare => `${a.querySelector('b').textContent} has ${spare.toFixed(1)} px to spare on the front page`); }))).map(x => `${size}: ${x}`));
  // Nothing on a full-width page is under a notch at the side.
  if (size === '844x390 installed') for (const [at, sel] of [['', '.ticket, .games a, .haul, .logo'], ['garage', '.back, .shelf li, .intro']]) { await p.goto(`${base}#${at}`); assert.ok(await p.locator(sel).evaluateAll(a => a.every(x => { const b = x.getBoundingClientRect(); return b.left >= 47 && b.right <= innerWidth - 47; })), `${sel} is under the notch`); }
  // A tablet's floor and garage go from side to side, with no hole at the end of the games.
  if (size === '768x1024') for (const [at, sel, across] of [['', '.games a', 3], ['garage', '.shelf li', 5]]) {
    await p.goto(`${base}#${at}`); await p.waitForSelector(sel);
    const [wide, row, holes, shows] = await p.evaluate(sel => { const b = [...document.querySelectorAll(sel)].map(x => x.getBoundingClientRect()), last = b.filter(x => x.top === b.at(-1).top), t = [...document.querySelectorAll('.ticket')].map(x => x.getBoundingClientRect()); return [document.querySelector('#app').offsetWidth, b.filter(x => x.top === b[0].top).length, b[0].width && Math.max(...b.map(x => x.right)) - last.at(-1).right, t.every(x => x.top === t[0].top)]; }, sel);
    if (wide !== 768 || row !== across || !shows || (!at && holes > 1)) wrong.push(`${size}, #${at}: ${wide} wide, ${row} to a row, ${holes} left at the end, the shows ${shows ? '' : 'not '}side by side`);
  }
  await kept({ games: Object.fromEntries(Object.keys(HOWS).map(id => [id, { plays: 9, wins: 4, best: 3 }])) });
  for (const id of Object.keys(HOWS)) { await p.goto(`${base}#${id}`); await p.waitForSelector('#play'); await low(id, '#play'); await p.evaluate(() => { document.querySelector('.bar .right').textContent = '$123,456'; }); await low(`${id}, well into a show`, '#play'); }
  for (const [i, seed] of ['a', 'b', 'c', 'd', 'd'].entries()) { await p.goto(`${base}#garage`); await kept({ other: show(seed, i) }); await p.goto(`${base}#show`); await p.waitForSelector('.strip'); await low(`part ${i + 1} of a show`, '#play'); }
  // The same cards when it's a part to go on with, here or in another tab.
  await p.evaluate(() => { navigator.locks.request('going-rate elsewhere', () => new Promise(() => {})); });
  for (const [i, seed] of ['a', 'b', 'c', 'd', 'd'].entries()) for (const playing of ['', 'elsewhere']) { await p.goto(`${base}#garage`); await kept({ other: show(seed, i, { left: '', moves: [], playing }) }); await p.goto(`${base}#show`); await p.waitForSelector('.strip'); await p.waitForFunction(is => document.querySelector('#play').textContent === is, playing ? 'Go on from here' : 'Go on'); await low(`part ${i + 1} of a show, ${playing || 'gone back to'}`, '#play'); }
  // The first card with four of them, the card between them, and the scores.
  for (const at of [0, 5, 4, 12]) {
    await p.goto(`${base}#garage`); await kept({ other: show(5, at, { players: 4, left: '', over: at > 11, marks: Array.from({ length: at }, (_, i) => ['🟩', '🟨', '🟥'][i % 3]) }) }); await p.goto(`${base}#show`); await p.waitForSelector('.players, .strip, .podium'); const scores = at === 4 || at === 12;
    await low(`${scores ? 'the closing card or scores' : 'a card'} for four, after ${at}`, scores ? '.podium .btn' : '#play');
    const over = await p.evaluate(() => [...document.querySelectorAll('.scores li, .players, .strip')].filter(x => x.scrollWidth > x.clientWidth + 1 || x.getBoundingClientRect().right > innerWidth).length); if (over) wrong.push(`${size}, passing the phone after ${at}: ${over} cut off`);
  }
  // How a game went, by itself and in a show, with anything from nothing to everything off the lawn: what it came to and the
  // way on are on the screen, neither is over the other, and at the end of the page nothing that was won is under the button.
  await p.goto(`${base}#garage`); await p.evaluate(async () => { const { game } = await import('/js/games/index.js'), { byId } = await import('/js/items.js'); game('moving-day').play = async s => { const n = globalThis.many, r = { head: ['It didn’t measure up', 'Rules the roost', '', 'You got through', 'It measures up', '', 'The whole lawn'][n], won: n > 0, items: ['sofa', 'tent', 'piano', 'drums', 'kayak', 'car'].slice(0, n).map(id => ({ item: byId[id], price: byId[id].base })), cash: n && 500, mark: n ? '🟩' : '🟥', line: '96% full, and the neighbors brought the rest.' }; s.settle(r); return r; }; });
  for (const [to, sel] of [['#show', '#next'], ['#moving-day', '#again']]) for (const n of [6, 4, 3, 1, 0]) {
    await p.goto(`${base}#garage`); await kept({ other: show('a', 4) }); await p.evaluate(([n, to]) => { globalThis.many = n; location.hash = to; }, [n, to]);
    await p.waitForSelector('#play'); await p.locator('#play').evaluate(b => b.click()); await p.waitForSelector(sel); assert.equal(await p.locator('.won li').count(), n && n + 1); await low(`${n} prizes on ${to}`, sel);
    const [line, sum, hidden, on] = await p.evaluate(sel => { const box = s => document.querySelector(s)?.getBoundingClientRect(), up = s => { const a = box(s), b = box(sel); return !a || (a.top >= 0 && a.bottom <= b.top); }, now = [up('#how'), up('.sum')]; scrollTo(0, 1e6); const a = box('.won'), b = box(sel); return [...now, !!a && a.bottom > b.top && a.top < b.bottom && a.left < b.right, b.bottom - innerHeight]; }, sel);
    if (!line || (!sum && !brief) || hidden || on > 0) wrong.push(`${size}, ${n} prizes on ${to}: ${[!line && 'the button’s over the line', !sum && 'the button’s over the total', hidden && 'the last prize is under the button', on > 0 && 'the button goes'].filter(Boolean)}`);
  }
  for (const [n, slot, by] of [[0, 'other'], [3, 'other'], [11, 'today'], [3, 'other', 0], [11, 'other', 12345], [3, 'other', -1]]) {
    await p.goto(`${base}#garage`); const sent = by == null ? {} : await p.evaluate(async by => ({ seed: 5, print: (await import('/js/send.js')).print(5), ...(by && { beat: by }) }), by);
    const day = slot === 'today' ? await p.evaluate(async () => (await import('/js/store.js')).day()) : ''; await kept({ shows: 2, bestShow: 99, [slot]: show(day ? `day ${day}` : 'a', 5, { ...sent, today: day, prizes: ['sofa', 'tent', 'piano', 'lamp', 'kayak', 'toaster', 'eggs', 'scooter', 'jigsaw', 'blender', 'backpack'].slice(0, n).map(id => ({ id, price: 800 })) }) });
    await p.goto(`${base}#${slot === 'today' ? slot : 'show'}`); await p.waitForSelector('.curtain'); assert.equal(await p.locator('#send').count(), by == null ? 0 : 1); await low(`the closing card with ${n} prizes${by == null ? '' : ' of a show that can be sent'}`, '.curtain .btn'); assert.equal(await p.locator('.won li').count(), n + 1);
  }
}
try {
  const turns = [...sizes, ...(process.argv[3] ? [] : Object.keys(NARROW).filter(s => !only || NARROW[s] === only))], lane = async () => { for (let size; (size = turns.shift());) { const [width, height] = size.match(/\d+/g).map(Number); await phone((p, c) => (async () => { if (!size.includes('cards')) await look(p, c, size); if (!NARROW[size] && (!only || only === 'going-up')) await last(p, size); if (!only && !NARROW[size] && !size.includes('print')) await cards(p, c, size); })(), { size: { width, height }, calm: true }); } };
  await Promise.all([lane(), lane(), lane(), lane()]);
  if (process.env.ALL) { console.log(wrong.join('\n')); wrong.length = 0; } assert.deepEqual(wrong, []); assert.deepEqual(problems, []);
} finally { await close(); }
console.log('all good');
