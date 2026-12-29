/* Attach narration to a post (the format is described in AUDIO.md). It saves to the store, then runs publish.mjs,
   which puts it on the site if the post is published.
     node audio.mjs attach <post-id> <en|zh> <audio.mp3> <meta.json>
     node audio.mjs detach <post-id> <en|zh>
     node audio.mjs wave <post-id> <en|zh>     measures the waveform and loudness track again from the attached file
     node audio.mjs list
   Run from the site folder. Without BLOB_READ_WRITE_TOKEN in the environment it pulls the production variables
   into a temporary folder and deletes them straight away. */
import { put, get, del } from '@vercel/blob';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const usage = 'Usage: node audio.mjs attach <post-id> <en|zh> <audio.mp3> <meta.json> | detach <post-id> <en|zh> | wave <post-id> <en|zh> | list';
const fail = why => { console.error(why); process.exit(1); };
const [action, id, lang, file, metaFile] = process.argv.slice(2);
if (!['attach', 'detach', 'wave', 'list'].includes(action)) fail(usage);
/* the loudness of the recording in 84 equal stretches, as bar heights from 12 to 100 (percent) */
function peaks(path, bars = 84) {
  const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', path, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], { maxBuffer: 1 << 29 });
  const n = Math.floor(pcm.length / 2), loud = Array.from({ length: bars }, (_, b) => {
    const a = Math.floor(b * n / bars), z = Math.floor((b + 1) * n / bars);
    let sum = 0;
    for (let i = a; i < z; i++) sum += pcm.readInt16LE(i * 2) ** 2;
    return Math.sqrt(sum / Math.max(1, z - a));
  });
  const sorted = [...loud].sort((x, y) => x - y), low = sorted[Math.floor(bars * .02)], high = sorted[Math.ceil(bars * .98) - 1];
  return loud.map(v => Math.round(12 + 88 * Math.min(1, Math.max(0, (v - low) / (high - low || 1)))));
}
/* the loudness 20 times a second, one byte each (0 = a pause): the waveform moves by it while the audio plays */
function loudness(path) {
  const pcm = execFileSync('ffmpeg', ['-v', 'error', '-i', path, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], { maxBuffer: 1 << 29 });
  const step = 400, n = Math.ceil(pcm.length / 2 / step), db = Array.from({ length: n }, (_, f) => {
    let sum = 0, count = 0;
    for (let i = f * step; i < Math.min((f + 1) * step, Math.floor(pcm.length / 2)); i++, count++) sum += pcm.readInt16LE(i * 2) ** 2;
    return 10 * Math.log10(sum / Math.max(1, count) / 32768 ** 2 + 1e-10);
  });
  const top = [...db].sort((a, b) => a - b)[Math.floor(n * .97)];
  return Buffer.from(db.map(v => Math.round(255 * Math.min(1, Math.max(0, (v - (top - 30)) / 30)))));
}
async function putLoud(path, key) {
  const data = loudness(path), name = `audio/${key}-${createHash('sha256').update(data).digest('hex').slice(0, 8)}.loud`;
  await put(name, data, { access: 'private', allowOverwrite: true, contentType: 'application/octet-stream' });
  return name;
}
if (action !== 'list' && !(/^[a-z0-9-]{1,40}$/.test(id || '') && /^(en|zh)$/.test(lang || ''))) fail(usage);
if (action === 'attach' && !(file && metaFile)) fail(usage);

