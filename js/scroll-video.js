/* All inline videos share this player. The two homepage background buffers
   crossfade as one film under the control of hero/film.js. */
(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const players = new Map();
  const selector = 'video:not(.hero__vid)';
  let hidden = document.hidden;

  function sync(video, state) {
    // An explicitly detached player remains visible outside the page.
    if (document.pictureInPictureElement === video) return;
    const fullscreen = document.fullscreenElement;
    // A second demo can open over the Partnerships capability dialog.
    const modal = Array.from(document.querySelectorAll('dialog[open]')).pop();
    const visible = state.inView && (!fullscreen || fullscreen.contains(video)) && (!modal || modal.contains(video)) &&
      !video.closest('[hidden], dialog:not([open])');

    if (!visible || hidden) {
      if (!visible || !video.paused) state.visited = false;
      state.blocked = false;
      state.attempt = null;
      if (!video.paused) video.pause();
      return;
    }
    // Don't override Pause on a scroll within the same visit.
    if (state.visited || motion.matches || navigator.connection?.saveData) return;
    state.visited = true;
    if (!video.paused) return;
    if (video.ended) video.currentTime = 0;
    video.muted = true;
    const attempt = video.play();
    state.attempt = attempt;
    attempt.catch(error => {
      // A quick scroll, source change or manual pause can cancel an older play.
      if (state.attempt !== attempt || players.get(video) !== state) return;
      state.blocked = error.name === 'NotAllowedError';
    });
  }

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const state = players.get(entry.target);
      if (!state) continue;
      // Ignore an edge touching the viewport with no visible pixels.
      state.inView = entry.isIntersecting && entry.intersectionRatio >= 0.001;
      sync(entry.target, state);
    }
  }, {threshold: 0.001});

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
    for (const video of document.querySelectorAll(selector)) {
      const dialog = video.closest('dialog');
      const state = players.get(video);
      if (state && state.dialog === dialog) continue;
      // Enlargement moves the same video into and out of a dialog.
      if (state) observer.unobserve(video);
      else {
        video.playsInline = true;
        video.muted = true;
        video.addEventListener('loadedmetadata', () => {
          if (video.currentTime > 0) video.currentTime = 0;
        }, {once: true});
      }
      players.set(video, {inView: false, visited: false, blocked: false, dialog});
      observer.observe(video);
    }
    refresh();
  }

  discover();
  // Filter out frequent readout and animation changes. Only media and
  // visibility changes require a scan, including clips added after page load.
  const changes = new MutationObserver(records => {
    let dialogChanged = false;
    for (const record of records) {
      if (record.type === 'attributes') {
        if (record.target.matches('dialog')) dialogChanged = true;
        continue;
      }
      for (const node of [...record.addedNodes, ...record.removedNodes]) {
        if (node.nodeType === 1 && (node.matches(selector) || node.querySelector(selector))) return discover();
      }
    }
    if (dialogChanged) refresh();
  });
  changes.observe(document.body, {subtree: true, childList: true, attributes: true, attributeFilter: ['open']});

  // Some browsers require a gesture even for a muted video. Only retry
  // permission failures, never a clip that the visitor paused or finished.
  function retryBlocked(event) {
    if (!event.isTrusted) return;
    for (const [video, state] of players) {
      if (!state.blocked || !video.paused || video.ended) continue;
      state.blocked = false;
      state.visited = false;
      sync(video, state);
    }
  }
  document.addEventListener('click', retryBlocked);
  document.addEventListener('keydown', retryBlocked);
  document.addEventListener('play', event => {
    const state = players.get(event.target);
    if (state) state.blocked = false;
  }, true);

  function setHidden(value) {
    hidden = value;
    refresh();
  }
  document.addEventListener('fullscreenchange', refresh);
  document.addEventListener('leavepictureinpicture', refresh, true);
  document.addEventListener('visibilitychange', () => setHidden(document.hidden));
  window.addEventListener('pagehide', () => setHidden(true));
  window.addEventListener('pageshow', () => setHidden(document.hidden));
  motion.addEventListener('change', () => {
    if (!motion.matches) return refresh();
    for (const [video, state] of players) {
      if (video.paused) continue;
      state.visited = false;
      video.pause();
    }
  });
})();
