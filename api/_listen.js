/* Post covers, the card with share and play, the audio player and the podcast feeds.
   Covers are files (gallery/covers/, made by cover.mjs). Audio lives in the private Blob store (put there by audio.mjs):
   audio/index.json = { "<post-id>-<en|zh>": { file, bytes, duration, chapters: [{ start, title }], peaks, loud, added } }.
   With no audio attached, no page gets a play button, a waveform or a player, and the feeds answer 404. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const SITE = 'https://chenjie.bio', AUTHOR = 'Chenjie Shen';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const other = lang => lang === 'en' ? 'zh' : 'en';

/* "" when there is no cover. One picture, without words, serves both languages; its alt text is per language. */
export function cover(id, lang, title = '') {
  const path = join(process.cwd(), 'gallery', 'covers', id);
  if (!existsSync(path + '.jpg')) return '';
  let alt = title, credit = '';
  try { const said = JSON.parse(readFileSync(path + '.json', 'utf8')); alt = said[lang] || title; credit = lang === 'en' && said.credit || ''; } catch {}
  const at = size => `/gallery/covers/${id}${size}.jpg`;
  /* the 3:2 picture for /blog; a cover made without one shows its square, cropped by the page */
  const wide = existsSync(path + '-wide.jpg');
  return { small: at('-240'), mid: at('-600'), big: at(''), wide: at(wide ? '-wide' : ''), wideSmall: at(wide ? '-wide-900' : '-600'),
    wideFull: existsSync(path + '-wide-2600.jpg') ? at('-wide-2600') : '', alt, credit };
}
export async function audioIndex(read) {
  try { return JSON.parse(await read('audio/index.json') || '{}'); }
  catch (err) { console.error(err); return {}; }
}

const svg = (d, cls = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"${cls}><path d="${d}"/></svg>`;
const PLAY = svg('M8 5.5v13l11-6.500z', ' class="i-play"'), PAUSE = svg('M7 5h3.500v14H7zM13.500 5H17v14h-3.500z', ' class="i-pause"');
const line = d => svg(d, ' class="line"');
const GLOBE = line('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c3 3 3.500 6 3.500 9s-.5 6-3.500 9c-3-3-3.500-6-3.500-9s.5-6 3.500-9');
const TICK = line('M5 12.500 10 17.500 19 7');
const TEXT = {
  en: { language: 'Language', play: 'Play', listen: 'Listen', min: n => `${n} min`, seek: 'Position in the audio' },
  zh: { language: '语言', play: '播放', listen: '收听', min: n => `${n} 分钟`, seek: '播放进度' },
};
const minutes = s => Math.max(1, Math.round(s / 60));

/* everything the player needs travels with the button */
function track(p) {
  return { key: `${p.id}-${p.lang}`, src: `/audio/${p.id}/${p.lang}.mp3`, page: p.href, title: p.title, zh: p.lang === 'zh',
    cover: p.cover || null, duration: p.audio.duration, chapters: p.audio.chapters || [],
    loud: p.audio.loud ? `/audio/${p.id}/${p.lang}.mp3?loud=${p.audio.loud.slice(-13, -5)}` : '' };
}
function playButton(p) {
  if (!p.audio) return '';
  const T = TEXT[p.lang], name = `${T.play}: ${p.title} (${T.min(minutes(p.audio.duration))})`;
  return `<button type="button" class="play" data-name="${esc(name)}" aria-label="${esc(name)}" data-track="${esc(JSON.stringify(track(p)))}">${PLAY}${PAUSE}</button>`;
}
const menu = (kind, name, label, icon, panel) => `<details class="pop ${kind}"><summary class="act" aria-label="${esc(name)}">${icon}<span>${label}</span></summary><div class="sharepanel">${panel}</div></details>`;
/* links = [{ code, name, href, current }], one per language the page exists in */
export const langMenu = (lang, links) => menu('langmenu end', TEXT[lang].language, TEXT[lang].language, GLOBE,
  `<ul>${links.map(l => `<li><a href="${esc(l.href)}" lang="${l.code}" hreflang="${l.code}"${l.current ? ' aria-current="page"' : ''}><span>${l.name}</span>${l.current ? TICK : ''}</a></li>`).join('')}</ul>`);
/* /blog. p = { id, lang, href, year, date, main, rest, excerpt, cover, audio }; box(p) = the share links */
/* the loudness of the recording as bars (the points are made by wave.mjs); it is the player, drawn on one canvas */
function waveform(p) {
  const T = TEXT[p.lang], peaks = p.audio.peaks?.length ? p.audio.peaks : Array(84).fill(30);
  return `<div class="wave-box"><div class="wave" role="slider" tabindex="0" aria-label="${T.seek}: ${esc(p.title)}" aria-valuemin="0" aria-valuemax="${p.audio.duration}" aria-valuenow="0" data-peaks="${peaks.map(v => Math.round(Number(v)) || 0).join(',')}" data-track="${esc(JSON.stringify(track(p)))}"><canvas aria-hidden="true"></canvas></div><span class="wave-tip" aria-hidden="true"></span></div>`;
}
/* one row per post, newest first: cover, then date and title, the share icons under them, and the recording on the bottom line */
const attr = p => `lang="${p.lang === 'zh' ? 'zh-CN' : 'en'}"`;
/* a square on narrow phones, 3:2 elsewhere; the first two are wanted at once, the rest when they come near */
const picture = (p, i) => `<a class="bl-pic" href="${p.href}" tabindex="-1"${p.cover.full ? ` title="${esc(p.cover.full)}"` : ''}><picture><source media="(max-width:559.98px)" srcset="${p.cover.small} 1x, ${p.cover.mid} 2x"><img src="${p.cover.wideSmall}" width="900" height="600"${i > 1 ? ' loading="lazy"' : ''} decoding="async" alt="${esc(p.cover.alt)}"></picture></a>`;
const clockRoom = s => (s < 3600 ? '00:00' : '0:00:00').slice(s < 600 ? 1 : 0);
const recording = p => `<div class="bl-listen" data-listen>${waveform(p)}<span class="ln-time" data-room="${clockRoom(p.audio.duration)}" data-min="${TEXT[p.lang].min(minutes(p.audio.duration))}"><span>${TEXT[p.lang].min(minutes(p.audio.duration))}</span></span><p class="ln-said" role="status"></p></div>`;
/* "Title, year. Maker": the maker moves to the next line as one piece when the line is narrow. After the year if
   there is one (a maker may have initials), else after the last full stop; anything else wraps as usual */
const kept = credit => credit.replace(/^(.*?\d{4}\)?\.|.*\.)\s+([^.]*(?:\b[A-Z]\.[^.]*)*)$/, '$1 <span class="bl-maker">$2</span>');
const row = (p, box, i) => `<article class="bl-row${p.cover ? '' : ' nopic'}" ${attr(p)}>
${p.cover ? `<div class="bl-shot"><div class="bl-frame">${picture(p, i)}${playButton(p)}</div>${p.cover.credit ? `<p class="bl-credit" title="${esc(p.cover.full)}">${kept(p.cover.credit)}</p>` : ''}</div>` : ''}
<div class="bl-words"><p class="bl-date">${p.date}</p>
<h2 class="bl-title"><a href="${p.href}">${esc(p.main.trim())}</a></h2>
${p.rest ? `<p class="bl-sub"><a href="${p.href}" tabindex="-1">${esc(p.rest)}</a></p>` : ''}</div>
<div class="bl-share">${box}</div>
<div class="bl-line">${p.cover ? '' : playButton(p)}${p.audio ? recording(p) : ''}</div></article>`;
export function blogList(posts, box, older = '') {
  return `<div class="bl">${posts.map((p, i) => row(p, box(p), i)).join('')}${older ? `<p class="bl-more"><a href="${older}">Older</a></p>` : ''}</div>`;
}

