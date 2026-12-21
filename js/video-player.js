/* One control strip for inline films, linked previews, and enlarged views.
   The scroll controller owns autoplay. Native controls stay available without JS or CSS. */
(function initVideoPlayers() {
  // WebKit may run deferred scripts before the last stylesheet is applied.
  if (!getComputedStyle(document.documentElement).getPropertyValue('--ax-video-ui')) {
    if (document.readyState !== 'complete') window.addEventListener('load', initVideoPlayers, {once:true});
    return;
  }

  const svg = body => '<svg aria-hidden="true" viewBox="0 0 24 24">' + body + '</svg>';
  const play = svg('<path fill="currentColor" stroke="none" d="M6.5 3.5v17L20 12z"/>');
  const pause = svg('<path fill="currentColor" stroke="none" d="M5.5 4H10v16H5.5zm8.5 0h4.5v16H14z"/>');
  const replay = svg('<path d="M4 4v6h6m-6 0a8.5 8.5 0 1 1 .5 6"/>');
  const expand = svg('<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>');
  const shrink = svg('<path d="M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5"/>');
  const speaker = '<path d="M3 9h4l5-4v14l-5-4H3z"/>';
  const silent = svg(speaker + '<path d="m16 9 6 6m0-6-6 6"/>');
  const sound = svg(speaker + '<path d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>');
  const more = svg('<path d="M12 5h.01M12 12h.01M12 19h.01" stroke-width="3.6"/>');
  const download = svg('<path d="M12 2v13m-5-5 5 5 5-5M4 16v5h16v-5"/>');
  const pip = svg('<rect x="2" y="4" width="20" height="16" rx="2"/><path fill="currentColor" d="M12 12h6v4h-6z"/>');
  const label = (button, text) => {
    button.title = text;
    button.setAttribute('aria-label', text);
  };
  const clock = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  // Chromium does not consistently expose audioTracks. All current simulation
  // recordings have no audio stream. Keep mute available on future narrated films.
  const silentFilm = /\/(?:assets\/gazette\/prime-life\/media\/(?:hero|clevis|plate|clevis-forecast|plate-forecast)|assets\/news\/(?:PRIME_CAE_(?:Al|L3)_150kHz_wave_propagation|PRIME-CAE_side_tension_demo)|media\/invest\/copilot-plate-workflow)\.mp4$/;
  let openOptions;
  let count = 0;

  function attach(video) {
    if (video.closest('.ax-player') || video.classList.contains('hero__vid')) return;
    const preview = video.closest('.hero-film');
    const link = video.closest('a');
    const player = preview || document.createElement('div');
    player.classList.add('ax-player');
    if (!preview) {
      const visual = link || video;
      visual.replaceWith(player);
      player.append(visual);
    }

    const bar = document.createElement('div');
    bar.className = 'ax-controls' + (preview ? ' intro-controls' : '');
    bar.setAttribute('role', 'group');
    const optionsId = 'film-options-' + ++count;
    bar.innerHTML = `
      <div class="ax-row">
        <button type="button" class="ax-play"></button>
        <span class="ax-clock"><time>0:00</time><span> / <time>–:––</time></span></span>
        <button type="button" class="ax-sound"></button>
        <button type="button" class="ax-full"></button>
        <button type="button" class="ax-more" aria-label="Video options" title="Video options" aria-controls="${optionsId}" aria-expanded="false">${more}</button>
      </div>
      <input class="ax-seek" type="range" min="0" max="1" step="0.01" value="0" disabled aria-label="Seek video">
      <div class="ax-status" role="status"></div>
      <div id="${optionsId}" class="ax-options" hidden>
        <strong>Playback speed</strong>
        <div class="ax-speeds" role="group" aria-label="Playback speed">
          ${[0.25, 0.5, 1, 1.5, 2].map(rate => `<button type="button" data-rate="${rate}">${rate}×</button>`).join('')}
        </div>
        <div class="ax-extras">
          <button type="button" class="ax-pip" aria-label="Picture in picture" hidden>${pip}Pop out</button>
          <a download class="ax-download">${download}Download</a>
        </div>
      </div>`;
    player.append(bar);
    const get = s => bar.querySelector('.ax-' + s);
    const toggle = get('play'), mute = get('sound'), full = get('full');
    const menu = get('options'), options = get('more'), pop = get('pip');
    const seek = get('seek'), status = get('status');
    const [elapsed, total] = bar.querySelectorAll('time');
    if (video.id === 'intro-film') {
      toggle.id = 'intro-play';
      seek.id = 'intro-progress';
    }

    function renderPlayback() {
      const action = video.ended ? 'Replay' : video.paused ? 'Play' : 'Pause';
      label(toggle, action + (preview ? ' opening animation' : ' video'));
      toggle.innerHTML = video.ended ? replay : video.paused ? play : pause;
    }
    function renderPosition() {
      const t = video.currentTime;
      const duration = video.duration;
      const known = Number.isFinite(duration) && duration > 0;
      seek.disabled = !known;
      seek.max = known ? duration : 1;
      seek.value = known ? t : 0;
      seek.style.setProperty('--played', (known ? 100 * t / duration : 0) + '%');
      const at = clock(t), length = known ? clock(duration) : '–:––';
      if (elapsed.textContent !== at) elapsed.textContent = at;
      if (total.textContent !== length) total.textContent = length;
      seek.setAttribute('aria-valuetext', known ? at + ' of ' + length : at);
    }
    function renderAudio() {
      const quiet = mute.disabled || video.muted || !video.volume;
      mute.innerHTML = quiet ? silent : sound;
      label(mute, mute.disabled ? 'No audio track' : quiet ? 'Unmute' : 'Mute');
    }
    function renderOptions() {
      for (const button of menu.querySelectorAll('[data-rate]')) {
        button.setAttribute('aria-pressed', String(video.playbackRate === Number(button.dataset.rate)));
      }
      pop.hidden = !document.pictureInPictureEnabled || !video.requestPictureInPicture || video.disablePictureInPicture;
      pop.lastChild.textContent = document.pictureInPictureElement === video ? 'Restore' : 'Pop out';
    }
    function renderSource() {
      const url = video.src || video.currentSrc || video.querySelector('source')?.src;
      get('download').hidden = !url;
      if (url) get('download').href = url;
      bar.setAttribute('aria-label', (video.getAttribute('aria-label') || 'Video') + ' controls');
      mute.disabled = video.audioTracks && video.readyState
        ? video.audioTracks.length === 0
        : !!url && silentFilm.test(new URL(url, document.baseURI).pathname);
      status.textContent = video.error ? 'Unable to load this video.' : '';
      renderAudio();
      renderPosition();
      renderPlayback();
      renderOptions();
    }

    function togglePlayback() {
      if (!video.paused && !video.ended) return video.pause();
      if (video.error) video.load();
      if (video.ended) video.currentTime = 0;
      video.play().catch(error => {
        if (error.name !== 'AbortError') status.textContent = 'Playback unavailable. Try again or download the video.';
        renderPlayback();
      });
    }
    toggle.onclick = togglePlayback;
    // Keep links to the full study and the article's click-to-enlarge behavior.
    video.addEventListener('click', event => {
      if (event.defaultPrevented || (link && !document.fullscreenElement)) return;
      event.preventDefault();
      togglePlayback();
    });
    mute.onclick = () => {
      video.muted = !video.muted && !!video.volume;
      if (!video.volume) video.volume = 1;
    };
    seek.oninput = () => {
      video.currentTime = seek.valueAsNumber;
      renderPosition();
    };
    seek.onkeydown = event => {
      const skip = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (skip) {
        event.preventDefault();
        video.currentTime = Math.min(video.duration, Math.max(0, video.currentTime + skip));
      } else if (event.key === ' ') {
        event.preventDefault();
        togglePlayback();
      }
    };

    function closeOptions(focus = false) {
      menu.hidden = true;
      options.setAttribute('aria-expanded', 'false');
      if (openOptions?.bar === bar) openOptions = null;
      if (focus) options.focus({preventScroll:true});
    }
    options.onclick = () => {
      if (!menu.hidden) return closeOptions(true);
      openOptions?.close();
      openOptions = {bar, menu, options, close:closeOptions};
      renderOptions();
      menu.hidden = false;
      options.setAttribute('aria-expanded', 'true');
      menu.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
      // In a shallow demo dialog the top of the menu can be above the viewport.
      menu.scrollIntoView({block:'nearest', inline:'nearest', behavior:'instant'});
    };
    menu.addEventListener('click', event => {
      const rate = event.target.closest('[data-rate]');
      if (rate) video.defaultPlaybackRate = video.playbackRate = Number(rate.dataset.rate);
      if (rate || event.target.closest('a')) closeOptions(true);
    });
    pop.onclick = async () => {
      closeOptions(true);
      try {
        if (document.pictureInPictureElement === video) await document.exitPictureInPicture();
        else await video.requestPictureInPicture();
      } catch { status.textContent = 'Picture in picture is unavailable.'; }
    };

    function renderFull() {
      const active = document.fullscreenElement === player;
      full.innerHTML = active ? shrink : expand;
      label(full, active ? 'Exit fullscreen' : 'Enter fullscreen');
      const inline = document.fullscreenEnabled && player.requestFullscreen;
      const native = video.webkitEnterFullscreen && video.webkitSupportsFullscreen;
      full.hidden = !inline && !native;
    }
    full.onclick = async () => {
      closeOptions();
      try {
        if (document.fullscreenElement === player) await document.exitFullscreen();
        else if (document.fullscreenEnabled && player.requestFullscreen) await player.requestFullscreen();
        else video.webkitEnterFullscreen();
      } catch { status.textContent = 'Fullscreen is unavailable.'; }
    };
    player.addEventListener('fullscreenchange', renderFull);
    video.addEventListener('loadedmetadata', renderFull);
    for (const event of ['play', 'pause', 'ended']) video.addEventListener(event, renderPlayback);
    for (const event of ['timeupdate', 'seeking', 'seeked', 'durationchange']) video.addEventListener(event, renderPosition);
    for (const event of ['emptied', 'loadedmetadata', 'error']) video.addEventListener(event, renderSource);
    video.addEventListener('volumechange', renderAudio);
    video.addEventListener('playing', () => { status.textContent = ''; });
    video.addEventListener('ratechange', renderOptions);
    renderSource();
    renderFull();
    video.controls = false;
  }

  function dismissOutside(event) {
    if (!openOptions || openOptions.menu.contains(event.target) || openOptions.options.contains(event.target)) return;
    openOptions.close();
  }
  // Safari can briefly focus the dialog itself during a tap on a speed button.
  document.addEventListener('pointerdown', dismissOutside, true);
  document.addEventListener('keyup', event => {
    if (event.key === 'Tab') dismissOutside(event);
  }, true);
  document.addEventListener('keydown', event => {
    if (openOptions && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      openOptions.close(true);
    }
  }, true);
  document.addEventListener('toggle', event => {
    if (event.target.matches('dialog:not([open])')) openOptions?.close();
  }, true);

  function discover(root) {
    if (root.matches('video')) attach(root);
    else root.querySelectorAll('video').forEach(attach);
  }
  discover(document.body);
  // Partnerships inserts a video only after a visitor opens its dialog.
  new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.addedNodes) if (node.nodeType === 1) discover(node);
    }
  }).observe(document.body, {childList:true,subtree:true});
})();
