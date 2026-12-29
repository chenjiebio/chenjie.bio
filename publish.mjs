/* Put what is published on the site. Public pages read only the files in content/, so writing in /write, or running
   bilingual.mjs, changes nothing a reader sees until this has run (audio.mjs runs it by itself).
     node publish.mjs              writes content/, commits it, deploys, pushes
     node publish.mjs --dry-run    only says what would change
     node publish.mjs --check      only reads content/ and lists paragraphs an editor may want to look at
     node publish.mjs --no-deploy  writes content/ and stops
     node publish.mjs --prune      also removes posts that no longer exist in the store (deleted in /write)
   Only published entries, their pictures and their audio are copied: never drafts, scheduled posts, subscribers or
   messages (content/ goes into a public repository). A scheduled post needs a run on or after its date.
   Run from the site folder. Without BLOB_READ_WRITE_TOKEN in the environment it pulls the production variables
   into a temporary folder and deletes them straight away. */
import { get, list } from '@vercel/blob';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const flags = process.argv.slice(2), has = f => flags.includes(f);
const unknown = flags.filter(f => !['--dry-run', '--no-deploy', '--prune', '--check'].includes(f));
if (unknown.length) { console.error(`Unknown option ${unknown.join(' ')}`); process.exit(1); }
if (!existsSync('api/index.js')) { console.error('Run this in the site folder.'); process.exit(1); }

/* Warnings only, nothing is changed: stray one-line paragraphs, very long ones, and places where the two languages
   do not have the same paragraphs, headings and pictures in the same order */
