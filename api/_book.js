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
.bktop,.bkfoot,.bktoc,.bkedge,.bksaid,.bkart{display:none}
/* the end of a post: a hairline and one quiet row of share icons; the way back is at the top */
.post>p.backtop{margin:0 0 18px;font:400 .9rem/1.3 Inter,"PingFang SC","Microsoft YaHei",sans-serif}html.bk .post>p.backtop{display:none}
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
html.bk main.post{position:fixed;z-index:1;left:0;top:0;width:100%;height:var(--bk-view);box-sizing:border-box;max-width:none;margin:0;padding:var(--bk-head) var(--bk-side) var(--bk-base);overflow:hidden;column-count:var(--bk-n);column-width:auto;column-gap:var(--bk-gap);column-fill:auto;scroll-behavior:auto;orphans:2;widows:2;background:#f7f6f3;overflow-wrap:break-word}
/* the centre fold is only hinted */
html.bk.bk-two main.post{background:linear-gradient(90deg,transparent calc(50% - 40px),rgba(60,40,30,.022) calc(50% - 6px),rgba(60,40,30,.06) 50%,rgba(60,40,30,.012) calc(50% + 2px),transparent calc(50% + 26px)) #f7f6f3}
html.bk .post:lang(en){font-family:Newsreader,Georgia,"Times New Roman",serif;font-weight:400;font-size:1.22rem;line-height:1.6;hyphens:manual}
html.bk .post:lang(zh){font-size:1.0625rem;line-height:1.85}
html.bk .post:lang(zh)>p.bk-just{text-align:justify}
html.bk .post p,html.bk .post>ul,html.bk .post blockquote{margin-bottom:.9em}
html.bk .post h2{margin:1.3em 0 .6em;font-size:1.55rem;break-after:avoid;break-inside:avoid}
html.bk .post:lang(zh) h2{font-size:1.4rem}
html.bk .post h3{margin:1.2em 0 .5em;break-after:avoid;break-inside:avoid}
html.bk .post .bk-break{break-before:column;-webkit-column-break-before:always;margin-top:0}
html.bk .post figure{margin:6px 0 1em;break-inside:avoid;-webkit-column-break-inside:avoid;page-break-inside:avoid}
html.bk .post figure img,html.bk .post>img,html.bk .post>p>img{display:block;width:auto;height:auto;max-width:100%;max-height:calc(var(--bk-h) * .6);margin:0 auto;object-fit:contain;break-inside:avoid}
html.bk .post figcaption{font-size:.84rem;line-height:1.5;break-before:avoid;text-align:left}
html.bk .post iframe{max-height:calc(var(--bk-h) * .6);break-inside:avoid}
html.bk .post pre{white-space:pre-wrap}

/* ---- the opening: the picture fills the left page (the upper part on a phone), the title page faces it ---- */
html.bk.bk-art main.post::before{content:"";display:block;height:var(--bk-skip)}
html.bk.bk-art.bk-two main.post::before{height:100%;break-after:column;-webkit-column-break-after:always}
html.bk .post .bk-cover{display:block;position:absolute;left:0;top:var(--bk-head);width:100%;height:var(--bk-art);margin:0;background:#000}
html.bk.bk-two .post .bk-cover{top:0;width:var(--bk-unit);height:100%}
html.bk .post .bk-cover img{display:block;width:100%;height:100%;max-width:none;max-height:none;margin:0;object-fit:cover}
html.bk .post .bk-cover figcaption{position:absolute;top:calc(100% + 8px);left:var(--bk-side);width:var(--bk-cw);margin:0;background:transparent;font-size:.74rem;line-height:1.45;text-wrap:pretty}
html.bk.bk-two .post .bk-cover figcaption{top:auto;bottom:var(--bk-base);left:calc(var(--bk-unit) + var(--bk-side))}
html.bk .post .arthead{margin:0;padding:0;break-inside:avoid}
html.bk .post .arthead.bk-title{margin-top:var(--bk-mid)}
html.bk .post .arttop{min-height:0}
html.bk .post .arthead h1{font-size:var(--bk-h1);margin-top:14px;break-after:avoid;hyphens:manual}
html.bk .post .arthead h1 .rest{margin-top:.25em;font-size:.47em}
html.bk .post:lang(zh) .arthead h1{font-size:var(--bk-h1)}
html.bk .post:lang(zh) .arthead h1 .rest{font-size:.66em}
html.bk .post .arthead .dek{margin-top:var(--bk-air);font-size:clamp(1.02rem,.5rem + 1.3vh,1.27rem);hyphens:manual}
html.bk .post .arthead .actions{margin-top:var(--bk-air)}
html.bk .post .arthead .actions .sharepanel{top:auto;bottom:calc(100% + 6px)}
/* a short window (a small phone, or the player open): the title page is set tighter */
html.bk.bk-tight .post .arthead h1{margin-top:6px;font-size:calc(var(--bk-h1) * .84)}
html.bk.bk-tight .post:lang(en) .arthead h1 .rest{font-size:max(1rem,.5em)}
html.bk.bk-tight .post .arthead .dek{margin-top:10px;font-size:.98rem;line-height:1.45}
html.bk.bk-tight .post .arthead .actions{margin-top:8px}
html.bk.bk-tight .post .arthead .play{width:48px;height:48px}
html.bk.bk-tight .post .bk-cover figcaption{font-size:.66rem;line-height:1.35}
html.bk .post .tags:empty{display:none}
html.bk .post>.share{break-inside:avoid;break-before:avoid}
html.bk .post figure.bk-last{margin-bottom:0}
html.bk .post figure.bk-last img{margin-left:0;margin-right:0}
/* when even a smaller picture leaves no room: two words, each opening its menu */
html.bk .bksaid{display:block;position:fixed;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
html.bk .bktop,html.bk .bkfoot{display:flex;position:fixed;z-index:19;left:var(--bk-from,0px);right:0;align-items:center;justify-content:space-between;gap:8px;font:400 .84rem/1 Inter,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;color:var(--mute);padding:0 calc(var(--bk-side) - 12px)}
html.bk .bktop{top:0;height:var(--bk-head);padding-top:env(safe-area-inset-top)}
html.bk .bkfoot{bottom:var(--bk-dock,0px);height:var(--bk-base)}
html.bk.bk-art:not(.bk-two) .bktop{background:#f7f6f3}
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

/* ---- the page turn: the old sheet is drawn away with a soft shadow at its edge ---- */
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
html.bk .bkfade{animation:bk-fade .2s ease-out}
@keyframes bk-fade{from{opacity:.2}}
}
@media screen and (max-width:600px){
.bkright{gap:2px;margin-right:0}
html.bk .bktop,html.bk .bkfoot{padding:0 calc(var(--bk-side) - 12px);font-size:.8rem}
html.bk .post:lang(en){font-size:1.13rem;line-height:1.55}
}
@media screen and (prefers-reduced-motion:reduce){.bkprog i{transition:none}html.bk .bkfade{animation:none}}`;

function book() {
  const root = document.documentElement, main = document.querySelector('main.post'), nav = document.querySelector('nav');
  const zh = root.lang.startsWith('zh');
  const T = zh ? { prev: '上一页', next: '下一页', toc: '目录', top: '开头', page: (a, b) => `第 ${a} 页，共 ${b} 页` }
    : { prev: 'Previous page', next: 'Next page', toc: 'Contents', top: 'Beginning', page: (a, b) => `Page ${a} of ${b}` };
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  const KEY = 'book:at:' + location.pathname;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const el = (tag, cls, attrs = {}) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
  const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;

  /* the player (if this post has audio) belongs to the window, not to a page */
  for (const id of ['player', 'pl-audio']) { const e = document.getElementById(id); if (e) document.body.append(e); }

  /* everything the article is made of, in order; the same list in both languages */
  const blocks = [...main.children].filter(e => !/^(SCRIPT|STYLE)$/.test(e.tagName));
  const heads = blocks.filter(e => e.tagName === 'H2' && e.id);
  const isHeader = e => e.matches('.arthead, img.cover, .backtop');

  /* ---------- controls ---------- */
  const language = main.querySelector('.langmenu');

  /* one quiet line above the pages and one below: the way back and the language at the top */
  const edge = el('div', 'bkedge', { 'aria-hidden': 'true' });
  const spacer = el('div', '', { 'aria-hidden': 'true' });
  spacer.style.cssText = 'position:absolute;top:0;width:1px;height:1px;visibility:hidden';
  const said = el('div', 'bksaid', { role: 'status' });
  const toc = el('ul', 'bktoc', { id: 'bktoc', 'aria-label': T.toc }); toc.hidden = true;
  const top = el('div', 'bktop'), right = el('div', 'bkright'), back = el('a', 'bkback', { href: '/blog' });
  back.textContent = main.querySelector(':scope > .backtop a')?.textContent || '← Blog';
  if (language) right.append(language);
  top.append(back, right);
  const bar = el('div', 'bkfoot');
  bar.innerHTML = `<button type="button" class="bkbtn bkcontents" aria-expanded="false" aria-controls="bktoc">${T.toc}</button><div class="bknav"><button type="button" class="bkbtn bkprev" aria-label="${T.prev}" title="${T.prev}">${icon('M19 12H5M11 6l-6 6 6 6')}</button><span class="bkcount" aria-hidden="true"></span><button type="button" class="bkbtn bknext" aria-label="${T.next}" title="${T.next}">${icon('M5 12h14M13 6l6 6-6 6')}</button></div><div class="bkprog" aria-hidden="true"><i></i></div>`;
  const $ = s => bar.querySelector(s);
  const prev = $('.bkprev'), next = $('.bknext'), contents = $('.bkcontents'), count = $('.bkcount'), fill = $('.bkprog i');
  if (!heads.length) contents.style.visibility = 'hidden';
  main.after(top, toc, bar, said);
  document.body.append(edge);
  if (zh) main.querySelectorAll(':scope > p:not(.tags)').forEach(p => { if (p.textContent.length > 30 && !/[A-Za-z][A-Za-z'’.-]* +[A-Za-z]/.test(p.textContent)) p.classList.add('bk-just'); });

  /* ---------- the opening picture ---------- */
  let art = null;
  /* is the cover the same picture as the article's first one? compare them small */
  const look = img => {
    const c = el('canvas'); c.width = c.height = 16;
    const g = c.getContext('2d', { willReadFrequently: true }), s = Math.min(img.naturalWidth, img.naturalHeight);
    g.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 16, 16);
    return g.getImageData(0, 0, 16, 16).data;
  };
  const alike = (a, b) => { try { const x = look(a), y = look(b); return x.reduce((n, v, i) => n + Math.abs(v - y[i]), 0) / x.length < 14; } catch { return false; } };
  function findArt() {
    const cover = main.querySelector(':scope > img.cover');
    const first = blocks.find(e => !isHeader(e)), figure = first?.tagName === 'FIGURE' && first.querySelector('img') ? first : null;
    if (figure && (!cover || alike(cover, figure.querySelector('img')))) art = figure;
    else if (cover) {
      art = el('figure', 'bkart');
      const img = el('img', '', { alt: cover.alt }); img.src = cover.src;
      art.append(img); main.prepend(art);
    }
    art?.classList.add('bk-cover');
  }

  /* ---------- where things are ---------- */
  let on = false, per = 1, pages = 1, spread = 0, stride = 1, unit = 1, side = 0, at = { b: 0, f: 0 };
  const spreads = () => Math.max(1, Math.ceil(pages / per));
  const rects = e => {
    if (e === art) return [];
    if (/^(P|H1|H2|H3|UL|OL|BLOCKQUOTE|PRE)$/.test(e.tagName) && e.textContent.trim()) {
      const r = document.createRange(); r.selectNodeContents(e);
      const list = [...r.getClientRects()].filter(x => x.width > 0 && x.height > 0);
      if (list.length) return list;
    }
    return [...e.getClientRects()].filter(x => x.height > 0);
  };
  const origin = () => main.getBoundingClientRect().left + side - main.scrollLeft;
  const column = rect => Math.max(0, Math.floor((rect.left - origin() + Math.min(side, 8)) / unit));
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
    main.querySelectorAll('.bk-break,.bk-title,.bk-last').forEach(e => e.classList.remove('bk-break', 'bk-title', 'bk-last'));
    if (shareBox) shareBox.style.width = '';
    main.querySelectorAll('img').forEach(i => { i.style.maxHeight = ''; });
    main.querySelectorAll('figcaption').forEach(c => c.removeAttribute('style'));
  }
  function layout() {
    if (!on) return;
    scrollTo({ top: 0, behavior: 'instant' });
    const vw = root.clientWidth, vh = stable(), small = vw < 600, dock = dockHeight(), view = vh - dock;
    per = vw >= 1100 && vw > vh ? 2 : 1;
    root.classList.toggle('bk-two', per === 2);
    root.classList.toggle('bk-art', !!art);
    stride = vw; unit = vw / per;
    const cw = Math.floor(per === 2 ? Math.min(552, unit - 2 * Math.max(56, unit * .11)) : Math.min(600, vw - 2 * (small ? 22 : 56)));
    side = (unit - cw) / 2;
    const headH = small ? 52 : Math.round(Math.min(80, Math.max(52, view * .09))), base = small ? 56 : Math.round(Math.min(80, Math.max(56, view * .09)));
    const h = Math.max(120, view - headH - base);
    set('--bk-dock', dock + 'px'); set('--bk-view', view + 'px'); set('--bk-n', per); set('--bk-h', h + 'px');
    set('--bk-head', headH + 'px'); set('--bk-base', base + 'px'); set('--bk-side', side + 'px'); set('--bk-gap', side * 2 + 'px');
    set('--bk-unit', unit + 'px'); set('--bk-cw', cw + 'px');
    set('--bk-air', Math.round(Math.min(30, Math.max(12, h * .036))) + 'px');
    set('--bk-h1', (zh ? Math.min(46, Math.max(28, cw * (small ? .087 : .082))) : Math.min(58, Math.max(32, cw * (small ? .11 : .104), 0), Math.max(32, h * .1))) + 'px');
    set('--bk-mid', '0px'); set('--bk-art', Math.round(view * .4) + 'px'); set('--bk-skip', '0px');

    /* start afresh, then place the forced breaks one at a time (each moves what follows) */
    reset();
    spacer.remove();
    main.scrollLeft = 0;
    /* a picture and its caption always fit on one page, the caption as wide as the picture */
    main.querySelectorAll('figure').forEach(f => { if (f !== art) fit(f, h); });
    /* the title page: date, title, standfirst, play and share; the text begins on the next page */
    const body = blocks.findIndex(e => e !== art && !isHeader(e));
    const title = blocks.slice(0, body < 0 ? blocks.length : body).filter(e => e !== art && e.getClientRects().length && e.getBoundingClientRect().height);
    const caption = art?.querySelector('figcaption'), capHeight = () => caption ? caption.offsetHeight + 16 : 0;
    const tall = () => title.length ? title.at(-1).getBoundingClientRect().bottom - title[0].getBoundingClientRect().top : 0;
    if (body > 0) blocks[body].classList.add('bk-break');
    const least = Math.max(100, view * .17), room = () => h - capHeight() - tall() - (per === 1 && art ? least + 26 : 0);
    root.classList.remove('bk-tight');
    if (title.length && (room() < 0 || per === 1 && art && h - capHeight() - tall() - 26 < view * (vw > vh ? .38 : .24))) root.classList.add('bk-tight');
    const capH = capHeight(), titleH = tall(), fits = room() >= 0;
    if (title.length) title[0].classList.add('bk-title');
    if (per === 1 && art) {
      /* the picture takes what the title leaves; if that is too little, it has the first page to itself */
      const picture = Math.round(!title.length ? view * .4 : fits ? Math.min(view * .5, h - titleH - capH - 26) : Math.max(80, h - capH - 14));
      set('--bk-art', picture + 'px'); set('--bk-skip', picture + capH + 14 + 'px');
    } else if (title.length) set('--bk-mid', Math.max(0, (h - capH - titleH) * (per === 2 ? .42 : .35)) + 'px');
    /* a picture that just misses the rest of a page shrinks into it, rather than leaving a hole */
    blocks.forEach((f, i) => {
      if (f === art || f.tagName !== 'FIGURE' || !i) return;
      const prior = blocks[i - 1], c = lastColumn(prior);
      if (c === null || firstColumn(f) === c) return;
      const floor = main.getBoundingClientRect().top + parseFloat(getComputedStyle(main).paddingTop) + h;
      const free = floor - Math.max(...rects(prior).filter(r => column(r) === c).map(r => r.bottom)) - 34;
      if (free < Math.max(170, h * .28)) return;
      fit(f, free);
      const img = f.querySelector('img');
      if (firstColumn(f) !== c || img && img.getBoundingClientRect().height < Math.max(170, h * .26)) fit(f, h);
    });
    /* no heading left behind at the foot of a page */
    for (let i = 0; i < blocks.length - 1; i++) {
      const e = blocks[i];
      if (!/^H[23]$/.test(e.tagName) || blocks[i + 1] === art) continue;
      if (lastColumn(e) !== firstColumn(blocks[i + 1])) e.classList.add('bk-break');
    }
    closing(h);
    pages = 1 + Math.max(0, ...blocks.map(e => lastColumn(e) ?? 0));
    spacer.style.left = spreads() * stride - 1 + 'px';
    main.append(spacer);
    buildToc();
    show(at.b || at.f ? Math.min(spreads() - 1, Math.floor(columnOf(at) / per)) : 0);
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
  /* The block at the end: under the last picture (which gives up some height for it) or the last paragraph, never a
     page of its own. */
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
    while (from > 0 && blocks[from - 1].matches('.tags')) from--;
    let k = from - 1;
    while (k > 0 && firstColumn(blocks[k]) === null) k--;
    const last = blocks[k], picture = last.tagName === 'FIGURE' && last !== art ? last.querySelector('img') : null;
    /* the narrowest the row can be: six icons */
    const tap = () => parseFloat(shareBox && getComputedStyle(shareBox).getPropertyValue('--tap')) || 40, need = () => 6 * tap() - (tap() - 18);
    const rest = () => blocks.slice(from).filter(e => e.getClientRects().length);
    const under = () => { const c = lastColumn(last); return rest().every(e => [...e.getClientRects()].every(r => column(r) === c)); };
    const align = () => {
      const width = picture ? Math.max(need(), picture.getBoundingClientRect().width) + 'px' : '';
      if (shareBox) shareBox.style.width = width;
      const caption = last.querySelector?.('figcaption'); if (picture && caption) caption.style.marginLeft = caption.style.marginRight = '0';
      trim();
    };
    /* try the picture at ever smaller heights, but not narrower than what has to fit beside it */
    const shrink = narrowest => {
      if (under()) return true;
      if (!picture) return false;
      const ratio = picture.naturalWidth / picture.naturalHeight || 1.6;
      for (let height = picture.getBoundingClientRect().height - 16; height * ratio >= narrowest; height -= 16) {
        picture.style.maxHeight = height + 'px';
        const caption = last.querySelector('figcaption'); if (caption) caption.style.width = Math.min(last.clientWidth, Math.max(240, height * ratio)) + 'px';
        align();
        if (under()) return true;
      }
      return false;
    };
    if (picture) last.classList.add('bk-last');
    align();
    const full = picture?.style.maxHeight || '';
    if (shrink(need())) return;
    /* the page is full of text: the picture goes over with the row, so the row is never alone */
    if (picture) picture.style.maxHeight = full;
    last.classList.add('bk-break'); align();
    if (shrink(need())) return;
    if (picture) { const row = getComputedStyle(shareBox); picture.style.maxHeight = full; fit(last, h - shareBox.offsetHeight - parseFloat(row.marginTop) - parseFloat(row.marginBottom) - 16); align(); }
  }

  /* ---------- turning ---------- */
  const pageOf = e => Math.floor((firstColumn(e) ?? 0) / per);
  function show(s) {
    spread = aim = Math.max(0, Math.min(spreads() - 1, s));
    main.scrollTop = 0; main.scrollLeft = spread * stride;
    count.textContent = `${spread + 1} / ${spreads()}`;
    fill.style.width = (spread + 1) / spreads() * 100 + '%';
    /* beside the full-page picture the two lines keep to the right-hand page */
    set('--bk-from', art && per === 2 && !spread ? unit + 'px' : '0px');
    prev.disabled = !spread; next.disabled = spread >= spreads() - 1;
    /* a control that just became disabled must not drop the keyboard focus */
    if (document.activeElement === document.body && (prev.disabled || next.disabled) && lastUsed) (prev.disabled ? next : prev).focus({ preventScroll: true });
    lastUsed = null;
    let current = -1;
    heads.forEach((h, i) => { if (pageOf(h) <= spread) current = i; });
    toc.querySelectorAll('button').forEach((b, i) => i - 1 === current ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
  }
  let lastUsed = null, turning = null, soft = null, aim = 0;
  function settled(section) {
    at = section ? { b: blocks.indexOf(section), f: 0 } : anchorOf(spread);
    store.set(KEY, JSON.stringify(at));
    history.replaceState(history.state, '', location.pathname + location.search + (section ? '#' + section.id : ''));
    said.textContent = T.page(spread + 1, spreads());
  }
  function go(s, section) {
    s = Math.max(0, Math.min(spreads() - 1, s));
    closeShare();
    if (s === aim) return;
    const forward = s > aim;
    aim = s;
    const apply = () => { show(aim); settled(section); };
    cancelAnimationFrame(tween); tween = 0;
    turning?.skipTransition();
    /* a reader who asks for less motion gets a short soft slide with a fade, not the turn */
    if (still.matches) { apply(); soft?.cancel(); soft = main.animate([{ opacity: .25, transform: `translateX(${forward ? 28 : -28}px)` }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'ease-out' }); return; }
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
  addEventListener('click', e => {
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
  addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: Date.now(), busy: !!getSelection().toString() || !toc.hidden || !!shareOpen() }; }, true);
  addEventListener('click', e => {
    if (!on) return;
    if (!toc.hidden && !e.target.closest('.bktoc,.bkcontents')) return openToc(false);
    const d = down; down = null;
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !(e.target instanceof Element) || e.target.closest(OWN)) return;
    if (!d || d.busy || Date.now() - swiped < 500 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || Date.now() - d.t > 600 || getSelection().toString()) return;
    if (e.clientY > innerHeight - dockHeight()) return;
    go(aim + (e.clientX > root.clientWidth / 2 ? 1 : -1));
  });
  addEventListener('keydown', e => {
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
  addEventListener('touchstart', e => {
    if (touch?.drag) slide(spread * stride, () => {});
    const x = e.touches[0].clientX;
    touch = on && e.touches.length === 1 && e.target instanceof Element && !e.target.closest('input,textarea,select,.player,.bktoc,.bktop,.bkfoot,nav')
      && !getSelection().toString() && toc.hidden && !shareOpen() && x > EDGE && x < root.clientWidth - EDGE && (window.visualViewport?.scale || 1) <= 1.05
      ? { x, y: e.touches[0].clientY, seen: [[x, e.timeStamp]], drag: false } : null;
  }, { passive: true });
  /* the page follows the finger */
  addEventListener('touchmove', e => {
    if (!touch) return;
    if (e.touches.length !== 1 || getSelection().toString()) { const was = touch.drag; touch = null; if (was) slide(spread * stride, () => {}); return; }
    const x = e.touches[0].clientX, dx = x - touch.x, dy = e.touches[0].clientY - touch.y;
    if (!touch.drag) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.2) { touch = null; return; }
      touch.drag = true; turning?.skipTransition(); cancelAnimationFrame(tween); tween = 0; show(aim);
    }
    const end = !spread && dx > 0 || spread >= spreads() - 1 && dx < 0; /* nothing there: it gives only a little */
    main.scrollLeft = spread * stride - (end ? dx * .25 : dx);
    touch.seen.push([x, e.timeStamp]); if (touch.seen.length > 5) touch.seen.shift();
  }, { passive: true });
  function release(e, cancelled) {
    const t = touch; touch = null;
    if (!t?.drag) return;
    swiped = Date.now();
    const x = e.changedTouches[0].clientX, dx = x - t.x, [x0, t0] = t.seen[0], speed = (x - x0) / Math.max(1, e.timeStamp - t0);
    const far = Math.abs(dx) > stride * .2 ? Math.sign(dx) : 0, flick = Math.abs(speed) > .35 && Math.abs(dx) > 24 ? Math.sign(speed) : 0;
    const way = cancelled ? 0 : -(flick || far), to = Math.max(0, Math.min(spreads() - 1, spread + (way && way === -Math.sign(dx) ? way : 0)));
    const turned = to !== spread;
    aim = to;
    slide(to * stride, () => { show(to); if (turned) settled(); });
  }
  addEventListener('touchend', e => release(e, false), { passive: true });
  addEventListener('touchcancel', e => release(e, true), { passive: true });

  /* find-in-page, Tab and screen readers scroll the article themselves: settle on the page they went to */
  let settle;
  main.addEventListener('scroll', () => {
    if (!on || touch?.drag || tween) return;
    clearTimeout(settle);
    settle = setTimeout(() => {
      if (!on || touch?.drag || tween || Math.abs(main.scrollLeft - spread * stride) < 2 && !main.scrollTop) return;
      const s = Math.floor((main.scrollLeft + stride / 2) / stride);
      show(s); at = anchorOf(spread); store.set(KEY, JSON.stringify(at));
    }, 60);
  });
  main.addEventListener('focusin', e => {
    if (!on || !e.target.matches(':focus-visible')) return;
    const r = e.target.getClientRects()[0];
    if (r) requestAnimationFrame(() => { const s = Math.floor(column(e.target.getClientRects()[0] || r) / per); if (s !== spread) { show(s); at = anchorOf(spread); } else main.scrollLeft = spread * stride; });
  });

  /* the other language opens at the same place */
  (language || main).querySelectorAll('.langmenu a, .lang a').forEach(a => a.addEventListener('click', () => store.set(KEY, JSON.stringify(at))));

  let again, lastW = root.clientWidth, lastH = stable();
  const relayout = () => { clearTimeout(again); again = setTimeout(layout, 120); };
  /* the address bar coming or going changes neither of these, so the pages stay as they are */
  addEventListener('resize', () => {
    if (root.clientWidth === lastW && stable() === lastH) return;
    lastW = root.clientWidth; lastH = stable(); relayout();
  });
  /* the reader's text size changed */
  const probe = el('div', '', { 'aria-hidden': 'true' });
  probe.style.cssText = 'position:fixed;left:0;top:0;width:10rem;height:1px;visibility:hidden;pointer-events:none';
  document.body.append(probe);
  let probeW = probe.offsetWidth;
  new ResizeObserver(() => { if (probe.offsetWidth !== probeW) { probeW = probe.offsetWidth; relayout(); } }).observe(probe);
  /* the audio player opened, closed or grew: keep the pages above it */
  const player = document.getElementById('player');
  if (player) {
    let h = dockHeight();
    const watch = () => { const now = dockHeight(); if (now !== h) { h = now; layout(); } };
    new ResizeObserver(watch).observe(player);
    new MutationObserver(watch).observe(player, { attributes: true, attributeFilter: ['hidden'] });
  }
  addEventListener('hashchange', () => { const h = heads.find(x => '#' + x.id === location.hash); if (h && on) go(pageOf(h), h); });

  /* ---------- start ---------- */
  async function start() {
    const linked = heads.find(x => '#' + x.id === location.hash);
    try { const s = JSON.parse(store.get(KEY)); if (s && s.b >= 0 && s.f >= 0) at = s; } catch {}
    if (linked) at = { b: blocks.indexOf(linked), f: 0 };
    const images = [...main.querySelectorAll('img')];
    images.forEach(i => { i.loading = 'eager'; });
    const ready = () => Promise.race([
      Promise.all([document.fonts?.ready, ...images.map(i => i.complete ? null : new Promise(r => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); }))]),
      new Promise(r => setTimeout(r, 3500)),
    ]);
    await ready();
    findArt();
    on = true;
    root.classList.add('bk');
    layout();
    await ready(); /* laying out may have asked for more fonts */
    layout();
    root.classList.remove('bk-wait');
    images.forEach(i => { if (!i.complete) i.addEventListener('load', relayout, { once: true }); });
    document.fonts?.addEventListener('loadingdone', relayout);
  }

  start().catch(e => { console.error(e); on = false; root.classList.remove('bk', 'bk-wait'); });
}

const ASSETS = `<style>${CSS}</style><script>document.addEventListener('DOMContentLoaded',${book})</script>`;

/* wraps the inside of <main class="post"> */
export const asBook = body => `${WAIT}${sections(body)}\n${ASSETS}`;
