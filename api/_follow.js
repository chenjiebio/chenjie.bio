/* Read along: while an article's recording plays, the sentence being spoken is tinted and the pages turn with the
   voice. The times are in content/audio/<recording>.cues.json ({ duration, sentences: [[start, end, text]] }), written
   when the recording is made and tied to it by its file name. Without that file, or when its sentences are not exactly
   the article's, the page is as it was. Needs the book view (_book.js) and the player (_listen.js). */

/* the data and the script for one article; "" when there is nothing to follow. read(path) reads content/ */
export async function followAssets(read, audio) {
  if (!audio?.file) return '';
  try {
    const cues = JSON.parse(await read(audio.file.replace(/\.mp3$/, '.cues.json')) || 'null');
    if (!cues?.sentences?.length || Math.abs(cues.duration - audio.duration) > 2) return '';
    return `<script type="application/json" id="cues">${JSON.stringify(cues.sentences).replace(/</g, '\\u003c')}</script><style>${CSS}</style>\n<script>(()=>{const go=${follow};document.readyState==='loading'?document.addEventListener('DOMContentLoaded',go):go()})()</script>`;
  } catch (err) { console.error(err); return ''; }
}

/* the tint lies under the text (z-index inside the page, which is its own layer): the text itself is not touched */
const CSS = `.bkread{position:absolute;left:0;top:0;width:0;height:0;z-index:-1;pointer-events:none}
.bkread>div{position:absolute;left:0;top:0;opacity:0;transition:opacity .25s}.bkread>div.on{opacity:1}
.bkread i{position:absolute;border-radius:4px;background:rgba(189,0,92,.09)}
/* away from the page being read: the player's time becomes the way back, in the same room */
.ln-here{display:none!important}.ln-away .ln-here{display:grid!important}
.ln-mini.ln-away>span,.ln-card.ln-away .ln-times span:first-child{display:none}
.ln-mini .ln-here{width:40px;height:32px}.ln-card .ln-times .ln-here{order:4;width:34px;height:34px}
.ln-here svg{width:18px!important;height:18px!important;fill:none!important;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
@media print{.bkread{display:none}}
@media(prefers-reduced-motion:reduce){.bkread>div{transition:none}}`;

