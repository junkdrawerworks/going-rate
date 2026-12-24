// Every prize on one sheet, to look over the drawings:  node tools/sheet.mjs out.png
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { ITEMS, picture } from '../js/items.js';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require(join(execSync('npm root -g').toString().trim(), 'playwright')); }
const b = await pw.chromium.launch(), p = await b.newPage({ viewport: { width: 1500, height: 900 } });
await p.setContent(`<style>body{margin:8px;background:#f3dcb0;display:grid;grid-template-columns:repeat(12,1fr);gap:6px;font:11px sans-serif;text-align:center}svg{width:100%;display:block}</style>${ITEMS.map(i => `<div>${picture(i)}${i.id}</div>`).join('')}`);
await p.screenshot({ path: process.argv[2] || 'sheet.png', fullPage: true });
await b.close();
console.log(ITEMS.length, 'items');