/* an article's player, if it has audio (mini() puts it in its place); sharing is at the end of the article */
export const actions = p => p.audio ? miniPlayer(p) : '';

const CSS = `.play{display:grid;place-items:center;flex:none;width:64px;height:64px;margin:0;padding:0;border:0;border-radius:50%;background:var(--berry);color:#fff;cursor:pointer;transition:background .2s}
.play svg{width:26px;height:26px;fill:currentColor}.play .i-pause,.play.on .i-play{display:none}.play.on .i-pause{display:block}
.pop{position:relative}.pop summary.act{display:inline-flex;align-items:center;gap:8px;min-height:44px;margin:0;font:400 14px/1 Inter,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;letter-spacing:0;text-transform:none;color:var(--mute);cursor:pointer;list-style:none;white-space:nowrap}
.pop summary::-webkit-details-marker{display:none}.pop summary svg,.sharepanel li svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
.pop[open] summary.act{color:var(--berry)}
@media(hover:hover){.pop summary.act:hover{color:var(--berry)}.play:hover{background:#930047}}
.play:focus-visible,.pop summary:focus-visible,.sharepanel a:focus-visible{outline:2px solid var(--berry);outline-offset:3px;border-radius:999px}
.sharepanel{position:absolute;top:calc(100% + 6px);left:0;z-index:4;width:min(300px,calc(100vw - 40px));padding:12px;background:var(--cream);border:1px solid var(--line);border-radius:12px;box-shadow:0 14px 40px rgba(20,20,20,.12);text-align:left}
.pop.end .sharepanel{left:auto;right:0}
/* the languages open to the left of the button, in the same line: nothing drops over the text */
.pop.langmenu .sharepanel{top:0;bottom:0;left:auto;right:100%;display:flex;align-items:center;width:max-content;max-width:calc(100vw - 200px);margin-right:6px;padding:0;background:none;border:0;border-radius:0;box-shadow:none;overflow-x:auto;scrollbar-width:none;animation:langin .16s ease-out}
.langmenu .sharepanel::-webkit-scrollbar{display:none}.langmenu .sharepanel ul{display:flex;margin-left:auto}
.langmenu .sharepanel li a{justify-content:center;min-width:44px;padding:0 9px;border-radius:999px;color:var(--mute);white-space:nowrap}.langmenu .sharepanel li a[aria-current]{color:var(--berry)}.langmenu .sharepanel li a svg{display:none}
@media(hover:hover){.langmenu .sharepanel li a:hover{background:none;color:var(--berry)}}.langmenu .sharepanel li a:focus-visible{outline-offset:-3px}
@keyframes langin{from{opacity:0;transform:translateX(6px)}}
.wx .langmenu .sharepanel{animation:none}@media(prefers-reduced-motion:reduce){.langmenu .sharepanel{animation:none}}
.sharepanel ul{margin:0;padding:0;list-style:none}.sharepanel li{margin:0;padding:0;border:0}.sharepanel li a{display:flex;justify-content:space-between;align-items:center;min-height:44px;padding:0 12px;border-radius:8px;font:400 14px/1 Inter,"PingFang SC","Microsoft YaHei",sans-serif;color:var(--ink);text-decoration:none}.sharepanel li a[aria-current]{color:var(--berry)}
@media(hover:hover){.sharepanel li a:hover{background:#efede8}}
.sharepanel .share.menu{margin:0;padding:0;border:0}.sharepanel .share.menu .cap{margin:0 0 6px;font:500 .72rem/1.4 Inter,"PingFang SC",sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--mute)}
.sharepanel .share.menu .icons{display:grid;grid-template-columns:1fr 1fr;gap:2px}
.sharepanel .share.menu .icons a,.sharepanel .share.menu .icons button{display:flex;justify-content:flex-start;align-items:center;gap:10px;width:auto;height:44px;padding:0 8px;border-radius:8px;box-shadow:none;font:400 .86rem/1.2 Inter,"PingFang SC","Microsoft YaHei",sans-serif;text-align:left;text-transform:none;letter-spacing:0;color:var(--ink);transform:none}
.sharepanel .share.menu .icons [hidden]{display:none}.sharepanel .share.menu svg{flex:none;width:17px;height:17px;color:var(--berry)}.sharepanel .share.menu svg.line{stroke-width:1.6}
@media(hover:hover){.sharepanel .share.menu .icons a:hover,.sharepanel .share.menu .icons button:hover{background:#efede8;color:var(--ink)}}
.sharepanel .share.menu .said{margin:0;min-height:0;overflow-wrap:anywhere}
.actions{display:flex;align-items:center;gap:40px;margin-top:32px;min-height:44px}
/* the head of an article */
.post .arthead{margin:0 0 44px}.post .arttop{display:flex;justify-content:space-between;align-items:center;gap:16px;min-height:44px}.post .arttop .cap{margin:0;font-size:12px;letter-spacing:.14em}
.post .arthead h1{margin:18px 0 0;font:300 clamp(2.5rem,1.3rem + 3.4vw,3.7rem)/1.06 Newsreader,Georgia,serif;letter-spacing:-.018em;color:var(--ink);text-wrap:balance}
.post .arthead h1 .main{display:block}.post .arthead h1 .rest{display:block;margin-top:14px;font:400 clamp(1.25rem,1.05rem + .65vw,1.5rem)/1.3 Newsreader,Georgia,serif;letter-spacing:0;text-wrap:balance}
.post:lang(en) .arthead h1 .rest{color:var(--mute)}
.post .arthead .vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.post .arthead .dek{margin:28px 0 0;font:300 clamp(1.15rem,1.05rem + .35vw,1.27rem)/1.6 Newsreader,Georgia,"Songti SC","Noto Serif CJK SC",serif;color:var(--mute);text-wrap:pretty}
.post:lang(zh) .arthead h1{font:600 clamp(1.75rem,8.4vw,2.9rem)/1.35 Newsreader,Georgia,"Songti SC","Noto Serif CJK SC","Noto Serif SC",SimSun,serif;letter-spacing:0;line-break:strict}
.post:lang(zh) .arthead h1 .rest{font:400 .66em/1.6 Newsreader,Georgia,"Songti SC","Noto Serif CJK SC","Noto Serif SC",SimSun,serif;margin-top:10px}
.post:lang(zh) .arthead .dek{font-weight:400;line-height:1.85;text-wrap:balance}
@media(max-width:600px){.actions{gap:28px}.post .arthead{margin-bottom:36px}}
/* /blog: a compact list, the same for one post or fifty */
.allpubs:has(.bl){padding-top:20px;padding-bottom:60px}
.bl .vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.bl .bl-row{display:grid;grid-template-columns:clamp(240px,29vw,360px) minmax(0,1fr);grid-template-rows:auto auto 1fr;column-gap:clamp(24px,3vw,48px);margin:0;padding:32px 0;border-bottom:1px solid var(--line)}.bl .bl-row.nopic{grid-template-columns:minmax(0,1fr)}
.bl-shot{grid-row:1/4;align-self:start;min-width:0}.bl-frame{position:relative}.bl-maker{display:inline-block}.bl .bl-credit{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;margin:7px 0 0;font:400 11.5px/1.45 Inter,"PingFang SC",sans-serif;color:var(--mute)}.bl-pic{display:block;aspect-ratio:3/2;border-radius:4px;overflow:hidden;background:#000}.bl-pic picture{display:contents}.bl-pic img{display:block;width:100%;height:100%;object-fit:cover;object-position:55% 60%}
.bl-shot .play{position:absolute;left:16px;bottom:16px;width:52px;height:52px;background:var(--cream);color:var(--berry);box-shadow:0 6px 20px rgba(0,0,0,.35)}
.bl-shot .play svg{width:22px;height:22px}@media(hover:hover){.bl-shot .play:hover{background:#fff}}
.bl-words{min-width:0;overflow-wrap:break-word}
.bl .bl-date{margin:0;font:400 12px/1 Inter,"PingFang SC",sans-serif;letter-spacing:.12em;text-transform:uppercase;color:var(--orange)}
.bl .bl-title{margin:10px 0 6px;font:300 40px/1.12 Newsreader,Georgia,"Songti SC","Noto Serif CJK SC",serif;letter-spacing:-.015em;color:var(--ink);text-wrap:balance}
.bl .bl-sub{margin:0;font:400 20px/1.3 Newsreader,Georgia,serif;color:var(--mute);text-wrap:pretty}
.bl .bl-title a,.bl .bl-sub a{color:inherit;text-decoration:none;transition:color .2s}
.bl .bl-title:has(a:hover) a,.bl .bl-row:has(.bl-pic:hover,.bl-sub a:hover) .bl-title a{color:var(--berry)}
.bl [lang=zh-CN] .bl-title{font-weight:400;letter-spacing:0;line-height:1.3;line-break:strict}
.bl-line{grid-column:-2/-1;align-self:end;display:flex;align-items:center;justify-content:flex-end;gap:16px;min-width:0;padding-top:12px}
.bl-listen{display:flex;flex:1;flex-wrap:wrap;align-items:center;column-gap:24px;min-width:0}
.bl .wave-box{flex:1;min-width:0;margin:0}.bl-listen{position:relative}
.bl .ln-time{font:400 13px/1.4 Inter,"PingFang SC",sans-serif;color:var(--mute);white-space:nowrap}.bl .ln-time{display:inline-grid;font-variant-numeric:tabular-nums}.bl .ln-time>span,.bl .ln-time::before,.bl .ln-time::after{grid-area:1/1}.bl .ln-time::before{content:attr(data-min);visibility:hidden}.bl .ln-time::after{content:attr(data-room);visibility:hidden}
.bl .ln-said{flex-basis:100%}
/* share: a line of quiet icons under the subtitle. The first glyph starts on the text's left edge; a cell is 44px,
   or narrower where eight and a half of them would not fit (a phone), so all nine stay in one line */
.bl-line:empty{display:none}
.bl-share{grid-column:-2/-1;min-width:0;margin:4px 0 -8px;container-type:inline-size}
.bl-share .share.row{--cell:min(44px,(100cqw - 17px)/8);position:relative;width:max-content;margin:0 0 0 calc((17px - var(--cell))/2 - 2.7px);padding:0;border:0}
.bl-share .share.row .icons{display:flex;flex-wrap:nowrap;gap:0}
.bl-share .share.row .icons a,.bl-share .share.row .icons button{display:grid;place-items:center;width:var(--cell);height:44px;min-width:0;min-height:0;margin:0;padding:0;border:0;border-radius:8px;background:none;box-shadow:none;color:var(--mute);transform:none}
.bl-share .share.row .icons [hidden]{display:none}.bl-share .share.row svg{width:17px;height:17px}.bl-share .share.row svg.line{stroke-width:1.6}
@media(hover:hover){.bl-share .share.row .icons a:hover,.bl-share .share.row .icons button:hover{background:none;color:var(--berry);transform:none}}
.bl-share .share.row .icons :focus-visible{color:var(--berry);outline:2px solid var(--berry);outline-offset:-4px}
/* "Link copied" floats just above the end of the row, so nothing moves */
.bl-share .share.row .said{position:absolute;right:0;bottom:calc(100% - 6px);z-index:4;width:max-content;max-width:100%;min-height:0;margin:0;padding:6px 11px;border-radius:14px;background:var(--ink);color:var(--cream);font:400 12px/1.3 Inter,"PingFang SC",sans-serif;overflow-wrap:anywhere;pointer-events:none}
.bl-share .share.row .said:empty{padding:0}
.bl .bl-more{margin:28px 0 0;font:400 14px/1 Inter,sans-serif}.bl-more a{display:inline-flex;align-items:center;min-height:44px;color:var(--berry);text-decoration:none}@media(hover:hover){.bl-more a:hover{color:var(--orange)}}
/* phones, upright or wide: the margins are the header's (the name on the left, the menu's lines on the right), and the
   icons run from the text's left edge to its right edge, however many there are (WeChat has no More) */
@media(max-width:700px){.allpubs:has(.bl){padding-right:17px}
.bl-share .share.row{--cell:min(44px,(100cqw - 17px)/8);width:auto;margin:0 calc((17px - var(--cell))/2 - 2.4px) 0 calc((17px - var(--cell))/2 - 2.7px)}.bl-share .share.row .icons{justify-content:space-between}
.bl .ln-time{justify-items:end}
}
/* a narrow phone: cover beside the words, then the icons and the recording across the page, 20px between each */
@media(max-width:559.98px){.bl .bl-row{grid-template-columns:116px minmax(0,1fr);grid-template-rows:auto auto;column-gap:16px;padding:20px 0 14px}.bl .bl-row.nopic{grid-template-columns:minmax(0,1fr)}
.bl-shot{grid-row:1}.bl-share{grid-column:1/-1;margin:6px 0 0}.bl-pic{aspect-ratio:1}.bl .bl-credit{-webkit-line-clamp:3;margin-right:-11px;font-size:11px;line-height:1.35}
.bl-shot .play{left:8px;bottom:8px;width:36px;height:36px}.bl-shot .play::before{content:"";position:absolute;inset:-4px;border-radius:50%}.bl-shot .play svg{width:16px;height:16px}
.bl .bl-date{font-size:11px}.bl .bl-title{margin:6px 0 4px;font-size:22px;text-wrap:pretty}.bl .bl-sub{font-size:15px}
.bl-line{grid-column:1/-1;gap:12px;padding-top:0}.bl-listen{column-gap:12px}
}
@media(max-width:374.98px){.bl .bl-row{grid-template-columns:104px minmax(0,1fr);column-gap:14px}.bl .bl-row.nopic{grid-template-columns:minmax(0,1fr)}.bl .bl-credit{margin-right:-10px;font-size:10px}.bl .bl-title{font-size:20px}.bl .bl-sub{font-size:14px}}
/* a wide phone or small tablet: the computer's composition, scaled to fit a short screen. The recording ends level with
   the foot of the cover (the 23px is the credit's line under it) */
@media(min-width:560px) and (max-width:700px){.bl .bl-row{grid-template-columns:41% minmax(0,1fr);grid-template-rows:auto 1fr auto;column-gap:20px;padding:20px 0}.bl .bl-row.nopic{grid-template-columns:minmax(0,1fr)}
.bl .bl-credit{display:block;white-space:nowrap;text-overflow:ellipsis;margin-top:7px;font-size:10.5px;line-height:16px}
.bl-shot .play{left:10px;bottom:10px;width:44px;height:44px}.bl-shot .play svg{width:18px;height:18px}
.bl .bl-date{font-size:11px}.bl .bl-title{margin:6px 0 2px;font-size:4vw;line-height:1.15;text-wrap:balance}.bl .bl-sub{font-size:clamp(14px,2.3vw,16px)}
.bl-share{align-self:center;margin:-4px 0}.bl-line{gap:12px;padding-top:0;margin-bottom:-4px}.bl-row:has(.bl-credit) .bl-line{margin-bottom:19px}.bl-listen{column-gap:12px}
}
.wx .bl-line:not(:has(.bl-listen,.play)){display:none}
.bl-row .bl-line .play{width:44px;height:44px}.bl-row .bl-line .play svg{width:18px;height:18px}
`;