function follow() {
  const main = document.querySelector('main.post'), strip = document.querySelector('.ln-mini'), card = document.querySelector('.ln-card');
  const listen = window.listen, audio = document.getElementById('ln-audio'), data = document.getElementById('cues');
  if (!main || !strip || !card || !listen || !audio || !data) return;
  const track = JSON.parse(strip.dataset.track);
  const life = new AbortController(), signal = life.signal;
  const on = (target, name, fn) => target.addEventListener(name, fn, { signal });

  /* ---------- where each sentence is in the article: its paragraph and two positions in the paragraph's text ---------- */
  function locate(cues) {
    const paragraphs = [...main.querySelectorAll(':scope > p:not(.tags,.credit,.small,.large,.backtop), :scope > blockquote p, :scope > ul > li, :scope > ol > li')];
    const letter = /[\p{L}\p{N}]/u, plain = s => [...s].filter(c => letter.test(c)).join('').toLowerCase();
    let all = ''; const where = [];
    for (const p of paragraphs) {
      const text = p.textContent;
      for (let i = 0; i < text.length; i++) if (letter.test(text[i])) { all += text[i].toLowerCase(); where.push({ p, i }); }
    }
    let k = 0;
    const found = cues.map(([start, end, words]) => {
      const want = plain(words);
      if (!want || !all.startsWith(want, k)) return null;
      const first = where[k], last = where[k + want.length - 1];
      k += want.length;
      if (first.p !== last.p) return null;
      const text = first.p.textContent, mark = c => c && !/\s|[\p{L}\p{N}\u2014]/u.test(c);
      let from = first.i, to = last.i + 1;
      while (mark(text[from - 1])) from--;
      while (mark(text[to])) to++;
      return { start, end, p: first.p, from, to };
    });
    /* all of them, and nothing in the article left over */
    return k === all.length && found.every(Boolean) ? found : null;
  }
  const said = locate(JSON.parse(data.textContent));
  if (!said) return;

  const layer = document.createElement('div');
  layer.className = 'bkread'; layer.setAttribute('aria-hidden', 'true');
  const icon = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3v3M12 18v3M3 12h3M18 12h3M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10M12 11.5v1"/></svg>';
  const here = [strip, card.querySelector('.ln-times')].map(box => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ln-here'; b.innerHTML = icon; b.title = 'Back to the sentence being read'; b.setAttribute('aria-label', b.title);
    /* in the card it goes last: the card's styles count its time labels from the first child */
    box.insertBefore(b, box === strip ? box.querySelector('span') : null);
    b.addEventListener('click', () => { away = false; tick(); });
    return b;
  });

  /* ---------- the positions on the page (measured only when something changes) ---------- */
  let book = null, away = false, was = false, shown = -1, group = null, timer = 0;
  /* a range over positions from..to of a paragraph's text, however it has been split into nodes */
  function range(s, from = s.from, to = s.to) {
    const r = document.createRange(), walk = document.createTreeWalker(s.p, NodeFilter.SHOW_TEXT);
    let at = 0, begun = false;
    for (let n; (n = walk.nextNode());) {
      const end = at + n.length;
      if (!begun && from < end) { r.setStart(n, from - at); begun = true; }
      if (begun && to <= end) { r.setEnd(n, to - at); return r; }
      at = end;
    }
    return r;
  }
  const columnAt = (s, i) => { const r = [...range(s, i, i + 1).getClientRects()].find(q => q.width > 0); return r ? book.column(r) : null; };
  /* the columns a sentence is in, and how far through it (0..1) each new one begins */
  function parts(s) {
    if (s.parts) return s.parts;
    const first = columnAt(s, s.from) ?? 0, last = columnAt(s, s.to - 1) ?? first;
    const list = [{ at: 0, column: first }];
    for (let c = first + 1, from = s.from; c <= last; c++) {
      let lo = from, hi = s.to - 1;
      while (lo < hi) { const m = (lo + hi) >> 1, col = columnAt(s, m); if (col !== null && col >= c) hi = m; else lo = m + 1; }
      list.push({ at: (lo - s.from) / (s.to - s.from), column: c }); from = lo;
    }
    return (s.parts = list);
  }

  /* ---------- the tint: one soft box per line, in the page's own coordinates so it turns with the page ---------- */
  function draw(i) {
    const old = group;
    group = null; shown = i;
    if (old) { old.classList.remove('on'); setTimeout(() => old.remove(), 300); }
    if (i < 0) return;
    const s = said[i], base = main.getBoundingClientRect(), line = parseFloat(getComputedStyle(main).getPropertyValue('--bk-line')) || 30;
    const lines = [];
    for (const r of range(s).getClientRects()) {
      if (r.width < 1 || !r.height) continue;
      const column = book.column(r), mid = r.top + r.height / 2;
      const same = lines.find(l => l.column === column && Math.abs(l.mid - mid) < line / 2);
      if (same) { same.left = Math.min(same.left, r.left); same.right = Math.max(same.right, r.right); }
      else lines.push({ column, mid, left: r.left, right: r.right });
    }
    group = document.createElement('div');
    for (const l of lines) {
      const box = document.createElement('i'), height = line - 2;
      box.style.cssText = `left:${l.left - base.left + main.scrollLeft - 3}px;top:${l.mid - base.top + main.scrollTop - height / 2}px;width:${l.right - l.left + 6}px;height:${height}px`;
      group.append(box);
    }
    layer.append(group);
    void group.offsetWidth; group.classList.add('on');
  }

  /* ---------- what is being read at time t ---------- */
  const LEAD = .25, AFTER = .4;
  function reading(t) {
    let lo = 0, hi = said.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (said[m].start <= t + LEAD) lo = m + 1; else hi = m; }
    const i = lo - 1, s = said[i], next = said[lo];
    /* the spoken opening and the music: the first page, nothing tinted */
    if (i < 0) return { spread: 0, tint: -1, until: said[0].start - LEAD };
    const done = t > s.end + AFTER;
    /* the pause before the next sentence: its page, if it has one of its own */
    if (done && next) return { spread: Math.floor(parts(next)[0].column / book.per), tint: next.start - s.end < 1.2 ? i : -1, until: next.start - LEAD };
    const list = parts(s), time = p => s.start + (s.end - s.start) * p.at;
    let k = 0;
    while (list[k + 1] && time(list[k + 1]) <= t + LEAD) k++;
    const until = list[k + 1] ? time(list[k + 1]) - LEAD : next ? Math.min(s.end + AFTER + .05, next.start - LEAD) : s.end + AFTER + .05;
    /* the sign-off: nothing tinted, and the last page stays */
    return { spread: Math.floor(list[k].column / book.per), tint: done ? -1 : i, until: done ? Infinity : until };
  }

  const offer = yes => [strip, card].forEach(box => box.classList.toggle('ln-away', yes));
  /* cheap unless something changes: called four times a second by the player, and once more at each boundary */
  function tick(jump) {
    clearTimeout(timer);
    book = window.reader;
    if (!book?.on) return;
    const playing = listen.playing(track);
    if (playing && !was) away = false;
    was = playing;
    if (!playing) { offer(false); if (shown >= 0) draw(-1); return; }
    const t = listen.at(track), now = reading(t);
    if (book.spread === now.spread) away = false;
    /* not while the reader is doing something with the page */
    else if (!away && !book.busy()) book.turn(now.spread, jump === true);
    offer(away);
    if (now.tint !== shown) draw(now.tint);
    if (now.until < Infinity) timer = setTimeout(tick, Math.max(40, (now.until - t) / listen.rate() * 1000 + 15));
  }
  /* a page turned by hand is respected until the reader is back on the page being read */
  on(document, 'bk:turn', e => {
    if (!listen.playing(track)) return;
    away = e.detail.spread !== reading(listen.at(track)).spread;
    offer(away);
  });
  /* the pages were laid out again: measure afresh, and open at the page being read */
  on(document, 'bk:layout', () => {
    for (const s of said) s.parts = null;
    main.append(layer); layer.replaceChildren(); group = null; shown = -1;
    /* straight there: nothing turns while the pages are being made */
    tick(true);
  });
  on(document, 'listen', tick);
  on(audio, 'seeking', () => { away = false; tick(); });
  on(document, 'visibilitychange', tick);
  on(document, 'page:leave', () => { life.abort(); clearTimeout(timer); });
  if (window.reader?.on) { main.append(layer); tick(); }
}