if (!process.env.BLOB_READ_WRITE_TOKEN) {
  const dir = mkdtempSync(join(tmpdir(), 'env-'));
  try {
    execFileSync('npx', ['--yes', 'vercel@latest', 'env', 'pull', join(dir, 'env'), '--environment=production'], { stdio: 'ignore' });
    process.loadEnvFile(join(dir, 'env'));
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
const read = async path => {
  const r = await get(path, { access: 'private', useCache: false });
  return r && r.statusCode === 200 ? Buffer.from(await new Response(r.stream).arrayBuffer()).toString() : null;
};
const index = JSON.parse(await read('audio/index.json') || '{}');
if (action === 'list') { console.log(JSON.stringify(index, null, 2)); process.exit(0); }
const key = `${id}-${lang}`, old = index[key], before = old && { ...old };

if (action === 'wave') {
  if (!old) fail(`${key} has no audio`);
  const r = await get(old.file, { access: 'private', useCache: false }), dir = mkdtempSync(join(tmpdir(), 'wave-'));
  try {
    writeFileSync(join(dir, 'a.mp3'), Buffer.from(await new Response(r.stream).arrayBuffer()));
    old.peaks = peaks(join(dir, 'a.mp3'));
    old.loud = await putLoud(join(dir, 'a.mp3'), key);
  } finally { rmSync(dir, { recursive: true, force: true }); }
} else if (action === 'detach') {
  if (!old) fail(`${key} has no audio`);
  delete index[key];
} else {
  const stored = await read(`entries/${id}.json`);
  if (!stored) fail(`There is no post "${id}"`);
  const e = JSON.parse(stored);
  /* a post in two languages takes either; a post in one language only its own */
  if (!e.zh) {
    const words = (e.title + e.html).replace(/<[^>]*>/g, ' '), isZh = (words.match(/[\u4e00-\u9fff]/g) || []).length > words.length * 0.3;
    if (lang !== (isZh ? 'zh' : 'en')) fail(`"${id}" is only written in ${isZh ? 'zh' : 'en'}`);
  }
  const data = readFileSync(file), meta = JSON.parse(readFileSync(metaFile, 'utf8'));
  const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=codec_name,sample_rate:format=duration', '-of', 'json', file]));
  const { codec_name: codec, sample_rate: rate } = probe.streams[0] || {}, duration = Number(probe.format.duration);
  if (codec !== 'mp3' || !['44100', '48000'].includes(rate)) fail(`${file}: needs MP3 at 44.1 or 48 kHz (this is ${codec} at ${rate} Hz)`);
  if (!(Math.abs(Number(meta.duration) - duration) <= 2)) fail(`${metaFile}: "duration" is ${meta.duration}, the file is ${duration.toFixed(1)} s`);
  const heads = [...(lang === 'zh' && e.zh ? e.zh : e).html.matchAll(/<h2>([\s\S]*?)<\/h2>/g)]
    .map(m => m[1].replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').trim());
  const list = meta.chapters || [];
  /* untitled chapters take the article's section headings: one per heading, or one more for the introduction first */
  const names = list.length === heads.length + 1 ? [lang === 'zh' ? '引言' : 'Introduction', ...heads] : list.length === heads.length ? heads : [];
  const chapters = list.map((c, i) => ({ start: c.start, title: String(c.title || names[i] || '').trim() }));
  chapters.forEach((c, i) => {
    if (typeof c.start !== 'number' || !(c.start >= 0 && c.start < duration) || (i && c.start <= chapters[i - 1].start)) fail(`Chapter ${i + 1}: "start" must be seconds, rising, inside the file`);
    if (!c.title) fail(`Chapter ${i + 1} has no title, and ${list.length} chapters do not match the article's ${heads.length} sections`);
  });
  const path = `audio/${key}-${createHash('sha256').update(data).digest('hex').slice(0, 8)}.mp3`;
  await put(path, data, { access: 'private', allowOverwrite: true, contentType: 'audio/mpeg', multipart: data.length > 8e6 });
  index[key] = { file: path, bytes: data.length, duration: Math.round(duration), chapters, peaks: peaks(file), loud: await putLoud(file, key), ...(meta.aiVoice === false && { aiVoice: false }), ...(meta.music && { music: meta.music }), added: new Date().toISOString() };
}
await put('audio/index.json', JSON.stringify(index), { access: 'private', allowOverwrite: true, contentType: 'application/json' });
for (const part of ['file', 'loud']) if (before?.[part] && before[part] !== index[key]?.[part]) await del(before[part]);
if (action === 'wave') console.log(`Waveform of ${key}: ${old.peaks.join(' ')}`);
execFileSync('node', ['publish.mjs'], { stdio: 'inherit' });
if (action === 'wave') process.exit(0);
console.log(action === 'detach' ? `Removed the audio of ${key}` : `Attached to ${key}: ${index[key].duration} s, ${index[key].chapters.length} chapters. https://chenjie.bio/blog/${id}?lang=${lang}`);