/* close an open share menu with Escape or a click elsewhere */
const MENU_JS = `if(/MicroMessenger/i.test(navigator.userAgent))document.documentElement.classList.add('wx');
if(!window.menus){window.menus=1;
document.addEventListener('click',e=>document.querySelectorAll('.pop[open]').forEach(d=>{if(!d.contains(e.target))d.open=false}));
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;document.querySelectorAll('.pop[open]').forEach(d=>{d.open=false;d.querySelector('summary').focus()})});
document.addEventListener('toggle',e=>{const d=e.target;if(!d.matches?.('.pop:not(.langmenu)')||!d.open)return;const p=d.querySelector('.sharepanel'),w=document.documentElement.clientWidth,fits=d.getBoundingClientRect().left+p.offsetWidth<=w-12;p.style.transform='';p.style.left=fits?'0':'auto';p.style.right=fits?'auto':'0';const r=p.getBoundingClientRect(),x=Math.min(0,w-12-r.right)+Math.max(0,12-r.left);if(x)p.style.transform='translateX('+x+'px)'},true);}`;

export const cardAssets = () => `<style>${CSS}</style><script>${MENU_JS}</script>`;

/* ---------- listening: one hidden <audio>; the waveform is the player, and every play button keeps step with it ---------- */
const WAVE_CSS = `.wave-box{position:relative;margin:8px 0}
/* 44 px to touch; the bars are 32 px tall on phones, 36 on wide phones and tablets, 44 on computers */
.wave{display:flex;align-items:center;height:44px;cursor:pointer;touch-action:pan-y;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;border-radius:4px}
.wave canvas{display:block;position:static;width:100%;height:32px;pointer-events:none}
@media(min-width:501px){.wave canvas{height:36px}}@media(min-width:1151px){.wave canvas{height:44px}}
[data-listen]:has(.wave.dragging) .ln-time{visibility:hidden}
.wave.dragging{cursor:grabbing}.wave:focus-visible{outline:2px solid var(--berry);outline-offset:4px}
.wave-tip{position:absolute;left:0;bottom:calc(100% + 4px);z-index:3;display:flex;align-items:center;justify-content:center;min-width:28px;height:28px;padding:0 9px;border-radius:999px;background:var(--ink);color:var(--cream);font:400 12px/1 Inter,sans-serif;font-variant-numeric:tabular-nums;white-space:nowrap;pointer-events:none;transform:translateX(-50%);opacity:0;transition:opacity .15s}
.wave-tip.show{opacity:1}.wave-tip.far{bottom:calc(100% + 18px)}.wave-tip svg{width:12px;height:12px;fill:currentColor}
.ln-time{font-variant-numeric:tabular-nums}
.ln-said{margin:0;font:400 13px/1.4 Inter,"PingFang SC",sans-serif;color:var(--berry)}.ln-said:empty{display:none}
/* with Reduce Motion the bars still follow the voice (the listener starts it, one click stops it); nothing else moves */
@media(prefers-reduced-motion:reduce){.wave-tip,.bl-shot .play,.bl .bl-title a,.bl .bl-sub a{transition:none}}`;