function review(e) {
  const blocks = html => [...html.matchAll(/<(p|h2|h3|figure|ul|ol|blockquote)\b[^>]*>([\s\S]*?)<\/\1>/g)].map(([, tag, inner]) => ({ tag, text: inner.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').trim() }));
  const say = (what, text) => console.log(`check   ${e.id}: ${what}\n        ${text}`);
  const versions = [e, e.zh].filter(Boolean).map(v => blocks(v.html));
  for (const list of versions) for (const { tag, text } of list) {
    if (tag !== 'p' || !text) continue;
    const han = (text.match(/[\u4e00-\u9fff]/g) || []).length, zh = han > text.length * 0.3, size = zh ? han : text.split(/\s+/).length;
    const sentences = text.match(zh ? /[。！？]+[”’」』）]*/g : /[.!?]+["'”’)]*(?=\s|$)/g)?.length || 0;
    if (sentences <= 1 && size < (zh ? 40 : 20)) say('a short paragraph of one sentence', text);
    if (size > (zh ? 300 : 170)) say(`a long paragraph (${size} ${zh ? 'characters' : 'words'})`, text);
  }
  if (versions.length < 2) return;
  const [en, zh] = versions, at = Array.from({ length: Math.max(en.length, zh.length) }, (_, i) => i).find(i => en[i]?.tag !== zh[i]?.tag);
  if (at !== undefined) say(`the languages differ from block ${at + 1} (English ${en.length} blocks, Chinese ${zh.length})`, `English: ${en[at]?.text || en[at]?.tag || 'none'}\n        Chinese: ${zh[at]?.text || zh[at]?.tag || 'none'}`);
}
if (has('--check')) {
  for (const f of readdirSync('content/entries')) review(JSON.parse(readFileSync('content/entries/' + f)));
  process.exit(0);
}

if (!process.env.BLOB_READ_WRITE_TOKEN) {
  const dir = mkdtempSync(join(tmpdir(), 'env-'));
  try {
    execFileSync('npx', ['--yes', 'vercel@latest', 'env', 'pull', join(dir, 'env'), '--environment=production'], { stdio: 'ignore' });
    process.loadEnvFile(join(dir, 'env'));
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/* everything is read before anything is written, and any failure stops the run: a store that is down or half
   answering must not empty the site */
const read = async path => {
  const r = await get(path, { access: 'private', useCache: false });
  return r && r.statusCode === 200 ? Buffer.from(await new Response(r.stream).arrayBuffer()) : null;
};
const need = async path => { const data = await read(path); if (!data) throw new Error(`The store has no ${path}; nothing was changed`); return data; };
const local = path => existsSync('content/' + path) ? readFileSync('content/' + path) : null;
const here = dir => existsSync('content/' + dir) ? readdirSync('content/' + dir).map(f => `${dir}/${f}`) : [];

const names = [];
let cursor;
do { const page = await list({ prefix: 'entries/', cursor }); names.push(...page.blobs.map(b => b.pathname)); cursor = page.cursor; } while (cursor);
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
const want = new Map(), kept = new Set(), ids = new Set(), stored = new Set();
for (const name of names) {
  const data = await need(name), e = JSON.parse(data);
  stored.add(name);
  if (e.draft || e.date > today) continue;
  /* a text corrected in content/ while the store was unreachable is newer than the store's: keep it */
  const mine = local(name), edited = mine && JSON.parse(mine).updated > e.updated;
  want.set(name, edited ? mine : data); ids.add(e.id);
  if (edited) console.log(`${name}: content/ is newer than the store; kept (the store still has the old text)`);
}
/* a post that is in content/ but not in the store was deleted there, or never reached it: remove only when told */
for (const path of here('entries')) if (!stored.has(path)) {
  if (has('--prune')) continue;
  console.log(`${path} is not in the store: kept (--prune removes it)`);
  const data = local(path);
  want.set(path, data); kept.add(path); ids.add(JSON.parse(data).id);
}
if (!want.size && here('entries').length) throw new Error('This would leave the site with no posts; nothing was changed');

const pictures = new Set([...want.values()].flatMap(data => [...data.toString().matchAll(/op=media(?:&|&amp;|\\u0026)name=([a-z0-9-]+\.jpg)/g)].map(m => m[1])));
for (const name of pictures) want.set('media/' + name, local('media/' + name) || await need('media/' + name));

const stored_audio = await read('audio/index.json');
if (!stored_audio && local('audio/index.json')) throw new Error('The store has no audio/index.json; nothing was changed');
const all = JSON.parse(stored_audio || '{}'), mine = JSON.parse(local('audio/index.json') || '{}');
const audio = {};
for (const [key, a] of Object.entries(all)) if (ids.has(key.slice(0, -3))) audio[key] = a;
/* posts kept from content/ keep their recordings too */
for (const [key, a] of Object.entries(mine)) if (!audio[key] && kept.has(`entries/${key.slice(0, -3)}.json`)) audio[key] = a;
/* a recording put into content/ by hand while the store was unreachable is newer than the store's: keep it */
for (const [key, a] of Object.entries(mine)) if (audio[key] && a.added > audio[key].added) audio[key] = a;
/* file names carry a hash of their contents, so one already here need not be fetched again */
for (const a of Object.values(audio)) {
  for (const path of [a.file, a.loud]) if (path) want.set(path, local(path) || await need(path));
  /* the sentence timings for reading along, where the recording has them (named after the audio file) */
  const cues = a.file.replace(/\.mp3$/, '.cues.json'), times = local(cues) || await read(cues);
  if (times) want.set(cues, times);
}
if (stored_audio) want.set('audio/index.json', Buffer.from(JSON.stringify(audio)));

/* every post gets the next number the first time it is published, and keeps it: a number is never reused */
const numbers = JSON.parse(local('episodes.json') || '{}');
const fresh = [...want].filter(([path]) => path.startsWith('entries/')).map(([, data]) => JSON.parse(data))
  .filter(e => e.kind === 'post' && !numbers[e.id]).sort((a, b) => (a.date + a.id).localeCompare(b.date + b.id));
for (const e of fresh) numbers[e.id] = Math.max(0, ...Object.values(numbers)) + 1;
want.set('episodes.json', Buffer.from(JSON.stringify(numbers, null, 1) + '\n'));

for (const [path, data] of want) if (path.startsWith('entries/')) review(JSON.parse(data));

const same = (a, b) => a && (a.equals(b) || (a.toString().startsWith('{') && JSON.stringify(JSON.parse(a)) === JSON.stringify(JSON.parse(b))));
const writes = [...want].filter(([path, data]) => !same(local(path), data));
const removes = ['entries', 'media', 'audio'].flatMap(here).filter(path => !want.has(path) && !path.endsWith('/index.json'));
for (const [path] of writes) console.log(`write   content/${path}`);
for (const path of removes) console.log(`remove  content/${path}`);
if (!writes.length && !removes.length) console.log('content/ already matches the store.');
if (has('--dry-run')) process.exit(0);
for (const [path, data] of writes) { mkdirSync(join('content', path, '..'), { recursive: true }); writeFileSync('content/' + path, data); }
for (const path of removes) rmSync('content/' + path);
if (has('--no-deploy')) process.exit(0);

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
const others = git('status', '--porcelain', '--', '.', ':!content').trim();
if (others) console.log(`These uncommitted changes go out with the deploy too:\n${others}`);
git('add', '-A', '--', 'content');
if (git('status', '--porcelain', '--', 'content').trim()) git('commit', '-q', '-m', 'Publish [skip ci]', '--', 'content');
/* deploy even when nothing changed: an earlier run may have stopped before it got this far */
execFileSync('npx', ['--yes', 'vercel@latest', 'deploy', '--prod', '--yes'], { stdio: 'inherit' });
git('push', '-q');
console.log('Published. The site updates in about half a minute.');
