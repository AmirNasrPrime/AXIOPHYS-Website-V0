import { visitorApiBase, visitorSite } from './visitor-config.js';

const base = visitorApiBase.replace(/\/$/, '');
const home = document.querySelector('[data-visitor-map]');
const countryNames = new Intl.DisplayNames([document.documentElement.lang || 'en'], { type: 'region' });
const number = new Intl.NumberFormat();
const labels = { day: 'Last day', week: 'Last 7 days', month: 'Last 30 days', quarter: 'Last 3 months', year: 'Last year' };
let world;
let stats;
let request = 0;
let current = 'week';

function fitTopCountry() {
  const label = home?.querySelector('[data-top]');
  const tile = label?.parentElement;
  if (!tile?.clientWidth) return;
  const tileStyle = getComputedStyle(tile);
  const labelStyle = getComputedStyle(label);
  const available = tile.clientWidth - parseFloat(tileStyle.paddingLeft) - parseFloat(tileStyle.paddingRight) - 2;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) return;
  const max = matchMedia('(max-width: 680px)').matches ? 23 : 28;
  let low = 9;
  let high = max;
  for (let i = 0; i < 12; i++) {
    const size = (low + high) / 2;
    context.font = `${labelStyle.fontWeight} ${size}px ${labelStyle.fontFamily}`;
    if (context.measureText(label.textContent).width <= available) low = size;
    else high = size;
  }
  label.style.fontSize = `${Math.floor(low * 10) / 10}px`;
}

/* The stats panel sets the height of the map beside it. Its list used to be as
   tall as the number of countries in the period (one for a day, six for a week),
   so the map resized on every period change. Hold the list at the height of a
   full six-row list instead — measured, so it follows the breakpoint's font size. */
function reserveRows(list) {
  const kept = [...list.children];
  list.style.minHeight = '';
  list.replaceChildren(...Array.from({ length: 6 }, () => {
    const item = document.createElement('li');
    const name = document.createElement('span'); name.textContent = '\u00a0';
    const count = document.createElement('strong'); count.textContent = '\u00a0';
    item.append(name, count);
    return item;
  }));
  list.style.minHeight = `${list.getBoundingClientRect().height}px`;
  list.replaceChildren(...kept);
}

function country(code) {
  if (code === 'ZZ') return 'Unknown';
  try { return countryNames.of(code) || code; } catch { return code; }
}

async function recordVisit() {
  if (!base || !visitorSite) return false;
  const key = `visitor-map-recorded-${visitorSite}`;
  try { if (sessionStorage.getItem(key)) return false; } catch { /* private browsing */ }
  try {
    const res = await fetch(`${base}/visit`, { method: 'POST', mode: 'cors', keepalive: true });
    if (res.ok) { try { sessionStorage.setItem(key, '1'); } catch { /* private browsing */ } return true; }
  } catch { /* Browsing continues when analytics is unavailable. */ }
  return false;
}

function render() {
  if (!home || !stats) return;
  home.querySelector('[data-total]').textContent = number.format(stats.total);
  home.querySelector('[data-countries]').textContent = number.format(stats.countries);
  home.querySelector('[data-top]').textContent = stats.locations.length ? country(stats.locations[0].code) : '—';
  fitTopCountry();
  const list = home.querySelector('[data-locations]');
  reserveRows(list);
  list.replaceChildren();
  if (!stats.locations.length) {
    const item = document.createElement('li'); item.className = 'visitor-map__empty';
    item.textContent = 'No visits have been counted in this period yet.';
    list.append(item);
  } else {
    stats.locations.slice(0, 6).forEach(loc => {
      const item = document.createElement('li');
      const name = document.createElement('span'); name.textContent = country(loc.code);
      const count = document.createElement('strong'); count.textContent = number.format(loc.visits);
      item.append(name, count); list.append(item);
    });
  }
  if (!world) return;
  const byCountry = new Map(stats.locations.map(loc => [loc.code, loc.visits]));
  const max = Math.max(1, ...byCountry.values());
  world.querySelectorAll('.visitor-world__country').forEach(path => {
    const visits = byCountry.get(path.dataset.code) || 0;
    path.dataset.active = String(visits > 0);
    path.dataset.visits = String(visits);
    path.style.fill = visits ? `hsl(${190 - 13 * visits / max} 75% ${35 + 27 * Math.sqrt(visits / max)}%)` : '';
    path.setAttribute('aria-label', `${path.dataset.name}: ${number.format(visits)} visits`);
  });
}

async function loadStats(period, quiet = false) {
  if (!home || !base) return;
  const id = ++request;
  current = period;
  home.querySelectorAll('[data-period]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.period === period)));
  home.querySelector('[data-period-label]').textContent = labels[period];
  /* no "updating" message: writing into the status line un-hides it and shifts
     the map, then clearing it shifts the map back — the jump on every click */
  const status = home.querySelector('[data-map-status]');
  try {
    const res = await fetch(`${base}/stats?site=${encodeURIComponent(visitorSite)}&period=${period}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (id !== request) return;
    stats = data; render(); status.textContent = '';
  } catch {
    /* a background refresh keeps the numbers already on screen instead of raising an error */
    if (id === request && !(quiet && stats)) status.textContent = 'Visitor statistics are temporarily unavailable.';
  }
}

async function initMap() {
  if (!home) return;
  new ResizeObserver(() => { fitTopCountry(); reserveRows(home.querySelector('[data-locations]')); })
    .observe(home.querySelector('.visitor-map__metric--country'));
  document.fonts?.ready.then(fitTopCountry);
  home.querySelectorAll('[data-period]').forEach(button => button.addEventListener('click', () => loadStats(button.dataset.period)));
  /* statistics load in parallel with the map artwork, not after it */
  if (base) loadStats(current);
  else home.querySelector('[data-map-status]').textContent = 'Visitor statistics will begin soon.';
  try {
    const res = await fetch('assets/visitor-map/world.svg?v=3');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    world = document.importNode(doc.documentElement, true);
    home.querySelector('[data-world-map]').replaceChildren(world);
    const tip = home.querySelector('[data-map-tooltip]');
    world.addEventListener('pointermove', event => {
      const path = event.target.closest?.('.visitor-world__country');
      if (!path || !stats) { tip.hidden = true; return; }
      tip.textContent = `${path.dataset.name}: ${number.format(Number(path.dataset.visits) || 0)} visits`;
      const box = home.querySelector('.visitor-map__canvas').getBoundingClientRect();
      tip.style.left = `${Math.min(event.clientX - box.left + 12, box.width - 205)}px`;
      tip.style.top = `${event.clientY - box.top + 12}px`;
      tip.hidden = false;
    });
    world.addEventListener('pointerleave', () => { tip.hidden = true; });
    render();
  } catch { home.querySelector('[data-map-status]').textContent = 'The map could not be loaded.'; }
}

/* The first statistics request can arrive before this visit has been counted, so
   the map would miss it until a period button was clicked. Fetch again once the
   visit is recorded, and whenever the page is shown again from the back/forward cache. */
recordVisit().then(counted => { if (counted && home) loadStats(current); });
/* keep the map current while the page stays open: once a minute, only when the tab is visible */
setInterval(() => { if (home && !document.hidden) loadStats(current, true); }, 60000);
addEventListener('pageshow', event => { if (event.persisted && home) loadStats(current); });
initMap();