function listener() {
  if (window.listening) return;
  window.listening = true;
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} } };
  const SAY = { en: { play: 'Play', pause: 'Pause', speed: 'Playback speed', fail: 'The audio could not be played. Please try again.' }, zh: { play: '播放', pause: '暂停', speed: '播放速度', fail: '无法播放音频，请重试。' } };
  const ICON = { play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>', pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>' };
  const audio = document.createElement('audio');
  audio.id = 'ln-audio'; audio.preload = 'none'; document.body.append(audio);
  const RATES = [1, 1.25, 1.5, 1.75, 2];
  const chosen = () => RATES.includes(Number(store.get('audio:speed'))) ? Number(store.get('audio:speed')) : 1;
  let rate = chosen();
  let now = null, resume = 0, saved = 0, drag = null, dragged = false, started = false;
  const tracks = new WeakMap(), loud = {};
  const data = el => tracks.get(el) || tracks.set(el, JSON.parse(el.dataset.track)).get(el);
  const waves = () => document.querySelectorAll('.wave[data-track]');
  const clock = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
  const length = () => Number.isFinite(audio.duration) && audio.duration ? audio.duration : now.duration;
  const at = () => resume || audio.currentTime || 0;
  const stored = tr => Math.max(0, Math.min(Number(store.get('audio:' + tr.key)) || 0, tr.duration - 5));
  const playing = () => !!now && !audio.paused && !audio.ended;
  const mine = tr => !!now && now.key === tr.key;

  /* Bars 2 px wide and 2 px apart at every width, on whole device pixels: the width decides how many there are.
     Each takes one of the stored points (picked, not averaged). w.lift holds the rise around the playhead. */
  function draw(w) {
    const c = w.firstElementChild, ratio = devicePixelRatio || 1, W = Math.round(c.clientWidth * ratio), H = Math.round(c.clientHeight * ratio);
    if (!W || !H) return;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const bar = Math.max(1, Math.round(2 * ratio)), pitch = bar * 2, n = Math.max(1, Math.floor((W + bar) / pitch));
    w.points ??= w.dataset.peaks.split(',').map(Number);
    if (w.n !== n) { w.n = n; w.calm = Array.from({ length: n }, (_, i) => w.points[Math.floor((i + .5) * w.points.length / n)] / 100); w.lift = new Float32Array(n); }
    const g = c.getContext('2d'), played = Math.round((w.part || 0) * n), low = Math.round(3 * ratio), r = bar / 2;
    const done = w.part > 0 ? Math.max(1, played) : 0, rest = w.over ? '#b4aea5' : '#cbc7c0';
    w.berry ||= getComputedStyle(w).getPropertyValue('--berry').trim() || '#bd005c';
    g.clearRect(0, 0, W, H);
    for (const [from, to, colour] of [[0, done, w.berry], [done, n, rest]]) {
      g.fillStyle = colour; g.beginPath();
      for (let i = from; i < to; i++) {
        const calm = Math.max(low, w.calm[i] * H * .88), h = Math.max(low, Math.round(calm + w.lift[i] * (H - calm))), x = i * pitch, y = Math.round((H - h) / 2);
        g.moveTo(x, y + r); g.arc(x + r, y + r, r, Math.PI, 0); g.lineTo(x + bar, y + h - r); g.arc(x + r, y + h - r, r, 0, Math.PI); g.closePath();
      }
      g.fill();
    }
  }
  /* a new width (resize, rotation, a phone unfolding) means a new number of bars */
  const widths = new ResizeObserver(all => all.forEach(e => draw(e.target.parentElement)));
  waves().forEach(w => widths.observe(w.firstElementChild));
  addEventListener('resize', () => waves().forEach(draw));

  /* colour, times and the slider's words; the rise belongs to frame() */
  function paint() {
    waves().forEach(w => {
      const tr = data(w), all = mine(tr) ? length() : tr.duration;
      const t = drag && drag.w === w && drag.moved ? drag.t : mine(tr) ? at() : stored(tr);
      const total = clock(mine(tr) && audio.duration ? all : all - .5);
      w.part = t > 0 ? Math.min(1, t / all) : 0; draw(w);
      w.setAttribute('aria-valuemax', Math.floor(all)); w.setAttribute('aria-valuenow', Math.floor(t));
      w.setAttribute('aria-valuetext', `${clock(t)} / ${total}`);
      const block = w.closest('[data-listen]'); if (!block) return;
      const time = block.querySelector('.ln-time');
      if (time) { const out = time.firstElementChild || time; time.dataset.length ??= out.textContent; const text = t > 0 || (mine(tr) && playing()) ? clock(t) : time.dataset.length; if (out.textContent !== text) out.textContent = text; }
    });
    document.dispatchEvent(new CustomEvent('listen', { detail: now && { key: now.key, zh: now.zh, t: at(), all: length(), playing: playing(), started } }));
  }
  function state() {
    document.querySelectorAll('.play[data-track]').forEach(b => {
      const tr = data(b), on = playing() && mine(tr);
      b.classList.toggle('on', on); b.setAttribute('aria-label', on ? `${SAY[tr.zh ? 'zh' : 'en'].pause}: ${tr.title}` : b.dataset.name);
    });
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = playing() ? 'playing' : 'paused';
  }
  const save = () => { if (now && at() > 0) store.set('audio:' + now.key, audio.ended || at() > length() - 5 ? null : String(Math.floor(at()))); };
  const position = () => { try { navigator.mediaSession.setPositionState({ duration: length(), playbackRate: audio.playbackRate || 1, position: Math.min(at(), length()) }); } catch {} };
  const say = text => waves().forEach(w => { const el = w.closest('[data-listen]')?.querySelector('.ln-said'); if (el && (!text || mine(data(w)))) el.textContent = text; });

  function load(tr) {
    if (mine(tr)) return;
    save(); const was = !audio.paused; now = tr; resume = stored(tr); saved = resume; if (was) audio.pause();
    audio.src = tr.src; audio.load(); audio.defaultPlaybackRate = audio.playbackRate = rate;
    say(''); state(); paint();
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: tr.title, artist: 'Chenjie Shen', album: 'chenjie.bio',
      artwork: tr.cover ? [['small', 240], ['mid', 600], ['big', 1600]].map(([k, n]) => ({ src: new URL(tr.cover[k], location.href).href, sizes: n + 'x' + n, type: 'image/jpeg' })) : [] });
    const on = (name, fn) => { try { navigator.mediaSession.setActionHandler(name, fn); } catch {} };
    const jump = step => { const t = at(), starts = now.chapters.map(c => c.start); seek((step > 0 ? starts.find(s => s > t + 1) : starts.findLast(s => s < t - 3)) ?? (step > 0 ? t + 30 : 0)); };
    on('play', start); on('pause', () => audio.pause());
    on('seekbackward', d => seek(at() - (d.seekOffset || 15))); on('seekforward', d => seek(at() + (d.seekOffset || 15)));
    on('seekto', d => seek(d.seekTime));
    on('previoustrack', tr.chapters.length ? () => jump(-1) : null); on('nexttrack', tr.chapters.length ? () => jump(1) : null);
  }
  function seek(t) {
    if (!now) return;
    t = Math.min(Math.max(0, t), Math.max(0, length() - 1));
    if (audio.readyState) { audio.currentTime = t; resume = 0; } else resume = t;
    if (t) save(); else store.set('audio:' + now.key, null);
    paint(); position(); wake();
  }
  const start = () => (audio.defaultPlaybackRate = audio.playbackRate = rate = chosen(), audio.play()).catch(e => { if (e.name !== 'AbortError') say(SAY[now.zh ? 'zh' : 'en'].fail); });
  const toggle = tr => { load(tr); audio.paused ? start() : audio.pause(); };
  window.listen = {
    toggle, rate: () => rate, key: () => now?.key || '', going: () => playing(),
    /* a page was loaded into this window: take up its waveforms and play buttons */
    refresh: () => { waves().forEach(w => widths.observe(w.firstElementChild)); say(''); fetchLoud(now || {}); state(); paint(); wake(); }, playing: tr => playing() && mine(tr), at: tr => mine(tr) ? at() : stored(tr), length: tr => mine(tr) ? length() : tr.duration,
    to: (tr, t) => { load(tr); seek(t); },
  };

  /* While it plays, the bars around the position rise a little with the voice: a loudness track (20 values a second,
     made by audio.mjs) read at the audio's own clock. Each bar answers a little differently, as speech does. */
  let raf = 0, stamp = 0, clockNow = 0, alive = 0;
  const fetchLoud = tr => {
    if (!tr?.loud || loud[tr.key] !== undefined || !waves().length) return;
    loud[tr.key] = null;
    fetch(tr.loud).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => { loud[tr.key] = new Uint8Array(b); wake(); }).catch(() => { delete loud[tr.key]; });
  };
  const sample = (track, t) => { const x = Math.min(Math.max(0, t * 20), track.length - 1), i = Math.floor(x), a = track[i], b = track[Math.min(i + 1, track.length - 1)]; return (a + (b - a) * (x - i)) / 255; };
  const wake = () => { if (!raf && now && waves().length) { stamp = performance.now(); clockNow = at(); raf = requestAnimationFrame(frame); } };
  function frame(ts) {
    const dt = Math.min(.1, Math.max(0, (ts - stamp) / 1000)); stamp = ts;
    const running = playing() && !audio.seeking && audio.readyState > 2, heard = at();
    if (running) { clockNow += dt * audio.playbackRate; clockNow += Math.abs(heard - clockNow) > .25 ? heard - clockNow : (heard - clockNow) * .08; } else clockNow = heard;
    const voice = loud[now.key], target = running && voice && !drag?.moved ? 1 : 0;
    alive += (target - alive) * (1 - Math.exp(-dt * (target ? 9 : 6)));
    let moving = 0;
    waves().forEach(w => {
      const own = mine(data(w));
      if ((!own && !w.busy) || !w.calm) return;
      const n = w.n, head = own ? clockNow / length() * n : -99;
      let stir = 0, changed = false;
      for (let i = 0; i < n; i++) {
        const d = Math.abs(i + .5 - head);
        if (d > 16 && !w.lift[i]) continue;
        const odd = (Math.sin((i + 1) * 12.9898) * 43758.5453 % 1 + 1) % 1;
        const e = voice && d <= 16 ? Math.min(1, Math.max(0, sample(voice, clockNow - .01 - odd * .08 - d * .004) - .45) / .52) ** 1.4 : 0;
        const goal = alive * e * Math.exp(-((d / 7) ** 2)) * (.45 + .5 * ((odd * 7) % 1));
        let v = w.lift[i] + (goal - w.lift[i]) * (1 - Math.exp(-dt / (goal > w.lift[i] ? .025 + .025 * odd : .09 + .05 * odd)));
        if (v < .004 && goal < .004) v = 0;
        if (v !== w.lift[i]) { w.lift[i] = v; changed = true; }
        stir = Math.max(stir, v);
      }
      if (changed) draw(w);
      w.busy = stir > 0; moving = Math.max(moving, stir);
    });
    if (running) paintBars();
    if (playing() || alive > .01 || moving > .004) raf = requestAnimationFrame(frame);
    else { raf = 0; waves().forEach(w => { if (w.lift) { w.lift.fill(0); w.busy = false; draw(w); } }); }
  }
  /* between two timeupdates the colour also follows the clock */
  let lastPlayed = -1;
  function paintBars() {
    const w = [...waves()].find(x => mine(data(x))); if (!w || drag?.moved) return;
    const played = Math.max(1, Math.round(clockNow / length() * (w.n || 1)));
    if (played !== lastPlayed) { lastPlayed = played; paint(); }
  }

  /* ---- click or tap: play or pause; press and drag: move; keys: space, arrows ---- */
  const share = (w, x) => { const r = w.getBoundingClientRect(); return Math.min(1, Math.max(0, (x - r.left) / r.width)); };
  const tip = (w, x, html, far) => {
    const el = w.parentElement.querySelector('.wave-tip'); if (!el) return;
    if (html === null) return el.classList.remove('show');
    if (el.dataset.html !== html) { el.dataset.html = html; el.innerHTML = html; }
    const width = w.getBoundingClientRect().width;
    el.style.left = Math.min(width - 20, Math.max(20, share(w, x) * width)) + 'px';
    el.classList.toggle('far', far); el.classList.add('show');
  };
  const hoverIcon = tr => ICON[playing() && mine(tr) ? 'pause' : 'play'];
  const waveOf = e => e.target.closest?.('.wave[data-track]');
  document.addEventListener('pointerdown', e => {
    const w = waveOf(e); if (!w || e.button || !e.isPrimary) return;
    dragged = false; drag = { w, id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, t: 0 };
  });
  document.addEventListener('pointermove', e => {
    if (drag && e.pointerId === drag.id) {
      const tr = data(drag.w), dx = Math.abs(e.clientX - drag.x);
      if (!drag.moved) {
        if (dx <= 6 || (e.pointerType !== 'mouse' && dx < Math.abs(e.clientY - drag.y))) return;
        drag.moved = dragged = true; drag.w.setPointerCapture(e.pointerId); drag.w.classList.add('dragging');
        load(tr); wake();
      }
      drag.t = share(drag.w, e.clientX) * length();
      tip(drag.w, e.clientX, clock(drag.t), e.pointerType !== 'mouse'); paint();
      return;
    }
    const w = waveOf(e);
    if (w && e.pointerType === 'mouse') { if (!w.over) { w.over = true; draw(w); } tip(w, e.clientX, hoverIcon(data(w)), false); }
  });
  const drop = (e, keep) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null; d.w.classList.remove('dragging'); tip(d.w, 0, null);
    if (!d.moved) return;
    if (keep) seek(d.t); else paint();
    wake();
  };
  document.addEventListener('pointerup', e => drop(e, true));
  document.addEventListener('pointercancel', e => drop(e, false));
  document.addEventListener('pointerout', e => { const w = waveOf(e); if (!w || w.contains(e.relatedTarget)) return; w.over = false; draw(w); if (!drag) tip(w, 0, null); });
  document.addEventListener('click', e => {
    const b = e.target.closest?.('.play[data-track]'), w = waveOf(e);
    if (b) return toggle(data(b));
    if (!w) return;
    if (dragged) { dragged = false; return; }
    toggle(data(w));
    if (e.pointerType === 'mouse') tip(w, e.clientX, ICON[audio.paused ? 'play' : 'pause'], false);
  });
  document.addEventListener('click', e => {
    const s = e.target.closest?.('[data-speed]'); if (!s) return;
    rate = RATES[(RATES.indexOf(rate) + 1) % RATES.length]; store.set('audio:speed', String(rate));
    audio.defaultPlaybackRate = audio.playbackRate = rate; paint(); position();
  });
  document.addEventListener('keydown', e => {
    const w = waveOf(e); if (!w || e.altKey || e.ctrlKey || e.metaKey) return;
    const step = { ArrowLeft: -15, ArrowDown: -15, ArrowRight: 15, ArrowUp: 15, PageDown: -60, PageUp: 60, Home: -1e9, End: 1e9 }[e.key];
    if (step === undefined && e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault(); e.stopPropagation();
    if (step === undefined) { if (!e.repeat) toggle(data(w)); } else { load(data(w)); seek(at() + step); }
  }, true);

  audio.addEventListener('loadedmetadata', () => { if (resume) { audio.currentTime = resume; resume = 0; } paint(); position(); });
  audio.addEventListener('timeupdate', () => { if (!now) return; paint(); if (Math.abs(at() - saved) >= 5) { saved = at(); save(); } });
  audio.addEventListener('play', () => { started = true; say(''); fetchLoud(now); state(); paint(); wake();
    const row = [...document.querySelectorAll('.bl-row')].find(r => { const b = r.querySelector('.play[data-track]'); return b && mine(data(b)); });
    if (row) document.title = `${row.querySelector('.share').dataset.title} · Chenjie Shen`; });
  audio.addEventListener('playing', () => { position(); wake(); });
  audio.addEventListener('pause', () => { save(); state(); paint(); wake(); });
  audio.addEventListener('seeked', () => { paint(); position(); });
  audio.addEventListener('ended', () => { store.set('audio:' + now.key, null); started = false; audio.currentTime = 0; state(); paint(); wake(); });
  audio.addEventListener('error', () => { say(SAY[now.zh ? 'zh' : 'en'].fail); state(); });
  addEventListener('pagehide', save);
  /* coming back to the page: another page of this post may have moved on */
  addEventListener('pageshow', e => { if (!e.persisted) return; if (now && audio.paused) { const t = stored(now); if (audio.readyState) audio.currentTime = t; else resume = t; } paint(); });
  paint();
}
/* While something plays, going between /blog and its articles does not leave the page: the other page is fetched and
   put in this window around the same <audio>, with its address, title and Back. A reload would stop the sound, and
   phones do not let it start again without a tap. Anything unexpected falls back to an ordinary load. */
