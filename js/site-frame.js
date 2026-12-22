/* The header and footer are already in the HTML from docs/base-page.html. */
(() => {
  const header = document.getElementById('nav');
  const button = document.getElementById('burger');
  const menu = document.getElementById('menu');
  const progress = document.getElementById('progressBar');
  document.getElementById('year').textContent = new Date().getFullYear();

  // Direct file previews need the actual files behind public page URLs.
  if (location.protocol === 'file:') {
    const home = new URL('../index.html', document.currentScript.src);
    for (const [tag, attr] of [['a', 'href'], ['form', 'action'], ['iframe', 'src'], ['iframe', 'data-src']]) {
      for (const element of document.querySelectorAll(tag + '[' + attr + ']')) {
        const raw = element.getAttribute(attr);
        if (!raw || raw.startsWith('#') || raw.startsWith('?')) continue;
        const url = new URL(raw, document.baseURI);
        if (url.protocol !== 'file:') continue;
        if (raw === '/' || raw.startsWith('/#')) {
          element.setAttribute(attr, home.href + url.hash);
        } else if (/\/[\w-]+$/.test(url.pathname)) {
          url.pathname += '.html';
          element.setAttribute(attr, url.href);
        }
      }
    }
  }

  function setMenu(open) {
    menu.classList.toggle('open', open);
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.documentElement.classList.toggle('menu-open', open);
    if (open) {
      header.classList.remove('nav--hidden');
      menu.scrollTop = 0;
    }
  }

  button.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  menu.addEventListener('click', event => {
    if (event.target.closest('a')) setMenu(false);
  });
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.classList.contains('open')) {
      setMenu(false);
      button.focus();
    }
  });
  matchMedia('(min-width: 1080px)').addEventListener('change', event => {
    if (event.matches && menu.classList.contains('open')) setMenu(false);
  });

  let previousY = Math.max(0, scrollY);
  let frame = 0;
  function updateScroll() {
    frame = 0;
    const max = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    const y = Math.min(max, Math.max(0, scrollY));
    progress.style.width = `${y / Math.max(max, 1) * 100}%`;
    if (y === 0 || y < previousY || menu.classList.contains('open')) {
      header.classList.remove('nav--hidden');
    } else if (y > previousY) {
      header.classList.add('nav--hidden');
    }
    previousY = y;
  }

  function queueScroll() {
    if (!frame) frame = requestAnimationFrame(updateScroll);
  }

  window.addEventListener('scroll', queueScroll, { passive: true });
  window.addEventListener('resize', queueScroll);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) queueScroll();
  });
  queueScroll();
})();
