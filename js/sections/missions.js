import { initProductBrand } from './product-brand.js';

/* "Our product" story.

   On desktop windows the section is one screen tall. When its top reaches
   the top of the window the page holds still and each scroll gesture plays
   exactly one step, as a timed animation:

     0  the full words "Physics Reliability In Mechanical Engineering"
     1  the words gather into the PRIME-CAE logo
     2  the "What do we optimize?" panel arrives with its first figure
     3, 4, 5  each next figure arrives as a whole card over the one before

   Scrolling on after the last step, or back before the first, scrolls the
   page normally. Scrolling the other way during a step turns it around at
   once. Phones, short windows and reduced motion show everything stacked. */

const LAST = 5;
const BRAND_STEP_MS = 1400;   // words gathering into the logo
const CARD_STEP_MS = 900;     // a figure card fading in or out
const GESTURE_GAP_MS = 160;   // a pause this long ends a scroll gesture

export function initMissions() {
  const section = document.querySelector('#products.mission-section');
  if (!section) return;

  const root = document.documentElement;
  const brand = initProductBrand(section);
  const slides = [...section.querySelectorAll('[data-mission-slide]')];
  const images = [...section.querySelectorAll('.mission-slide__art img')];
  const visualTitle = section.querySelector('.mission-visual__title');
  const desktop = matchMedia('(min-width:1000px) and (min-height:600px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = value => Math.max(0, Math.min(1, value));

  let storyMode = false;
  let shown = 0;          // what is on screen now, 0 … LAST, fractional mid-step
  let target = 0;         // the step being shown or moved to
  let anim = null;        // { from, to, start, duration, ease }
  let queued = 0;         // a same-direction gesture made during a step
  let lastInputAt = -Infinity;

  // ---- drawing ----------------------------------------------------------

  function render() {
    if (!storyMode) return;
    brand?.render(shown);
    const panel = clamp(shown - 1);
    if (visualTitle) visualTitle.style.opacity = String(panel);
    slides.forEach((slide, index) => {
      // A card covers the one before it; scrolling back fades it away.
      const opacity = clamp(shown - 1 - index);
      slide.style.opacity = String(opacity);
      slide.style.visibility = opacity > 0 ? 'visible' : 'hidden';
      slide.style.zIndex = String(index + 1);
    });
  }

  const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  const easeOut = t => 1 - (1 - t) ** 3;

  function stepDuration(from, to) {
    const low = Math.min(from, to), high = Math.max(from, to);
    const brandPart = Math.max(0, Math.min(high, 1) - low);
    const cardPart = Math.max(0, high - Math.max(low, 1));
    return Math.max(300, brandPart * BRAND_STEP_MS + cardPart * CARD_STEP_MS);
  }

  function animateTo(step, turning) {
    target = step;
    anim = {
      from: shown, to: step, start: performance.now(),
      duration: stepDuration(shown, step),
      // A step turned around mid-way starts moving at once.
      ease: turning ? easeOut : easeInOut,
    };
    requestAnimationFrame(tick);
  }

  function tick(time) {
    if (!anim) return;
    const t = clamp((time - anim.start) / anim.duration);
    shown = anim.from + (anim.to - anim.from) * anim.ease(t);
    render();
    if (t < 1) { requestAnimationFrame(tick); return; }
    shown = anim.to;
    anim = null;
    if (queued) {
      const direction = queued;
      queued = 0;
      const next = target + direction;
      if (next >= 0 && next <= LAST) animateTo(next, false);
    }
  }

  function jumpTo(step) {
    anim = null;
    queued = 0;
    target = shown = step;
    render();
  }

  // One gesture asks for one step. Returns false when the story has no step
  // that way, so the page should scroll normally instead.
  function requestStep(direction) {
    const moving = anim ? Math.sign(anim.to - anim.from) : 0;
    if (moving && direction === moving) {
      if (target + direction < 0 || target + direction > LAST) return true;
      queued = direction;
      return true;
    }
    const next = target + direction;
    if (next < 0 || next > LAST) return false;
    queued = 0;
    animateTo(next, moving !== 0);
    return true;
  }

  // ---- where the section is ---------------------------------------------

  const sectionTop = () => section.getBoundingClientRect().top;
  const pageTop = () => sectionTop() + window.scrollY;
  const atStory = () => Math.abs(sectionTop()) < 1.5;

  function holdAtStory() {
    window.scrollTo({ top: pageTop(), behavior: 'instant' });
  }

  // When the section is fully out of view, set it to the step a visitor will
  // meet first: the full words from above, the last figure from below.
  function resetOffscreen() {
    if (anim) return;
    const box = section.getBoundingClientRect();
    if (box.top >= innerHeight && shown !== 0) jumpTo(0);
    else if (box.bottom <= 0 && shown !== LAST) jumpTo(LAST);
  }

  // ---- gestures ---------------------------------------------------------

  const gesture = { direction: 0, last: 0, start: 0, used: false, recent: [] };

  function beginGesture(direction, time) {
    gesture.direction = direction;
    gesture.start = time;
    gesture.used = false;
    gesture.recent = [];
  }

  // A pause, a change of direction, or a fresh push (trackpad momentum only
  // ever fades, so a clearly stronger movement is a new swipe) starts a new
  // gesture.
  function isNewGesture(direction, size, time) {
    const quiet = time - gesture.last > GESTURE_GAP_MS;
    const turned = direction !== gesture.direction;
    const before = Math.max(0, ...gesture.recent);
    const push = size >= 8 && size > before * 2 && time - gesture.start > 300;
    return quiet || turned || push;
  }

  function onWheel(event) {
    if (!storyMode || event.ctrlKey) return;
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    const direction = Math.sign(event.deltaY);
    if (!direction) return;
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1;
    const pixels = event.deltaY * scale;
    const time = performance.now();
    if (isNewGesture(direction, Math.abs(pixels), time)) beginGesture(direction, time);
    gesture.last = lastInputAt = time;
    gesture.recent = [...gesture.recent.slice(-2), Math.abs(pixels)];

    if (!atStory()) {
      // This movement would carry the page across the story: stop at it.
      const top = sectionTop();
      if ((direction > 0 && top > 0 && top - pixels <= 0) ||
          (direction < 0 && top < 0 && top - pixels >= 0)) {
        event.preventDefault();
        holdAtStory();
        gesture.used = true;
      }
      return;
    }
    if (gesture.used) { event.preventDefault(); return; }
    if (requestStep(direction)) { event.preventDefault(); gesture.used = true; }
  }

  let touch = null;
  function onTouchStart(event) {
    touch = event.touches.length === 1
      ? { y: event.touches[0].clientY, used: false, direction: 0 } : null;
    lastInputAt = performance.now();
  }
  function onTouchMove(event) {
    lastInputAt = performance.now();
    if (!storyMode || !touch || !atStory()) return;
    const moved = touch.y - event.touches[0].clientY;
    const direction = Math.sign(moved);
    if (!direction) return;
    if (touch.used) {
      if (direction === touch.direction) { event.preventDefault(); return; }
      touch = { y: event.touches[0].clientY, used: false, direction: 0 };
      return;
    }
    // Keep the page still while the finger decides, unless the story has
    // no step that way.
    const next = target + direction;
    if (next < 0 || next > LAST) return;
    event.preventDefault();
    if (Math.abs(moved) < 24) return;
    touch.used = true;
    touch.direction = direction;
    requestStep(direction);
  }

  const KEYS = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 };
  function onKey(event) {
    if (!storyMode || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target.closest?.('input,textarea,select,[contenteditable]')) return;
    if (event.key === ' ' && event.target.closest?.('button,summary,a')) return;
    const direction = event.key === ' ' ? (event.shiftKey ? -1 : 1) : KEYS[event.key];
    if (!direction) return;
    lastInputAt = performance.now();
    if (!atStory()) return;
    if (event.repeat) { if (target + direction >= 0 && target + direction <= LAST) event.preventDefault(); return; }
    if (requestStep(direction)) event.preventDefault();
  }

  // Momentum, keys or a touch fling may still carry the page past the story
  // between events; if so, stop at it. Scrolling by links or scripts passes.
  let lastScrollY = window.scrollY;
  function onScroll() {
    const previousTop = pageTop() - lastScrollY;
    lastScrollY = window.scrollY;
    if (!storyMode) return;
    const top = sectionTop();
    const time = performance.now();
    if (time - lastInputAt < GESTURE_GAP_MS) {
      lastInputAt = time;   // momentum keeps the gesture alive
      const crossed = (previousTop > 1.5 && top < -1.5 && top > -innerHeight) ||
                      (previousTop < -1.5 && top > 1.5 && top < innerHeight);
      if (crossed) {
        holdAtStory();
        lastScrollY = window.scrollY;
        gesture.used = true;
        if (touch) touch.used = true;
      }
    }
    resetOffscreen();
  }

  // ---- modes ------------------------------------------------------------

  function clearStyles() {
    if (visualTitle) visualTitle.style.removeProperty('opacity');
    slides.forEach(slide => {
      slide.style.removeProperty('opacity');
      slide.style.removeProperty('visibility');
      slide.style.removeProperty('z-index');
    });
  }

  let revealObserver = null;
  function setMode() {
    const story = desktop.matches && !reduced.matches && slides.length > 0;
    storyMode = story;
    root.classList.toggle('mission-story-ready', story);
    brand?.refresh();
    if (story) {
      revealObserver?.disconnect();
      revealObserver = null;
      root.classList.remove('mission-stack-reveal');
      const box = section.getBoundingClientRect();
      jumpTo(box.top > 1.5 ? 0 : box.bottom <= 0 ? LAST : target);
      return;
    }
    anim = null;
    clearStyles();
    brand?.render(1);
    // Stacked layout on phones: cards rise in as they come into view.
    const reveal = !reduced.matches && 'IntersectionObserver' in window;
    root.classList.toggle('mission-stack-reveal', reveal);
    if (reveal && !revealObserver) {
      revealObserver = new IntersectionObserver(entries => entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-revealed');
        revealObserver.unobserve(entry.target);
      }), { rootMargin: '0px 0px -20% 0px', threshold: .1 });
      slides.forEach(slide => { if (!slide.classList.contains('is-revealed')) revealObserver.observe(slide); });
    }
  }

  if ('IntersectionObserver' in window) {
    const preload = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      images.forEach(image => { image.loading = 'eager'; });
      preload.disconnect();
    }, { rootMargin: '1200px' });
    preload.observe(section);
  }

  window.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('touchstart', onTouchStart, { passive: true });
  window.addEventListener('touchmove', onTouchMove, { passive: false });
  window.addEventListener('touchend', () => { touch = null; }, { passive: true });
  window.addEventListener('keydown', onKey);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => { render(); });
  desktop.addEventListener('change', setMode);
  reduced.addEventListener('change', setMode);
  setMode();

  // A direct link to the product lands exactly on the story's start.
  if (location.hash === '#products') {
    const align = () => requestAnimationFrame(() => { holdAtStory(); lastScrollY = window.scrollY; });
    document.readyState === 'complete' ? align() : window.addEventListener('load', align, { once: true });
  }
}