function stay() {
  if (window.staying) return;
  window.staying = true;
  const root = document.documentElement, ours = u => u.origin === location.origin && /^\/(blog(\/[a-z0-9-]+)?|credits)$/.test(u.pathname);
  const HEAD = 'style,meta[property],meta[name]:not([name=viewport]),link[rel=canonical],link[rel=alternate]';
  let shown = location.pathname + location.search, latest = 0;
  const keep = y => { try { history.replaceState({ ...history.state, stay: true, y }, ''); } catch {} };
  async function visit(url, push) {
    const me = ++latest, away = () => push ? location.assign(url) : location.reload();
    try {
      const r = await fetch(url, { headers: { Accept: 'text/html' } });
      if (!r.ok) throw new Error(r.status);
      const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
      if (me !== latest) return;
      const to = new URL(r.url); to.hash = url.hash;
      const strip = doc.querySelector('.ln-mini');
      /* only the list, the credits, and an article whose player is for what is playing */
      if (!ours(to) || !/^\/(blog|credits)$/.test(to.pathname) && (!strip || JSON.parse(strip.dataset.track).key !== window.listen.key())) return away();
      const y = push ? 0 : history.state?.y || 0;
      if (push) { keep(scrollY); history.pushState({ stay: true }, '', to); }
      history.scrollRestoration = 'manual';
      shown = to.pathname + to.search;
      document.dispatchEvent(new CustomEvent('page:leave'));
      /* scripts are held back until everything is in place */
      const scripts = [...doc.querySelectorAll('script')].filter(s => !s.type || s.type === 'text/javascript');
      scripts.forEach(s => { s.type = 'text/held'; });
      root.lang = doc.documentElement.lang;
      root.className = root.classList.contains('wx') ? 'wx' : ''; root.removeAttribute('style');
      document.head.querySelectorAll(HEAD).forEach(e => e.remove());
      document.head.append(...[...doc.head.querySelectorAll(HEAD)].map(e => document.importNode(e, true)));
      const sound = document.getElementById('ln-audio');
      [...document.body.childNodes].forEach(n => { if (n !== sound) n.remove(); });
      [...doc.body.childNodes].forEach(n => document.body.insertBefore(document.importNode(n, true), sound));
      document.title = doc.title;
      scrollTo({ top: 0, behavior: 'instant' });
      for (const held of document.body.querySelectorAll('script[type="text/held"]')) {
        const s = document.createElement('script'); s.textContent = held.textContent; held.replaceWith(s);
      }
      /* the bar's own script (in the head of a loaded page) for the new bar */
      const bar = document.createElement('script'); bar.src = '/nav.js'; document.body.append(bar);
      window.listen.refresh();
      if (y) scrollTo({ top: y, behavior: 'instant' });
    } catch (err) { console.error(err); if (me === latest) away(); }
  }
  addEventListener('click', e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !window.listen.going()) return;
    const a = e.target.closest?.('a[href]');
    if (!a || a.target && a.target !== '_self' || a.hasAttribute('download')) return;
    const u = new URL(a.href);
    if (!ours(u) || u.hash && u.pathname + u.search === shown) return;
    /* the other language has its own page and player: loaded as usual */
    const lang = u.searchParams.get('lang');
    if (lang && !window.listen.key().endsWith('-' + lang)) return;
    e.preventDefault();
    visit(u, true);
  });
  /* Back and Forward between pages that share this window */
  addEventListener('popstate', () => {
    if (location.pathname + location.search === shown) return;
    if (window.listen.going()) visit(new URL(location.href), false); else location.reload();
  });
}
export const listenAssets = () => `<style>${WAVE_CSS}</style>\n<script>(${listener})();(${stay})();</script>`;

