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
    const brandTarget = clamp(offset / brandTravel);
    if (brandTarget < 1) holdIllustrations();
    brand?.setProgress(brandTarget);
    const origin = illustrationOrigin ?? brandTravel;
    const timeline = !illustrationsReady ? 0
      : clamp((offset - origin) / Math.max(1, travel - origin)) * (slides.length - .3);
    const firstReveal = smooth(clamp((timeline - .1) / .45));
    if (visualTitle) visualTitle.style.opacity = String(smooth(clamp((timeline - .02) / .28)));
    const phase = Math.max(0, timeline - .55);
    const current = Math.min(slides.length - 1, Math.floor(phase));
    // Scroll position controls the crossfade directly. There is no timed fade
    // to lag behind the wheel, and reversing scroll immediately reverses it.
    const blend = smooth(clamp((phase - current - .25) / .5));
    slides.forEach((slide, index) => {
      const opacity = timeline < .55
        ? (index === 0 ? firstReveal : 0)
        : (index === current ? 1 - blend : index === current + 1 ? blend : 0);
      slide.style.opacity = String(opacity);
      slide.style.visibility = opacity > 0 ? 'visible' : 'hidden';
      slide.style.zIndex = index === current + 1 ? '2' : '1';
      // Keep the illustration blended, but show only one caption at a time.
      // Overlapping lines were illegible halfway through a crossfade.
      const caption = slide.querySelector('.mission-slide__copy');
      if (caption) caption.style.visibility =
        index === current && blend < .5 || index === current + 1 && blend >= .5
          ? 'visible' : 'hidden';
    });
    progress.forEach((bar, index) => {
      bar.style.setProperty('--mission-fill', String(index === 0 ? firstReveal : clamp(phase - index + 1)));
    });
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }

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
