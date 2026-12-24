// What the browser tests share: the site on a port of its own, phones to open it on, and a player.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
export const pw = (() => { try { return require('playwright'); } catch { return require(join(execSync('npm root -g').toString().trim(), 'playwright')); } })();
export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
export const TALL = { width: 390, height: 844 }, SHORT = { width: 360, height: 640 };

// Opens the site in a browser of its own. phone(fn) runs fn(page, context) on a new phone, with the clock run faster.
// Anything that goes wrong on any page ends up in `problems`.
export async function site() {
  const server = createServer(async (req, res) => {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (path.endsWith('/')) path += 'index.html';
    try { const body = await readFile(join(root, path)); res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'text/html' }); res.end(body); } catch { res.writeHead(404); res.end(); }
  }).listen(+process.env.PORT || 0);
  const base = `http://localhost:${server.address().port}/`, browser = await pw.chromium.launch(), problems = [];
  const watch = p => {
    p.on('pageerror', e => problems.push(e.stack));
    p.on('console', m => { if (m.type() === 'error') problems.push(`${m.text()} at ${p.url()}`); });
    p.on('requestfailed', r => problems.push(`failed: ${r.url()}`));
    p.on('request', r => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) problems.push(`left the site: ${r.url()}`); });
  };
  const phone = async (fn, { size = TALL, fast = 10, hasTouch = true, calm = false } = {}) => {
    const c = await browser.newContext({ viewport: size, hasTouch, serviceWorkers: 'block', reducedMotion: calm ? 'reduce' : 'no-preference' });
    await c.addInitScript(f => { globalThis.GOING_RATE_FAST = f; globalThis.otherShow = () => { const d = JSON.parse(localStorage.getItem('going-rate.v1')); return d.other || d.round || Object.values(d.on)[0]; }; }, fast);
    c.on('page', watch);
    try { return await fn(await c.newPage(), c); } finally { await c.close(); }
  };
  return { base, browser, phone, problems, close: async () => { await browser.close(); server.close(); } };
}
// What's kept, as the app sees it, less what only tells one device's copy of a show from another's. Tests put it there the way it was
// kept before there were books, which is shorter, and has to go on working (old in books.js).
export const saved = p => p.evaluate(async () => {
  const { today, other, round, on, ...d } = (await import('/js/store.js')).get(), bare = s => { if (!s) return null; const { n, redo, when, from, ...rest } = s; return rest; };
  return { ...d, today: bare(today), other: bare(round || other) };
});
// Changes the show that's on, behind the app's back.
export const change = (p, slot, more) => p.evaluate(async ([slot, more]) => { const { get, update } = await import('/js/store.js'), { seed } = get()[slot]; update(d => { Object.assign(d.on[seed], more); }); }, [slot, more]);
// Presses a button on a card, once the card has been up longer than the app takes for a double tap. On a clock that's run
// fast that's a moment, and a press in the same place as the last one could be in time to be thrown away.
export async function press(p, sel) { const b = p.locator(sel).first(); await b.evaluate(() => new Promise(done => setTimeout(done, 400 / (globalThis.GOING_RATE_FAST || 1)))); await b.click(); }
export const text = (p, sel) => p.locator(sel).first().textContent({ timeout: 3000 });

// Enter, for a pad that's still waiting for a number. A game can end while one is being typed, and a real Enter would press
// the button that turns up.
const enter = () => { if (document.querySelector('.pad:not(.idle)')) dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); };
// A player who presses whatever there is to press, until `stop` is on the screen.
export async function playOn(p, stop) {
  let lo = 80, hi = 999, turns = 0;
  for (const end = Date.now() + 45000; Date.now() < end;) {
    if (await p.locator(stop).count()) return;
    const now = await p.evaluate(() => {
      const q = s => document.querySelector(s), live = [...document.querySelectorAll('.ctl button:not([disabled], .idle *)')];
      const over = [document.documentElement.scrollWidth - innerWidth, q('.stage') ? document.documentElement.scrollHeight - innerHeight : 0];
      return { over, pad: !!q('.pad:not(.idle)'), three: !!q('.g-boiling-point'), hold: !!q('.hold'), pick: !!q('.pickme:not([disabled])'), phone: [...document.querySelectorAll('.spot:not(.dead)')].map(x => x.dataset.d), hen: !!q('.perches') && !!q('.ctl button[disabled]'), dialling: !!q('.calls .live'), lawn: !!q('.lawn') && !q('.lawn [aria-pressed=true]'), buttons: live.length, say: q('.say')?.textContent || '' };
    });
    assert.ok(now.over[0] <= 0 && now.over[1] <= 0, `it doesn't fit the screen: ${now.over} with "${now.say}"`);
    const range = now.say.match(/Between \$(\d+) and \$(\d+)/); if (range) [lo, hi] = [+range[1], +range[2]]; const sure = now.say.match(/It has to be \$(\d+)/); if (sure) lo = hi = +sure[1];
    if (now.say.startsWith('And this one')) [lo, hi] = [80, 999];
    if (now.pad) { for (const d of String(now.three ? Math.round((lo + hi) / 2) : 30)) await p.keyboard.press(d); await p.evaluate(enter); await p.waitForTimeout(30); }
    else if (now.hold) { const b = await p.locator('.hold').boundingBox().catch(() => null); if (!b) continue; await p.mouse.move(b.x + b.width / 2, b.y + 20); await p.mouse.down(); await p.waitForTimeout(90); await p.mouse.up(); await p.waitForTimeout(60); }
    else if (now.pick) await p.locator('.pickme').first().click({ timeout: 2000 }).catch(() => {});
    else if (now.dialling) { const d = now.phone[turns++ % 4]; await p.keyboard.press(d); await p.waitForTimeout(60); }
    else if (now.hen) { await p.locator('.perches button').nth(turns++ % 4).click(); await p.locator('.perches button').nth(4).click(); }
    else if (now.lawn) await p.locator('.lawn button').nth(turns++ % 6).click();
    else if (now.buttons) await p.locator(stop === '.last' ? '.ctl button:not(.last)' : '.ctl button').last().click({ timeout: 1000 }).catch(() => {});
    else await p.waitForTimeout(25);
  }
  assert.fail(`never finished: ${await p.evaluate(() => location.hash + ' ' + document.querySelector('.say')?.textContent)}`);
}
