/* Inline demonstration videos. The two crossfading homepage buffers have
   their own player in hero/film.js. */
(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const players = new Map();
  let hidden = document.hidden;

  function sync(video, state) {
    // A demo dialog can open above the partnership detail dialog.
    const openDialogs = document.querySelectorAll('dialog[open]');
    const modal = openDialogs[openDialogs.length - 1];
    const visible = state.inView && (!modal || modal.contains(video)) &&
      !video.closest('[hidden], dialog:not([open])');

    if (!visible || hidden) {
      // Keep a manual pause through tab changes. A new scroll visit plays again.
      if (!visible || !video.paused) state.visited = false;
      if (!video.paused) video.pause();
      return;
    }
    if (state.visited || motion.matches || navigator.connection?.saveData) return;
    state.visited = true;
    if (!video.paused) return;
    if (video.ended) video.currentTime = 0;
    video.muted = true;
    video.play().catch(() => {
      // An interrupted request is normal on a fast scroll. Manual controls
      // remain available when the browser declines muted playback.
    });
  }

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const state = players.get(entry.target);
      if (!state) continue;
      // Two thresholds keep small scroll movements from toggling playback.
      state.inView = entry.intersectionRatio >= (state.inView ? 0.05 : 0.25);
      sync(entry.target, state);
    }
  }, {threshold: [0, 0.05, 0.25]});

  function refresh() {
    for (const [video, state] of players) sync(video, state);
  }

  function discover() {
    for (const video of players.keys()) {
      if (video.isConnected) continue;
      video.pause();
      observer.unobserve(video);
      players.delete(video);
    }
    for (const video of document.querySelectorAll('video:not(.hero__vid)')) {
      const dialog = video.closest('dialog');
      const state = players.get(video);
      if (state && state.dialog === dialog) continue;
      // Enlargement moves the same player between the page and a dialog.
      // Re-observe it even if the visible fraction stays exactly the same.
      if (state) observer.unobserve(video);
      else {
        video.playsInline = true;
        video.muted = true;
        // Start a fresh page at zero, even when the browser restores media.
        video.addEventListener('loadedmetadata', () => {
          if (video.currentTime > 0) video.currentTime = 0;
        }, {once: true});
      }
      players.set(video, {inView: false, visited: false, dialog});
      observer.observe(video);
    }
    refresh();
  }

  discover();
  // The article viewer moves media and the partnership viewer inserts clips.
  const dialogs = new MutationObserver(discover);
  for (const dialog of document.querySelectorAll('dialog')) {
    dialogs.observe(dialog, {attributes: true, attributeFilter: ['open'], childList: true, subtree: true});
  }
  function setHidden(value) {
    hidden = value;
    refresh();
  }
  document.addEventListener('visibilitychange', () => setHidden(document.hidden));
  window.addEventListener('pagehide', () => setHidden(true));
  window.addEventListener('pageshow', () => setHidden(document.hidden));
  motion.addEventListener('change', () => {
    if (motion.matches) {
      for (const [video, state] of players) {
        if (video.paused) continue;
        state.visited = false;
        video.pause();
      }
    } else refresh();
  });
})();
