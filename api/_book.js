/* Book view: a blog post read page by page. The article stays exactly as the server sends it; in the browser it is
   laid out in CSS columns the size of the window and turned by scrolling sideways, so nothing is copied or moved and
   selection, links, find-in-page and screen readers keep working. Without JavaScript, in print, or for a search engine, it is the plain page; readers get no other view. */

/* every "## " section gets an address: /blog/<id>?lang=en#s2 (the same numbers in both languages) */
const sections = html => { let n = 0; return html.replace(/<h2>/g, () => `<h2 id="s${++n}">`); };

/* hides the article until it is paginated; gives up after 5 s. (An earlier version let readers choose a scrolling
   view and remembered it: that choice is thrown away.) */
const WAIT = `<script>(()=>{try{localStorage.removeItem('book:mode')}catch{}const c=document.documentElement.classList;c.add('bk-wait');setTimeout(()=>c.remove('bk-wait'),5000)})()</script>`;

const CSS = `
.bktop :focus-visible,.bkfoot :focus-visible,.bktoc :focus-visible{outline:2px solid var(--orange);outline-offset:2px}
.bktop,.bkfoot,.bktoc,.bkedge,.bksaid{display:none}
/* the end of a post: a hairline and one quiet row of share icons; the way back is at the top */
.post>p.backtop{margin:0 0 18px;font:400 .9rem/1.3 Inter,"PingFang SC","Microsoft YaHei",sans-serif}html.bk .post>p.backtop{display:none}
.post>p.credit{margin:14px 0 0;font:400 .76rem/1.55 Inter,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;color:var(--mute);text-align:left}
.post>p.credit a{color:inherit;text-decoration:underline;text-underline-offset:.18em}
.post>.share{--tap:40px;position:relative;margin:28px 0 0;padding:8px 0 0;border-top:1px solid var(--line)}
.post .share .cap{position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.post .sharepanel .share .cap{position:static;width:auto;height:auto;clip-path:none}
.post>.share .icons{display:flex;flex-wrap:nowrap;gap:0;margin:0 calc((18px - var(--tap)) / 2)}
.post>.share .icons span{display:none}
.post>.share .icons a,.post>.share .icons button{flex:0 1 var(--tap);min-width:0;width:var(--tap);height:var(--tap);border-radius:8px;box-shadow:none;background:transparent;color:var(--mute);transform:none}
.post>.share .icons [hidden],.post .share .icons .bk-out{display:none}
@media(hover:hover){.post>.share .icons a:hover,.post>.share .icons button:hover{background:transparent;color:var(--berry);transform:none}}
.post>.share svg{width:18px;height:18px}
.post>.share .said{position:absolute;right:0;bottom:100%;min-height:0;margin:0 0 3px}
@media(pointer:coarse),(max-width:600px){.post>.share{--tap:44px}}
@media screen{
html.bk-wait main.post{opacity:0}
html.bk{--bk-time:.45s}
html.bk,html.bk body{overflow:hidden;overscroll-behavior:none;background:#f7f6f3}
/* no panning of any kind: nothing bounces, and sideways drags are ours to follow */
html.bk body,html.bk main.post{touch-action:pinch-zoom}
html.bk nav{display:none}
html.bk main.post{position:fixed;z-index:1;left:0;top:0;width:100%;height:var(--bk-view);box-sizing:border-box;max-width:none;margin:0;padding:var(--bk-head) var(--bk-side) var(--bk-foot);overflow:hidden;column-count:var(--bk-n);column-width:auto;column-gap:var(--bk-gap);column-fill:auto;scroll-behavior:auto;orphans:2;widows:2;background:#f7f6f3;overflow-wrap:break-word}
/* the centre fold is only hinted */
html.bk.bk-two main.post{background:linear-gradient(90deg,transparent calc(50% - 40px),rgba(60,40,30,.022) calc(50% - 6px),rgba(60,40,30,.06) 50%,rgba(60,40,30,.012) calc(50% + 2px),transparent calc(50% + 26px)) #f7f6f3}
/* ---- setting the text, by the language of the page. Everything counts in one line (--bk-line, whole pixels), so the
   lines of two facing pages are level ---- */
html.bk .post:lang(en){font-family:Newsreader,Georgia,"Times New Roman",serif;font-weight:400;font-size:1.22rem;line-height:var(--bk-line);hyphens:manual}
/* Chinese: a Song face; quotes and dashes are taken from it too (see typeset). No large download: system fonts only */
html.bk .post:lang(zh){font-family:Newsreader,"Songti SC","Noto Serif CJK SC","Noto Serif SC","Source Han Serif SC","Microsoft YaHei",serif;font-size:1.125rem;line-height:var(--bk-line);line-break:strict;text-spacing-trim:space-all;/* WebKit's own Han-Latin spacing drops lines off the grid after a page break: see typeset */text-autospace:no-autospace;font-synthesis-style:none}
html.bk .post:lang(zh) :is(em,i,cite,address){font-style:normal;font-family:"Kaiti SC",STKaiti,KaiTi,"Songti SC",serif}
html.bk .post .cq{font-family:"Songti SC","Noto Serif CJK SC","Noto Serif SC","Source Han Serif SC","PingFang SC","Microsoft YaHei",serif;font-variant-east-asian:full-width;line-height:0}
/* punctuation takes half its width where two marks meet and at the edges of a line */
html.bk .post .tr{margin-right:-.5em}
/* at the end of a line WebKit ignores a negative margin but not negative spacing */
html.bk .post .er{letter-spacing:-.5em}
html.bk .post .tl,html.bk .post .el{margin-left:-.5em}
/* curly quotes: Song faces draw them as narrow as Latin ones (--w, in ems), so they are made up to a full character,
   or to half of one where marks are tightened */
html.bk .post .qo{margin-left:calc((1 - var(--w,1)) * 1em)}html.bk .post .qc{margin-right:calc((1 - var(--w,1)) * 1em)}
html.bk .post .qo.tl,html.bk .post .qo.el{margin-left:calc((.5 - var(--w,1)) * 1em)}html.bk .post .qc.tr{margin-right:calc((.5 - var(--w,1)) * 1em)}
html.bk .post .qc.er{margin-right:0;letter-spacing:calc((.5 - var(--w,1)) * 1em)}
html.bk .post .as{margin-right:.22em}
/* Latin and digits in Chinese: a little larger, to look the size of the characters; long words may be divided */
html.bk .post .lat{font-size:1.07em;line-height:0;hyphens:auto;-webkit-hyphens:auto;hyphenate-limit-chars:7 4 3;-webkit-hyphenate-limit-before:4;-webkit-hyphenate-limit-after:3;-webkit-hyphenate-limit-lines:2}
html.bk .post .keep{white-space:nowrap}
/* names and other capitalized words are not divided */
html.bk .post .nh.nh{hyphens:manual;-webkit-hyphens:manual}
html.bk .post p,html.bk .post>ul,html.bk .post>ol,html.bk .post blockquote,html.bk .post pre{margin:0}
html.bk .post>ul,html.bk .post>ol,html.bk .post>blockquote,html.bk .post>pre{margin:var(--bk-line) 0}
html.bk .post:lang(zh)>p:not(.tags,.credit,.small,.large,.backtop),html.bk .post:lang(zh)>blockquote p{text-indent:2em;text-align:justify;text-wrap:wrap}
html.bk .post:lang(en)>p:not(.tags,.credit,.small,.large,.backtop){text-wrap:wrap;hyphens:auto;-webkit-hyphens:auto;hyphenate-limit-chars:8 4 3;-webkit-hyphenate-limit-before:4;-webkit-hyphenate-limit-after:3;-webkit-hyphenate-limit-lines:2}
html.bk .post:lang(en)>p:not(.tags,.credit,.small,.large,.backtop)+p:not(.tags,.credit,.small,.large,.backtop){text-indent:1.2em}
html.bk.bk-wide .post:lang(en)>p:not(.tags,.credit,.small,.large,.backtop){text-align:justify;hyphenate-limit-chars:7 4 3;-webkit-hyphenate-limit-before:4;-webkit-hyphenate-limit-after:3}
/* a Chinese paragraph that could only be justified by pulling a line apart is set ragged (see loose) */
html.bk .post:lang(zh)>p.bk-rag{text-align:left}
/* headings: a line and a half above and half a line below, two whole lines in all; at the top of a page nothing above
   and a whole line below */
html.bk .post h2,html.bk .post:lang(zh) h2{margin:calc(var(--bk-line) * 1.5) 0 calc(var(--bk-line) * .5);font-size:1.5rem;line-height:var(--bk-line);break-after:avoid;break-inside:avoid;text-wrap:pretty}
html.bk .post:lang(zh) h2{font-size:1.35rem}
html.bk .post h3{margin:calc(var(--bk-line) * 1.5) 0 calc(var(--bk-line) * .5);line-height:var(--bk-line);break-after:avoid;break-inside:avoid;text-wrap:pretty}
html.bk .post h2.bk-break,html.bk .post:lang(zh) h2.bk-break,html.bk .post h3.bk-break{margin-bottom:var(--bk-line)}
html.bk .post .bk-break{break-before:column;-webkit-column-break-before:always;margin-top:0!important}
html.bk .post figure{margin:var(--bk-line) 0 0;break-inside:avoid;-webkit-column-break-inside:avoid;page-break-inside:avoid}
html.bk .post figure img,html.bk .post>img,html.bk .post>p>img{display:block;width:auto;height:auto;max-width:100%;max-height:calc(var(--bk-h) * .6);margin:0 auto;object-fit:contain;break-inside:avoid}
html.bk .post figcaption{font-size:.84rem;line-height:1.5;break-before:avoid;text-align:left}
html.bk .post iframe{max-height:calc(var(--bk-h) * .6);break-inside:avoid}
html.bk .post pre{white-space:pre-wrap}

/* ---- the head of the article, at the top of the first page like the start of a chapter ---- */
html.bk .post .arthead{margin:0;padding:0 0 1.2em;border-bottom:1px solid var(--line);break-inside:avoid;break-after:avoid}
html.bk .post .arttop{min-height:0}
html.bk .post .arthead h1{margin:10px 0 0;font-size:2.1rem;line-height:1.15;hyphens:manual}
html.bk .post .arthead h1 .rest{margin-top:8px;font-size:1.15rem;line-height:1.35}
html.bk .post:lang(zh) .arthead h1{font-size:1.75rem;line-height:1.4}
html.bk .post:lang(zh) .arthead h1 .rest{margin-top:6px;font-size:1.1rem;line-height:1.6}
html.bk .post .tags:empty{display:none}
html.bk .post>.share{break-inside:avoid;break-before:avoid}
html.bk .post figure.bk-last{margin-bottom:0}
html.bk .post figure.bk-last img{margin-left:0;margin-right:0}
html.bk .post figure.bk-last figcaption{text-align:left;text-wrap:wrap}
/* where the last picture has to give way, the space between it, its caption and the rows under it closes up first */
html.bk .post figure.bk-tight figcaption{margin-top:6px}html.bk .post>.share.bk-tight{margin-top:10px;padding-top:4px}html.bk .post>.credit.bk-tight{margin-top:6px}
/* a title in another language keeps its italics in Chinese text */
html.bk .post:lang(zh) em[lang=en]{font-style:italic;font-family:Newsreader,Georgia,serif}
/* when even a smaller picture leaves no room: two words, each opening its menu */
html.bk .bksaid{display:block;position:fixed;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
html.bk .bktop,html.bk .bkfoot{display:flex;position:fixed;z-index:19;left:var(--bk-from,0px);right:0;align-items:center;justify-content:space-between;gap:8px;font:400 .84rem/1 Inter,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;color:var(--mute);padding:0 calc(var(--bk-side) - 12px)}
html.bk .bktop{top:0;height:var(--bk-head);padding-top:env(safe-area-inset-top)}
html.bk .bkfoot{bottom:var(--bk-dock,0px);height:var(--bk-base)}
.bkback{display:inline-flex;align-items:center;height:44px;padding:0 12px;color:var(--berry);white-space:nowrap}
.bkright{display:flex;align-items:center;gap:12px;margin-right:8px}
.bktop .sharepanel{z-index:30}
.bkbtn{display:inline-flex;align-items:center;justify-content:center;min-width:44px;height:44px;margin:0;padding:0 12px;border:0;border-radius:999px;background:transparent;color:var(--mute);font:400 .84rem/1 Inter,"PingFang SC",sans-serif;letter-spacing:0;text-transform:none;cursor:pointer}
.bkbtn:hover:not(:disabled){background:#e9e6df;color:var(--berry)}.bkbtn:disabled{opacity:.25;cursor:default}
.bkbtn svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
.bknav{display:flex;align-items:center;gap:2px}
.bkcount{min-width:4.6em;text-align:center;font-variant-numeric:tabular-nums;white-space:nowrap}
.bkprog{position:absolute;left:0;right:0;bottom:0;height:2px}.bkprog i{display:block;height:100%;background:var(--berry);opacity:.55;transition:width .3s}
html.bk .bktoc:not([hidden]){display:block;position:fixed;left:max(8px,calc(var(--bk-from,0px) + var(--bk-side) - 12px));bottom:calc(var(--bk-dock,0px) + var(--bk-base));z-index:21;width:min(400px,calc(100vw - 16px));max-height:min(60vh,460px);overflow:auto;margin:0;padding:6px;list-style:none;background:var(--cream);border:1px solid var(--line);border-radius:12px;box-shadow:0 14px 40px rgba(20,20,20,.12)}
.bktoc button{display:flex;justify-content:space-between;align-items:center;gap:14px;width:100%;min-height:44px;margin:0;padding:8px 12px;border:0;border-radius:8px;background:transparent;color:var(--ink);font:400 14px/1.4 Inter,"PingFang SC","Microsoft YaHei",sans-serif;text-align:left;letter-spacing:0;text-transform:none;cursor:pointer}
.bktoc button:hover{background:#efede8}.bktoc button[aria-current]{color:var(--berry)}.bktoc span+span{color:var(--mute);font-variant-numeric:tabular-nums}

/* ---- the page turn on a computer: the old sheet is drawn away with a soft shadow at its edge (phones: see go) ---- */
html.bk .bkedge.on{display:block;position:fixed;z-index:2;top:0;width:clamp(44px,6vw,96px);height:var(--bk-view);pointer-events:none;view-transition-name:bk-edge}
.bkedge.fwd{right:0;background:linear-gradient(90deg,rgba(60,40,20,0),rgba(60,40,20,.1) 30%,#e9e4da 46%,#fffefb 80%,#e4ded2);box-shadow:16px 0 30px -4px rgba(40,20,10,.28);animation:bk-fwd var(--bk-time) cubic-bezier(.4,.1,.3,1) both}
.bkedge.back{left:0;background:linear-gradient(270deg,rgba(60,40,20,0),rgba(60,40,20,.1) 30%,#e9e4da 46%,#fffefb 80%,#e4ded2);box-shadow:-16px 0 30px -4px rgba(40,20,10,.28);animation:bk-back var(--bk-time) cubic-bezier(.4,.1,.3,1) both}
@keyframes bk-fwd{from{transform:translateX(100%)}to{transform:translateX(calc(-100vw - 40px))}}
@keyframes bk-back{from{transform:translateX(-100%)}to{transform:translateX(calc(100vw + 40px))}}
html.bk-turning main.post{view-transition-name:bk-page}
html.bk-turning .bktop{view-transition-name:bk-top}
html.bk-turning .bkfoot{view-transition-name:bk-foot}
html.bk-turning::view-transition-old(root){display:none}
html.bk-turning::view-transition-new(root){animation:none}
html.bk-turning::view-transition-group(*){animation-duration:var(--bk-time)}
html.bk-turning::view-transition-group(bk-top),html.bk-turning::view-transition-group(bk-foot){animation:none}
html.bk-turning::view-transition-old(bk-top),html.bk-turning::view-transition-old(bk-foot){display:none}
html.bk-turning::view-transition-new(bk-top),html.bk-turning::view-transition-new(bk-foot),html.bk-turning::view-transition-new(bk-edge){animation:none}
html.bk-turning::view-transition-new(bk-page){animation:none;mix-blend-mode:normal}
html.bk-turning::view-transition-old(bk-page){z-index:1;mix-blend-mode:normal;animation:bk-peel var(--bk-time) cubic-bezier(.4,.1,.3,1) both}
html.bk-turning.bk-backward::view-transition-old(bk-page){animation-name:bk-peelback}
@keyframes bk-peel{from{clip-path:inset(0 0 0 0)}to{clip-path:inset(0 100% 0 0)}}
@keyframes bk-peelback{from{clip-path:inset(0 0 0 0)}to{clip-path:inset(0 0 0 100%)}}
html.bk-plain .bkprog i{transition:none}
html.bk .bkfade{animation:bk-fade .2s ease-out}
@keyframes bk-fade{from{opacity:.2}}
}
@media screen and (max-width:600px){
.bkright{gap:2px;margin-right:0}
html.bk .post .arthead{padding-bottom:1em}
html.bk .post .arthead h1{font-size:1.65rem}html.bk .post .arthead h1 .rest{font-size:1rem}
html.bk .post:lang(zh) .arthead h1{font-size:1.45rem}html.bk .post:lang(zh) .arthead h1 .rest{font-size:1rem}
html.bk .bktop,html.bk .bkfoot{padding:0 calc(var(--bk-side) - 12px);font-size:.8rem}
html.bk .post:lang(en){font-size:1.13rem}
html.bk .post:lang(zh){font-size:1.0625rem}
html.bk .post h2,html.bk .post:lang(zh) h2{font-size:1.3rem}
}
@media screen and (prefers-reduced-motion:reduce){.bkprog i{transition:none}html.bk .bkfade{animation:none}}`;

