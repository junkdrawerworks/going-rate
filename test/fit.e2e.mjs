// Whether every game fits every screen, at every moment of it:  node test/fit.e2e.mjs [game] [sizes]  (needs Playwright)
// ALL=1 lists what's wrong without failing, and SEED=n deals different prizes.
// test/quick.mjs plays each game to a few of its ends, and looks at the screen each time it changes.
import assert from 'node:assert/strict';
import { site } from './site.mjs';

const SIZES = ['390x844', '360x640', '1280x800', '1280x720', '430x740', '412x780', '390x700', '390x664', '375x553', '320x568', '768x1024', '844x390', '750x340', '390x844 installed', '375x812 installed', '844x390 installed'];
// The notch and the bar at the bottom of an iPhone, on the home screen: top, right, bottom, left.
const EDGES = { 390: [47, 0, 34, 0], 375: [50, 0, 34, 0], 844: [0, 47, 21, 47] };
// A phone set to very big print is as good as this narrow. The hens fit it.
const NARROW = { '260x600': 'pecking-order' };
// Deals that take the most room: long names in the coop, and a cup that pays $1,000.
const HARD = { 'pecking-order': [[0, 0], [1, 0]], gumdrop: [[14, 'right']] };
// 'each' is one of everything at a price that never gets there, so the receipt has all seven lines.
const HOWS = {
  'paddle-up': ['sharp', 'greedy'], gumdrop: ['right', 'wrong'], 'high-water': ['damp', 'wet'], 'boiling-point': [2, 0], 'paper-or-plastic': ['in', 'over', 'short', 'each'], 'measure-up': [1, 0],
  'pecking-order': [0, 1], 'wrong-number': [2, 0], 'going-up': [[], [7, 8]], 'fill-er-up': ['near', 'over'], 'moving-day': ['full', 'some', 'over', 'some', 'over', 'full'],
};
const only = process.argv[2], sizes = process.argv[3]?.split(',') || SIZES, { base, phone, problems, close } = await site(), wrong = [];
async function look(p, c, size) {
  const [width, height] = size.match(/\d+/g).map(Number);
  if (size.includes('installed')) { const [top, right, bottom, left] = EDGES[width]; await (await c.newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top, right, bottom, left } }); }
  await p.goto(base); await p.waitForSelector('.hero'); await p.evaluate(() => document.fonts.ready);
  for (const [id, hows] of Object.entries(HOWS)) if (!(only || NARROW[size]) || id === (only || NARROW[size])) for (const [seed, how] of [...hows.map((how, i) => [i + 3 + (+process.env.SEED || 0), how]), ...HARD[id] || []]) {
    const odd = await p.evaluate(async ([id, seed, how]) => { const { play, eyes } = await import('/test/quick.mjs'); return (await play(id, seed, how, { eyes: eyes(), show: seed % 2 > 0, grade: id === 'moving-day' ? seed % 4 : undefined, dt: 1 / 20, price: how === 'each' ? () => 3.29 : undefined })).odd; }, [id, seed, how]);
    wrong.push(...odd.map(x => `${size}, ${id}, ${how}: ${x}`));
  }
}
// The cards: Play is on the screen without scrolling, on a game's own card and on one in a show, and so are the buttons
// on the closing card, however much was won.
async function cards(p, c, size) {
  const kept = d => p.evaluate(d => localStorage.setItem('going-rate.v1', JSON.stringify(d)), d), low = async (what, sel) => {
    const [over, wide, small] = await p.evaluate(sel => { const b = [...document.querySelectorAll(sel)].map(x => x.getBoundingClientRect()); return [Math.max(...b.map(x => x.bottom)) - innerHeight, document.documentElement.scrollWidth - innerWidth, Math.min(...b.map(x => x.height))]; }, sel);
    if (over > 0 || wide > 0 || small < 43.5) wrong.push(`${size}, ${what}: ${sel} is ${over} under the screen, ${wide} too wide or ${small} high`);
  };
  const show = (seed, at, more) => ({ seed, today: '', at, total: 12000, marks: Array(at).fill('🟩'), prizes: [], grade: 1, playing: '', left: 'paper-or-plastic', over: at > 4, filed: true, ...more });
  await p.goto(base); await p.waitForSelector('.hero');
  assert.ok(await p.locator('.jd-foot a').evaluateAll(a => a.every(x => x.getBoundingClientRect().height >= 44)), `${size}: a footer link is too small`);
  // Nothing on a full-width page is under a notch at the side.
  if (size === '844x390 installed') for (const [at, sel] of [['', '.ticket, .games a, .haul, .logo'], ['garage', '.back, .shelf li, .intro']]) { await p.goto(`${base}#${at}`); assert.ok(await p.locator(sel).evaluateAll(a => a.every(x => { const b = x.getBoundingClientRect(); return b.left >= 47 && b.right <= innerWidth - 47; })), `${sel} is under the notch`); }
  await kept({ games: Object.fromEntries(Object.keys(HOWS).map(id => [id, { plays: 9, wins: 4, best: 3 }])) });
  for (const id of Object.keys(HOWS)) { await p.goto(`${base}#${id}`); await p.waitForSelector('#play'); await low(id, '#play'); await p.evaluate(() => { document.querySelector('.bar .right').textContent = '$123,456'; }); await low(`${id}, well into a show`, '#play'); }
  for (const [i, seed] of ['a', 'b', 'c', 'd', 'd'].entries()) { await p.goto(`${base}#garage`); await kept({ other: show(seed, i) }); await p.goto(`${base}#show`); await p.waitForSelector('.strip'); await low(`part ${i + 1} of a show`, '#play'); }
  // How a part went, with everything off the lawn or nothing: what happened and the way on are on the screen.
  for (const n of [6, 0]) {
    await p.goto(`${base}#garage`); await kept({ other: show('a', 4) });
    await p.evaluate(async n => { const { game } = await import('/js/games/index.js'), { byId } = await import('/js/items.js'); game('moving-day').play = async s => { const r = { won: n > 0, items: ['sofa', 'tent', 'piano', 'drums', 'kayak', 'car'].slice(0, n).map(id => ({ item: byId[id], price: byId[id].base })), mark: n ? '🟩' : '🟥', line: '96% full, and the neighbors brought the rest.' }; s.settle(r); return r; }; }, n);
    await p.evaluate(() => { location.hash = '#show'; }); await p.waitForSelector('#play'); await p.locator('#play').evaluate(b => b.click()); await p.waitForSelector('#next'); assert.equal(await p.locator('.won li').count(), n); await low(`a part that won ${n} prizes`, '#next');
    if (await p.evaluate(() => document.querySelector('#how').getBoundingClientRect().bottom > document.querySelector('#next').getBoundingClientRect().top)) wrong.push(`${size}, a part that won ${n} prizes: the button's over the line`);
  }
  for (const [n, slot] of [[0, 'other'], [3, 'other'], [11, 'today']]) {
    await p.goto(`${base}#garage`); await kept({ shows: 2, bestShow: 99, [slot]: show('a', 5, { today: slot === 'today' ? await p.evaluate(async () => (await import('/js/store.js')).day()) : '', prizes: ['sofa', 'tent', 'piano', 'lamp', 'kayak', 'toaster', 'eggs', 'scooter', 'jigsaw', 'blender', 'backpack'].slice(0, n).map(id => ({ id, price: 800 })) }) });
    await p.goto(`${base}#${slot === 'today' ? slot : 'show'}`); await p.waitForSelector('.curtain'); await low(`the closing card with ${n} prizes`, '.curtain .btn'); assert.equal(await p.locator('.won li').count(), n + 1);
  }
}
try {
  const turns = [...sizes, ...(process.argv[3] ? [] : Object.keys(NARROW).filter(s => !only || NARROW[s] === only))], lane = async () => { for (let size; (size = turns.shift());) { const [width, height] = size.match(/\d+/g).map(Number); await phone((p, c) => (async () => { await look(p, c, size); if (!only && !NARROW[size]) await cards(p, c, size); })(), { size: { width, height }, calm: true }); } };
  await Promise.all([lane(), lane(), lane(), lane()]);
  if (process.env.ALL) { console.log(wrong.join('\n')); wrong.length = 0; } assert.deepEqual(wrong, []); assert.deepEqual(problems, []);
} finally { await close(); }
console.log('all good');
