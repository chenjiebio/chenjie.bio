/* The navigation on every page: which item is selected, and the full-screen menu on small screens. */
(() => {
  const nav = document.querySelector('nav'), box = nav?.querySelector('.links'), button = nav?.querySelector('.menu');
  if (!box) return;
  const links = [...box.querySelectorAll('a')], root = document.documentElement;
  const mark = (link, kind = 'location') => links.forEach(a => {
    if (a !== link) a.removeAttribute('aria-current'); else if (a.getAttribute('aria-current') !== kind) a.setAttribute('aria-current', kind);
  });

  /* items that are pages of their own, marked on the page and on the pages under it */
  const path = location.pathname.replace(/(index)?\.html$/, '').replace(/(.)\/$/, '$1');
  const view = new URLSearchParams(location.search);
  const name = path === '/api' ? (view.get('view') === 'updates' ? 'updates' : view.get('op')) : path.split('/')[1];
  /* /updates and /publications are the long forms of two sections of the home page */
  const own = { updates: '#writing', publications: '#publications' };
  const home = !!document.querySelector('.stage');
  if (!home) {
    mark(links.find(a => own[name] ? a.getAttribute('href').endsWith(own[name]) : a.getAttribute('href') === '/' + name), 'page');
  } else {
    /* items that are sections of the home page: the one the visitor has scrolled into */
    const parts = links.map(a => ({ a, el: a.getAttribute('href').startsWith('#') && document.getElementById(a.getAttribute('href').slice(1)) }))
      .filter(p => p.el).sort((x, y) => x.el.compareDocumentPosition(y.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
    let held = null, timer = 0;
    const look = () => {
      if (held || root.classList.contains('menu-open')) return;
      const line = nav.offsetHeight + (innerHeight - nav.offsetHeight) * .4;
      let now = parts.filter(p => p.el.getBoundingClientRect().top <= line).pop();
      /* the last section counts once the page cannot go further */
      if (scrollY > 0 && scrollY >= root.scrollHeight - innerHeight - 2) now = parts.at(-1);
      mark(now?.a);
    };
    /* while a click (or a link, or Back) scrolls past other sections, keep the one asked for until the page rests */
    const settle = ms => { clearTimeout(timer); timer = setTimeout(() => { held = null; look(); }, ms); };
    const hold = (hash, ms) => { const p = parts.find(p => '#' + p.el.id === hash); if (p) { held = p; mark(p.a); settle(ms); } };
    box.addEventListener('click', e => { const a = e.target.closest('a'); if (a) hold(a.getAttribute('href'), 250); });
    addEventListener('scroll', () => held ? settle(160) : look(), { passive: true });
    ['wheel', 'touchstart'].forEach(t => addEventListener(t, e => { if (held && !nav.contains(e.target)) { held = null; look(); } }, { passive: true }));
    addEventListener('popstate', () => { if (location.hash) hold(location.hash, 250); else { held = null; setTimeout(look, 250); } });
    addEventListener('resize', look);
    addEventListener('load', () => held ? settle(900) : look());
    addEventListener('pageshow', look);
    if (location.hash) hold(location.hash, 4000); else look();
  }

  /* the phone menu: the page behind stays where it was, and focus stays in the menu */
  if (!button) return;
  let open = false, at = 0;
  const change = () => {
    const now = nav.classList.contains('open');
    if (now === open) return;
    open = now;
    if (now) {
      /* measured with the menu shut for an instant: opening it takes the bar out of the page */
      nav.classList.remove('open'); at = scrollY; root.style.setProperty('--bar', nav.offsetHeight + 'px'); root.classList.add('menu-open'); nav.classList.add('open'); seen.takeRecords();
    } else root.classList.remove('menu-open');
    button.setAttribute('aria-expanded', now);
    button.setAttribute('aria-label', now ? 'Close menu' : 'Menu');
    for (const el of document.body.children) if (el !== nav && el.tagName !== 'SCRIPT') el.inert = now;
    if (!now) scrollTo({ top: at, behavior: 'instant' });
  };
  const seen = new MutationObserver(change);
  seen.observe(nav, { attributes: true, attributeFilter: ['class'] });
  const close = () => nav.classList.remove('open');
  addEventListener('keydown', e => {
    if (!open) return;
    if (e.key === 'Escape') { close(); button.focus(); return; }
    if (e.key !== 'Tab') return;
    const stops = [...nav.querySelectorAll('a,button')].filter(x => x.offsetWidth), i = stops.indexOf(document.activeElement);
    e.preventDefault();
    stops[(i + (e.shiftKey ? -1 : 1) + stops.length) % stops.length].focus();
  });
  matchMedia('(max-width:1150px)').addEventListener('change', e => { if (!e.matches) close(); });
  addEventListener('pagehide', close);
})();
