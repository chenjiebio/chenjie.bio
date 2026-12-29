/* Make a post's square cover from one picture. No words go on it; both languages share it.
     node cover.mjs <picture> <post-id> [--zoom 2] [--focus "57,62"] [--wide-zoom 1.1] [--wide-focus "51,62"] [--alt-en "…"] [--alt-zh "…"]
   Writes gallery/covers/<post-id>.jpg (1600x1600, also used by the podcast feed) and -600 and -240 copies.
   --zoom crops in (1 is the largest square that fits). --focus is the point of the picture, in percent from
   the left and the top, to put in the middle of the square (kept inside the picture).
   The 3:2 picture on /blog is <post-id>-wide.jpg (with -wide-900, and -wide-2600 when the source is large enough), cropped the same way with --wide-zoom and --wide-focus. The alt texts go to
   <post-id>.json; without them the post's title is used. */
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2), opt = {}, rest = [];
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) opt[args[i].slice(2)] = args[++i];
  else rest.push(args[i]);
}
const [picture, id] = rest, zoom = Number(opt.zoom || 1), [fx, fy] = String(opt.focus || '50,50').split(',').map(Number);
if (!picture || !/^[a-z0-9-]{1,40}$/.test(id || '') || !(zoom >= 1) || !(fx >= 0 && fx <= 100) || !(fy >= 0 && fy <= 100))
  throw new Error('Usage: node cover.mjs <picture> <post-id> [--zoom 2] [--focus "50,50"] [--alt-en "…"] [--alt-zh "…"]');
const out = join(dirname(fileURLToPath(import.meta.url)), 'gallery', 'covers');
const { data, info } = await sharp(picture).rotate().toBuffer({ resolveWithObject: true });
const side = Math.round(Math.min(info.width, info.height) / zoom);
const from = (percent, full) => Math.round(Math.min(Math.max(0, full * percent / 100 - side / 2), full - side));
const square = await sharp(data).extract({ left: from(fx, info.width), top: from(fy, info.height), width: side, height: side }).toBuffer();
if (side < 1400) console.warn(`Note: only ${side} px of the picture are used, so the cover is enlarged and may look soft.`);
mkdirSync(out, { recursive: true });
for (const size of [1600, 600, 240]) {
  const file = join(out, `${id}${size === 1600 ? '' : '-' + size}.jpg`);
  await sharp(square).resize(size).jpeg({ quality: size === 1600 ? 86 : 84, mozjpeg: true }).toFile(file);
  console.log(file);
}
const wz = Number(opt['wide-zoom'] || 1), [wx, wy] = String(opt['wide-focus'] || opt.focus || '50,50').split(',').map(Number);
const ww = Math.round(Math.min(info.width, info.height * 1.5) / wz), wh = Math.round(ww / 1.5);
const at = (percent, full, part) => Math.round(Math.min(Math.max(0, full * percent / 100 - part / 2), full - part));
const wide = await sharp(data).extract({ left: at(wx, info.width, ww), top: at(wy, info.height, wh), width: ww, height: wh }).toBuffer();
for (const [name, width] of [['-wide', 1800], ['-wide-900', 900], ...(ww >= 2400 ? [['-wide-2600', 2600]] : [])]) {
  const file = join(out, id + name + '.jpg');
  await sharp(wide).resize(width, Math.round(width / 1.5)).jpeg({ quality: 85, mozjpeg: true }).toFile(file);
  console.log(file);
}
if (opt['alt-en'] || opt['alt-zh']) writeFileSync(join(out, id + '.json'), JSON.stringify({ en: opt['alt-en'], zh: opt['alt-zh'] }) + '\n');
