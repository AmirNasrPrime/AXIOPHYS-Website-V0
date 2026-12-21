(() => {
  const figureDialog = document.getElementById('invest-figure-dialog');
  if (typeof figureDialog?.showModal === 'function') {
    const image = figureDialog.querySelector('img');
    let figureOpener;
    let pressStartedOutside = false;

    function isFigureBackdrop(event) {
      if (event.target !== figureDialog) return false;
      const { left, right, top, bottom } = figureDialog.getBoundingClientRect();
      return event.clientX < left || event.clientX > right ||
        event.clientY < top || event.clientY > bottom;
    }

    for (const link of document.querySelectorAll('[data-enlarge-figure], .invest-figure-hint')) {
      const thumbnail = link.closest('figure').querySelector('img');
      link.setAttribute('aria-haspopup', 'dialog');
      link.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        figureOpener = link;
        image.alt = thumbnail.alt;
        image.src = link.href;
        figureDialog.showModal();
      });
    }

    figureDialog.addEventListener('pointerdown', event => {
      pressStartedOutside = isFigureBackdrop(event);
    });
    figureDialog.addEventListener('click', event => {
      if (pressStartedOutside && isFigureBackdrop(event)) figureDialog.close();
      pressStartedOutside = false;
    });

    figureDialog.addEventListener('close', () => {
      pressStartedOutside = false;
      image.removeAttribute('src');
      figureOpener?.focus({ preventScroll: true });
    });
  }

  const demoDialog = document.getElementById('invest-demo-dialog');
  if (typeof demoDialog?.showModal !== 'function') return;

  const tabList = demoDialog.querySelector('[role="tablist"]');
  const tabs = [...tabList.querySelectorAll('[role="tab"]')];
  const viewport = demoDialog.querySelector('.invest-demo-viewport');
  const studyPanel = document.getElementById('invest-demo-prime-life');
  const narrow = matchMedia('(max-width: 760px)');
  let demoOpener;

  function updateTabOrientation() {
    tabList.setAttribute('aria-orientation', narrow.matches ? 'horizontal' : 'vertical');
  }

  function pauseVideos() {
    for (const video of viewport.querySelectorAll('video')) {
      if (!video.paused) video.pause();
    }
  }

  // Removing the frame stops the replay without a blank entry in browser history.
  function showStudy(visible) {
    const frame = studyPanel.querySelector('iframe');
    if (!visible) frame?.remove();
    else if (!frame) studyPanel.append(studyPanel.querySelector('template').content.cloneNode(true));
  }

  function selectTab(activeTab) {
    pauseVideos();
    for (const tab of tabs) {
      const selected = tab === activeTab;
      const panel = document.getElementById(tab.getAttribute('aria-controls'));
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panel.hidden = !selected;
      if (panel === studyPanel) showStudy(selected);
      if (selected) {
        const frame = panel.querySelector('iframe[data-src]');
        if (frame && !frame.hasAttribute('src')) frame.src = frame.dataset.src;
      }
    }
    viewport.scrollTop = 0;
    activeTab.focus({ preventScroll: true });
    activeTab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  updateTabOrientation();
  narrow.addEventListener('change', updateTabOrientation);

  for (const button of document.querySelectorAll('[data-open-demo]')) {
    button.addEventListener('click', () => {
      const tab = document.getElementById(`invest-tab-${button.dataset.openDemo}`);
      if (!tab) return;
      demoOpener = button;
      demoDialog.showModal();
      selectTab(tab);
    });
  }

  for (const tab of tabs) {
    tab.addEventListener('click', () => selectTab(tab));
  }

  tabList.addEventListener('keydown', event => {
    const index = tabs.indexOf(event.target);
    if (index < 0) return;
    const previous = narrow.matches ? 'ArrowLeft' : 'ArrowUp';
    const next = narrow.matches ? 'ArrowRight' : 'ArrowDown';
    let nextIndex;
    if (event.key === previous) nextIndex = (index + tabs.length - 1) % tabs.length;
    if (event.key === next) nextIndex = (index + 1) % tabs.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = tabs.length - 1;
    if (nextIndex === undefined) return;
    event.preventDefault();
    selectTab(tabs[nextIndex]);
  });

  // Native Escape does not cancel a parent dialog when focus is in its iframe.
  addEventListener('message', event => {
    if (!demoDialog.open || event.data?.type !== 'axiophys-demo-close') return;
    const frame = viewport.querySelector('[role="tabpanel"]:not([hidden]) iframe');
    if (frame && event.source === frame.contentWindow &&
        (event.origin === location.origin || (frame.hasAttribute('sandbox') && event.origin === 'null'))) {
      demoDialog.close();
    }
  });
  demoDialog.addEventListener('close', () => {
    pauseVideos();
    showStudy(false);
    demoOpener?.focus({ preventScroll: true });
  });
})();
