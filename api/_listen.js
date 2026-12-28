/* Post covers, the card with share and play, the audio player and the podcast feeds.
   Covers are files (gallery/covers/, made by cover.mjs). Audio lives in the private Blob store (put there by audio.mjs):
   audio/index.json = { "<post-id>-<en|zh>": { file, bytes, duration, chapters: [{ start, title }], added } }.
   With no audio attached, no page gets a play button or the player, and the feeds answer 404. */
import { issueSignedToken, presignUrl } from '@vercel/blob';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const SITE = 'https://chenjie.bio', AUTHOR = 'Chenjie Shen';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const other = lang => lang === 'en' ? 'zh' : 'en';

/* "" when there is no cover. One picture, without words, serves both languages; its alt text is per language. */
export function cover(id, lang, title = '') {
  const path = join(process.cwd(), 'gallery', 'covers', id);
  if (!existsSync(path + '.jpg')) return '';
  let alt = title;
  try { alt = JSON.parse(readFileSync(path + '.json', 'utf8'))[lang] || title; } catch {}
  const at = size => `/gallery/covers/${id}${size}.jpg`;
  return { small: at('-240'), mid: at('-600'), big: at(''), alt };
}
export async function audioIndex(read) {
  try { return JSON.parse(await read('audio/index.json') || '{}'); }
  catch (err) { console.error(err); return {}; }
}

