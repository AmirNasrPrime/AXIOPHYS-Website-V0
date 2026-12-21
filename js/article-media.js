(() => {
  if (typeof HTMLDialogElement === 'undefined' ||
      typeof HTMLDialogElement.prototype.showModal !== 'function') return;

  const media = [...document.querySelectorAll('main figure img, main figure video')]
    .filter(item => {
      const link = item.closest('a');
      return !item.closest('button') && (!link || /\.(?:avif|gif|jpe?g|png|svg|webp)$/i.test(new URL(link.href).pathname));
    });
  if (!media.length) return;

  const dialog = document.createElement('dialog');
  dialog.className = 'article-media-dialog';
  dialog.setAttribute('aria-label', 'Enlarged media');
  dialog.innerHTML = `
    <form method="dialog">
      <button type="submit" aria-label="Close enlarged media" autofocus>×</button>
    </form>
    <div class="article-media-dialog__content"></div>
  `;
  document.body.append(dialog);

  const content = dialog.querySelector('.article-media-dialog__content');
  let opener;
  let videoPlaceholder;
  let pressStartedOutside = false;

  function open(item, trigger) {
    if (dialog.open) return;
    opener = trigger;
    dialog.setAttribute('aria-label', item instanceof HTMLVideoElement ? 'Enlarged video' : 'Enlarged figure');

    if (item instanceof HTMLVideoElement) {
      item.pause();
      const player = item.closest('.ax-player') || item;
      videoPlaceholder = document.createElement('span');
      videoPlaceholder.className = 'article-media-placeholder';
      videoPlaceholder.style.height = `${player.getBoundingClientRect().height}px`;
      player.replaceWith(videoPlaceholder);
      content.append(player);
    } else {
      const image = new Image();
      image.alt = item.alt;
      // Use the wide figure even when the inline picture serves a mobile crop.
      image.src = item.closest('a')?.href || item.src;
      content.append(image);
    }
    dialog.showModal();
  }

  function isBackdrop(event) {
    if (event.target !== dialog) return false;
    const { left, right, top, bottom } = dialog.getBoundingClientRect();
    return event.clientX < left || event.clientX > right ||
      event.clientY < top || event.clientY > bottom;
  }

  dialog.addEventListener('pointerdown', event => {
    pressStartedOutside = isBackdrop(event);
  });
  dialog.addEventListener('click', event => {
    if (pressStartedOutside && isBackdrop(event)) dialog.close();
    pressStartedOutside = false;
  });
  dialog.addEventListener('close', () => {
    pressStartedOutside = false;
    const video = content.querySelector('video');
    if (video && videoPlaceholder) {
      video.pause();
      videoPlaceholder.replaceWith(video.closest('.ax-player') || video);
      videoPlaceholder = undefined;
    }
    content.replaceChildren();
    opener?.focus({ preventScroll: true });
  });

  for (const item of media) {
    const figure = item.closest('figure');
    const hint = document.createElement('button');
    hint.type = 'button';
    hint.className = 'article-media-hint';
    hint.textContent = 'Click to enlarge';
    hint.setAttribute('aria-haspopup', 'dialog');
    const description = item.getAttribute('aria-label') || item.alt;
    if (description) hint.setAttribute('aria-label', `Click to enlarge: ${description}`);
    const caption = figure.querySelector(':scope > figcaption');
    if (caption) caption.append(hint);
    else figure.append(hint);
    hint.addEventListener('click', () => open(item, hint));

    if (item instanceof HTMLVideoElement) {
      item.addEventListener('click', event => {
        // Enhanced players own the video surface. The caption button enlarges it.
        if (dialog.open || document.fullscreenElement || item.closest('.ax-player')) return;
        if (item.controls && event.clientY >= item.getBoundingClientRect().bottom - 52) return;
        event.preventDefault();
        open(item, hint);
      });
    } else {
      const visual = item.closest('picture') || item;
      let link = visual.closest('a');
      if (!link) {
        link = document.createElement('a');
        link.href = item.src;
        visual.replaceWith(link);
        link.append(visual);
      }
      link.classList.add('article-media-trigger');
      link.setAttribute('aria-haspopup', 'dialog');
      link.setAttribute('aria-label', description ? `Enlarge figure: ${description}` : 'Enlarge figure');
      link.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        open(item, link);
      });
    }
  }
})();
