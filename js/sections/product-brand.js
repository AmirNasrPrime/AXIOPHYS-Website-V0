/* The product story supplies scroll progress for this reversible wordmark. */
export function initProductBrand(section, onSettled) {
  const brand = section.querySelector('.mission-brand');
  if (!brand) return null;

  const stage = brand.closest('.mission-stage');
  const heading = stage.querySelector('.mission-heading');
  const headline = stage.querySelector('.mission-intro h2');
  const meaning = brand.querySelector('.mission-brand__meaning');
  const symbol = brand.querySelector('.mission-brand__symbol');
  const initials = [...meaning.querySelectorAll('.mission-brand__initial')];
  const tails = [...meaning.querySelectorAll('.mission-brand__tail')];
  const suffix = meaning.querySelector('.mission-brand__suffix');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width:999px)');
  const desktop = matchMedia('(min-width:1000px) and (min-height:600px)');
  const clamp = value => Math.max(0, Math.min(1, value));
  const smooth = value => { const t = clamp(value); return t * t * (3 - 2 * t); };
  let progress = 0;
  let target = 0;
  let targets = [];
  let frame = 0;
  let animationFrame = 0;
  let ready = false;

  function paint() {
    if (!ready) return;
    const gather = smooth((progress - .15) / .4);
    const tailOpacity = 1 - smooth((progress - .05) / .2);
    const suffixReveal = smooth((progress - .5) / .2);
    const symbolReveal = smooth((progress - .72) / .28);
    initials.forEach((initial, index) => {
      const { x, y } = targets[index];
      initial.style.transform = `translate3d(${x * gather}px,${y * gather}px,0)`;
    });
    symbol.style.opacity = String(symbolReveal);
    tails.forEach(tail => { tail.style.opacity = String(tailOpacity); });
    suffix.style.opacity = String(suffixReveal);
    suffix.style.transform = `translate3d(${12 * (1 - suffixReveal)}px,0,0)`;
  }

  function prepare() {
    frame = 0;
    if (desktop.matches && document.documentElement.classList.contains('mission-story-ready')) {
      const middle = (heading.getBoundingClientRect().bottom + headline.getBoundingClientRect().top) / 2;
      brand.style.setProperty('--brand-center', `${middle - stage.getBoundingClientRect().top}px`);
    } else {
      brand.style.removeProperty('--brand-center');
    }

    ready = false;
    brand.classList.remove('is-ready');
    if (motion.matches || mobile.matches) {
      cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      progress = target;
      return;
    }
    initials.forEach(initial => { initial.style.removeProperty('transform'); });
    meaning.style.removeProperty('font-size');
    brand.classList.add('is-ready');

    // Fit once for this viewport. Scrolling only moves or fades these elements;
    // it never changes a letter's font size, the symbol's size, or the layout.
    const available = brand.clientWidth;
    const expandedWidth = meaning.getBoundingClientRect().width;
    if (expandedWidth > available) {
      const fontSize = parseFloat(getComputedStyle(meaning).fontSize);
      meaning.style.fontSize = `${fontSize * Math.max(1, available) / expandedWidth}px`;
    }

    const box = brand.getBoundingClientRect();
    const root = meaning.getBoundingClientRect();
    const bounds = initials.map(initial => initial.getBoundingClientRect());
    const logoScale = bounds[0].height / 110;
    brand.style.setProperty('--symbol-width', `${622 * logoScale}px`);
    const top = box.top + (box.height - 110 * logoScale) / 2;
    let x = box.left + 681 * logoScale;
    targets = bounds.map(bound => {
      const target = { x: x - bound.left, y: top - bound.top };
      x += bound.width;
      return target;
    });
    meaning.style.setProperty('--suffix-x', `${x - root.left}px`);
    meaning.style.setProperty('--suffix-y', `${top - root.top}px`);
    ready = true;
    paint();
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(prepare);
  }

  (document.fonts?.ready || Promise.resolve()).then(() => {
    const observer = new ResizeObserver(schedule);
    [stage, heading, headline, brand].forEach(element => observer.observe(element));
    schedule();
  });
  window.addEventListener('resize', schedule);
  motion.addEventListener('change', schedule);
  mobile.addEventListener('change', schedule);
  prepare();

  return {
    element: brand,
    get animated() { return !motion.matches && !mobile.matches; },
    get progress() { return progress; },
    setProgress(value) {
      if (value === target) return;
      target = value;
      cancelAnimationFrame(animationFrame);
      if (motion.matches || mobile.matches) { progress = target; paint(); return; }

      const from = progress;
      const started = performance.now();
      const duration = Math.max(500, 1600 * Math.abs(target - from));
      function step(time) {
        const elapsed = clamp((time - started) / duration);
        progress = elapsed === 1 ? target : from + (target - from) * smooth(elapsed);
        paint();
        if (elapsed < 1) animationFrame = requestAnimationFrame(step);
        else { animationFrame = 0; onSettled?.(); }
      }
      animationFrame = requestAnimationFrame(step);
    }
  };
}