/* ---------- articles: a small strip in the page's bottom line, which opens into a card ---------- */
const MINI_CSS = `.ln-mini,.ln-card{font:400 13px/1.2 Inter,"PingFang SC","Microsoft YaHei",sans-serif;color:var(--ink);font-variant-numeric:tabular-nums;letter-spacing:0;text-transform:none}
.ln-mini{display:flex;align-items:center;flex:none;height:34px;margin-left:auto;border:1px solid var(--line);border-radius:8px;background:var(--cream);color:var(--mute)}
.ln-mini[hidden],.ln-card[hidden]{display:none}
.ln-mini button,.ln-card button{display:grid;place-items:center;margin:0;padding:0;border:0;border-radius:999px;background:none;color:var(--berry);font:inherit;letter-spacing:0;text-transform:none;cursor:pointer}
.ln-mini button{width:40px;height:44px}.ln-mini span{min-width:40px;text-align:center;white-space:nowrap}.ln-mini .ln-more{color:var(--mute)}
.ln-mini svg,.ln-card svg{width:16px;height:16px;fill:currentColor}.ln-mini svg.line,.ln-card svg.line{fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
.ln-mini button:focus-visible,.ln-card :focus-visible{outline:2px solid var(--orange);outline-offset:1px}
.ln-go .i-pause,.ln-go.on .i-play{display:none}.ln-go.on .i-pause{display:block}
/* without the page-by-page view there is no bottom line to sit in */
.ln-mini.loose{position:fixed;right:16px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:20}
html.bk .bkfoot .ln-mini{margin-right:8px}
/* opened, it stays on the bottom line and runs leftwards, so it never covers the text */
.ln-card{position:fixed;z-index:30;box-sizing:border-box;display:flex;align-items:center;gap:4px;height:42px;width:min(600px,calc(100vw - 24px));padding:0 6px;background:var(--cream);border:1px solid var(--line);border-radius:8px;box-shadow:0 2px 10px rgba(20,20,20,.07)}
.ln-head,.ln-ctl,.ln-times{display:contents}.ln-head img,.ln-head b,.ln-ctl>span{display:none}
.ln-card button{flex:none;width:34px;height:34px}.ln-card .ln-less{order:8;color:var(--mute)}
.ln-back{order:1}.ln-ctl .ln-go{order:2;width:32px;height:32px;background:var(--berry);color:#fff}.ln-fwd{order:3}
.ln-times span{order:4;flex:none;color:var(--mute);font-size:12px;white-space:nowrap}.ln-times span:first-child{margin-left:4px;min-width:30px;text-align:right}.ln-times span+span{order:6}
.ln-card input{order:5;flex:1;min-width:0;height:32px;margin:0 4px;padding:0;accent-color:var(--berry);background:transparent;border:0;cursor:pointer}
.ln-ctl [data-speed]{order:7;color:var(--mute);font-size:12px}
@media(max-width:519px){.ln-card{gap:0}.ln-times span+span{display:none}.ln-card button{width:32px}}
.ln-ctl svg{width:20px;height:20px}.ln-ctl text{fill:currentColor;stroke:none;font:600 7.5px Inter,sans-serif}`;
const SKIP = (path, n) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" class="line"><path d="${path}"/><text x="12" y="15.5" text-anchor="middle">${n}</text></svg>`;
const WORDS = {
  en: { player: 'Audio player', back: 'Back 15 seconds', fwd: 'Forward 15 seconds', seek: 'Position', speed: 'Playback speed', more: 'Open player', less: 'Minimize player' },
  zh: { player: '音频播放器', back: '后退 15 秒', fwd: '前进 15 秒', seek: '播放进度', speed: '播放速度', more: '展开播放器', less: '收起播放器' },
};
function miniPlayer(p) {
  const T = WORDS[p.lang], t = TEXT[p.lang], go = `<button type="button" class="ln-go" aria-label="${t.play}">${PLAY}${PAUSE}</button>`;
  return `<div class="ln-mini" lang="${p.lang === 'zh' ? 'zh-CN' : 'en'}" data-track="${esc(JSON.stringify(track(p)))}" data-length="${t.min(minutes(p.audio.duration))}">${go}<span>${t.min(minutes(p.audio.duration))}</span><button type="button" class="ln-more" aria-expanded="false" aria-label="${T.more}" title="${T.more}">${svg('M6 15l6-6 6 6', ' class="line"')}</button></div>
<section class="ln-card player" lang="${p.lang === 'zh' ? 'zh-CN' : 'en'}" aria-label="${T.player}" hidden>
<div class="ln-head"><img src="${p.cover ? p.cover.small : ''}" alt=""><b>${esc(p.main)}</b><button type="button" class="ln-less" aria-label="${T.less}" title="${T.less}">${svg('M9 6l6 6-6 6', ' class="line"')}</button></div>
<input type="range" min="0" max="${p.audio.duration}" step="1" value="0" aria-label="${T.seek}">
<div class="ln-times"><span></span><span></span></div>
<div class="ln-ctl"><button type="button" data-speed aria-label="${T.speed}">1×</button><button type="button" class="ln-back" aria-label="${T.back}">${SKIP('M4.5 9a8.5 8.5 0 1 1-.9 5M4.5 4v5h5', 15)}</button>${go}<button type="button" class="ln-fwd" aria-label="${T.fwd}">${SKIP('M19.5 9a8.5 8.5 0 1 0 .9 5M19.5 4v5h-5', 15)}</button><span></span></div></section>`;
}
function mini() {
  const strip = document.querySelector('.ln-mini'), card = document.querySelector('.ln-card'), listen = window.listen;
  if (!strip || !card || !listen) return;
  const tr = JSON.parse(strip.dataset.track), $ = s => card.querySelector(s), range = $('input'), [now, all] = card.querySelectorAll('.ln-times span'), more = strip.querySelector('.ln-more');
  const zh = tr.zh, clock = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
  let dragging = false;
  const life = new AbortController(), signal = life.signal, watchers = [];
  document.addEventListener('page:leave', () => { life.abort(); watchers.forEach(w => w.disconnect()); }, { signal });
  document.body.append(strip, card);
  function paint() {
    const t = dragging ? Number(range.value) : listen.at(tr), length = listen.length(tr), on = listen.playing(tr);
    const short = t > 0 || on ? clock(t) : strip.dataset.length, out = strip.querySelector('span');
    if (out.textContent !== short) out.textContent = short;
    range.max = Math.floor(length); if (!dragging) range.value = Math.floor(t);
    range.setAttribute('aria-valuetext', `${clock(t)} / ${clock(length - .5)}`);
    now.textContent = clock(t); all.textContent = clock(length - .5); $('[data-speed]').textContent = listen.rate() + '×';
    [strip, card].forEach(box => { const b = box.querySelector('.ln-go'); b.classList.toggle('on', on); b.setAttribute('aria-label', on ? (zh ? '暂停' : 'Pause') : (zh ? '播放' : 'Play')); });
  }
  /* the strip takes its own place in the page's bottom line, before the arrows */
  function place() {
    const foot = document.documentElement.classList.contains('bk') && document.querySelector('.bkfoot');
    strip.classList.toggle('loose', !foot);
    if (foot) { if (strip.parentNode !== foot) foot.insertBefore(strip, foot.querySelector('.bknav')); }
    else if (strip.parentNode !== document.body) document.body.append(strip);
  }
  const open = yes => {
    card.hidden = !yes; more.setAttribute('aria-expanded', String(yes));
    if (!yes) return;
    const r = strip.getBoundingClientRect(), w = document.documentElement.clientWidth;
    /* over the strip, its right edge where the strip's is */
    /* where that would leave no room for the position bar (a phone), it takes the whole bottom line */
    const right = r.right - 12 < 420 ? 12 : Math.max(12, w - r.right);
    card.style.right = right + 'px';
    card.style.width = Math.min(600, w - right - 12) + 'px';
    card.style.bottom = Math.max(4, innerHeight - r.bottom - (card.offsetHeight - r.height) / 2) + 'px';
  };
  const close = (back = false) => { if (card.hidden) return; const inside = card.contains(document.activeElement); open(false); if (back || inside) more.focus({ preventScroll: true }); };
  more.addEventListener('click', () => { open(card.hidden); if (!card.hidden) $('.ln-go').focus({ preventScroll: true }); });
  $('.ln-less').addEventListener('click', () => close(true));
  [strip, card].forEach(box => box.querySelector('.ln-go').addEventListener('click', () => listen.toggle(tr)));
  $('.ln-back').addEventListener('click', () => listen.to(tr, listen.at(tr) - 15));
  $('.ln-fwd').addEventListener('click', () => listen.to(tr, listen.at(tr) + 15));
  range.addEventListener('input', () => { dragging = true; paint(); });
  range.addEventListener('change', () => { dragging = false; listen.to(tr, Number(range.value)); });
  document.addEventListener('pointerdown', e => { if (!card.contains(e.target) && !strip.contains(e.target)) close(); }, { capture: true, signal });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !card.hidden) { e.stopPropagation(); close(true); } }, { capture: true, signal });
  addEventListener('resize', () => close(), { signal });
  addEventListener('hashchange', () => close(), { signal });
  document.addEventListener('listen', paint, { signal });
  /* the page-by-page view is built after this runs; a page turn closes the card */
  let page = null;
  const watch = () => { place(); const count = document.querySelector('.bkcount'), n = count?.textContent ?? null; if (n !== page) { if (page !== null && count?.dataset.by !== 'voice') close(); page = n; } };
  watchers.push(new MutationObserver(watch), new MutationObserver(watch));
  watchers[0].observe(document.body, { childList: true, subtree: true, characterData: true });
  watchers[1].observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  watch(); paint();
}
export const playerAssets = () => `${listenAssets()}<style>${MINI_CSS}</style>\n<script>(${mini})();</script>`;

