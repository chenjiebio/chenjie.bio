/* Post covers, the card with share and play, the audio player and the podcast feeds.
   Covers are files (gallery/covers/, made by cover.mjs). Audio lives in the private Blob store (put there by audio.mjs):
   audio/index.json = { "<post-id>-<en|zh>": { file, bytes, duration, chapters: [{ start, title }], peaks, loud, added } }.
   With no audio attached, no page gets a play button, a waveform or a player, and the feeds answer 404. */
import { get, issueSignedToken, presignUrl } from '@vercel/blob';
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
  /* the 3:2 picture for /blog; a cover made without one shows its square, cropped by the page */
  const wide = existsSync(path + '-wide.jpg');
  return { small: at('-240'), mid: at('-600'), big: at(''), wide: at(wide ? '-wide' : ''), wideSmall: at(wide ? '-wide-900' : '-600'),
    wideFull: existsSync(path + '-wide-2600.jpg') ? at('-wide-2600') : '', alt };
}
export async function audioIndex(read) {
  try { return JSON.parse(await read('audio/index.json') || '{}'); }
  catch (err) { console.error(err); return {}; }
}

const svg = (d, cls = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"${cls}><path d="${d}"/></svg>`;
const PLAY = svg('M8 5.5v13l11-6.500z', ' class="i-play"'), PAUSE = svg('M7 5h3.500v14H7zM13.500 5H17v14h-3.500z', ' class="i-pause"');
const line = d => svg(d, ' class="line"');
const SHARE = line('M12 15V3.500M8 7l4-4 4 4M8 10.500H6v10h12v-10h-2');
const GLOBE = line('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M3 12h18M12 3c3 3 3.500 6 3.500 9s-.5 6-3.500 9c-3-3-3.500-6-3.500-9s.5-6 3.500-9');
const TICK = line('M5 12.500 10 17.500 19 7');
const TEXT = {
  en: { share: 'Share', language: 'Language', play: 'Play', listen: 'Listen', min: n => `${n} min`, seek: 'Position in the audio' },
  zh: { share: '分享', language: '语言', play: '播放', listen: '收听', min: n => `${n} 分钟`, seek: '播放进度' },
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
export const shareMenu = (p, box) => menu('sharemenu', `${TEXT[p.lang].share}: ${p.title}`, TEXT[p.lang].share, SHARE, box);
/* links = [{ code, name, href, current }], one per language the page exists in */
export const langMenu = (lang, links) => menu('langmenu end', TEXT[lang].language, TEXT[lang].language, GLOBE,
  `<ul>${links.map(l => `<li><a href="${esc(l.href)}" lang="${l.code}" hreflang="${l.code}"${l.current ? ' aria-current="page"' : ''}><span>${l.name}</span>${l.current ? TICK : ''}</a></li>`).join('')}</ul>`);
/* /blog. p = { id, lang, href, year, date, main, rest, excerpt, cover, audio }; box(p) = the share links */
const listenWords = p => `${TEXT[p.lang].listen}${p.lang === 'zh' ? '，' : ', '}${TEXT[p.lang].min(minutes(p.audio.duration))}`;
const picture = (p, sizes) => `<a class="bl-pic" href="${p.href}" tabindex="-1"><img src="${p.cover.wide}" srcset="${p.cover.wideSmall} 900w, ${p.cover.wide} 1800w${p.cover.wideFull ? `, ${p.cover.wideFull} 2600w` : ''}" sizes="${sizes}" width="1800" height="1200" alt="${esc(p.cover.alt)}"></a>`;
/* the loudness of the recording as bars (measured by audio.mjs when it was attached); it is the player */
function waveform(p) {
  const T = TEXT[p.lang], peaks = p.audio.peaks?.length ? p.audio.peaks : Array(84).fill(30);
  return `<div class="wave-box"><div class="wave" role="slider" tabindex="0" aria-label="${T.seek}: ${esc(p.title)}" aria-valuemin="0" aria-valuemax="${p.audio.duration}" aria-valuenow="0" data-track="${esc(JSON.stringify(track(p)))}">${peaks.map(v => `<i style="height:${Math.round(Number(v) * 68) / 100}%"></i>`).join('')}</div><span class="wave-tip" aria-hidden="true"></span></div>`;
}
const listenBlock = p => `<div class="bl-listen" data-listen><p class="bl-lh"><b>${TEXT[p.lang].listen}</b><button type="button" class="ln-speed" hidden>1×</button><span class="ln-time">${TEXT[p.lang].min(minutes(p.audio.duration))}</span></p>${waveform(p)}<p class="ln-said" role="status"></p></div>`;
const titles = (p, tag) => `<p class="bl-date">${p.date}</p>
<${tag} class="bl-title"><a href="${p.href}">${esc(p.main)}${p.rest ? '<span class="vh">:</span>' : ''}</a></${tag}>
${p.rest ? `<p class="bl-sub">${esc(p.rest)}</p>` : ''}
<p class="bl-x"><a href="${p.href}" tabindex="-1">${esc(p.excerpt)}</a></p>`;
const attr = p => `lang="${p.lang === 'zh' ? 'zh-CN' : 'en'}"`;
const feature = (p, box, language) => `<article class="bl-feature${p.cover ? '' : ' nopic'}" ${attr(p)}>
${p.cover ? `<div class="bl-shot">${picture(p, '(max-width:960px) 100vw, max(62vw, calc(150vh - 320px))')}${playButton(p)}</div>` : ''}
<div class="bl-words">${titles(p, 'h3')}
<div class="bl-foot">${p.audio ? `${p.cover ? '' : playButton(p)}${listenBlock(p)}` : ''}
<div class="bl-line"><span class="bl-tools">${language}${shareMenu(p, box)}</span></div></div></div></article>`;
const row = (p, box) => `<article class="bl-row${p.cover ? '' : ' nopic'}" ${attr(p)}>
${p.cover ? `<div class="bl-shot">${picture(p, '(max-width:600px) 112px, 220px')}${playButton(p)}</div>` : ''}
<div class="bl-words">${titles(p, 'h4')}
<div class="bl-line">${p.cover ? '' : playButton(p)}${p.audio ? `<span class="bl-len" aria-hidden="true">${listenWords(p)}</span>` : ''}<span class="bl-tools">${shareMenu(p, box)}</span></div></div></article>`;
/* the newest post large, the others below it in small rows under their year */
export function blogList([first, ...rest], box, language) {
  const years = [...new Set(rest.map(p => p.year))];
  return `<div class="bl">${feature(first, box(first), language)}${years.map(y => `<section class="bl-older"><p class="bl-year">${y}</p>${rest.filter(p => p.year === y).map(p => row(p, box(p))).join('')}</section>`).join('')}</div>`;
}

/* the one line of actions under an article's standfirst: play (only with audio) and share */
export const actions = (p, box) => {
  const T = TEXT[p.lang], length = p.audio && T.min(minutes(p.audio.duration));
  return `<div class="actions">${p.audio ? `<div class="listenact">${playButton(p)}<span aria-hidden="true"><b>${T.listen}</b><span>${length}</span></span></div>` : ''}${shareMenu(p, box)}</div>`;
};

const CSS = `.play{display:grid;place-items:center;flex:none;width:64px;height:64px;margin:0;padding:0;border:0;border-radius:50%;background:var(--berry);color:#fff;cursor:pointer;transition:background .2s}
.play svg{width:26px;height:26px;fill:currentColor}.play .i-pause,.play.on .i-play{display:none}.play.on .i-pause{display:block}
.pop{position:relative}.pop summary.act{display:inline-flex;align-items:center;gap:8px;min-height:44px;margin:0;font:400 14px/1 Inter,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;letter-spacing:0;text-transform:none;color:var(--mute);cursor:pointer;list-style:none;white-space:nowrap}
.pop summary::-webkit-details-marker{display:none}.pop summary svg,.sharepanel li svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
.pop[open] summary.act{color:var(--berry)}
@media(hover:hover){.pop summary.act:hover{color:var(--berry)}.play:hover{background:#930047}}
.play:focus-visible,.pop summary:focus-visible,.sharepanel a:focus-visible{outline:2px solid var(--berry);outline-offset:3px;border-radius:999px}
.sharepanel{position:absolute;top:calc(100% + 6px);left:0;z-index:4;width:min(300px,calc(100vw - 40px));padding:12px;background:var(--cream);border:1px solid var(--line);border-radius:12px;box-shadow:0 14px 40px rgba(20,20,20,.12);text-align:left}
.pop.end .sharepanel{left:auto;right:0}.langmenu .sharepanel{width:184px;padding:6px}
.sharepanel ul{margin:0;padding:0;list-style:none}.sharepanel li{margin:0;padding:0;border:0}.sharepanel li a{display:flex;justify-content:space-between;align-items:center;min-height:44px;padding:0 12px;border-radius:8px;font:400 14px/1 Inter,"PingFang SC","Microsoft YaHei",sans-serif;color:var(--ink);text-decoration:none}.sharepanel li a[aria-current]{color:var(--berry)}
@media(hover:hover){.sharepanel li a:hover{background:#efede8}}
.sharepanel .share.menu{margin:0;padding:0;border:0}.sharepanel .share.menu .cap{margin:0 0 6px;font:500 .72rem/1.4 Inter,"PingFang SC",sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--mute)}
.sharepanel .share.menu .icons{display:grid;grid-template-columns:1fr 1fr;gap:2px}
.sharepanel .share.menu .icons a,.sharepanel .share.menu .icons button{display:flex;justify-content:flex-start;align-items:center;gap:10px;width:auto;height:44px;padding:0 8px;border-radius:8px;box-shadow:none;font:400 .86rem/1.2 Inter,"PingFang SC","Microsoft YaHei",sans-serif;text-align:left;text-transform:none;letter-spacing:0;color:var(--ink);transform:none}
.sharepanel .share.menu .icons [hidden]{display:none}.sharepanel .share.menu svg{flex:none;width:17px;height:17px;color:var(--berry)}.sharepanel .share.menu svg.line{stroke-width:1.6}
@media(hover:hover){.sharepanel .share.menu .icons a:hover,.sharepanel .share.menu .icons button:hover{background:#efede8;color:var(--ink)}}
.sharepanel .share.menu .said{margin:0;min-height:0;overflow-wrap:anywhere}
.actions{display:flex;align-items:center;gap:40px;margin-top:32px;min-height:44px}.listenact{display:flex;align-items:center;gap:18px;font:400 14px/1.3 Inter,"PingFang SC","Microsoft YaHei",sans-serif;color:var(--ink)}.listenact b{display:block;font-weight:400}.listenact span span{display:block;color:var(--mute)}
/* the head of an article */
.post .arthead{margin:0 0 44px}.post .arttop{display:flex;justify-content:space-between;align-items:center;gap:16px;min-height:44px}.post .arttop .cap{margin:0;font-size:12px;letter-spacing:.14em}
.post .arthead h1{margin:18px 0 0;font:300 clamp(2.5rem,1.3rem + 3.4vw,3.7rem)/1.06 Newsreader,Georgia,serif;letter-spacing:-.018em;color:var(--ink);text-wrap:balance}
.post .arthead h1 .main{display:block}.post .arthead h1 .rest{display:block;margin-top:14px;font:italic 400 clamp(1.35rem,1.1rem + .8vw,1.7rem)/1.3 Newsreader,Georgia,serif;letter-spacing:0;text-wrap:balance}
.post .arthead .vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.post .arthead .dek{margin:28px 0 0;font:300 clamp(1.15rem,1.05rem + .35vw,1.27rem)/1.6 Newsreader,Georgia,"Songti SC","Noto Serif CJK SC",serif;color:var(--mute);text-wrap:pretty}
.post:lang(zh) .arthead h1{font:600 clamp(1.75rem,8.4vw,2.9rem)/1.35 Newsreader,Georgia,"Songti SC","Noto Serif CJK SC","Noto Serif SC",SimSun,serif;letter-spacing:0;line-break:strict}
.post:lang(zh) .arthead h1 .rest{font:400 .66em/1.6 Newsreader,Georgia,"Songti SC","Noto Serif CJK SC","Noto Serif SC",SimSun,serif;margin-top:10px}
.post:lang(zh) .arthead .dek{font-weight:400;line-height:1.85;text-wrap:balance}
@media(max-width:600px){.actions{gap:28px}.post .arthead{margin-bottom:36px}}
/* /blog: the newest post fills the window, picture and text starting and ending on the same lines */
.allpubs:has(.bl){padding-top:36px}.allpubs:has(.bl)>h2{margin:0 0 32px;font-size:clamp(38px,4vw,60px);line-height:1}
.bl{--h:max(420px,min(calc(100svh - 215px),47vw))}.bl article{margin:0}.bl .vh{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.bl-feature{display:grid;grid-template-columns:minmax(0,1.72fr) minmax(0,1fr);grid-template-rows:minmax(var(--h),auto);column-gap:clamp(36px,4vw,76px)}.bl-feature.nopic{grid-template-columns:minmax(0,640px);grid-template-rows:auto}
.bl-shot{position:relative}.bl-pic{display:block;border-radius:4px;overflow:hidden;background:#000}.bl-pic img{display:block;width:100%;height:auto;aspect-ratio:3/2;object-fit:cover;object-position:55% 60%}
.bl-feature .bl-pic{position:absolute;inset:0}.bl-feature .bl-pic img{height:100%;aspect-ratio:auto}
.bl-feature .bl-words{display:flex;flex-direction:column;min-width:0}
.bl-shot .play{position:absolute;left:clamp(20px,2.2vw,40px);bottom:clamp(20px,2.2vw,40px);width:clamp(72px,5.6vw,104px);height:auto;aspect-ratio:1;background:var(--cream);color:var(--berry);box-shadow:0 10px 40px rgba(0,0,0,.4);transition:transform .2s,background .2s}
.bl-shot .play svg{width:52%;height:52%}.bl-shot .play .i-play{margin-left:7%}
@media(hover:hover){.bl-shot .play:hover{background:#fff;transform:scale(1.05)}}
.bl .bl-date{margin:0;font:400 12px/1 Inter,"PingFang SC",sans-serif;letter-spacing:.14em;text-transform:uppercase;color:var(--orange)}
.bl .bl-title{margin:clamp(16px,min(1.5vw,2.6svh),30px) 0 0;font:300 clamp(34px,min(4.15vw,9.2svh),104px)/1.03 Newsreader,Georgia,"Songti SC","Noto Serif CJK SC",serif;letter-spacing:-.022em;color:var(--ink);text-wrap:balance}.bl .bl-title a{color:inherit;text-decoration:underline transparent 1px;text-underline-offset:.14em;transition:color .2s,text-decoration-color .2s}.bl .bl-title a:hover,.bl-words:has(.bl-x a:hover) .bl-title a,.bl-feature:has(.bl-pic:hover) .bl-title a{color:var(--berry);text-decoration-color:currentColor}.bl .bl-x a{color:inherit}
.bl .bl-sub{margin:clamp(10px,min(1vw,1.8svh),20px) 0 0;font:italic 300 clamp(20px,min(1.72vw,3.8svh),43px)/1.25 Newsreader,Georgia,serif;color:var(--ink);text-wrap:balance}
.bl .bl-x{margin:clamp(14px,min(2vw,3.4svh),40px) 0 0;font:300 clamp(17px,min(1.2vw,2.6svh),30px)/1.55 Newsreader,Georgia,"Songti SC","Noto Serif CJK SC",serif;color:#5d5954;text-wrap:pretty;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;overflow:hidden}
.bl [lang=zh-CN] .bl-title,.bl [lang=zh-CN].bl-feature .bl-title{font-weight:400;font-size:clamp(32px,min(3.6vw,8svh),90px);line-height:1.22;letter-spacing:0;line-break:strict}.bl [lang=zh-CN] .bl-sub{font-style:normal;font-weight:400;font-size:clamp(18px,min(1.5vw,3.3svh),36px);line-height:1.5;word-break:keep-all;overflow-wrap:anywhere}.bl [lang=zh-CN] .bl-x{font-weight:400;font-size:clamp(16px,min(1.1vw,2.3svh),27px);line-height:1.85}
.bl-foot{margin-top:auto;padding-top:24px}
.bl .bl-lh{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 14px;margin:0;font:400 13px/1.4 Inter,"PingFang SC",sans-serif;color:var(--mute)}.bl-lh b{margin-right:auto;font:400 clamp(21px,1.35vw,32px)/1.2 Newsreader,Georgia,"Songti SC",serif;color:var(--ink)}
.bl-line{display:flex;flex-wrap:wrap;align-items:center;gap:0 16px;padding-top:4px;border-top:1px solid var(--line)}
.bl-tools{display:flex;gap:30px;margin-left:auto}.bl-feature .bl-tools{margin-left:0}.bl-len{font:400 14px/1.4 Inter,"PingFang SC",sans-serif;color:var(--ink)}
.bl-feature .bl-line{margin-bottom:-14px}
.bl-feature .bl-line .sharepanel{top:auto;bottom:calc(100% + 6px)}
.bl .bl-older{margin:clamp(72px,8vw,120px) 0 0;padding:0;min-height:0;background:none;max-width:880px}.bl .bl-year{margin:0;padding-bottom:12px;border-bottom:1px solid var(--line);font:400 12px/1.4 Inter,sans-serif;letter-spacing:.14em;color:var(--orange)}
.bl-row{display:grid;grid-template-columns:220px minmax(0,1fr);gap:28px;align-items:start;border-bottom:1px solid var(--line)}.bl-row.nopic{grid-template-columns:minmax(0,1fr)}.bl .bl-row{padding:28px 0}
.bl-row .bl-shot .play{left:8px;bottom:8px;width:44px;box-shadow:0 4px 16px rgba(0,0,0,.4)}
.bl .bl-row .bl-title{margin-top:8px;font-size:1.6rem;line-height:1.2}.bl .bl-row .bl-sub{font-size:1.05rem;margin-top:4px}.bl .bl-row .bl-x{margin-top:8px;font-size:16px;-webkit-line-clamp:2}.bl-row .bl-line{margin-top:8px;padding-top:0;border:0}.bl-row .bl-line .play{width:44px;height:44px}.bl-row .bl-line .play svg{width:18px;height:18px}.bl-row .bl-tools{margin-left:0}.bl-row .bl-len+.bl-tools{margin-left:16px}
/* no recording: the excerpt sits down by the actions, and the type is a little larger */
@media(min-width:961px){.bl-feature:not(.nopic):not(:has(.bl-listen)) .bl-x{margin-top:auto;padding-top:28px;font-size:clamp(18px,min(1.45vw,2.9svh),33px)}.bl-feature:not(.nopic):not(:has(.bl-listen)) .bl-foot{margin-top:0}
.bl [lang=zh-CN].bl-feature:not(.nopic):not(:has(.bl-listen)) .bl-title{font-size:clamp(36px,min(4.4vw,10svh),112px)}.bl [lang=zh-CN].bl-feature:not(.nopic):not(:has(.bl-listen)) .bl-sub{font-size:clamp(20px,min(1.75vw,3.8svh),42px)}.bl [lang=zh-CN].bl-feature:not(.nopic):not(:has(.bl-listen)) .bl-x{font-size:clamp(17px,min(1.3vw,2.6svh),31px);line-height:2}}
/* phones and tablets: picture, then text, recording and actions */
@media(max-width:960px),(orientation:portrait) and (max-width:1100px){.bl-feature{grid-template-columns:minmax(0,1fr);grid-template-rows:auto;row-gap:28px}.bl-feature.nopic{max-width:640px}
.bl-feature .bl-pic{position:static}.bl-feature .bl-pic img{height:auto;aspect-ratio:3/2}.bl-foot{margin-top:0;padding-top:28px}.bl-feature .bl-line{margin-bottom:0}.bl-feature .bl-line .sharepanel{top:calc(100% + 6px);bottom:auto}
.bl .bl-title{font-size:clamp(34px,7vw,56px)}.bl .bl-sub{font-size:clamp(20px,3.4vw,28px)}.bl .bl-x{font-size:clamp(17px,2.4vw,21px)}
.bl [lang=zh-CN] .bl-title,.bl [lang=zh-CN].bl-feature .bl-title{font-size:clamp(32px,7vw,52px)}.bl [lang=zh-CN] .bl-sub{font-size:clamp(18px,3vw,26px)}.bl [lang=zh-CN] .bl-x{font-size:clamp(16px,2.2vw,19px)}}
@media(max-width:600px){.bl .bl-row{display:flow-root}.bl-row .bl-shot{float:left;width:112px;margin:4px 16px 8px 0}.bl-row .bl-line{clear:both;padding-top:6px}.bl .bl-row .bl-title{font-size:1.3rem}.bl .bl-row .bl-x{display:none}.bl .bl-row .bl-title,.bl .bl-row .bl-sub{text-wrap:wrap}.bl-shot .play{width:72px}}
`;

/* close an open share menu with Escape or a click elsewhere */
const MENU_JS = `document.addEventListener('click',e=>document.querySelectorAll('.pop[open]').forEach(d=>{if(!d.contains(e.target))d.open=false}));
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;document.querySelectorAll('.pop[open]').forEach(d=>{d.open=false;d.querySelector('summary').focus()})});
document.addEventListener('toggle',e=>{const d=e.target;if(!d.matches?.('.pop')||!d.open)return;const p=d.querySelector('.sharepanel'),w=document.documentElement.clientWidth,fits=d.getBoundingClientRect().left+p.offsetWidth<=w-12;p.style.transform='';p.style.left=fits?'0':'auto';p.style.right=fits?'auto':'0';const r=p.getBoundingClientRect(),x=Math.min(0,w-12-r.right)+Math.max(0,12-r.left);if(x)p.style.transform='translateX('+x+'px)'},true);`;

export const cardAssets = () => `<style>${CSS}</style><script>${MENU_JS}</script>`;

/* ---------- the player, only sent to pages that have something to play ---------- */
const PLAYER_CSS = `.player{position:fixed;left:0;right:0;bottom:0;z-index:20;background:var(--cream);border-top:1px solid var(--line);box-shadow:0 -8px 30px rgba(20,20,20,.12);font:400 .82rem/1.3 Inter,"PingFang SC","Microsoft YaHei",sans-serif;color:var(--ink);padding:10px clamp(12px,3vw,32px) calc(10px + env(safe-area-inset-bottom))}
.player[hidden],.player [hidden]{display:none}
.pl-row{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1.6fr) auto;grid-template-areas:"what ctl seek more";align-items:center;gap:8px 22px;max-width:1280px;margin:0 auto}
.pl-what{grid-area:what;display:flex;align-items:center;gap:12px;min-width:0}.pl-what img{flex:none;width:52px;height:52px;border-radius:4px}.pl-what img[src=""]{display:none}.pl-what>span{min-width:0}.pl-what small{display:block;margin-top:2px;font-size:.74rem;color:var(--mute)}.pl-what small:empty{display:none}.pl-what a{font:400 1rem/1.25 Newsreader,Georgia,"Songti SC",serif;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;color:var(--ink)}
.pl-ctl{grid-area:ctl;display:flex;align-items:center;gap:4px}.pl-seek{grid-area:seek;display:flex;align-items:center;gap:10px;font-variant-numeric:tabular-nums;color:var(--mute);min-width:0}.pl-more{grid-area:more;display:flex;align-items:center;gap:4px}
.player button,.player select{display:grid;place-items:center;min-width:44px;height:44px;margin:0;padding:0 8px;border:0;border-radius:999px;background:transparent;color:var(--berry);font:400 14px/1 Inter,"PingFang SC",sans-serif;letter-spacing:0;text-transform:none;cursor:pointer}
.player select,.player .pl-chapters{color:var(--mute)}.player select{display:block;appearance:none;-webkit-appearance:none;text-align:center;text-align-last:center}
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
<div class="pl-what"><img src="" alt=""><span><a href="/blog"></a><small></small></span></div>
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
    $('.pl-what img').src = t.cover ? t.cover.small : ''; const link = $('.pl-what a'); link.textContent = t.title; link.href = t.page; $('.pl-what small').textContent = t.ai || '';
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

/* ---------- listening: one hidden <audio>; the waveform is the player, and every play button keeps step with it ---------- */
const WAVE_CSS = `.wave-box{position:relative;margin:8px 0}
.wave{display:flex;align-items:center;gap:clamp(1px,.16vw,4px);height:clamp(60px,5.4vw,84px);cursor:pointer;touch-action:pan-y;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;border-radius:4px;contain:layout}
.wave i{flex:1;min-width:1px;border-radius:2px;background:rgba(20,20,20,.24);pointer-events:none;transition:background-color .2s}.wave i.p{background:var(--berry)}
@media(hover:hover){.wave:hover i{background:rgba(20,20,20,.38)}.wave:hover i.p{background:var(--berry)}}
[data-listen]:has(.wave.dragging) .ln-time,[data-listen]:has(.wave.dragging) .ln-speed{visibility:hidden}
.wave.dragging{cursor:grabbing}.wave.dragging i{transition:none}.wave:focus-visible{outline:2px solid var(--berry);outline-offset:4px}
.wave-tip{position:absolute;left:0;bottom:calc(100% + 4px);z-index:3;display:flex;align-items:center;justify-content:center;min-width:28px;height:28px;padding:0 9px;border-radius:999px;background:var(--ink);color:var(--cream);font:400 12px/1 Inter,sans-serif;font-variant-numeric:tabular-nums;white-space:nowrap;pointer-events:none;transform:translateX(-50%);opacity:0;transition:opacity .15s}
.wave-tip.show{opacity:1}.wave-tip.far{bottom:calc(100% + 18px)}.wave-tip svg{width:12px;height:12px;fill:currentColor}
.ln-time{font-variant-numeric:tabular-nums}
.ln-speed{min-width:44px;height:44px;margin:-14px -10px -14px 0;padding:0;border:0;background:none;color:var(--mute);font:400 12px/1 Inter,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:0;text-transform:none;cursor:pointer}.ln-speed[hidden]{display:none}
@media(hover:hover){.ln-speed:hover{color:var(--berry)}}.ln-speed:focus-visible{outline:2px solid var(--berry);border-radius:999px}
.ln-said{margin:0;font:400 13px/1.4 Inter,"PingFang SC",sans-serif;color:var(--berry)}.ln-said:empty{display:none}
/* with Reduce Motion the bars still follow the voice (the listener starts it, one click stops it); nothing else moves */
@media(prefers-reduced-motion:reduce){.wave i,.wave-tip,.bl-shot .play,.bl .bl-title a{transition:none}.bl-shot .play:hover{transform:none}}`;

function listener() {
  if (window.listening) return;
  window.listening = true;
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} } };
  const SAY = { en: { play: 'Play', pause: 'Pause', speed: 'Playback speed', fail: 'The audio could not be played. Please try again.' }, zh: { play: '播放', pause: '暂停', speed: '播放速度', fail: '无法播放音频，请重试。' } };
  const ICON = { play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg>', pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>' };
  const audio = document.createElement('audio');
  audio.id = 'ln-audio'; audio.preload = 'none'; document.body.append(audio);
  const RATES = [1, 1.25, 1.5, 1.75, 2];
  let rate = RATES.includes(Number(store.get('audio:speed'))) ? Number(store.get('audio:speed')) : 1;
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

  /* colour, times and the slider's words; the heights belong to frame() */
  function paint() {
    waves().forEach(w => {
      const tr = data(w), all = mine(tr) ? length() : tr.duration;
      const t = drag && drag.w === w && drag.moved ? drag.t : mine(tr) ? at() : stored(tr);
      const total = clock(mine(tr) && audio.duration ? all : all - .5);
      const bars = w.children, played = t > 0 ? Math.max(1, Math.round(t / all * bars.length)) : 0;
      for (let i = 0; i < bars.length; i++) bars[i].classList.toggle('p', i < played);
      w.setAttribute('aria-valuemax', Math.floor(all)); w.setAttribute('aria-valuenow', Math.floor(t));
      w.setAttribute('aria-valuetext', `${clock(t)} / ${total}`);
      const block = w.closest('[data-listen]'); if (!block) return;
      const time = block.querySelector('.ln-time'), speed = block.querySelector('.ln-speed');
      if (time) { time.dataset.length ??= time.textContent; const text = t > 0 || (mine(tr) && playing()) ? `${clock(t)} / ${total}` : time.dataset.length; if (time.textContent !== text) time.textContent = text; }
      if (speed) { speed.hidden = !(started && mine(tr)); speed.textContent = rate + '×'; speed.setAttribute('aria-label', `${SAY[tr.zh ? 'zh' : 'en'].speed}: ${rate}×`); }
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
  const remember = () => { if (now && started) store.set('audio:last', JSON.stringify({ key: now.key, when: Date.now() })); };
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
  const start = () => audio.play().catch(e => { if (e.name !== 'AbortError') say(SAY[now.zh ? 'zh' : 'en'].fail); });
  const toggle = tr => { load(tr); audio.paused ? start() : audio.pause(); };
  window.listen = { toggle, track: () => now };

  /* While it plays the whole row breathes with the voice, most around the position: a loudness track (20 values a
     second, made by audio.mjs) read at the audio's own clock. Each bar answers a little differently, as speech does. */
  let raf = 0, stamp = 0, clockNow = 0, alive = 0;
  const fetchLoud = tr => {
    if (!tr.loud || loud[tr.key] !== undefined) return;
    loud[tr.key] = null;
    fetch(tr.loud).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => { loud[tr.key] = new Uint8Array(b); wake(); }).catch(() => { delete loud[tr.key]; });
  };
  const sample = (track, t) => { const x = Math.min(Math.max(0, t * 20), track.length - 1), i = Math.floor(x), a = track[i], b = track[Math.min(i + 1, track.length - 1)]; return (a + (b - a) * (x - i)) / 255; };
  const wake = () => { if (!raf && now) { stamp = performance.now(); clockNow = at(); raf = requestAnimationFrame(frame); } };
  function frame(ts) {
    const dt = Math.min(.1, Math.max(0, (ts - stamp) / 1000)); stamp = ts;
    const running = playing() && !audio.seeking && audio.readyState > 2, heard = at();
    if (running) { clockNow += dt * audio.playbackRate; clockNow += Math.abs(heard - clockNow) > .25 ? heard - clockNow : (heard - clockNow) * .08; } else clockNow = heard;
    const voice = loud[now.key], target = running && voice && !drag?.moved ? 1 : 0;
    alive += (target - alive) * (1 - Math.exp(-dt * (target ? 9 : 6)));
    let moving = 0;
    waves().forEach(w => {
      const bars = w.children, n = bars.length;
      w.calm ??= [...bars].map(b => parseFloat(b.style.height)); w.cur ??= [...w.calm];
      const own = mine(data(w)), head = own ? clockNow / length() * n : 0;
      for (let i = 0; i < n; i++) {
        const calm = w.calm[i], d = Math.abs(i + .5 - head), odd = (Math.sin((i + 1) * 12.9898) * 43758.5453 % 1 + 1) % 1;
        const reach = own ? alive * (.7 + .3 * Math.exp(-((d / 12) ** 2))) : 0;
        const e = reach && voice ? Math.min(1, Math.max(0, sample(voice, clockNow - .01 - odd * .08 - Math.min(d, 40) * .002) - .45) / .52) ** 1.4 : 0;
        const full = 4 + e * 112 * (.62 + .5 * calm / 68) * (.82 + .36 * ((odd * 7) % 1));
        const goal = Math.min(100, calm * (1 - reach) + reach * full);
        const h = w.cur[i] + (goal - w.cur[i]) * (1 - Math.exp(-dt / (goal > w.cur[i] ? .025 + .025 * odd : .09 + .05 * odd)));
        moving = Math.max(moving, Math.abs(h - calm));
        if (Math.abs(h - w.cur[i]) > .1) { w.cur[i] = h; bars[i].style.height = h.toFixed(1) + '%'; }
      }
    });
    if (running) paintBars();
    if (playing() || alive > .01 || moving > .6) raf = requestAnimationFrame(frame);
    else { raf = 0; waves().forEach(w => w.calm?.forEach((h, i) => { w.cur[i] = h; w.children[i].style.height = h + '%'; })); }
  }
  /* between two timeupdates the colour also follows the clock */
  let lastPlayed = -1;
  function paintBars() {
    const w = [...waves()].find(x => mine(data(x))); if (!w || drag?.moved) return;
    const played = Math.max(1, Math.round(clockNow / length() * w.children.length));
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
    if (w && e.pointerType === 'mouse') tip(w, e.clientX, hoverIcon(data(w)), false);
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
  document.addEventListener('pointerout', e => { const w = waveOf(e); if (w && !drag) tip(w, 0, null); });
  document.addEventListener('click', e => {
    const b = e.target.closest?.('.play[data-track]'), w = waveOf(e);
    if (b) return toggle(data(b));
    if (!w) return;
    if (dragged) { dragged = false; return; }
    toggle(data(w));
    if (e.pointerType === 'mouse') tip(w, e.clientX, ICON[audio.paused ? 'play' : 'pause'], false);
  });
  document.addEventListener('click', e => {
    const s = e.target.closest?.('.ln-speed'); if (!s) return;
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
  audio.addEventListener('play', () => { started = true; say(''); remember(); fetchLoud(now); state(); paint(); wake(); });
  audio.addEventListener('playing', () => { position(); wake(); });
  audio.addEventListener('pause', () => { save(); state(); paint(); wake(); });
  audio.addEventListener('seeked', () => { paint(); position(); });
  audio.addEventListener('ended', () => { store.set('audio:' + now.key, null); store.set('audio:last', null); started = false; audio.currentTime = 0; state(); paint(); wake(); });
  audio.addEventListener('error', () => { say(SAY[now.zh ? 'zh' : 'en'].fail); state(); });
  addEventListener('pagehide', () => { save(); remember(); });
  /* coming back to the page: another page of this post may have moved on */
  addEventListener('pageshow', e => { if (!e.persisted) return; if (now && audio.paused) { const t = stored(now); if (audio.readyState) audio.currentTime = t; else resume = t; } paint(); });
  paint();
}
export const listenAssets = () => `<style>${WAVE_CSS}</style>\n<script>(${listener})();</script>`;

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
  /* the loudness track the waveform moves by; its address changes with the recording */
  if (req.query.loud) {
    const r = a.loud && await get(a.loud, { access: 'private', useCache: false });
    if (!r || r.statusCode !== 200) return res.status(404).end();
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.status(200).send(Buffer.from(await new Response(r.stream).arrayBuffer()));
  }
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
