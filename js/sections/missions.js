import { initProductBrand } from './product-brand.js';

export function initMissions() {
  const section = document.querySelector('#products.mission-section');
  if (!section) return;
  const brand = initProductBrand(section, onBrandSettled);

  const slides = [...section.querySelectorAll('[data-mission-slide]')];
  const progress = [...section.querySelectorAll('.mission-progress i')];
  const images = [...section.querySelectorAll('.mission-slide__art img')];
  const visualTitle = section.querySelector('.mission-visual__title');
  const desktop = matchMedia('(min-width:1000px) and (min-height:600px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let revealObserver;
  let completedAt = null;
  let illustrationOrigin = null;
  let illustrationsReady = !brand;
  let lastScrollAt = -Infinity;
  const clamp = value => Math.max(0, Math.min(1, value));
  const smooth = value => value * value * (3 - 2 * value);

  function onBrandSettled() {
    if (brand?.progress === 1) {
      const bounds = section.getBoundingClientRect();
      // Finishing the logo is a stop, not permission to reveal a figure.
      // Record this position and wait for a later downward scroll.
      completedAt = window.scrollY;
      illustrationOrigin = Math.max(0, -bounds.top);
      illustrationsReady = false;
      // A page opened below this section should still reverse its figures
      // normally when the visitor returns from the footer.
      if (bounds.bottom <= 0) {
        illustrationsReady = true;
        completedAt = null;
        illustrationOrigin = Math.min(120, Math.max(80, innerHeight * .14));
      }
    }
    schedule();
    requestAnimationFrame(() => playQueued());
  }

  function holdIllustrations() {
    if (!brand || (!illustrationsReady && completedAt === null && illustrationOrigin === null)) return;
    completedAt = null;
    illustrationOrigin = null;
    illustrationsReady = false;
    if (revealObserver) slides.forEach(slide => {
      slide.classList.remove('is-revealed');
      revealObserver.observe(slide);
    });
  }

  if ('IntersectionObserver' in window) {
    const preload = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      images.forEach(image => { image.loading = 'eager'; });
      preload.disconnect();
    }, { rootMargin: '1200px' });
    preload.observe(section);
  }

  function update() {
    frame = 0;
    const animated = desktop.matches && !reduced.matches && slides.length > 1;
    const brandTravel = Math.min(120, Math.max(80, innerHeight * .14));
    document.documentElement.classList.toggle('mission-story-ready', animated);
    if (!animated) {
      if (brand) {
        const bottom = brand.element.getBoundingClientRect().bottom;
        const target = reduced.matches ? 1 : clamp((innerHeight * .8 - bottom) / brandTravel);
        if (brand.animated && target < 1) holdIllustrations();
        brand.setProgress(target);
      }
      if (reduced.matches || (brand && !brand.animated)) {
        illustrationsReady = true;
        completedAt = null;
        illustrationOrigin = null;
      }
      if (visualTitle) visualTitle.style.opacity = illustrationsReady ? '1' : '0';
      const revealStack = !desktop.matches && !reduced.matches && 'IntersectionObserver' in window;
      document.documentElement.classList.toggle('mission-stack-reveal', revealStack);
      if (revealStack && !revealObserver) {
        revealObserver = new IntersectionObserver(entries => {
          entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            if (!illustrationsReady) return;
            entry.target.classList.add('is-revealed');
            revealObserver.unobserve(entry.target);
          });
        }, { rootMargin: '0px 0px -30% 0px', threshold: .1 });
        slides.forEach(slide => revealObserver.observe(slide));
      } else if (!revealStack && revealObserver) {
        revealObserver.disconnect();
        revealObserver = undefined;
        slides.forEach(slide => slide.classList.remove('is-revealed'));
      }
      // A fast swipe may have brought a card into view while the logo was
      // forming. It remains hidden until the next scroll releases it.
      if (revealStack && illustrationsReady) {
        slides.forEach(slide => {
          if (slide.classList.contains('is-revealed')) return;
          const box = slide.getBoundingClientRect();
          const visible = Math.min(box.bottom, innerHeight * .7) - Math.max(box.top, 0);
          if (visible < box.height * .1) return;
          slide.classList.add('is-revealed');
          revealObserver?.unobserve(slide);
        });
      }
      slides.forEach(slide => {
        slide.style.removeProperty('opacity');
        slide.style.removeProperty('visibility');
        slide.style.removeProperty('z-index');
        slide.querySelector('.mission-slide__copy')?.style.removeProperty('visibility');
      });
      progress.forEach(bar => bar.style.removeProperty('--mission-fill'));
      return;
    }
    document.documentElement.classList.remove('mission-stack-reveal');
    if (revealObserver) {
      revealObserver.disconnect();
      revealObserver = undefined;
      slides.forEach(slide => slide.classList.remove('is-revealed'));
    }

    const travel = Math.max(1, section.offsetHeight - window.innerHeight);
    const offset = Math.max(0, -section.getBoundingClientRect().top);
    // Complete the brand first. On the way back up, the illustrations reverse
    // before the wordmark expands back into its full engineering meaning.
    // The logo plays its own timed animation. It starts the moment a step
    // toward it begins, and a small overshoot at the story's edge never
    // starts it and then reverses it.
    const brandTarget = tween ? (tweenStep >= 1 ? 1 : 0) : offset >= brandTravel * .5 ? 1 : 0;
    if (brandTarget < 1) holdIllustrations();
    brand?.setProgress(brandTarget);
    // The step controller below stops at the formed logo before any figure,
    // so the figures follow the scroll position directly here.
    const timeline = clamp((offset - brandTravel) / Math.max(1, travel - brandTravel)) * (slides.length - .3);
    // The right-hand panel arrives as one piece: its title, the first figure
    // and that figure's caption fade in together across the whole step.
    const firstReveal = smooth(clamp(timeline / .55));
    if (visualTitle) visualTitle.style.opacity = String(firstReveal);
    const phase = Math.max(0, timeline - .55);
    const current = Math.min(slides.length - 1, Math.floor(phase));
    // Each figure, picture and caption together, fades in as a whole card on
    // top of the one before, which stays fully shown underneath until it is
    // covered. Scrolling back fades the top card away to uncover it again.
    const blend = smooth(clamp(phase - current));
    slides.forEach((slide, index) => {
      const opacity = timeline < .55
        ? (index === 0 ? firstReveal : 0)
        : (index === current ? 1 : index === current + 1 ? blend : 0);
      slide.style.opacity = String(opacity);
      slide.style.visibility = opacity > 0 ? 'visible' : 'hidden';
      slide.style.zIndex = index === current + 1 ? '2' : '1';
      slide.querySelector('.mission-slide__copy')?.style.removeProperty('visibility');
    });
    progress.forEach((bar, index) => {
      bar.style.setProperty('--mission-fill', String(index === 0 ? firstReveal : clamp(phase - index + 1)));
    });
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  // One scroll gesture plays exactly one step of the story, whatever its size
  // or speed: the full wordmark, the formed logo, then each figure in turn.
  // A gesture is a wheel, trackpad or touch movement together with its
  // momentum; it ends after a short pause in input.
  const storyOn = () => document.documentElement.classList.contains('mission-story-ready');
  const sectionTop = () => section.getBoundingClientRect().top + window.scrollY;
  const GESTURE_GAP = 220;
  let tween = 0;
  let tweenStep = 0;
  let stepDirection = 0;   // which way the last step went
  let gestureUsed = false;
  let gestureMoved = false;   // this gesture has been scrolling the page normally
  let lastInputAt = -Infinity;
  let lastScrollY = window.scrollY;
  let touchY = null;
  let lastWheelDirection = 0;
  let touchDirection = 0;
  let queued = 0;   // a gesture made while a step is still playing runs next

  function stepOffsets() {
    const travel = Math.max(1, section.offsetHeight - innerHeight);
    const brandTravel = Math.min(120, Math.max(80, innerHeight * .14));
    const span = slides.length - .3;
    // Each figure rests where it is fully shown and its caption alone is visible.
    return [0, brandTravel, ...slides.map((_, index) =>
      brandTravel + (index + .55) / span * (travel - brandTravel))];
  }

  // The step a gesture in this direction moves to, or null when the page
  // should scroll normally (before the story, or past either end of it).
  function nextStep(direction) {
    const offsets = stepOffsets();
    const offset = window.scrollY - sectionTop();
    const last = offsets.length - 1;
    if (direction > 0) {
      if (offset < -1 || offset > offsets[last] - 2) return null;
      return offsets.findIndex(value => value > offset + 2);
    }
    if (offset < 2 || offset > offsets[last] + 1) return null;
    return offsets.findLastIndex(value => value < offset - 2);
  }

  function busy() {
    if (tween) return true;
    if (!brand?.animated) return false;
    const brandTravel = Math.min(120, Math.max(80, innerHeight * .14));
    // The logo is still forming or unforming toward the state this position asks for.
    const wanted = window.scrollY - sectionTop() >= brandTravel * .5 ? 1 : 0;
    return Math.abs(brand.progress - wanted) > .001;
  }

  function goTo(index) {
    const from = window.scrollY;
    const to = sectionTop() + stepOffsets()[index];
    stepDirection = Math.sign(to - from);
    const started = performance.now();
    // Inside the pinned story the page itself does not move, so a steady
    // scroll gives the fades their own gentle easing over the full step.
    const duration = 1100;
    tweenStep = index;
    cancelAnimationFrame(tween);
    const step = time => {
      const t = clamp((time - started) / duration);
      window.scrollTo({ top: from + (to - from) * t, behavior: 'instant' });
      tween = t < 1 ? requestAnimationFrame(step) : 0;
      if (!tween) { lastScrollY = window.scrollY; playQueued(); }
    };
    tween = requestAnimationFrame(step);
  }

  function playQueued() {
    if (!queued || busy()) return;
    const index = nextStep(queued);
    queued = 0;
    if (index !== null && index >= 0) goTo(index);
  }

  // Returns true when the story took this input, so the page must not scroll.
  function storyInput(direction, newGesture) {
    if (!storyOn() || !direction) return false;
    if (newGesture) { gestureUsed = false; gestureMoved = false; }
    const index = nextStep(direction);
    // The rest of a gesture that already played a step is spent, even at the
    // story's ends, so its momentum cannot carry the page out of the section.
    if (index === null || index < 0) {
      // While the logo is still unforming at the story's start, a scroll
      // waits for it instead of carrying the half-formed logo off screen.
      const atStart = Math.abs(window.scrollY - sectionTop()) <= 2;
      if (atStart && newGesture && busy() && !gestureMoved) { gestureUsed = true; return true; }
      if (!gestureUsed && !tween) gestureMoved = true;
      return gestureUsed || tween !== 0;
    }
    // A gesture that carried the page up to the story ends there, at the
    // story's first step going down or its last step going up.
    if (gestureMoved && !gestureUsed) {
      gestureUsed = true;
      const offsets = stepOffsets();
      const edge = sectionTop() + (direction > 0 ? 0 : offsets[offsets.length - 1]);
      if ((window.scrollY - edge) * direction > 1) {
        lastScrollY = edge;
        window.scrollTo({ top: edge, behavior: 'instant' });
      }
    }
    if (!gestureUsed) {
      gestureUsed = true;
      // Scrolling back while a step plays turns it around at once, from
      // exactly where it is; scrolling on in the same direction plays next.
      if (!busy()) goTo(index);
      else if (direction !== stepDirection) { queued = 0; goTo(index); }
      else queued = direction;
    }
    return true;
  }

  window.addEventListener('wheel', event => {
    if (event.ctrlKey) return;
    const time = performance.now();
    const direction = Math.sign(event.deltaY);
    // A pause, or a change of direction, starts a new gesture.
    const newGesture = time - lastInputAt > GESTURE_GAP || (direction && direction !== lastWheelDirection);
    lastInputAt = time;
    if (direction) lastWheelDirection = direction;
    if (storyInput(direction, newGesture)) event.preventDefault();
  }, { passive: false });

  window.addEventListener('touchstart', event => {
    touchY = event.touches.length === 1 ? event.touches[0].clientY : null;
    touchDirection = 0;
    gestureUsed = false;
    gestureMoved = false;
    lastInputAt = performance.now();
  }, { passive: true });
  window.addEventListener('touchmove', event => {
    lastInputAt = performance.now();
    if (touchY === null) return;
    const moved = touchY - event.touches[0].clientY;
    if (Math.abs(moved) < 10) return;
    const direction = Math.sign(moved);
    const turned = touchDirection && direction !== touchDirection;
    touchDirection = direction;
    if (turned) touchY = event.touches[0].clientY;
    if (storyInput(direction, turned)) event.preventDefault();
  }, { passive: false });
  window.addEventListener('touchend', () => { touchY = null; }, { passive: true });

  const keySteps = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 };
  window.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target.closest?.('input,textarea,select,[contenteditable]')) return;
    if (event.key === ' ' && event.target.closest?.('button,summary,a')) return;
    const direction = event.key === ' ' ? (event.shiftKey ? -1 : 1) : keySteps[event.key];
    if (!direction) return;
    if (storyInput(direction, !event.repeat)) event.preventDefault();
  });

  // A fast swipe from outside must stop when the story starts, not fly
  // through it: hold the page at the story's first or last step and let the
  // rest of that gesture go unused.
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    const previous = lastScrollY;
    lastScrollY = y;
    if (tween || !storyOn()) return;
    const time = performance.now();
    if (time - lastInputAt > GESTURE_GAP) return;   // links and other scripted scrolling pass freely
    lastInputAt = time;                             // momentum keeps the gesture alive
    const top = sectionTop();
    const offsets = stepOffsets();
    const end = offsets[offsets.length - 1];
    let hold = null;
    if (previous < top - 1 && y > top + 1 && y <= top + end) hold = top;
    else if (previous > top + end + 1 && y < top + end - 1 && y >= top) hold = top + end;
    if (hold === null) return;
    gestureUsed = true;
    lastScrollY = hold;
    window.scrollTo({ top: hold, behavior: 'instant' });
  }, { passive: true });

  window.addEventListener('scroll', () => {
    const time = performance.now();
    const newScroll = time - lastScrollAt > 180;
    lastScrollAt = time;
    // Momentum from the original swipe must not release the next animation.
    if (newScroll && completedAt !== null && brand?.progress === 1 && window.scrollY > completedAt + 1) {
      illustrationsReady = true;
      completedAt = null;
    }
    schedule();
  }, { passive: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('pageshow', schedule);
  desktop.addEventListener('change', schedule);
  reduced.addEventListener('change', schedule);
  update();

  // Fonts and the earlier story sections can settle after the browser's first
  // fragment jump. Re-align a direct product link once the page has loaded.
  if (location.hash === '#products') {
    const alignDeepLink = () => requestAnimationFrame(() => {
      const top = section.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top, behavior: 'instant' });
      schedule();
    });
    document.readyState === 'complete'
      ? alignDeepLink()
      : window.addEventListener('load', alignDeepLink, { once: true });
  }
}