/* ---------- the audio file and the feeds ---------- */
/* The credit a recording's music is licensed on ("music" in audio/index.json): one small line at the end of the article,
   and the same in the episode's description. "" for a recording without it. */
/* On the page it is one short line that leads to /credits, where the full notice the licence asks for is (CC BY 4.0,
   3(a)(2), allows that). The feed's description carries it in full, since podcast apps do not show the page. */
export const musicCredit = (a, id) => a?.music ? `<p class="credit"><a href="/credits?post=${id}">Music: “${esc(a.music.title.replace(/\s*\(feat\.[^)]*\)/, ''))}”, ${esc(a.music.by)}</a></p>` : '';
export const creditNotice = m => `<p>“${esc(m.title)}” by ${esc(m.by)} (<a href="${esc(m.url)}">source</a>), licensed under <a href="${esc(m.licenceUrl)}">${esc(m.licence)}</a>. The music was edited: shortened and mixed with narration.</p>${m.also ? `\n<p>${esc(m.also)}.</p>` : ''}`;
const musicNote = a => a.music ? `\n\nMusic: "${a.music.title}" by ${a.music.by}, ${a.music.licence}, edited. ${a.music.url} ${a.music.licenceUrl}${a.music.also ? ` ${a.music.also}.` : ''}` : '';
const live = async (read, id, today) => {
  const stored = await read(`entries/${id}.json`), e = stored && JSON.parse(stored);
  return e && e.kind === 'post' && !e.draft && e.date <= today ? e : null;
};
/* the audio is a file of the site (content/audio), named after its contents, so it can be cached for good */
export async function audio(req, res, read, today) {
  const id = String(req.query.id || ''), lang = String(req.query.lang || '');
  const a = /^[a-z0-9-]{1,40}$/.test(id) && /^(en|zh)$/.test(lang) && (await audioIndex(read))[`${id}-${lang}`];
  if (!a || !await live(read, id, today)) return res.status(404).end();
  /* the loudness track the waveform moves by; its address changes with the recording */
  if (req.query.loud) {
    const data = a.loud && await read(a.loud);
    if (!data) return res.status(404).end();
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.status(200).send(data);
  }
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.setHeader('Location', '/content/' + a.file);
  return res.status(302).end();
}

