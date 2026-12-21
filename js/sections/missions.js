import { initProductBrand } from './product-brand.js';

/* "Our product" story.

   On desktop windows the section is one screen tall. When its top reaches
   the top of the window the page holds still and each scroll gesture plays
   exactly one step:

     0  the full words "Physics Reliability In Mechanical Engineering"
     1  the words gather into the PRIME-CAE logo
     2  the heading above the four figures appears
     3–6  one figure card each: the previous card disappears at once and the
          next appears whole

   The page cannot scroll while the story plays. One more scroll after the
   last figure moves the page down to the next section; scrolling up plays
   the steps back, and one more moves the page up a screen. Phones, short
   windows and reduced motion show everything stacked. */

const STEP_LOGO = 1;
const STEP_TITLE = 2;
const STEP_FIRST_CARD = 3;
const BRAND_MS = 1300;        // words gathering into the logo
const TITLE_MS = 450;         // keep in step with the title's CSS transition
const CARD_MS = 600;          // keep in step with the cards' CSS transition
const LEAVE_MS = 800;         // the page moving on to the next section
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
  const LAST = STEP_FIRST_CARD + slides.length - 1;
  const clamp = value => Math.max(0, Math.min(1, value));
  const easeInOut = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

  let storyMode = false;
  let step = 0;
  let busyUntil = 0;      // the current step's animation ends at this time
  let stepDirection = 0;
  let queued = 0;         // a same-direction gesture made during a step
  let queueTimer = 0;
  let leaving = false;    // the page is moving on to the next section
  let settleTimer = 0;
  let lastInputAt = -Infinity;

  // ---- the logo ---------------------------------------------------------

  let brandShown = 0;
  let brandAnim = null;
  function animateBrand(to) {
    if (!brand) return;
    brandAnim = { from: brandShown, to, start: performance.now(),
      duration: Math.max(250, BRAND_MS * Math.abs(to - brandShown)) };
    requestAnimationFrame(brandTick);
  }
  function brandTick(time) {
    if (!brandAnim) return;
    const t = clamp((time - brandAnim.start) / brandAnim.duration);
    brandShown = brandAnim.from + (brandAnim.to - brandAnim.from) * easeInOut(t);
    brand.render(brandShown);
    if (t < 1) requestAnimationFrame(brandTick); else brandAnim = null;
  }

  // ---- steps ------------------------------------------------------------

  // Show a step. With animate false the change is immediate (used when the
  // section is out of view).
  function show(next, animate = true) {
    const previous = step;
    step = next;
    const logo = next >= STEP_LOGO ? 1 : 0;
    if (animate) animateBrand(logo);
    else { brandAnim = null; brandShown = logo; brand?.render(logo); }
    root.classList.toggle('mission-instant', !animate);
    visualTitle?.classList.toggle('is-shown', next >= STEP_TITLE);
    // The new card fades in over the previous one, which stays in place
    // underneath until the new card is whole, so nothing flashes. Going back
    // to the title, the last card fades away.
    const active = next - STEP_FIRST_CARD;
    const before = previous - STEP_FIRST_CARD;
    clearTimeout(settleTimer);
    slides.forEach((slide, index) => {
      slide.classList.remove('is-under', 'is-fading');
      if (animate && index === before && index !== active) {
        slide.classList.add(active >= 0 ? 'is-under' : 'is-fading');
      }
      slide.classList.toggle('is-active', index === active);
    });
    settleTimer = setTimeout(() => slides.forEach(slide => slide.classList.remove('is-under', 'is-fading')),
      CARD_MS + 50);
    if (!animate) { requestAnimationFrame(() => root.classList.remove('mission-instant')); return; }
    const crossesLogo = (previous < STEP_LOGO) !== (next < STEP_LOGO);
    const crossesTitle = (previous < STEP_TITLE) !== (next < STEP_TITLE);
    const duration = crossesLogo ? BRAND_MS : crossesTitle ? TITLE_MS : CARD_MS;
    busyUntil = performance.now() + duration;
    stepDirection = Math.sign(next - previous);
    clearTimeout(queueTimer);
    queueTimer = setTimeout(playQueued, duration + 20);
  }

  function playQueued() {
    if (!queued) return;
    const direction = queued;
    queued = 0;
    const next = step + direction;
    if (next >= 0 && next <= LAST) show(next);
  }

  // One gesture asks for one step. Past either end the page moves on to the
  // next or the previous section.
  function requestStep(direction) {
    if (leaving) return;
    const busy = performance.now() < busyUntil;
    if (busy && direction === stepDirection) {
      // Another scroll the same way plays next, once this step is done.
      if (step + direction >= 0 && step + direction <= LAST) queued = direction;
      return;
    }
    queued = 0;
    const next = step + direction;
    if (next < 0 || next > LAST) { leave(direction); return; }
    show(next);
  }

  // ---- the page around the story ----------------------------------------

  const sectionTop = () => section.getBoundingClientRect().top;
  const pageTop = () => sectionTop() + window.scrollY;
  const atStory = () => Math.abs(sectionTop()) < 1.5;

  // While the story plays the page cannot scroll at all. A trackpad swipe
  // that began above the section keeps gliding however the page asks it to
  // stop, so the story locks scrolling instead.
  let locked = false;
  function setLock(on) {
    if (locked === on) return;
    locked = on;
    root.classList.toggle('mission-scroll-lock', on);
  }

  function engage() {
    window.scrollTo({ top: pageTop(), behavior: 'instant' });
    setLock(true);
    lastScrollY = window.scrollY;
  }

  // Move the page on to the next section, or back one screen, then unlock.
  function leave(direction) {
    const from = window.scrollY;
    const next = section.nextElementSibling;
    const to = direction > 0
      ? (next ? next.getBoundingClientRect().top + from : from + section.offsetHeight)
      : Math.max(0, from - innerHeight);
    const start = performance.now();
    leaving = true;
    gesture.swallow = true;
    const move = time => {
      const t = clamp((time - start) / LEAVE_MS);
      window.scrollTo({ top: from + (to - from) * easeInOut(t), behavior: 'instant' });
      if (t < 1) { requestAnimationFrame(move); return; }
      leaving = false;
      lastScrollY = window.scrollY;
      setLock(false);
    };
    requestAnimationFrame(move);
  }

  // When the section is fully out of view, set it to the step a visitor will
  // meet first: the full words from above, the last figure from below.
  function resetOffscreen() {
    if (leaving) return;
    const box = section.getBoundingClientRect();
    if (box.top >= innerHeight && step !== 0) { queued = 0; show(0, false); }
    else if (box.bottom <= 0 && step !== LAST) { queued = 0; show(LAST, false); }
  }

  // ---- gestures ---------------------------------------------------------

  const gesture = { direction: 0, last: 0, start: 0, used: false, swallow: false,
    peak: 0, peakAt: 0, low: 0 };

  // A pause, a change of direction, or a fresh push starts a new gesture.
  // A trackpad swipe glides on and fades; when it has faded well below its
  // peak and the movement then grows clearly again, a new swipe has begun.
  function isNewGesture(direction, size, time) {
    const quiet = time - gesture.last > GESTURE_GAP_MS;
    const turned = direction !== gesture.direction;
    const faded = gesture.low <= gesture.peak * .3 && time - gesture.peakAt >= 200;
    const push = faded && size >= 8 && size >= gesture.low * 2.5 && time - gesture.start > 300;
    return quiet || turned || push;
  }

  function trackGesture(size, time) {
    if (size >= gesture.peak) { gesture.peak = size; gesture.peakAt = time; gesture.low = size; }
    else gesture.low = Math.min(gesture.low, size);
  }

  function onWheel(event) {
    if (!storyMode || event.ctrlKey) return;
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    const direction = Math.sign(event.deltaY);
    if (!direction) return;
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1;
    const pixels = event.deltaY * scale;
    const time = performance.now();
    if (isNewGesture(direction, Math.abs(pixels), time)) {
      gesture.direction = direction;
      gesture.start = time;
      gesture.used = false;
      gesture.swallow = false;
      gesture.peak = 0;
    }
    gesture.last = lastInputAt = time;
    trackGesture(Math.abs(pixels), time);

    // The rest of a swipe that moved the page on is not passed to the page.
    if (leaving || gesture.swallow) { event.preventDefault(); return; }
    if (!locked) {
      if (!atStory()) {
        // This movement would carry the page across the story: stop at it.
        const top = sectionTop();
        if ((direction > 0 && top > 0 && top - pixels <= 0) ||
            (direction < 0 && top < 0 && top - pixels >= 0)) {
          event.preventDefault();
          engage();
          gesture.used = true;
        }
        return;
      }
      engage();
    }
    event.preventDefault();
    if (gesture.used) return;
    gesture.used = true;
    requestStep(direction);
  }

  let touch = null;
  function onTouchStart(event) {
    touch = event.touches.length === 1 ? { y: event.touches[0].clientY, used: false } : null;
    lastInputAt = performance.now();
  }
  function onTouchMove(event) {
    lastInputAt = performance.now();
    if (!storyMode || !touch) return;
    if (leaving) { event.preventDefault(); return; }
    if (!locked) { if (!atStory()) return; engage(); }
    event.preventDefault();
    if (touch.used) return;
    const moved = touch.y - event.touches[0].clientY;
    if (Math.abs(moved) < 24) return;
    touch.used = true;
    requestStep(Math.sign(moved));
  }

  const KEYS = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 };
  function onKey(event) {
    if (!storyMode || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target.closest?.('input,textarea,select,[contenteditable]')) return;
    // Home and End always reach the top or bottom of the page.
    if (event.key === 'Home' || event.key === 'End') { if (!leaving) setLock(false); return; }
    if (event.key === ' ' && event.target.closest?.('button,summary,a')) return;
    const direction = event.key === ' ' ? (event.shiftKey ? -1 : 1) : KEYS[event.key];
    if (!direction) return;
    lastInputAt = performance.now();
    if (leaving) { event.preventDefault(); return; }
    if (!locked) { if (!atStory()) return; engage(); }
    event.preventDefault();
    if (!event.repeat) requestStep(direction);
  }

  // A swipe, key or touch fling that moves the page across the story stops
  // at it. Scrolling by links or scripts passes, and unlocks the story.
  let lastScrollY = window.scrollY;
  function onScroll() {
    const previousTop = pageTop() - lastScrollY;
    lastScrollY = window.scrollY;
    if (!storyMode || leaving) return;
    const top = sectionTop();
    if (locked) {
      if (Math.abs(top) < 1.5) return;
      setLock(false);
    }
    const time = performance.now();
    if (time - lastInputAt < GESTURE_GAP_MS) {
      lastInputAt = time;   // a glide keeps the gesture alive
      const crossed = (previousTop > 1.5 && top <= 1.5 && top > -innerHeight) ||
                      (previousTop < -1.5 && top >= -1.5 && top < innerHeight);
      if (crossed) {
        engage();
        gesture.used = true;
        if (touch) touch.used = true;
        return;
      }
    }
    resetOffscreen();
  }

  // ---- modes ------------------------------------------------------------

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
      show(box.top > -1.5 ? 0 : LAST, false);
      return;
    }
    setLock(false);
    queued = 0;
    brandAnim = null;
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
      // Load and decode every figure early so none appears half drawn.
      images.forEach(image => { image.loading = 'eager'; image.decode?.().catch(() => {}); });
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
  desktop.addEventListener('change', setMode);
  reduced.addEventListener('change', setMode);
  setMode();

  // A direct link to the product lands exactly on the story's start.
  if (location.hash === '#products') {
    const align = () => requestAnimationFrame(() => {
      window.scrollTo({ top: pageTop(), behavior: 'instant' });
      lastScrollY = window.scrollY;
    });
    document.readyState === 'complete' ? align() : window.addEventListener('load', align, { once: true });
  }
}
