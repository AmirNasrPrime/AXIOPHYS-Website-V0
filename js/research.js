import { initNav } from './sections/nav.js';
import { initGazetteSky } from './gazette-sky.js?v=5';
initNav();

const header = document.querySelector('#nav');
const toggle = document.querySelector('[data-gazette-toggle]');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const tabs = [...document.querySelectorAll('[data-gazette-tab]')];
const panels = [...document.querySelectorAll('[data-gazette-panel]')];
const categoryBar = document.querySelector('.gazette-categories');
const hero = document.querySelector('.gazette-hero');
const categories = new Set(['demo', 'papers', 'manuals']);
let inView = true;
let userPaused = false;
let lastScroll = Math.max(0, scrollY);
let categoryFrame = 0;

function measureHeader() {
  document.documentElement.style.setProperty('--gazette-nav-h', `${Math.ceil(header.getBoundingClientRect().height)}px`);
  document.documentElement.style.setProperty('--gazette-category-h', `${Math.ceil(categoryBar.getBoundingClientRect().height)}px`);
}
measureHeader();
new ResizeObserver(measureHeader).observe(header);
new ResizeObserver(measureHeader).observe(categoryBar);

function selectCategory() {
  const category = location.hash.slice(1);
  const selected = categories.has(category) ? category : 'demo';
  tabs.forEach(tab => tab.setAttribute('aria-current', String(tab.dataset.gazetteTab === selected)));
  panels.forEach(panel => { panel.hidden = panel.dataset.gazettePanel !== selected; });
  if (categories.has(category)) requestAnimationFrame(() => document.getElementById(selected)?.scrollIntoView({ block: 'start' }));
}
tabs.forEach(tab => tab.addEventListener('click', event => {
  event.preventDefault();
  event.stopPropagation();
  history.pushState(null, '', tab.getAttribute('href'));
  selectCategory();
}));
window.addEventListener('hashchange', selectCategory);
selectCategory();

function updateCategoryBar() {
  categoryFrame = 0;
  const y = Math.max(0, scrollY);
  const headerHeight = header.getBoundingClientRect().height;
  const pastHero = hero.getBoundingClientRect().bottom <= headerHeight + 8;
  categoryBar.classList.toggle('gazette-categories--floating', pastHero);
  if (!pastHero || y < lastScroll - 3) {
    categoryBar.classList.remove('gazette-categories--hidden');
  } else if (y > lastScroll + 3) {
    categoryBar.classList.add('gazette-categories--hidden');
  }
  lastScroll = y;
}
window.addEventListener('scroll', () => {
  if (!categoryFrame) categoryFrame = requestAnimationFrame(updateCategoryBar);
}, { passive: true });
window.addEventListener('pageshow', () => {
  lastScroll = Math.max(0, scrollY);
  updateCategoryBar();
});

// Live hero scene: plays unless the reader prefers reduced motion, pauses off screen.
const heroFrame = document.querySelector('.gazette-hero__frame');
const source = document.querySelector('[data-gazette-source]');
const sky = initGazetteSky(heroFrame, heroFrame.querySelector('.gazette-hero__sky'), {
  onDate(day) {
    const when = new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    source.querySelector('span').textContent = when; source.hidden = false;
  },
});
if (!sky) { hero.classList.add('gazette-hero--still'); toggle.hidden = true; }
function updatePlaybackLabel() {
  toggle.textContent = sky?.playing ? 'Pause animation' : 'Play animation';
  toggle.setAttribute('aria-label', toggle.textContent);
}
function syncPlayback() {
  if (!sky) return;
  if (userPaused || motion.matches || !inView || document.hidden) sky.pause(); else sky.play();
  updatePlaybackLabel();
}
toggle.addEventListener('click', () => {
  if (!sky) return;
  if (sky.playing) { userPaused = true; sky.pause(); } else { userPaused = false; sky.play(); }
  updatePlaybackLabel();
});
document.addEventListener('visibilitychange', syncPlayback);
motion.addEventListener('change', syncPlayback);
new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  syncPlayback();
}, { threshold: .05 }).observe(heroFrame);
syncPlayback();

// Keep the existing interactive dispersion demonstration sized to its content.
const frame = document.querySelector('.news-dispersion iframe');
if (frame) {
  window.addEventListener('message', event => {
    if (event.data?.type !== 'prime-dispersion-height' || event.source !== frame.contentWindow) return;
    const height = event.data.height;
    if (Number.isFinite(height) && height >= 100 && height < 20000 && innerWidth <= 700) {
      frame.style.height = `${Math.ceil(height) + 2}px`;
    }
  });
}
