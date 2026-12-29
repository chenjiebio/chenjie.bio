// The waveform's points: node wave.mjs rewrites "peaks" in content/audio/index.json for every recording there.
// 480 numbers from 0 to 100, enough for the widest screen; narrower ones pick from them.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function peaks(path, bars = 480) {
  const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', path, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], { maxBuffer: 1 << 29 });
  const n = Math.floor(pcm.length / 2), step = Math.floor(n / bars);
  // one short window (0.3 s) per bar keeps the rise and fall of speech; averaging the whole stretch would flatten it
  const loud = Array.from({ length: bars }, (_, b) => {
    const from = b * step, len = Math.max(1, Math.min(step, 2400));
    let sum = 0;
    for (let i = from; i < from + len; i++) sum += pcm.readInt16LE(i * 2) ** 2;
    return Math.sqrt(sum / len);
  });
  const sorted = [...loud].sort((x, y) => x - y), low = sorted[Math.floor(bars * .05)], high = sorted[Math.floor(bars * .97)];
  return loud.map(v => Math.round(100 * Math.min(1, Math.max(0, (v - low) / (high - low || 1))) ** .8));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = 'content/audio/index.json', text = readFileSync(file, 'utf8'), index = JSON.parse(text);
  const made = Object.entries(index).map(([key, a]) => [key, peaks('content/' + a.file)]);
  // only the peaks change, so the rest of the file keeps its layout
  let i = 0;
  const out = text.replace(/("peaks":\s*)\[[^\]]*\]/g, (_, head) => `${head}[${made[i++][1].join(', ')}]`);
  if (i !== made.length) throw new Error(`expected ${made.length} "peaks" lists in ${file}, found ${i}`);
  writeFileSync(file, out);
  for (const [key, p] of made) console.log(`${key}: ${p.length} points`);
}
