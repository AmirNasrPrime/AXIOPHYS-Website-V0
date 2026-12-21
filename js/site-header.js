/* Shared Home header. Include this script once at the start of the page body. */
(() => {
  const script = document.currentScript;
  const root = new URL('../', script.src);
  const template = document.createElement('template');
  template.innerHTML = `
    <header class="nav" id="nav" data-env="navy">
      <div class="progress" aria-hidden="true"><i id="progressBar"></i></div>
      <div class="shell nav__in">
        <a class="nav__brand" href="index.html" aria-label="AXIOPHYS home" target="_self">
          <img class="nav__logo axiophys-logo" src="assets/brand/AXIOPHYS-logo-on-dark.svg" alt="AXIOPHYS" width="809" height="138">
        </a>
        <nav class="nav__links" id="navLinks" aria-label="Primary">
          <a class="nav__a" href="index.html" target="_self">Home</a>
          <a class="nav__a" href="about.html" target="_self">About</a>
          <a class="nav__a" href="news.html" target="_self">News</a>
          <a class="nav__a" href="research.html" target="_self">Research</a>
          <a class="nav__a" href="partnership.html" target="_self">Partnerships</a>
          <a class="nav__a" href="contact.html" target="_self">Contact</a>
          <span class="nav__ind" id="navInd" aria-hidden="true"></span>
        </nav>
        <div class="nav__act">
          <button class="nav__icon nav__burger" id="burger" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="menu">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
              <path d="M3 7h18M3 12h18M3 17h18"/>
            </svg>
          </button>
        </div>
      </div>
    </header>
    <nav class="menu" id="menu" data-env="navy" aria-label="Mobile navigation"></nav>`;

  const content = template.content;
  const header = content.querySelector('#nav');
  const desktopMenu = content.querySelector('#navLinks');
  const menu = content.querySelector('#menu');
  const button = content.querySelector('#burger');
  const progress = content.querySelector('#progressBar');
  const indicator = content.querySelector('#navInd');
  const brand = content.querySelector('.nav__brand');
  const logo = brand.querySelector('img');
  const links = [...desktopMenu.querySelectorAll('a')];

  brand.href = new URL(brand.getAttribute('href'), root);
  logo.src = new URL(logo.getAttribute('src'), root);
  const currentPath = location.pathname === root.pathname
    ? new URL('index.html', root).pathname
    : location.pathname;
  for (const link of links) {
    const destination = new URL(link.getAttribute('href'), root);
    link.href = destination;
    if (destination.pathname === currentPath) link.setAttribute('aria-current', 'page');
    const mobileLink = link.cloneNode(true);
    mobileLink.removeAttribute('class');
    menu.append(mobileLink);
  }
  script.before(content);

  function setMenu(open) {
    menu.classList.toggle('open', open);
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.body.style.overflow = open ? 'hidden' : '';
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

  const activeLink = desktopMenu.querySelector('[aria-current="page"]');
  function moveIndicator(link) {
    if (!link) {
      indicator.style.opacity = '0';
      return;
    }
    const menuRect = desktopMenu.getBoundingClientRect();
    const linkRect = link.getBoundingClientRect();
    indicator.style.width = `${Math.max(0, linkRect.width - 26)}px`;
    indicator.style.transform = `translateX(${linkRect.left - menuRect.left + 13}px)`;
    indicator.style.opacity = '1';
  }

  for (const link of links) link.addEventListener('pointerenter', () => moveIndicator(link));
  desktopMenu.addEventListener('pointerleave', () => moveIndicator(activeLink));
  new ResizeObserver(() => {
    if (!desktopMenu.matches(':hover')) moveIndicator(activeLink);
  }).observe(desktopMenu);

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