const SHOW = {
  en: { title: 'Chenjie Shen: Essays', about: 'Essays by Chenjie Shen, read aloud.', code: 'en-us' },
  zh: { title: 'Chenjie Shen：文章', about: 'Chenjie Shen 的文章朗读版。', code: 'zh-cn' },
};
/* EP01, EP02…: the number a post got when it was first published (content/episodes.json, kept by publish.mjs) */
export const epLabel = n => n ? `EP${String(n).padStart(2, '0')}` : '';
const episodes = async read => JSON.parse(await read('episodes.json') || '{}');
export async function podcast(req, res, read, today, summary) {
  const lang = String(req.query.lang || ''), show = Object.hasOwn(SHOW, lang) && SHOW[lang];
  if (!show) return res.status(404).end();
  const index = await audioIndex(read);
  const ids = Object.keys(index).filter(k => k.endsWith('-' + lang)).map(k => k.slice(0, -3));
  const items = (await Promise.all(ids.map(async id => {
    const e = await live(read, id, today), v = e && (lang === 'zh' && e.zh ? e.zh : e);
    return e && { id, n: (await episodes(read))[id], date: e.date, v, a: index[`${id}-${lang}`], art: cover(id, lang) };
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
${tag('title', i.n ? `${epLabel(i.n)} · ${i.v.title}` : i.v.title)}${i.n ? `\n<itunes:episode>${i.n}</itunes:episode>` : ''}
${tag('link', `${SITE}/blog/${i.id}?lang=${lang}`)}
${tag('description', (i.v.sub || summary(i.v.html)) + musicNote(i.a))}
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