function book() {
  const root = document.documentElement, main = document.querySelector('main.post'), nav = document.querySelector('nav');
  const zh = root.lang.startsWith('zh');
  /* the next page may be loaded into this same window (so the sound goes on): everything listening is taken down then */
  const life = new AbortController(), signal = life.signal;
  const listen = (target, name, fn, options) => target.addEventListener(name, fn, typeof options === 'boolean' ? { capture: options, signal } : { ...options, signal });
  const T = zh ? { prev: '上一页', next: '下一页', toc: '目录', top: '开头', page: (a, b) => `第 ${a} 页，共 ${b} 页` }
    : { prev: 'Previous page', next: 'Next page', toc: 'Contents', top: 'Beginning', page: (a, b) => `Page ${a} of ${b}` };
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  const KEY = 'book:at:' + location.pathname;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  /* Phones never get the View Transition turn: it keeps screen-sized pictures of the old and new page on the graphics
     chip, and WeChat on iPhone closed on turning. Inside WeChat (plain) a page is simply swapped, with no motion at all. */
  const ua = navigator.userAgent, plain = /MicroMessenger/i.test(ua);
  const phone = plain || /iPhone|iPad|iPod|Android/.test(ua) || matchMedia('(pointer: coarse)').matches || /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  if (plain) root.classList.add('bk-plain');
  const el = (tag, cls, attrs = {}) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
  const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;

  /* the player (if this post has audio) belongs to the window, not to a page */
  for (const id of ['player', 'pl-audio']) { const e = document.getElementById(id); if (e) document.body.append(e); }

  /* everything the article is made of, in order; the same list in both languages */
  const blocks = [...main.children].filter(e => !/^(SCRIPT|STYLE)$/.test(e.tagName));
  const heads = blocks.filter(e => e.tagName === 'H2' && e.id);

  /* ---------- controls ---------- */
  const language = main.querySelector('.langmenu');

  /* one quiet line above the pages and one below: the way back and the language at the top */
  const edge = el('div', 'bkedge', { 'aria-hidden': 'true' });
  const spacer = el('div', '', { 'aria-hidden': 'true' });
  spacer.style.cssText = 'position:absolute;top:0;width:1px;height:1px;visibility:hidden';
  const said = el('div', 'bksaid', { role: 'status' });
  const toc = el('ul', 'bktoc', { id: 'bktoc', 'aria-label': T.toc }); toc.hidden = true;
  const top = el('div', 'bktop'), right = el('div', 'bkright'), back = el('a', 'bkback', { href: '/blog' });
  const link = main.querySelector(':scope > .backtop a');
  back.textContent = link?.textContent || '← Back';
  back.setAttribute('aria-label', link?.getAttribute('aria-label') || 'Back');
  if (language) right.append(language);
  top.append(back, right);
  const bar = el('div', 'bkfoot');
  bar.innerHTML = `<button type="button" class="bkbtn bkcontents" aria-expanded="false" aria-controls="bktoc">${T.toc}</button><div class="bknav"><button type="button" class="bkbtn bkprev" aria-label="${T.prev}" title="${T.prev}">${icon('M19 12H5M11 6l-6 6 6 6')}</button><span class="bkcount" aria-hidden="true"></span><button type="button" class="bkbtn bknext" aria-label="${T.next}" title="${T.next}">${icon('M5 12h14M13 6l6 6-6 6')}</button></div><div class="bkprog" aria-hidden="true"><i></i></div>`;
  const $ = s => bar.querySelector(s);
  const prev = $('.bkprev'), next = $('.bknext'), contents = $('.bkcontents'), count = $('.bkcount'), fill = $('.bkprog i');
  if (!heads.length) contents.style.visibility = 'hidden';
  main.after(top, toc, bar, said);
  document.body.append(edge);

  /* ---------- typesetting ----------
     Only spans are added around characters: the text itself, and so saved places, find-in-page and copying, stay as
     they are. */
  const HAN = /[\u3400-\u9fff\uf900-\ufaff]/, LATIN = /[A-Za-z0-9\u00c0-\u024f]/;
  const CLOSE = /[\uff0c\u3002\u3001\uff1a\uff1b\uff01\uff1f\uff09\u300b\u300d\u300f\u3009\u3011\u201d\u2019]/, OPEN = /[\uff08\u300a\u300c\u300e\u3008\u3010\u201c\u2018]/;
  /* every character of a block with the text node it is in */
  function chars(e) {
    const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), list = [];
    for (let n; (n = walk.nextNode());) if (!n.parentElement.closest('script,style,code,pre,.vh')) for (let i = 0; i < n.length; i++) list.push({ n, i, c: n.data[i] });
    return list;
  }
  /* puts each listed character into a span of its own (the list is in reading order: the last is cut off first) */
  function wrap(list) {
    for (let k = list.length - 1; k >= 0; k--) {
      const q = list[k], up = q.n.parentElement;
      if (up.dataset.ch !== undefined) { q.span = up; up.classList.add(...q.cls); continue; }
      const one = q.n.splitText(q.i); if (one.length > 1) one.splitText(1);
      const span = q.span = el('span', q.cls.join(' '), { 'data-ch': '' });
      one.replaceWith(span); span.append(one);
    }
  }
  const prose = () => blocks.flatMap(e => e.matches('p,h2,h3,figure,ul,ol,blockquote,.arthead') ? [...(e.matches('p,h2,h3') ? [e] : e.querySelectorAll('p,li,h1,figcaption'))] : []).filter(e => !e.matches('.tags'));
  function capitals(e) {
    const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), texts = [];
    for (let n; (n = walk.nextNode());) if (!n.parentElement.closest('script,style,code,pre,.vh,.keep')) texts.push(n);
    for (const n of texts) for (const m of [...n.data.matchAll(/(?<!\p{L})\p{Lu}\p{L}{4,}/gu)].reverse()) {
      const word = n.splitText(m.index); word.splitText(m[0].length);
      const span = el('span', 'nh'); word.replaceWith(span); span.append(word);
    }
  }
  function latin(e) {
    const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), texts = [];
    for (let n; (n = walk.nextNode());) if (!n.parentElement.closest('script,style,code,pre,.vh')) texts.push(n);
    for (const n of texts) {
      /* from the last word back, so the earlier positions stay true */
      for (const m of [...n.data.matchAll(/[A-Za-z0-9\u00c0-\u024f]+(?:['\u2019.\-][A-Za-z0-9\u00c0-\u024f]+)*/g)].reverse()) {
        const word = n.splitText(m.index); word.splitText(m[0].length);
        const span = el('span', 'lat', { lang: 'en' }); word.replaceWith(span); span.append(word);
      }
    }
  }
  /* a paragraph never ends on a line of one character */
  function lastTwo(p) {
    const all = chars(p);
    let k = all.length - 1;
    for (let han = 0; k >= 0; k--) if (HAN.test(all[k].c) && ++han === 2) break;
    if (k < 0 || all.length - k > 8) return;
    const range = document.createRange(); let from = all[k].n; while (from.parentNode !== p) from = from.parentNode;
    if (from === all[k].n) range.setStart(from, all[k].i); else range.setStartBefore(from);
    range.setEndAfter(p.lastChild);
    /* not through the middle of another element */
    const span = el('span', 'keep');
    try { range.surroundContents(span); } catch {}
  }
  function typeset() {
    if (!zh) {
      /* no paragraph ends on a single word */
      for (const p of blocks.filter(e => e.matches('p:not(.tags,.credit,.small,.large,.backtop)'))) {
        const n = p.lastChild; if (n?.nodeType !== 3) continue;
        const m = /(?<=\s)\S+[ ]+\S+\s*$/.exec(n.data); if (!m || m[0].trim().length > 24) continue;
        const tail = n.splitText(m.index), span = el('span', 'keep'); tail.replaceWith(span); span.append(tail);
      }
      for (const p of prose()) capitals(p);
      return;
    }
    /* how wide the font in use draws each curly quote */
    const probe = el('span', 'cq'), widths = {}; main.append(probe);
    for (const c of '\u201c\u201d\u2018\u2019') { probe.textContent = c; widths[c] = Math.min(1, probe.getBoundingClientRect().width / parseFloat(getComputedStyle(probe).fontSize)); }
    probe.remove();
    /* the server keeps a Chinese paragraph's last few characters together, which can leave the line before very
       loose; here two are enough (lastTwo) */
    main.querySelectorAll('p > .nw').forEach(s => { const p = s.parentElement; s.replaceWith(...s.childNodes); p.normalize(); });
    for (const e of prose()) {
      latin(e);
      e.querySelectorAll('.lat').forEach(w => { if (/^\p{Lu}/u.test(w.textContent)) w.classList.add('nh'); });
      const all = chars(e), marked = [];
      all.forEach((q, k) => {
        const { c } = q, a = all[k - 1]?.c || '', z = all[k + 1]?.c || '', cls = [];
        const ours = !(/[\u2019\u00b7]/.test(c) && LATIN.test(a) && LATIN.test(z));
        if (/[\u201c\u201d\u2018\u2019\u2014\u2026\u00b7]/.test(c) && ours) cls.push('cq');
        if (c in widths && ours) cls.push(OPEN.test(c) ? 'qo' : 'qc');
        if (CLOSE.test(c) && (CLOSE.test(z) || OPEN.test(z))) cls.push('tr');
        /* an opening mark after another, or starting an indented paragraph, would look like a wider gap */
        if (OPEN.test(c) && (OPEN.test(a) || !k && e.tagName === 'P')) cls.push('tl');
        /* a little space where Chinese meets Latin or digits, only where none was typed */
        if (HAN.test(c) && LATIN.test(z) || LATIN.test(c) && HAN.test(z)) cls.push('as');
        if (cls.length) marked.push(Object.assign(q, { cls }));
      });
      wrap(marked);
      for (const q of marked) if (q.c in widths) q.span.style.setProperty('--w', widths[q.c]);
      if (e.matches('p')) lastTwo(e);
    }
  }
  /* Chinese, after the lines are broken: a mark that ends a line, or an opening mark that starts one, gives up its
     blank half, so both edges of the page are straight. A change that would move the mark to another line is undone. */
  function edges() {
    if (!zh) return;
    const range = document.createRange();
    const box = q => { range.setStart(q.n, q.i); range.setEnd(q.n, q.i + 1); return [...range.getClientRects()].find(r => r.width > 0); };
    const apart = (x, y) => Math.abs(x.top - y.top) > x.height * .6 || Math.abs(x.left - y.left) > unit * .9;
    for (const p of blocks.filter(e => e.matches('p:not(.tags,.credit,.small,.large,.backtop)'))) {
      const all = chars(p), found = [];
      all.forEach((q, k) => {
        const end = CLOSE.test(q.c), start = OPEN.test(q.c), other = all[end ? k + 1 : k - 1];
        if (!(end || start) || !other || q.n.parentElement.matches('.tr,.tl')) return;
        const x = box(q), y = box(other);
        if (x && y && apart(x, y)) found.push(Object.assign(q, { cls: [end ? 'er' : 'el'], k, end }));
      });
      if (!found.length) continue;
      wrap(found);
      const now = chars(p), at = k => { const q = now[k]; return q && box(q); };
      for (const q of found) {
        const x = at(q.k), y = at(q.end ? q.k + 1 : q.k - 1);
        if (!x || !y || !apart(x, y)) q.span.classList.remove(...q.cls);
      }
    }
  }
  /* Chinese: which paragraphs would have a line stretched by more than 2px a character (a word space by more than
     3px)? Each character's width justified is compared with its width ragged; the lines break in the same places. */
  function loose() {
    if (!zh) return;
    const range = document.createRange();
    const body = blocks.filter(e => e.matches('p:not(.tags,.credit,.small,.large,.backtop)')).map(p => ({ p, all: chars(p) }));
    const widths = all => all.map(q => { range.setStart(q.n, q.i); range.setEnd(q.n, q.i + 1); return [...range.getClientRects()].reduce((w, r) => Math.max(w, r.width), 0); });
    for (const b of body) b.justified = widths(b.all);
    for (const b of body) b.p.classList.add('bk-rag');
    for (const b of body) b.ragged = widths(b.all);
    for (const b of body) if (!b.all.some((q, k) => b.ragged[k] && b.justified[k] - b.ragged[k] > (/\s/.test(q.c) ? 3 : 2))) b.p.classList.remove('bk-rag');
    /* a ragged paragraph has no edge to trim to */
    for (const b of body) if (b.p.classList.contains('bk-rag')) b.p.querySelectorAll('.er,.el').forEach(e => e.classList.remove('er', 'el'));
  }
  /* WebKit counts punctuation among the letters it must leave after a division, and Chrome has no limit on divisions in
     a row: after the lines are broken, a word divided with fewer than four letters before or three after, or for the
     third line running, is kept whole */
  function divisions() {
    const range = document.createRange(), letter = /\p{L}/u;
    const box = q => { range.setStart(q.n, q.i); range.setEnd(q.n, q.i + 1); return [...range.getClientRects()].filter(r => r.width > 0).at(-1); };
    for (const p of blocks.filter(e => e.matches('p:not(.tags,.credit,.small,.large,.backtop)'))) {
      if (zh && !p.querySelector('.lat')) continue;
      for (let again = 0; again < 8; again++) {
        const all = chars(p);
        let run = 0, before = null, bad = -1;
        for (let k = 0; k < all.length && bad < 0; k++) {
          const b = box(all[k]); if (!b) continue;
          if (before && Math.abs(b.top - before.box.top) > b.height * .6) {
            const divided = before.k === k - 1 && letter.test(all[k - 1].c) && letter.test(all[k].c);
            run = divided ? run + 1 : 0;
            if (divided) {
              let from = k - 1, to = k;
              while (from > 0 && letter.test(all[from - 1].c)) from--;
              while (to < all.length - 1 && letter.test(all[to + 1].c)) to++;
              if (k - from < 4 || to - k + 1 < 3 || run > 2) bad = k;
            }
          }
          before = { k, box: b };
        }
        if (bad < 0) break;
        const { n, i } = all[bad];
        let from = i, to = i;
        while (from > 0 && letter.test(n.data[from - 1])) from--;
        while (to < n.length && letter.test(n.data[to])) to++;
        const word = n.splitText(from); word.splitText(to - from);
        const span = el('span', 'nh'); word.replaceWith(span); span.append(word);
      }
    }
  }
  /* what is not a line of text (the head of the article, a picture) is made up to a whole number of lines */
  function snap(line) {
    const stop = tail > 0 ? tail - 1 : blocks.length;
    blocks.slice(0, stop).forEach(e => {
      const head = e.matches('.arthead');
      if (!head && !e.matches('figure,pre,iframe,img')) return;
      const height = e.getBoundingClientRect().height, room = Math.ceil((height + line * (head ? .6 : .3)) / line - .01) * line - height;
      e.style[head ? 'marginBottom' : 'paddingBottom'] = room + 'px';
      /* the space under the head of the article is all of the space above its first heading */
      if (head) {
        /* a heading right under it has its half line below: the other half goes here (two margins would not add up) */
        const under = blocks.slice(blocks.indexOf(e) + 1).find(x => x.getClientRects().length);
        if (under) { under.style.marginTop = '0'; if (under.matches('h2,h3')) e.style.marginBottom = room + line / 2 + 'px'; }
      }
    });
  }
  /* ---------- where things are ---------- */
  let on = false, per = 1, pages = 1, spread = 0, stride = 1, unit = 1, side = 0, at = { b: 0, f: 0 };
  const spreads = () => Math.max(1, Math.ceil(pages / per));
  const rects = e => {
    if (/^(P|H1|H2|H3|UL|OL|BLOCKQUOTE|PRE)$/.test(e.tagName) && e.textContent.trim()) {
      const r = document.createRange(); r.selectNodeContents(e);
      const list = [...r.getClientRects()].filter(x => x.width > 0 && x.height > 0);
      if (list.length) return list;
    }
    return [...e.getClientRects()].filter(x => x.height > 0);
  };
  const origin = () => main.getBoundingClientRect().left + side - main.scrollLeft;
  const column = rect => Math.max(0, Math.floor((rect.left - origin() + Math.min(side, 16)) / unit));
  const firstColumn = e => { const r = rects(e); return r.length ? column(r[0]) : null; };
  const lastColumn = e => { const r = rects(e); return r.length ? Math.max(...r.map(column)) : null; };
  /* the column a character of a block is in */
  function charColumn(e, i) {
    const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode());) {
      if (i < n.length) {
        const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1);
        const x = [...r.getClientRects()].find(q => q.width > 0);
        return x ? column(x) : null;
      }
      i -= n.length;
    }
    return lastColumn(e);
  }
  function columnOf({ b, f }) {
    const e = blocks[Math.min(b, blocks.length - 1)];
    if (f > 0 && e.textContent) { const c = charColumn(e, Math.min(e.textContent.length - 1, Math.round(f * e.textContent.length))); if (c !== null) return c; }
    for (let i = blocks.indexOf(e); i < blocks.length; i++) { const c = firstColumn(blocks[i]); if (c !== null) return c; }
    return 0;
  }
  /* a paragraph with just its first line at the foot of a page, or too short to leave two lines on each */
  function stranded(e) {
    const lines = [];
    for (const r of rects(e)) {
      const c = column(r), mid = r.top + r.height / 2;
      if (!lines.some(l => l.c === c && Math.abs(l.mid - mid) < r.height * .6)) lines.push({ c, mid });
    }
    const first = lines.filter(l => l.c === lines[0]?.c).length;
    return lines.length > first && (first < 2 || lines.length < 4);
  }
  /* what is at the top of the left-hand page */
  function anchorOf(s) {
    const c = s * per;
    if (!c) return { b: 0, f: 0 };
    for (let b = 0; b < blocks.length; b++) {
      const e = blocks[b], last = lastColumn(e);
      if (last === null || last < c) continue;
      if (firstColumn(e) >= c) return { b, f: 1e-9 };
      const len = e.textContent.length;
      let lo = 0, hi = len - 1;
      while (lo < hi) { const m = (lo + hi) >> 1, col = charColumn(e, m); if (col !== null && col >= c) hi = m; else lo = m + 1; }
      return len ? { b, f: (lo + .5) / len } : { b, f: 0 };
    }
    return { b: 0, f: 0 };
  }
  /* ---------- layout ---------- */
  const set = (k, v) => root.style.setProperty(k, v);
  /* the height with the phone's address bar showing: it does not change as the bar comes and goes */
  const ruler = el('div', '', { 'aria-hidden': 'true' });
  ruler.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:100svh;visibility:hidden;pointer-events:none';
  document.body.append(ruler);
  const stable = () => ruler.offsetHeight || innerHeight;
  function dockHeight() { const p = document.getElementById('player'); return p && !p.hidden ? p.offsetHeight : 0; }
  /* undo what a layout put on the article itself */
  function reset() {
    main.querySelectorAll('.er,.el,.bk-rag').forEach(e => e.classList.remove('er', 'el', 'bk-rag'));
    for (const e of main.querySelectorAll(':scope > .arthead, :scope > figure, :scope > pre, :scope > iframe, :scope > img')) e.style.marginBottom = e.style.paddingBottom = '';
    main.querySelectorAll(':scope > h2, :scope > p').forEach(e => { e.style.marginTop = ''; });
    main.querySelectorAll('.bk-break,.bk-last,.bk-tight').forEach(e => e.classList.remove('bk-break', 'bk-last', 'bk-tight'));
    for (const e of main.querySelectorAll(':scope > .share, :scope > .credit, :scope > p.small')) e.style.width = e.style.marginLeft = e.style.marginRight = '';
    main.querySelectorAll('img').forEach(i => { i.style.maxHeight = i.style.width = ''; });
    main.querySelectorAll('figcaption').forEach(c => c.removeAttribute('style'));
  }
  function layout() {
    if (!on) return;
    cancelAnimationFrame(tween); tween = 0;
    scrollTo({ top: 0, behavior: 'instant' });
    const vw = root.clientWidth, vh = stable(), small = vw < 600, dock = dockHeight(), view = vh - dock;
    per = vw >= 1100 && vw > vh ? 2 : 1;
    root.classList.toggle('bk-two', per === 2);
    root.classList.toggle('bk-wide', !small);
    stride = vw; unit = vw / per;
    const fs = parseFloat(getComputedStyle(main).fontSize), line = Math.round(fs * (zh ? 1.8 : small ? 1.55 : 1.6));
    const most = Math.floor(per === 2 ? Math.min(zh ? 552 : 590, unit - 2 * Math.max(56, unit * .11)) : Math.min(600, vw - 2 * (small ? 22 : 56)));
    /* a Chinese line is a whole number of characters, so that plain lines need no stretching */
    const cw = zh ? Math.ceil(Math.floor(most / fs) * fs) : Math.min(most, Math.floor(30 * fs));
    side = (unit - cw) / 2;
    const top0 = small ? 52 : Math.round(Math.min(80, Math.max(52, view * .09))), base = small ? 56 : Math.round(Math.min(80, Math.max(56, view * .09)));
    /* a page holds a whole number of lines; what is left over is shared between the margins */
    const h = Math.max(4, Math.floor((view - top0 - base) / line)) * line;
    const headH = top0 + Math.max(0, Math.floor((view - top0 - base - h) / 2));
    set('--bk-line', line + 'px'); set('--bk-foot', Math.max(0, view - headH - h) + 'px');
    set('--bk-dock', dock + 'px'); set('--bk-view', view + 'px'); set('--bk-n', per); set('--bk-h', h + 'px');
    set('--bk-head', headH + 'px'); set('--bk-base', base + 'px'); set('--bk-side', side + 'px'); set('--bk-gap', side * 2 + 'px');
    set('--bk-unit', unit + 'px'); set('--bk-cw', cw + 'px');
    /* start afresh, then place the forced breaks one at a time (each moves what follows) */
    reset();
    spacer.remove();
    main.scrollLeft = 0;
    /* a picture and its caption always fit on one page, the caption as wide as the picture */
    main.querySelectorAll('figure').forEach(f => fit(f, h));
    /* a picture that just misses the rest of a page shrinks into it, rather than leaving a hole */
    blocks.forEach((f, i) => {
      if (f.tagName !== 'FIGURE' || !i) return;
      const prior = blocks[i - 1], c = lastColumn(prior);
      if (c === null || firstColumn(f) === c) return;
      const floor = main.getBoundingClientRect().top + parseFloat(getComputedStyle(main).paddingTop) + h;
      const free = Math.floor((floor - Math.max(...rects(prior).filter(r => column(r) === c).map(r => r.bottom)) - line) / line) * line - line * .3;
      if (free < Math.max(170, h * .28)) return;
      fit(f, free);
      const img = f.querySelector('img');
      if (firstColumn(f) !== c || img && img.getBoundingClientRect().height < Math.max(170, h * .26)) fit(f, h);
    });
    snap(line);
    divisions();
    edges();
    loose();
    /* no heading left behind at the foot of a page, and no first line of a paragraph (WebKit does not always keep to
       its orphans rule) */
    for (let i = 0; i < blocks.length - 1; i++) {
      const e = blocks[i];
      if (/^H[23]$/.test(e.tagName)) {
        /* by the next block's first letter: WebKit may leave an empty piece of a paragraph on the page before */
        const under = blocks[i + 1], col = under.matches('p,h3') && under.textContent.trim() ? charColumn(under, 0) : firstColumn(under);
        if (lastColumn(e) !== col) e.classList.add('bk-break');
        /* at the top of a page it stands level with the facing page (WebKit can carry the space over) */
        /* (a forced break, not just no margin: without the space it could slip back under the page before) */
        if (i && firstColumn(e) > lastColumn(blocks[i - 1])) e.classList.add('bk-break');
      }
      else if (e.matches('p:not(.tags,.credit,.small,.large,.backtop)') && stranded(e)) {
        const head = blocks[i - 1]?.matches('h2,h3') ? blocks[i - 1] : null;
        (head || e).classList.add('bk-break');
      }
    }
    closing(h);
    pages = 1 + Math.max(0, ...blocks.map(e => lastColumn(e) ?? 0));
    spacer.style.left = spreads() * stride - 1 + 'px';
    main.append(spacer);
    buildToc();
    show(at.b || at.f ? Math.min(spreads() - 1, Math.floor(columnOf(at) / per)) : 0);
    document.dispatchEvent(new CustomEvent('bk:layout'));
  }

  function fit(f, room) {
    const img = f.querySelector('img'), caption = f.querySelector('figcaption'); if (!img) return;
    const size = () => { if (caption) { caption.style.width = Math.max(Math.min(240, f.clientWidth), img.getBoundingClientRect().width) + 'px'; caption.style.marginLeft = caption.style.marginRight = 'auto'; } };
    img.style.maxHeight = ''; if (caption) caption.style.width = '';
    size();
    for (let i = 0; i < 3; i++) {
      const height = img.getBoundingClientRect().height, over = f.getBoundingClientRect().height - room;
      if (over <= 0) break;
      img.style.maxHeight = Math.max(60, height - over - 8) + 'px';
      size();
    }
  }
  /* The block at the end: under the last picture (which takes the room the page really has left) or the last
     paragraph, never a page of its own. */
  const shareBox = main.querySelector(':scope > .share');
  const tail = shareBox ? blocks.indexOf(shareBox) : -1;
  /* the platforms the phone's own share sheet also offers make way when the row is too narrow */
  function trim() {
    if (!shareBox) return;
    const icons = [...shareBox.querySelectorAll('.icons > *')];
    icons.forEach(i => i.classList.remove('bk-out'));
    const tap = parseFloat(getComputedStyle(shareBox).getPropertyValue('--tap')) || 40, width = shareBox.clientWidth;
    const count = () => icons.filter(i => !i.hidden && !i.classList.contains('bk-out')).length;
    if (!shareBox.querySelector('[data-do=more]:not([hidden])')) return;
    for (const name of ['Bluesky', 'Threads', 'Reddit']) {
      if (count() * tap - (tap - 18) <= width) return;
      icons.find(i => i.getAttribute('aria-label')?.includes(name))?.classList.add('bk-out');
    }
  }
  function closing(h) {
    if (tail < 1) return;
    let from = tail;
    while (from > 0 && blocks[from - 1].matches('.tags, .credit, p.small')) from--;
    let k = from - 1;
    while (k > 0 && firstColumn(blocks[k]) === null) k--;
    const last = blocks[k], picture = last.tagName === 'FIGURE' ? last.querySelector('img') : null;
    /* the narrowest the row can be: six icons */
    const tap = () => parseFloat(shareBox && getComputedStyle(shareBox).getPropertyValue('--tap')) || 40, need = () => 6 * tap() - (tap() - 18);
    const rest = () => blocks.slice(from).filter(e => e.getClientRects().length);
    const under = () => { const c = lastColumn(last); return rest().every(e => [...e.getClientRects()].every(r => column(r) === c)); };
    if (!picture) {
      trim();
      if (!under()) { last.classList.add('bk-break'); trim(); }
      return;
    }
    /* the picture, its caption and the rows under it: one block with one left edge, in the middle of the column when
       the picture is narrower than that */
    const caption = last.querySelector('figcaption'), rows = blocks.slice(from).filter(e => e.matches('.share, .credit, p.small'));
    let full = 0;
    const size = w => {
      picture.style.width = w + 'px';
      for (const e of [picture, caption, ...rows]) {
        if (!e) continue;
        if (e !== picture) e.style.width = Math.max(w, Math.min(need(), full)) + 'px';
        e.style.marginLeft = e.style.marginRight = 'auto';
      }
      trim();
    };
    last.classList.add('bk-last');
    picture.style.maxHeight = 'none';
    /* nothing follows on the line grid here: the space that snapped the picture to it goes to the picture */
    last.style.marginBottom = last.style.paddingBottom = '';
    full = last.clientWidth;
    /* does it all end on page c, at this width? */
    const fits = (w, c) => { size(w); return firstColumn(last) === c && lastColumn(last) === c && under(); };
    const widest = (narrowest, c) => {
      if (!fits(narrowest, c)) return false;
      if (fits(full, c)) return true;
      const search = (low, high) => { while (high - low > 1) { const mid = (low + high) >> 1; if (fits(mid, c)) low = mid; else high = mid; } return low; };
      let low = search(narrowest, full);
      /* a picture wide enough for its caption on one line gains that line's height, so more may fit past the first
         width that did not */
      if (caption) {
        caption.style.width = 'max-content';
        const line = Math.ceil(caption.getBoundingClientRect().width) + 1;
        if (line > low && line < full && fits(line, c)) low = search(line, full);
      }
      size(low);
      return true;
    };
    const tight = () => [last, ...rows].forEach(e => e.classList.add('bk-tight'));
    let before = k - 1;
    while (before > 0 && lastColumn(blocks[before]) === null) before--;
    const page = lastColumn(blocks[before]) ?? 0;
    if (fits(full, page)) return;
    tight();
    const narrowest = Math.min(need(), full);
    if (widest(narrowest, page)) return;
    /* the page is full of text: the picture goes over with the rows, so they are never alone */
    last.classList.add('bk-break');
    size(narrowest);
    const next = firstColumn(last);
    if (widest(narrowest, next)) return;
    /* too low a window even for that (a phone on its side): the picture as large as its own page allows */
    picture.style.width = '';
    picture.style.maxHeight = '';
    fit(last, h);
    size(Math.floor(picture.getBoundingClientRect().width));
  }

  /* ---------- turning ---------- */
  const pageOf = e => Math.floor((firstColumn(e) ?? 0) / per);
  function show(s, voice) {
    spread = aim = Math.max(0, Math.min(spreads() - 1, s));
    /* the player's card stays open when it is the voice that turns */
    count.dataset.by = voice ? 'voice' : '';
    main.scrollTop = 0; main.scrollLeft = spread * stride;
    count.textContent = `${spread + 1} / ${spreads()}`;
    fill.style.width = (spread + 1) / spreads() * 100 + '%';
    prev.disabled = !spread; next.disabled = spread >= spreads() - 1;
    /* a control that just became disabled must not drop the keyboard focus */
    if (document.activeElement === document.body && (prev.disabled || next.disabled) && lastUsed) (prev.disabled ? next : prev).focus({ preventScroll: true });
    lastUsed = null;
    let current = -1;
    heads.forEach((h, i) => { if (pageOf(h) <= spread) current = i; });
    toc.querySelectorAll('button').forEach((b, i) => i - 1 === current ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
  }
  let lastUsed = null, turning = null, soft = null, aim = 0;
  const turned = () => document.dispatchEvent(new CustomEvent('bk:turn', { detail: { spread: aim } }));
  function settled(section, voice) {
    at = section ? { b: blocks.indexOf(section), f: 0 } : anchorOf(spread);
    store.set(KEY, JSON.stringify({ ...at, v: 2 }));
    /* only when the address really changes (apps watch it); Safari throws if it changes too often */
    const hash = section ? '#' + section.id : '';
    if (location.hash !== hash) try { history.replaceState(history.state, '', location.pathname + location.search + hash); } catch {}
    /* pages the voice turns are not announced over it */
    if (!voice) said.textContent = T.page(spread + 1, spreads());
  }
  function go(s, section, voice) {
    s = Math.max(0, Math.min(spreads() - 1, s));
    if (!voice) closeShare();
    if (s === aim) return;
    const forward = s > aim, next = Math.abs(s - aim) === 1;
    aim = s;
    if (!voice) turned();
    const apply = () => { show(aim, voice); settled(section, voice); };
    cancelAnimationFrame(tween); tween = 0;
    turning?.skipTransition();
    if (plain || document.hidden) return apply();
    /* a reader who asks for less motion gets a short soft slide with a fade, not the turn */
    if (still.matches) { apply(); soft?.cancel(); soft = main.animate([{ opacity: .25, transform: `translateX(${forward ? 28 : -28}px)` }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'ease-out' }); return; }
    /* on a phone the next page slides in by scrolling, as under a finger: no extra layers and no snapshots */
    if (phone) {
      const from = main.scrollLeft;
      apply();
      if (next) { main.scrollLeft = from; slide(spread * stride, () => {}); }
      return;
    }
    if (!document.startViewTransition) { apply(); main.classList.remove('bkfade'); void main.offsetWidth; main.classList.add('bkfade'); return; }
    root.classList.add('bk-turning'); root.classList.toggle('bk-backward', !forward);
    const t = turning = document.startViewTransition(() => {
      apply();
      edge.className = 'bkedge';
      void edge.offsetWidth;
      edge.className = 'bkedge on ' + (forward ? 'fwd' : 'back');
    });
    t.ready.catch(() => {});
    t.finished.finally(() => { if (turning !== t) return; turning = null; edge.className = 'bkedge'; root.classList.remove('bk-turning', 'bk-backward'); });
  }

  /* ---------- contents ---------- */
  function buildToc() {
    const item = (text, page, fn) => {
      const li = el('li'), b = el('button', '', { type: 'button' }), a = el('span'), z = el('span');
      a.textContent = text; z.textContent = page; b.append(a, z); li.append(b);
      b.addEventListener('click', e => { openToc(false); fn(); if (!e.detail) contents.focus({ preventScroll: true }); else b.blur(); });
      return li;
    };
    toc.replaceChildren(item(T.top, 1, () => go(0)), ...heads.map(h => item(h.textContent, pageOf(h) + 1, () => go(pageOf(h), h))));
  }
  function openToc(open) {
    toc.hidden = !open; contents.setAttribute('aria-expanded', String(open));
    if (open) (toc.querySelector('[aria-current]') || toc.querySelector('button'))?.focus({ preventScroll: true });
  }
  contents.addEventListener('click', () => openToc(toc.hidden));
  listen(window, 'click', e => {
    const b = e.detail && e.target instanceof Element && e.target.closest('.bknav button, .pop summary');
    if (b) b.blur();
  });
  prev.addEventListener('click', () => { lastUsed = prev; go(aim - 1); });
  next.addEventListener('click', () => { lastUsed = next; go(aim + 1); });

  const shareOpen = () => document.querySelector('.pop[open]');
  function closeShare() { document.querySelectorAll('.pop[open]').forEach(d => { d.open = false; }); }

  /* ---------- clicks, keys, swipes ---------- */
  /* which touches are a page's: not on a control, not while text is selected or zoomed, and not at the very edge of
     the screen, where the browser's own swipe goes back */
  const OWN = 'a,button,input,select,textarea,summary,label,form,details,iframe,audio,video,[role=button],.share,.listen,.player,.bktop,.bkfoot,.bktoc,nav';
  let down = null, swiped = 0;
  listen(window, 'pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: Date.now(), busy: !!getSelection().toString() || !toc.hidden || !!shareOpen() }; }, true);
  listen(window, 'click', e => {
    if (!on) return;
    if (!toc.hidden && !e.target.closest('.bktoc,.bkcontents')) return openToc(false);
    const d = down; down = null;
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !(e.target instanceof Element) || e.target.closest(OWN)) return;
    if (!d || d.busy || Date.now() - swiped < 500 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || Date.now() - d.t > 600 || getSelection().toString()) return;
    if (e.clientY > innerHeight - dockHeight()) return;
    go(aim + (e.clientX > root.clientWidth / 2 ? 1 : -1));
  });
  listen(window, 'keydown', e => {
    if (!on) return;
    if (e.key === 'Escape' && !toc.hidden) { openToc(false); contents.focus(); return; }
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target instanceof Element ? e.target : document.body;
    if (t.closest('input,select,textarea,[contenteditable],.player,.bktoc,nav .links')) return;
    if (e.key === ' ' && t.closest('a,button,summary,[role=button]')) return;
    const step = e.key === ' ' ? (e.shiftKey ? -1 : 1) : e.shiftKey ? 0 : e.key === 'ArrowRight' || e.key === 'PageDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 0;
    if (step) { e.preventDefault(); go(aim + step); }
    else if (!e.shiftKey && (e.key === 'Home' || e.key === 'End')) { e.preventDefault(); go(e.key === 'Home' ? 0 : spreads() - 1); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') e.preventDefault();
  });
  let touch = null, tween = 0;
  const EDGE = 24;
  function slide(to, done) {
    cancelAnimationFrame(tween);
    const from = main.scrollLeft, begun = performance.now(), time = still.matches ? 160 : 240;
    const step = now => {
      const p = time ? Math.min(1, Math.max(0, now - begun) / time) : 1;
      main.scrollLeft = from + (to - from) * (1 - (1 - p) ** 3);
      if (p < 1) tween = requestAnimationFrame(step); else { tween = 0; done(); }
    };
    step(begun);
  }
  listen(window, 'touchstart', e => {
    if (touch?.drag) slide(spread * stride, () => {});
    const x = e.touches[0].clientX;
    touch = on && e.touches.length === 1 && e.target instanceof Element && !e.target.closest('input,textarea,select,.player,.bktoc,.bktop,.bkfoot,nav')
      && !getSelection().toString() && toc.hidden && !shareOpen() && x > EDGE && x < root.clientWidth - EDGE && (window.visualViewport?.scale || 1) <= 1.05
      ? { x, y: e.touches[0].clientY, seen: [[x, e.timeStamp]], drag: false } : null;
  }, { passive: true });
  /* the page follows the finger (in WeChat it turns when the finger lifts) */
  listen(window, 'touchmove', e => {
    if (!touch) return;
    if (e.touches.length !== 1 || getSelection().toString()) { const was = touch.drag; touch = null; if (was) slide(spread * stride, () => {}); return; }
    const x = e.touches[0].clientX, dx = x - touch.x, dy = e.touches[0].clientY - touch.y;
    if (!touch.drag) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.2) { touch = null; return; }
      touch.drag = true; turning?.skipTransition(); cancelAnimationFrame(tween); tween = 0; show(aim);
    }
    const end = !spread && dx > 0 || spread >= spreads() - 1 && dx < 0; /* nothing there: it gives only a little */
    if (!plain) main.scrollLeft = spread * stride - (end ? dx * .25 : dx);
    touch.seen.push([x, e.timeStamp]); if (touch.seen.length > 5) touch.seen.shift();
  }, { passive: true });
  function release(e, cancelled) {
    const t = touch; touch = null;
    if (!t?.drag) return;
    swiped = Date.now();
    const x = e.changedTouches[0].clientX, dx = x - t.x, [x0, t0] = t.seen[0], speed = (x - x0) / Math.max(1, e.timeStamp - t0);
    const far = Math.abs(dx) > stride * .2 ? Math.sign(dx) : 0, flick = Math.abs(speed) > .35 && Math.abs(dx) > 24 ? Math.sign(speed) : 0;
    const way = cancelled ? 0 : -(flick || far), to = Math.max(0, Math.min(spreads() - 1, spread + (way && way === -Math.sign(dx) ? way : 0)));
    const moved = to !== spread;
    if (plain) return go(to);
    aim = to;
    if (moved) document.dispatchEvent(new CustomEvent('bk:turn', { detail: { spread: to } }));
    slide(to * stride, () => { show(to); if (moved) settled(); });
  }
  listen(window, 'touchend', e => release(e, false), { passive: true });
  listen(window, 'touchcancel', e => release(e, true), { passive: true });

  /* find-in-page, Tab and screen readers scroll the article themselves: settle on the page they went to */
  let settle;
  main.addEventListener('scroll', () => {
    if (!on || touch?.drag || tween) return;
    clearTimeout(settle);
    settle = setTimeout(() => {
      if (!on || touch?.drag || tween || Math.abs(main.scrollLeft - spread * stride) < 2 && !main.scrollTop) return;
      const s = Math.floor((main.scrollLeft + stride / 2) / stride);
      show(s); turned(); at = anchorOf(spread); store.set(KEY, JSON.stringify({ ...at, v: 2 }));
    }, 60);
  });
  main.addEventListener('focusin', e => {
    if (!on || !e.target.matches(':focus-visible')) return;
    const r = e.target.getClientRects()[0];
    if (r) requestAnimationFrame(() => { const s = Math.floor(column(e.target.getClientRects()[0] || r) / per); if (s !== spread) { show(s); turned(); at = anchorOf(spread); } else main.scrollLeft = spread * stride; });
  });

  /* the other language opens at the same place */
  (language || main).querySelectorAll('.langmenu a, .lang a').forEach(a => a.addEventListener('click', () => store.set(KEY, JSON.stringify({ ...at, v: 2 }))));

  let again, lastW = root.clientWidth, lastH = stable();
  const relayout = () => { clearTimeout(again); again = setTimeout(layout, 120); };
  /* the address bar coming or going changes neither of these, so the pages stay as they are */
  listen(window, 'resize', () => {
    if (root.clientWidth === lastW && stable() === lastH) return;
    lastW = root.clientWidth; lastH = stable(); relayout();
  });
  /* the reader's text size changed */
  const probe = el('div', '', { 'aria-hidden': 'true' });
  probe.style.cssText = 'position:fixed;left:0;top:0;width:10rem;height:1px;visibility:hidden;pointer-events:none';
  document.body.append(probe);
  let probeW = probe.offsetWidth;
  const sized = new ResizeObserver(() => { if (probe.offsetWidth !== probeW) { probeW = probe.offsetWidth; relayout(); } });
  sized.observe(probe);
  const watched = [sized];
  /* the audio player opened, closed or grew: keep the pages above it */
  const player = document.getElementById('player');
  if (player) {
    let h = dockHeight();
    const watch = () => { const now = dockHeight(); if (now !== h) { h = now; layout(); } };
    const size = new ResizeObserver(watch), shown = new MutationObserver(watch);
    size.observe(player); shown.observe(player, { attributes: true, attributeFilter: ['hidden'] });
    watched.push(size, shown);
  }
  listen(window, 'hashchange', () => { const h = heads.find(x => '#' + x.id === location.hash); if (h && on) go(pageOf(h), h); });

  /* ---------- start ---------- */
  async function start() {
    const linked = heads.find(x => '#' + x.id === location.hash);
    try {
      const s = JSON.parse(store.get(KEY));
      if (s && s.b >= 0 && s.f >= 0) {
        /* a place saved when the article still opened with its picture: count without the blocks taken away */
        const cut = Number(main.querySelector(':scope > .backtop')?.dataset.cut) || 0, k = blocks.findIndex(e => e.matches('.arthead')) + 1;
        at = s.v === 2 || s.b < k ? s : s.b >= k + cut ? { b: s.b - cut, f: s.f } : { b: 0, f: 0 };
      }
    } catch {}
    if (linked) at = { b: blocks.indexOf(linked), f: 0 };
    const images = [...main.querySelectorAll('img')];
    images.forEach(i => { i.loading = 'eager'; });
    const ready = () => Promise.race([
      Promise.all([document.fonts?.ready, ...images.map(i => i.complete ? null : new Promise(r => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); }))]),
      new Promise(r => setTimeout(r, 3500)),
    ]);
    await ready();
    if (signal.aborted) return;
    on = true;
    root.classList.add('bk');
    typeset();
    layout();
    await ready(); /* laying out may have asked for more fonts */
    if (signal.aborted) return;
    layout();
    root.classList.remove('bk-wait');
    images.forEach(i => { if (!i.complete) i.addEventListener('load', relayout, { once: true }); });
    if (document.fonts) listen(document.fonts, 'loadingdone', relayout);
  }

  listen(document, 'page:leave', () => {
    on = false; life.abort(); clearTimeout(again); clearTimeout(settle); cancelAnimationFrame(tween); turning?.skipTransition();
    for (const o of watched) o.disconnect();
    window.reader = null;
  });
  /* for reading along (_follow.js) */
  window.reader = {
    get on() { return on; }, get spread() { return aim; }, get per() { return per; },
    column,
    busy: () => !!touch || !toc.hidden || !!shareOpen() || !!getSelection().toString(),
    /* still: without the turning motion */
    turn: (s, still) => { if (!still) return go(s, undefined, true); if (s !== spread) { show(s, true); settled(undefined, true); } },
  };

  start().catch(e => { console.error(e); on = false; root.classList.remove('bk', 'bk-wait'); });
}

const ASSETS = `<style>${CSS}</style><script>(()=>{const open=${book};document.readyState==='loading'?document.addEventListener('DOMContentLoaded',open):open()})()</script>`;

/* wraps the inside of <main class="post"> */
export const asBook = body => `${WAIT}${sections(body)}\n${ASSETS}`;
