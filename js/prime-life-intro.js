/* The opening clip also plays independently of the full PRIME-Life replay. */
(() => {
  const video = document.getElementById('intro-film');
  const button = document.getElementById('intro-play');
  const progress = document.getElementById('intro-progress');
  const controls = document.querySelector('.intro-controls');
  let started = false;

  function updateLabel() {
    const label = video.ended ? 'Replay' : video.paused ? 'Play' : 'Pause';
    button.firstElementChild.textContent = video.paused ? '▶' : 'Ⅱ';
    button.querySelector('.play-label').textContent = label;
    button.setAttribute('aria-label', label + ' opening animation');
  }

  function play() {
    started = true;
    video.play().catch(updateLabel);
  }

  button.addEventListener('click', () => video.paused ? play() : video.pause());
  for (const event of ['play', 'pause', 'ended']) video.addEventListener(event, updateLabel);
  video.addEventListener('timeupdate', () => { progress.value = video.currentTime; });
  video.controls = false;
  controls.hidden = false;

  // Keep the standalone preview working on pages without the shared player.
  if (document.querySelector('script[src^="js/scroll-video.js"]')) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  document.addEventListener('visibilitychange', () => { if (document.hidden) video.pause(); });
  reduced.addEventListener('change', () => { if (reduced.matches) video.pause(); });
  const visibility = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) video.pause();
    if (entry.intersectionRatio >= 0.4 && !started && !document.hidden &&
        !reduced.matches && !navigator.connection?.saveData &&
        (!location.hash || location.hash === '#prime-life')) play();
  }, { threshold: [0, 0.4] });
  visibility.observe(video);
})();