const svg = (d, cls = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"${cls}><path d="${d}"/></svg>`;
const PLAY = svg('M8 5.5v13l11-6.500z', ' class="i-play"'), PAUSE = svg('M7 5h3.500v14H7zM13.500 5H17v14h-3.500z', ' class="i-pause"');
const SHARE = svg('M12 15V3.500M8 7l4-4 4 4M8 10.500H6v10h12v-10h-2', ' class="line"');
const TEXT = {
  en: { share: 'Share', play: 'Play', listen: 'Listen', min: n => `${n} min`, other: '中文', otherCode: 'zh-CN' },
  zh: { share: '分享', play: '播放', listen: '收听', min: n => `${n} 分钟`, other: 'English', otherCode: 'en' },
};
const minutes = s => Math.max(1, Math.round(s / 60));

/* everything the player needs travels with the button */
function track(p) {
  return { key: `${p.id}-${p.lang}`, src: `/audio/${p.id}/${p.lang}.mp3`, page: p.href, title: p.title, zh: p.lang === 'zh',
    cover: p.cover || null, duration: p.audio.duration, chapters: p.audio.chapters || [] };
}
function playButton(p, label) {
  if (!p.audio) return '';
  const T = TEXT[p.lang], length = T.min(minutes(p.audio.duration)), name = `${T.play}: ${p.title} (${length})`;
  return `<span class="playwrap"><span class="len" aria-hidden="true">${label ? T.listen + ' · ' : ''}${length}</span><button type="button" class="play" data-name="${esc(name)}" aria-label="${esc(name)}" data-track="${esc(JSON.stringify(track(p)))}">${PLAY}${PAUSE}</button></span>`;
}
const shareMenu = (p, box) => `<details class="sharemenu"><summary aria-label="${TEXT[p.lang].share}: ${esc(p.title)}" title="${TEXT[p.lang].share}">${SHARE}</summary><div class="sharepanel">${box}</div></details>`;
const img = (c, sizes) => `<img src="${c.mid}" srcset="${c.small} 240w, ${c.mid} 600w, ${c.big} 1600w" sizes="${sizes}" width="600" height="600" alt="${esc(c.alt)}">`;

/* p = { id, lang, href, title, date, excerpt, both, cover, audio }; box = the share links for this post */
export const card = (p, box) => `<article class="pcard${p.cover ? '' : ' nocover'}" lang="${p.lang === 'zh' ? 'zh-CN' : 'en'}">
${p.cover ? `<a class="pcard-cover" href="${p.href}" tabindex="-1">${img(p.cover, '(max-width:600px) 96px, 208px')}</a>` : ''}
<h3><a href="${p.href}">${esc(p.title)}</a></h3>
<p class="pcard-date">${p.date}${p.both ? ` · <a href="/blog?lang=${other(p.lang)}" lang="${TEXT[p.lang].otherCode}">${TEXT[p.lang].other}</a>` : ''}</p>
<p class="pcard-x">${esc(p.excerpt)}</p>
<div class="pcard-act">${shareMenu(p, box)}${playButton(p)}</div></article>`;

/* the same at the top of the article, where the title is already there: the cover, share and play */
export const strip = (p, box) => p.cover || p.audio ? `<div class="listen">${p.cover ? `<a href="${p.cover.big}" class="listen-cover">${img(p.cover, '(max-width:600px) 96px, 132px')}</a>` : ''}
<div class="pcard-act">${shareMenu(p, box)}${p.audio ? playButton(p, true) : `<span class="len" aria-hidden="true">${TEXT[p.lang].share}</span>`}</div></div>` : '';

const CSS = `.pcard{display:grid;grid-template-columns:208px minmax(0,1fr);grid-template-areas:"cover title" "cover date" "cover excerpt" "cover act";grid-template-rows:auto auto auto 1fr;column-gap:26px;max-width:880px;padding:18px;background:#efede8;border-radius:10px}
.pcard.nocover{grid-template-columns:minmax(0,1fr);grid-template-areas:"title" "date" "excerpt" "act"}
.pcard-cover{grid-area:cover;align-self:start}.pcard img,.listen img{display:block;width:100%;height:auto;aspect-ratio:1;border-radius:5px;background:#000}
.pcard h3{grid-area:title;margin:2px 0 0;font:400 1.55rem/1.25 Newsreader,Georgia,"Songti SC","Noto Serif CJK SC",serif;letter-spacing:-.01em;text-wrap:balance;color:var(--ink)}.pcard h3 a:hover{color:var(--berry)}
.pcard .pcard-date{grid-area:date;margin:6px 0 0;font-size:.82rem;color:var(--mute)}.pcard .pcard-date a{color:var(--berry);text-decoration:underline;text-underline-offset:.2em;padding:6px 2px}
.pcard .pcard-x{grid-area:excerpt;margin:12px 0 0;font:300 1.08rem/1.5 Newsreader,Georgia,"Songti SC","Noto Serif CJK SC",serif;color:var(--ink);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.pcard-act{display:flex;align-items:center;justify-content:space-between;gap:12px}.pcard .pcard-act{grid-area:act;align-self:end;margin-top:14px}
.playwrap{display:flex;align-items:center;gap:12px;margin-left:auto}.len{font:400 .85rem/1 Inter,"PingFang SC",sans-serif;color:var(--mute);white-space:nowrap}
.play,.sharemenu summary{display:grid;place-items:center;flex:none;width:48px;height:48px;margin:0;padding:0;border:0;border-radius:50%;background:#e2dfd8;color:var(--berry);cursor:pointer;list-style:none;transition:background .2s,color .2s}
.sharemenu summary::-webkit-details-marker{display:none}.play svg,.sharemenu summary svg{width:20px;height:20px;fill:currentColor}.sharemenu summary svg.line{fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.play{background:var(--berry);color:#fff}.play .i-pause,.play.on .i-play{display:none}.play.on .i-pause{display:block}
@media(hover:hover){.sharemenu summary:hover{background:var(--berry);color:#fff}.play:hover{background:#930047}}
.play:focus-visible,.sharemenu summary:focus-visible{outline:2px solid var(--orange);outline-offset:3px}
.pcard-act .play{width:64px;height:64px}.pcard-act .play svg{width:28px;height:28px}
.sharemenu{position:relative}.sharepanel{position:absolute;top:calc(100% + 8px);left:0;z-index:4;width:min(320px,calc(100vw - 72px));padding:14px;background:#fff;border:1px solid var(--line);border-radius:12px;box-shadow:0 14px 40px rgba(20,20,20,.16)}
.sharepanel .share.menu{margin:0;padding:0;border:0}.sharepanel .share.menu .cap{margin:0 0 6px;font:500 .72rem/1.4 Inter,"PingFang SC",sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--mute)}
.sharepanel .share.menu .icons{display:grid;grid-template-columns:1fr 1fr;gap:2px}
.sharepanel .share.menu .icons a,.sharepanel .share.menu .icons button{display:flex;justify-content:flex-start;align-items:center;gap:10px;width:auto;height:44px;padding:0 8px;border-radius:8px;box-shadow:none;font:400 .86rem/1.2 Inter,"PingFang SC","Microsoft YaHei",sans-serif;text-align:left;text-transform:none;letter-spacing:0;color:var(--ink);transform:none}
.sharepanel .share.menu .icons [hidden]{display:none}.sharepanel .share.menu svg{flex:none;width:17px;height:17px;color:var(--berry)}
@media(hover:hover){.sharepanel .share.menu .icons a:hover,.sharepanel .share.menu .icons button:hover{background:#efede8;color:var(--ink)}}
.sharepanel .share.menu .said{margin:0;min-height:0;overflow-wrap:anywhere}
.listen{display:flex;align-items:center;gap:20px;margin:0 0 32px;padding:14px;background:#efede8;border-radius:10px}.listen-cover{flex:none;width:132px}.listen .pcard-act{flex:1;min-width:0;justify-content:flex-start}
.yr li>.pcard{margin:0}
@media(max-width:600px){.pcard{grid-template-columns:96px minmax(0,1fr);grid-template-areas:"cover title" "cover date" "excerpt excerpt" "act act";grid-template-rows:auto 1fr auto auto;column-gap:14px;padding:14px}.pcard h3{font-size:1.25rem;margin:0}.listen{gap:14px;padding:12px}.listen-cover{width:96px}.listen{position:relative}.listen .sharemenu{position:static}.listen .sharepanel{left:0}}
@media(max-width:380px){.listen .playwrap .len{display:none}}`;

/* close an open share menu with Escape or a click elsewhere */
const MENU_JS = `document.addEventListener('click',e=>document.querySelectorAll('.sharemenu[open]').forEach(d=>{if(!d.contains(e.target))d.open=false}));
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;document.querySelectorAll('.sharemenu[open]').forEach(d=>{d.open=false;d.querySelector('summary').focus()})});`;

export const cardAssets = () => `<style>${CSS}</style><script>${MENU_JS}</script>`;

/* ---------- the player, only sent to pages that have something to play ---------- */
const PLAYER_CSS = `.player{position:fixed;left:0;right:0;bottom:0;z-index:20;background:#fff;border-top:1px solid var(--line);box-shadow:0 -8px 30px rgba(20,20,20,.12);font:400 .82rem/1.3 Inter,"PingFang SC","Microsoft YaHei",sans-serif;color:var(--ink);padding:10px clamp(12px,3vw,32px) calc(10px + env(safe-area-inset-bottom))}
.player[hidden],.player [hidden]{display:none}
.pl-row{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1.6fr) auto;grid-template-areas:"what ctl seek more";align-items:center;gap:8px 22px;max-width:1280px;margin:0 auto}
.pl-what{grid-area:what;display:flex;align-items:center;gap:12px;min-width:0}.pl-what img{flex:none;width:52px;height:52px;border-radius:4px}.pl-what img[src=""]{display:none}.pl-what a{font:400 1rem/1.25 Newsreader,Georgia,"Songti SC",serif;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;color:var(--ink)}
.pl-ctl{grid-area:ctl;display:flex;align-items:center;gap:4px}.pl-seek{grid-area:seek;display:flex;align-items:center;gap:10px;font-variant-numeric:tabular-nums;color:var(--mute);min-width:0}.pl-more{grid-area:more;display:flex;align-items:center;gap:4px}
.player button,.player select{display:grid;place-items:center;min-width:44px;height:44px;margin:0;padding:0 8px;border:0;border-radius:999px;background:transparent;color:var(--berry);font:500 .82rem/1 Inter,"PingFang SC",sans-serif;letter-spacing:0;text-transform:none;cursor:pointer}
.player select{display:block;appearance:none;-webkit-appearance:none;text-align:center;text-align-last:center}
.player button:hover,.player select:hover{background:#efede8}.player :focus-visible{outline:2px solid var(--orange);outline-offset:2px}
.player svg{width:22px;height:22px;fill:currentColor}.player svg.line{fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}.player svg text{fill:currentColor;stroke:none;font:600 7.5px Inter,sans-serif}
.player .pl-play{width:48px;height:48px;background:var(--berry);color:#fff}.player .pl-play:hover{background:#930047}.pl-play .i-pause,.pl-play.on .i-play{display:none}.pl-play.on .i-pause{display:block}
.pl-seek input{flex:1;min-width:0;height:44px;margin:0;padding:0;accent-color:var(--berry);background:transparent;border:0;cursor:pointer}
.pl-list{max-width:1280px;max-height:min(46vh,380px);overflow:auto;margin:0 auto 8px;padding:0 0 6px;list-style:none;border-bottom:1px solid var(--line)}
.pl-list button{display:flex;justify-content:space-between;gap:16px;width:100%;height:auto;min-height:44px;padding:8px 12px;border-radius:8px;text-align:left;font-weight:400;font-size:.88rem;color:var(--ink)}.pl-list button span+span{color:var(--mute);font-variant-numeric:tabular-nums}.pl-list button[aria-current]{background:#efede8;color:var(--berry);font-weight:500}
.player .pl-resume:not([hidden]){display:flex;gap:8px;width:max-content;max-width:100%;height:48px;margin:0 auto 8px;padding:0 24px;background:var(--berry);color:#fff;font-size:.95rem}.player .pl-resume:not([hidden]):hover{background:#930047}.pl-resume svg{width:18px;height:18px}
.pl-said{display:block;max-width:1280px;margin:0 auto;color:var(--berry)}.pl-said:empty{display:none}
@media(max-width:860px){.pl-row{grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"what close" "seek seek" "ctl more";gap:2px 8px}.pl-more{display:contents}.pl-more .pl-close{grid-area:close;justify-self:end}.pl-extra{grid-area:more;display:flex;justify-content:flex-end}.pl-what img{width:44px;height:44px}.pl-ctl{justify-content:flex-start}}
.pl-extra{display:flex;align-items:center;gap:4px}`;

const SKIP = (path, n) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" class="line"><path d="${path}"/><text x="12" y="15.500" text-anchor="middle">${n}</text></svg>`;
const PLAYER = `<section class="player" id="player" aria-label="Audio player" hidden>
<ol class="pl-list" id="pl-list" hidden></ol>
<button type="button" class="pl-resume" hidden>${PLAY}<span></span></button>
<div class="pl-row">
<div class="pl-what"><img src="" alt=""><a href="/blog"></a></div>
<div class="pl-ctl"><button type="button" class="pl-back">${SKIP('M4.500 9a8.500 8.500 0 1 1-.9 5M4.500 4v5h5', 15)}</button><button type="button" class="pl-play">${PLAY}${PAUSE}</button><button type="button" class="pl-fwd">${SKIP('M19.500 9a8.500 8.500 0 1 0 .9 5M19.500 4v5h-5', 30)}</button></div>
<div class="pl-seek"><span class="pl-now">0:00</span><input type="range" class="pl-range" min="0" max="1" step="1" value="0"><span class="pl-all">0:00</span></div>
<div class="pl-more"><span class="pl-extra"><select class="pl-speed">${[1, 1.25, 1.5, 1.75, 2].map(s => `<option value="${s}">${s}×</option>`).join('')}</select><button type="button" class="pl-chapters" aria-expanded="false" aria-controls="pl-list"></button></span><button type="button" class="pl-close">${svg('M6 6l12 12M18 6 6 18', ' class="line"')}</button></div>
</div><span class="pl-said" role="status"></span></section>
<audio id="pl-audio" preload="none"></audio>`;

function player() {
  const box = document.getElementById('player'), audio = document.getElementById('pl-audio'), $ = s => box.querySelector(s);
  const list = $('.pl-list'), range = $('.pl-range'), speed = $('.pl-speed'), main = $('.pl-play'), chapters = $('.pl-chapters'), said = $('.pl-said'), again = $('.pl-resume');
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} } };
  const EN = { player: 'Audio player', play: 'Play', pause: 'Pause', back: 'Back 15 seconds', fwd: 'Forward 30 seconds', seek: 'Position', speed: 'Playback speed', chapters: 'Chapters', close: 'Close player', fail: 'The audio could not be played. Please try again.', again: t => `Continue from ${t}` };
  const ZH = { player: '音频播放器', play: '播放', pause: '暂停', back: '后退 15 秒', fwd: '前进 30 秒', seek: '播放进度', speed: '播放速度', chapters: '章节', close: '关闭播放器', fail: '无法播放音频，请重试。', again: t => `从 ${t} 继续播放` };
  let now = null, L = EN, resume = 0, saved = 0, dragging = false;
  const clock = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
  const length = () => Number.isFinite(audio.duration) && audio.duration ? audio.duration : now.duration;
  const at = () => resume || audio.currentTime || 0;
  const label = (el, text) => { el.setAttribute('aria-label', text); el.title = text; };

  function paint() {
    const t = dragging ? Number(range.value) : at(), all = length();
    range.max = Math.floor(all); if (!dragging) range.value = Math.floor(t);
    range.setAttribute('aria-valuetext', `${clock(t)} / ${clock(all)}`);
    $('.pl-now').textContent = clock(t); $('.pl-all').textContent = clock(all);
    const i = now.chapters.findLastIndex(c => c.start <= t + .5);
    list.querySelectorAll('button').forEach((b, n) => n === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
  }
  function state() {
    const playing = !audio.paused && !audio.ended;
    main.classList.toggle('on', playing); label(main, playing ? L.pause : L.play);
    document.querySelectorAll('.play[data-track]').forEach(b => {
      const t = JSON.parse(b.dataset.track), on = playing && now && t.key === now.key;
      b.classList.toggle('on', on); b.setAttribute('aria-label', on ? `${t.zh ? '暂停' : 'Pause'}: ${t.title}` : b.dataset.name);
    });
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
  }
  const save = () => { if (now && at() > 0) store.set('audio:' + now.key, audio.ended || at() > length() - 5 ? null : String(Math.floor(at()))); };
  /* what was in the player, so that another page of this post can offer to carry on */
  const remember = () => { if (now && !box.hidden) store.set('audio:last', JSON.stringify({ key: now.key, when: Date.now() })); };
  const dock = () => { document.body.style.paddingBottom = box.hidden ? '' : box.offsetHeight + 'px'; };
  function seek(t) {
    if (!now) return;
    t = Math.min(Math.max(0, t), Math.max(0, length() - 1));
    if (audio.readyState) audio.currentTime = t; else resume = t;
    paint(); save();
  }
  const start = () => audio.play().catch(e => { if (e.name !== 'AbortError') said.textContent = L.fail; });
  const toggle = () => audio.paused ? start() : audio.pause();
  const jump = step => { const t = at(), starts = now.chapters.map(c => c.start); const to = step > 0 ? starts.find(s => s > t + 1) : starts.findLast(s => s < t - 3); seek(to ?? (step > 0 ? t + 30 : 0)); };

  function load(t) {
    save(); now = t; L = t.zh ? ZH : EN; said.textContent = ''; saved = 0;
    resume = Math.max(0, Math.min(Number(store.get('audio:' + t.key)) || 0, t.duration - 5)); again.hidden = true;
    audio.src = t.src; audio.load(); audio.defaultPlaybackRate = audio.playbackRate = Number(speed.value);
    box.lang = t.zh ? 'zh-CN' : 'en'; label(box, L.player); label($('.pl-back'), L.back); label($('.pl-fwd'), L.fwd);
    label(range, L.seek); label(speed, L.speed); label($('.pl-close'), L.close);
    chapters.textContent = L.chapters; chapters.hidden = !t.chapters.length; list.hidden = true; chapters.setAttribute('aria-expanded', 'false');
    list.replaceChildren(...t.chapters.map(c => {
      const li = document.createElement('li'), b = document.createElement('button'), a = document.createElement('span'), z = document.createElement('span');
      b.type = 'button'; a.textContent = c.title; z.textContent = clock(c.start); b.append(a, z); li.append(b);
      b.addEventListener('click', () => { seek(c.start); start(); });
      return li;
    }));
    $('.pl-what img').src = t.cover ? t.cover.small : ''; const link = $('.pl-what a'); link.textContent = t.title; link.href = t.page;
    box.hidden = false; paint(); dock();
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: 'Chenjie Shen', album: 'chenjie.bio',
        artwork: t.cover ? [['small', 240], ['mid', 600], ['big', 1600]].map(([k, n]) => ({ src: new URL(t.cover[k], location.href).href, sizes: n + 'x' + n, type: 'image/jpeg' })) : [] });
      const on = (name, fn) => { try { navigator.mediaSession.setActionHandler(name, fn); } catch {} };
      on('play', start); on('pause', () => audio.pause());
      on('seekbackward', d => seek(at() - (d.seekOffset || 15))); on('seekforward', d => seek(at() + (d.seekOffset || 30)));
      on('seekto', d => seek(d.seekTime));
      on('previoustrack', t.chapters.length ? () => jump(-1) : null); on('nexttrack', t.chapters.length ? () => jump(1) : null);
    }
  }
  document.querySelectorAll('.play[data-track]').forEach(b => b.addEventListener('click', () => {
    const t = JSON.parse(b.dataset.track);
    if (now && now.key === t.key && !box.hidden) return toggle();
    load(t); start();
  }));
  const rate = store.get('audio:speed');
  if (rate && [...speed.options].some(o => o.value === rate)) speed.value = rate;
  speed.addEventListener('change', () => { audio.defaultPlaybackRate = audio.playbackRate = Number(speed.value); store.set('audio:speed', speed.value); });
  main.addEventListener('click', toggle);
  $('.pl-back').addEventListener('click', () => seek(at() - 15));
  $('.pl-fwd').addEventListener('click', () => seek(at() + 30));
  range.addEventListener('input', () => { dragging = true; paint(); });
  range.addEventListener('change', () => { dragging = false; seek(Number(range.value)); });
  const showList = open => { list.hidden = !open; chapters.setAttribute('aria-expanded', String(open)); };
  chapters.addEventListener('click', () => { showList(list.hidden); dock(); });
  box.addEventListener('keydown', e => { if (e.key === 'Escape' && !list.hidden) { showList(false); dock(); chapters.focus(); } });
  $('.pl-close').addEventListener('click', () => { save(); audio.pause(); box.hidden = true; store.set('audio:last', null); dock(); });
  again.addEventListener('click', () => { again.hidden = true; main.focus(); dock(); start(); });
  audio.addEventListener('loadedmetadata', () => { if (resume) { audio.currentTime = resume; resume = 0; } paint(); });
  audio.addEventListener('timeupdate', () => { if (!now) return; paint(); if (Math.abs(at() - saved) >= 5) { saved = at(); save(); } });
  audio.addEventListener('play', () => { said.textContent = ''; again.hidden = true; remember(); state(); dock(); });
  audio.addEventListener('pause', () => { save(); state(); });
  audio.addEventListener('ended', () => { store.set('audio:' + now.key, null); store.set('audio:last', null); state(); });
  audio.addEventListener('error', () => { said.textContent = L.fail; state(); dock(); });
  addEventListener('pagehide', () => { save(); remember(); });
  addEventListener('resize', dock);

  /* Browsers do not let a new page start sound by itself, so dock the player and offer one tap (for an hour). */
  let last = null;
  try { last = JSON.parse(store.get('audio:last')); } catch {}
  const here = last && Date.now() - last.when < 36e5 && [...document.querySelectorAll('.play[data-track]')].map(b => JSON.parse(b.dataset.track)).find(t => t.key === last.key);
  if (here && Number(store.get('audio:' + here.key)) > 0) {
    load(here); state();
    again.querySelector('span').textContent = L.again(clock(resume)); again.hidden = false; dock();
  }
}
export const playerAssets = () => `<style>${PLAYER_CSS}</style>\n${PLAYER}\n<script>(${player})();</script>`;

