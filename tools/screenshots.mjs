// Renders the README screenshots (docs/*.png) and the link preview (og.png):  node tools/screenshots.mjs
// Math.random is seeded, so the same pictures come out every time.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { game } from '../js/games/index.js';

const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require(join(execSync('npm root -g').toString().trim(), 'playwright')); }
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  try { const body = await readFile(join(root, path === '/' ? 'index.html' : path)); res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'text/html' }); res.end(body); } catch { res.writeHead(404); res.end(); }
}).listen(0);
const base = `http://localhost:${server.address().port}/`;
const browser = await pw.chromium.launch();
await mkdir(join(root, 'docs'), { recursive: true });

async function shot(name, id, play, seed = 4) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await page.addInitScript(s => {
    let a = s; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    localStorage.setItem('going-rate.v1', JSON.stringify({ haul: 61240, cash: 3150, garage: { sofa: 1, kayak: 2, scooter: 1, toaster: 1, piano: 1, eggs: 3, tent: 1 }, games: { 'paddle-up': { plays: 6, wins: 4, best: 12 }, 'high-water': { plays: 4, wins: 3, best: 9 }, gumdrop: { plays: 5, wins: 3, best: 1150 }, 'fill-er-up': { plays: 7, wins: 5, best: .03 } }, shows: 4, bestShow: 22310 }));
  }, seed);
  await page.goto(base + (id ? `#${id}` : ''));
  await page.evaluate(() => document.fonts.ready);
  if (id) await page.click('#play');
  await play?.(page);
  await page.screenshot({ path: join(root, `docs/phone-${name}.png`) });
  await ctx.close();
}
const type = async (p, n) => { for (const d of String(n)) await p.locator('.key').getByText(d, { exact: true }).tap(); await p.tap('.key.go'); };
await Promise.all([
  shot('floor'),
  // The third lot, when the whole room's in.
  shot('paddle-up', 'paddle-up', async p => { const b = await p.locator('.hold').boundingBox(); await p.mouse.move(b.x + 60, b.y + 20); for (let i = 0; i < 2; i++) { await p.mouse.down(); await p.waitForTimeout(600); await p.mouse.up(); await p.waitForSelector('.ctl .main', { timeout: 15000 }); await p.waitForTimeout(500); await p.mouse.click(b.x + 60, b.y + 20); await p.waitForTimeout(500); } await p.mouse.down(); await p.waitForFunction(() => document.querySelectorAll('.paddles .down').length >= 1, null, { timeout: 25000 }); await p.waitForTimeout(500); }),
  shot('high-water', 'high-water', async p => { await type(p, 38); await p.waitForTimeout(3400); }),
  shot('gumdrop', 'gumdrop', async p => { for (let i = 0; i < 4; i++) { await p.locator('.pickme').nth(i % 2).click(); await p.locator('.ctl button').click(); } await p.waitForTimeout(400); await p.locator('.ctl button').click(); await p.waitForSelector('.ctl button', { state: 'detached' }); await p.waitForSelector('.ctl button'); await p.waitForTimeout(500); await p.locator('.ctl button').click(); await p.waitForTimeout(1000); }),
  shot('wrong-number', 'wrong-number', async p => { const d = await p.locator('.spot:not(.dead)').evaluateAll(a => a.map(x => x.dataset.d)); for (const k of [d[2], d[0], d[3], d[1]]) { await p.keyboard.press(k); await p.waitForTimeout(1300); } await p.waitForFunction(() => /One more call/.test(document.querySelector('.say').textContent)); await p.waitForTimeout(400); await p.keyboard.press(d[1]); await p.waitForTimeout(260); }),
  shot('moving-day', 'moving-day', async p => { await p.locator('.lawn button').nth(0).click(); await p.locator('.lawn button').nth(3).click(); await p.locator('.lawn button').nth(4).click(); }),
]);

// The link preview: the name on the left over the stripes, and the games' own drawings on the right.
{
  const font = async f => `data:font/woff2;base64,${(await readFile(join(root, `fonts/${f}.woff2`))).toString('base64')}`;
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  const art = (id, x, y, s, hue) => `<div style="position:absolute;left:${x}px;top:${y}px;width:${s}px;height:${s}px;border-radius:50%;background:${hue};display:grid;place-items:center"><svg viewBox="0 0 100 100" width="${s * .7}">${game(id).art}</svg></div>`;
  await page.setContent(`<style>@font-face{font-family:Shrikhand;src:url(${await font('shrikhand')})}@font-face{font-family:Figtree;src:url(${await font('figtree')});font-weight:300 900}body{margin:0;width:1200px;height:630px;background:#2b1710;position:relative;overflow:hidden;color:#fff6e2}h1{position:absolute;left:58px;top:66px;margin:0;font:400 190px/.86 Shrikhand;text-shadow:0 8px 0 #2b1710,6px 0 0 #2b1710,-6px 0 0 #2b1710,0 -6px 0 #2b1710}h1 span{display:block}h1 span+span{margin-left:70px}p{position:absolute;left:66px;bottom:48px;margin:0;font:700 34px/1.3 Figtree;width:440px;text-wrap:balance}</style>
    <svg viewBox="0 0 1200 630" style="position:absolute;inset:0">${['#1f7f78', '#f0ac2e', '#e2622b', '#c23b2a'].map((f, i) => `<path d="M-20 ${60 + i * 42} H540 A${150 - i * 42} ${150 - i * 42} 0 0 1 ${690 - i * 42} 210 V700" fill="none" stroke="${f}" stroke-width="43"/>`).join('')}</svg>
    <h1><span>Going</span><span>Rate</span></h1><p>Eleven games about what things cost, and a whole show made of them.</p>
    ${art('high-water', 742, 34, 290, '#b0cfc2')}${art('wrong-number', 960, 236, 220, '#f0ac2e')}${art('gumdrop', 1016, 24, 172, '#eeb4a3')}${art('moving-day', 780, 372, 236, '#f3dcb0')}${art('pecking-order', 1002, 468, 146, '#e2622b')}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(root, 'og.png') });
}
await browser.close();
server.close();
console.log('screenshots written');
