// What a phone, a browser and a link preview read before anything's played: index.html, the manifest and the pictures.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { dirname } from 'node:path';

const root = new URL('../', import.meta.url), read = path => readFile(new URL(path, root), 'utf8'), there = path => stat(new URL(path, root)).then(s => assert.ok(s.size, `${path} is empty`), () => assert.fail(`${path} isn't there`));
// A PNG says how big it is in its first few bytes.
const size = async path => { const b = await readFile(new URL(path, root)); assert.equal(b.toString('latin1', 1, 4), 'PNG', path); return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`; };

test('the app can be installed: every icon is there, at the size it says', async () => {
  const m = JSON.parse(await read('manifest.webmanifest'));
  for (const i of m.icons) { await there(i.src); if (i.type === 'image/png') assert.equal(await size(i.src), i.sizes, i.src); else assert.equal(i.sizes, 'any'); }
  const has = (sizes, purpose) => assert.ok(m.icons.some(i => i.sizes === sizes && (i.purpose || 'any').split(' ').includes(purpose)), `there's no ${purpose} icon at ${sizes}`);
  has('192x192', 'any'); has('512x512', 'any'); has('512x512', 'maskable');
  assert.ok(m.name && m.short_name && m.display === 'standalone'); assert.deepEqual([m.start_url, m.scope], ['./', './']);
  assert.equal(m.shortcuts.length, 3); for (const s of m.shortcuts) assert.match(s.url, /^\.\/#\w+$/, s.name); // test/keeping.e2e.mjs opens them
});
test('everything the page and its style sheet ask for is there, and the picture for a link is the right shape', async () => {
  const html = await read('index.html'), site = 'https://going-rate.junkdrawer.works/', links = [...html.matchAll(/(?:href|src|content)="([^"]+)"/g)].map(m => m[1].replace(site, '')).filter(x => /^[\w./-]+\.\w+$/.test(x));
  for (const file of ['manifest.webmanifest', 'css/app.css', 'js/app.js', 'og.png', 'icon.svg', 'icon-180.png']) assert.ok(links.includes(file), `index.html doesn't have ${file}`);
  for (const file of links) await there(file);
  const css = [...(await read('css/app.css')).matchAll(/url\((?!["']?(?:data:|%23))["']?([^"')]+)/g)].map(m => m[1]); assert.ok(css.length >= 2); for (const file of css) await there(`${dirname('css/app.css')}/${file}`);
  assert.equal(await size('og.png'), '1200x630'); assert.equal(await size('icon-180.png'), '180x180');
});
