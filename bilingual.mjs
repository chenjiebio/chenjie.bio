/* Publish an article with an English and a Chinese version (the switch on /blog/<id>).
     npx vercel env pull /tmp/blog.env --environment=production
     node --env-file=/tmp/blog.env bilingual.mjs post.json            saves a draft
     node --env-file=/tmp/blog.env bilingual.mjs post.json --publish  puts it on the site (by running publish.mjs)
   Add --update to replace an article that already has this id. Nothing is emailed. Delete the env file afterwards.
   post.json (paths are relative to it):
     { "id": "my-essay", "date": "2027-01-31", "en": "en.md", "zh": "zh.md", "italic": ["Dune"],
       "images": { "earthrise": { "file": "earthrise.jpg", "alt": { "en": "…", "zh": "…" } } } }
   Both .md files: "# Title", a first paragraph (shown as the standfirst), "## Section" headings, paragraphs,
   *italics*, and "[IMAGE: name | caption]" lines. Resize photos first (JPEG, about 1600px wide, under 4 MB).
   "italic" lists titles to set in italics in the English text. */
import { put, get } from '@vercel/blob';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const [config, ...flags] = process.argv.slice(2);
if (!config) throw new Error('Usage: node --env-file=… bilingual.mjs post.json [--publish] [--update]');
const post = JSON.parse(readFileSync(config, 'utf8'));
const file = f => resolve(dirname(config), f);
if (!/^[a-z0-9-]{1,40}$/.test(post.id) || !/^\d{4}-\d{2}-\d{2}$/.test(post.date)) throw new Error('post.json needs an id and a date');

const old = await get(`entries/${post.id}.json`, { access: 'private', useCache: false });
const before = old && old.statusCode === 200 ? await new Response(old.stream).text() : null;
if (before && !flags.includes('--update')) throw new Error(`"${post.id}" already exists. Use --update to replace it.`);

const urls = {};
for (const [name, image] of Object.entries(post.images || {})) {
  const data = readFileSync(file(image.file));
  const blob = `${post.id}-${name}-${createHash('sha256').update(data).digest('hex').slice(0, 8)}.jpg`;
  await put('media/' + blob, data, { access: 'private', allowOverwrite: true, contentType: 'image/jpeg' });
  urls[name] = '/api?op=media&name=' + blob;
}

const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function version(lang) {
  const inline = text => {
    let out = esc(text).replace(/\*([^*]+)\*/g, '<em>$1</em>');
    if (lang === 'en' && post.italic?.length) {
      const terms = [...post.italic].sort((a, b) => b.length - a.length).map(t => esc(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      out = out.replace(new RegExp(`\\b(${terms.join('|')})\\b`, 'g'), '<em>$1</em>');
    }
    return out;
  };
  const blocks = readFileSync(file(post[lang]), 'utf8').replace(/\r\n/g, '\n').split(/\n\s*\n/).map(b => b.trim()).filter(Boolean);
  const title = /^# (.+)$/.exec(blocks.shift())?.[1];
  const sub = blocks.shift();
  if (!title || !sub || /^(#|\[IMAGE)/.test(sub) || sub.length > 300) throw new Error(`${post[lang]}: needs "# Title" and then a standfirst of up to 300 characters`);
  const html = blocks.map(b => {
    const image = /^\[IMAGE:\s*([\w-]+)\s*\|\s*(.+)\]$/.exec(b);
    if (image) {
      const [, name, caption] = image;
      if (!urls[name]) throw new Error(`No image "${name}" in post.json`);
      return `<figure><img src="${urls[name]}" alt="${esc(post.images[name].alt[lang])}"><figcaption>${inline(caption)}</figcaption></figure>`;
    }
    const heading = /^(##|###) (.+)$/.exec(b);
    if (heading) return `<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`;
    if (/^(#|\[)/.test(b) || b.includes('\n')) throw new Error(`${post[lang]}: cannot read this block: ${b.slice(0, 60)}`);
    return `<p>${inline(b)}</p>`;
  }).join('\n');
  return { title, sub, html };
}

const en = version('en'), zh = version('zh');
const entry = { id: post.id, kind: 'post', ...en, date: post.date, draft: !flags.includes('--publish'), pinned: false, tags: post.tags || [], cover: '', zh, updated: new Date().toISOString() };
if (before && !JSON.parse(before).draft) await put(`history/${post.id}/${Date.now()}.json`, before, { access: 'private', contentType: 'application/json' });
await put(`entries/${post.id}.json`, JSON.stringify(entry), { access: 'private', allowOverwrite: true, contentType: 'application/json' });
console.log(entry.draft ? `Saved as a draft: ${post.id}` : `Published: https://chenjie.bio/blog/${post.id}`);
/* public pages read content/, not the store */
if (!entry.draft || (before && !JSON.parse(before).draft)) execFileSync('node', ['publish.mjs'], { stdio: 'inherit' });