/* ---------- the audio file and the feeds ---------- */
const live = async (read, id, today) => {
  const stored = await read(`entries/${id}.json`), e = stored && JSON.parse(stored);
  return e && e.kind === 'post' && !e.draft && e.date <= today ? e : null;
};
/* The store is private and files are too large to pass through a function, so this answers with a redirect
   to a signed address on the Blob CDN, which serves byte ranges (seeking) itself. */
export async function audio(req, res, read, today) {
  const id = String(req.query.id || ''), lang = String(req.query.lang || '');
  const a = /^[a-z0-9-]{1,40}$/.test(id) && /^(en|zh)$/.test(lang) && (await audioIndex(read))[`${id}-${lang}`];
  if (!a || !await live(read, id, today)) return res.status(404).end();
  const validUntil = Date.now() + 12 * 36e5, operation = req.method === 'HEAD' ? 'head' : 'get';
  const token = await issueSignedToken({ pathname: a.file, operations: [operation], validUntil });
  const { presignedUrl } = await presignUrl(token, { operation, pathname: a.file, access: 'private', validUntil });
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Location', presignedUrl);
  return res.status(302).end();
}

const SHOW = {
  en: { title: 'Chenjie Shen: Essays', about: 'Essays by Chenjie Shen, read aloud.', code: 'en-us' },
  zh: { title: 'Chenjie Shen：文章', about: 'Chenjie Shen 的文章朗读版。', code: 'zh-cn' },
};
export async function podcast(req, res, read, today, summary) {
  const lang = String(req.query.lang || ''), show = Object.hasOwn(SHOW, lang) && SHOW[lang];
  if (!show) return res.status(404).end();
  const index = await audioIndex(read);
  const ids = Object.keys(index).filter(k => k.endsWith('-' + lang)).map(k => k.slice(0, -3));
  const items = (await Promise.all(ids.map(async id => {
    const e = await live(read, id, today), v = e && (lang === 'zh' && e.zh ? e.zh : e);
    return e && { id, date: e.date, v, a: index[`${id}-${lang}`], art: cover(id, lang) };
  }))).filter(Boolean).sort((x, y) => (y.date + y.id).localeCompare(x.date + x.id));
  if (!items.length) return res.status(404).end();
  const self = `${SITE}/podcast/${lang}.xml`;
  /* a picture for the whole show if one was made (node cover.mjs <picture> show), else the newest episode's */
  const art = cover('show', lang) || items.find(i => i.art)?.art;
  const image = a => a ? `\n<itunes:image href="${SITE}${a.big}"/>` : '';
  const tag = (name, value) => `<${name}>${esc(value)}</${name}>`;
  res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  return res.send(`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
${tag('title', show.title)}
${tag('link', SITE + '/blog')}
<atom:link href="${self}" rel="self" type="application/rss+xml"/>
${tag('description', show.about)}
${tag('language', show.code)}
${tag('itunes:author', AUTHOR)}
<itunes:type>episodic</itunes:type>
<itunes:explicit>false</itunes:explicit>
<itunes:category text="Science"/>
<itunes:category text="Technology"/>${image(art)}
${items.map(i => `<item>
${tag('title', i.v.title)}
${tag('link', `${SITE}/blog/${i.id}?lang=${lang}`)}
${tag('description', i.v.sub || summary(i.v.html))}
<guid isPermaLink="false">chenjie.bio:${i.id}:${lang}</guid>
${tag('pubDate', new Date(i.date + 'T12:00:00Z').toUTCString())}
<enclosure url="${SITE}/audio/${i.id}/${lang}.mp3" length="${Number(i.a.bytes)}" type="audio/mpeg"/>
<itunes:duration>${Math.round(i.a.duration)}</itunes:duration>
<itunes:episodeType>full</itunes:episodeType>
<itunes:explicit>false</itunes:explicit>${image(i.art)}
</item>`).join('\n')}
</channel>
</rss>`);
}
