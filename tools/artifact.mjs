// The playable copy for the Artifact viewer:  node tools/artifact.mjs  →  dist/artifact/
// The same files, less the manifest and the offline copy, which the viewer has no use for.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'dist/artifact');
await rm(out, { recursive: true, force: true }); await mkdir(out, { recursive: true });
for (const d of ['css', 'js', 'fonts']) await cp(join(root, d), join(out, d), { recursive: true });
const html = (await readFile(join(root, 'index.html'), 'utf8')).replace(/ *<link rel="(manifest|icon|apple-touch-icon)"[^>]*>\n/g, '').replace(/ *<meta (property="og|name="twitter)[^>]*>\n/g, '')
  .replace('</title>', '</title>\n  <meta name="claude:search" content="Going Rate, a suite of eleven price-guessing games with a 1970s game-show look, in orange, mustard and teal. Bid at an auction, keep a cat dry, dial a price on a rotary phone, drop gumballs through pegs, or play a whole five-part show. A phone-friendly party and trivia game about what things cost.">');
await writeFile(join(out, 'index.html'), html);
console.log('dist/artifact');
