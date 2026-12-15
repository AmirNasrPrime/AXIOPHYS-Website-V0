/* The PRIME-CAE wordmark: "Physics Reliability In Mechanical Engineering"
   gathering into the logo. This module only lays the letters out and paints
   a given progress (0 = full words, 1 = logo); the product story decides
   when and how fast that progress moves. */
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
  const mobile = matchMedia('(max-width:999px)');
  const clamp = value => Math.max(0, Math.min(1, value));
  const smooth = value => { const t = clamp(value); return t * t * (3 - 2 * t); };
  let progress = 0;
  let targets = [];
  let frame = 0;
  let ready = false;

  function paint() {
    if (!ready) return;
    const gather = smooth((progress - .15) / .4);
    const tailOpacity = 1 - smooth((progress - .05) / .25);
    const suffixReveal = smooth((progress - .5) / .25);
    const symbolReveal = smooth((progress - .7) / .3);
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
    if (document.documentElement.classList.contains('mission-story-ready')) {
      const middle = (heading.getBoundingClientRect().bottom + headline.getBoundingClientRect().top) / 2;
      brand.style.setProperty('--brand-center', `${middle - stage.getBoundingClientRect().top}px`);
    } else {
      brand.style.removeProperty('--brand-center');
    }

    ready = false;
    brand.classList.remove('is-ready');
    // Phones and reduced motion show the finished logo image instead.
    if (motion.matches || mobile.matches) return;

    initials.forEach(initial => { initial.style.removeProperty('transform'); });
    meaning.style.removeProperty('font-size');
    brand.classList.add('is-ready');

    // Fit once for this viewport; animation only moves and fades letters.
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

  function refresh() {
    if (!frame) frame = requestAnimationFrame(prepare);
  }

  (document.fonts?.ready || Promise.resolve()).then(() => {
    const observer = new ResizeObserver(refresh);
    [stage, heading, headline, brand].forEach(element => observer.observe(element));
    refresh();
  });
  window.addEventListener('resize', refresh);
  motion.addEventListener('change', refresh);
  mobile.addEventListener('change', refresh);
  prepare();

  return {
    render(value) { progress = clamp(value); paint(); },
    refresh,
  };
}
