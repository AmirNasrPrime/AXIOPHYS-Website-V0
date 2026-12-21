/* ============================================================================
   PRIME-CAE · hero film
   Two video elements share one source and hand over to each other before the
   end of a pass, so the loop crossfades instead of cutting to black.
   ========================================================================== */
import { $, on } from '../core/dom.js';
import { pickSource } from './media.js';

export function mountHeroFilm({ hero, entry }) {
  const a = $('#heroVidA'), b = $('#heroVidB');
  if (!a || !b || !entry) {
    return { begin() { hero && hero.setAttribute('data-autoplay', 'blocked'); } };
  }

  const src = pickSource(entry);
  const fade = entry.crossfade || 1.1;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const saveData = navigator.connection?.saveData;
  let requested = false;
  let front = a, back = b, inView = false, handing = false;
  const canPlay = () => inView && !document.hidden && (requested || (!saveData && !motion.matches));

  [a, b].forEach(v => {
    v.muted = true; v.playsInline = true; v.loop = false;
    v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    v.preload = v === a ? 'auto' : 'metadata';
  });
  on(a, 'error', fallback);
  on(b, 'error', fallback);

  function fallback() {
    hero.setAttribute('data-autoplay', 'blocked');
    hero.classList.remove('playing');
  }

  function syncPlayback() {
    if (!canPlay()) {
      front.pause();
      back.pause();
      if (!requested && (motion.matches || saveData)) {
        hero.setAttribute('data-autoplay', saveData ? 'poster' : 'still');
      }
      return;
    }
    // Never fetch either buffer for a deep link until the hero is visible.
    if (!a.hasAttribute('src')) {
      a.src = src;
      b.src = src;
    }
    const video = front;
    video.play().catch(error => {
      // Leaving the viewport can interrupt play() before the first frame.
      if (error.name !== 'AbortError' && video === front && canPlay()) fallback();
    });
  }

  /* ---------------------------------------------------- crossfade handover */
  function watch(v) {
    on(v, 'playing', () => {
      if (v !== front || !canPlay()) return;
      v.classList.add('live');
      hero.classList.add('playing');
      hero.setAttribute('data-autoplay', 'playing');
    });
    on(v, 'timeupdate', () => {
      if (v !== front || handing || v.paused || !canPlay() || !isFinite(v.duration)) return;
      if (v.duration - v.currentTime > fade) return;
      handing = true;
      back.currentTime = 0;
      const p = back.play();
      const swap = () => {
        if (!canPlay() || back.paused) { handing = false; return; }
        back.classList.add('live');
        front.classList.remove('live');
        const old = front; front = back; back = old;
        setTimeout(() => { try { back.pause(); } catch (e) {} handing = false; }, fade * 1000);
      };
      p.then(swap).catch(error => {
        handing = false;
        if (error.name !== 'AbortError') v.loop = true;
      });
    });
    /* if a browser gives no duration, fall back to a plain loop */
    on(v, 'ended', () => {
      if (v !== front || !canPlay()) return;
      v.currentTime = 0;
      syncPlayback();
    });
  }
  watch(a); watch(b);

  const io = new IntersectionObserver(entries => {
    inView = entries[entries.length - 1].intersectionRatio >= .001;
    syncPlayback();
  }, { threshold: .001 });
  on(document, 'visibilitychange', syncPlayback);
  on(window, 'pageshow', syncPlayback);
  on(motion, 'change', () => { requested = false; syncPlayback(); });
  on($('#heroPlay'), 'click', () => { requested = true; syncPlayback(); });

  function begin() {
    io.observe(hero);
  }

  return { begin };
}
