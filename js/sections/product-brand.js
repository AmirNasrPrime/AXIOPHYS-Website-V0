/* The product story supplies scroll progress for this reversible wordmark. */
export function initProductBrand(section) {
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
  const desktop = matchMedia('(min-width:1000px) and (min-height:600px)');
  const clamp = value => Math.max(0, Math.min(1, value));
  const smooth = value => { const t = clamp(value); return t * t * (3 - 2 * t); };
  let progress = 0;
  let targets = [];
  let letterScale = 1;
  let symbolScale = 1;
  let frame = 0;
  let ready = false;

  function paint() {
    if (!ready) return;
    const gather = smooth((progress - .35) / .4);
    const tailOpacity = 1 - smooth((progress - .2) / .2);
    const suffixReveal = smooth((progress - .78) / .22);
    initials.forEach((initial, index) => {
      const { x, y } = targets[index];
      initial.style.transform = `translate3d(${x * gather}px,${y * gather}px,0) scale(${1 + (letterScale - 1) * gather})`;
    });
    symbol.style.transform = `scale(${1 + (symbolScale - 1) * gather})`;
    tails.forEach(tail => { tail.style.opacity = String(tailOpacity); });
    suffix.style.opacity = String(suffixReveal);
    suffix.style.transform = `translate3d(${12 * (1 - suffixReveal)}px,0,0) scale(${letterScale})`;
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
    if (motion.matches) return;
    initials.forEach(initial => { initial.style.removeProperty('transform'); });
    symbol.style.removeProperty('transform');
    meaning.style.removeProperty('font-size');
    brand.classList.add('is-ready');

    // Fit the entire expansion on one line before measuring the five initials.
    const available = brand.clientWidth - symbol.getBoundingClientRect().width
      - (parseFloat(getComputedStyle(brand).columnGap) || 0);
    const expandedWidth = meaning.getBoundingClientRect().width;
    if (expandedWidth > available) {
      const fontSize = parseFloat(getComputedStyle(meaning).fontSize);
      meaning.style.fontSize = `${fontSize * Math.max(1, available) / expandedWidth}px`;
    }

    const logoScale = Math.min(360, brand.clientWidth) / 1584;
    const box = brand.getBoundingClientRect();
    const root = meaning.getBoundingClientRect();
    const bounds = initials.map(initial => initial.getBoundingClientRect());
    letterScale = 110 * logoScale / bounds[0].height;
    symbolScale = 622 * logoScale / symbol.getBoundingClientRect().width;
    const top = box.top + (box.height - 110 * logoScale) / 2;
    let x = box.left + 681 * logoScale;
    targets = bounds.map(bound => {
      const target = { x: x - bound.left, y: top - bound.top };
      x += bound.width * letterScale;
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
  prepare();

  return {
    element: brand,
    setProgress(value) {
      if (value === progress) return;
      progress = value;
      paint();
    }
  };
}
