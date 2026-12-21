/* The opening film uses the same controls in the full study and its previews.
   scroll-video.js handles playback when a film enters or leaves the viewport. */
for (const player of document.querySelectorAll('.hero-film')) {
  const video = player.querySelector('video');
  const controls = player.querySelector('.intro-controls');
  const button = controls.querySelector('button');
  const progress = controls.querySelector('progress');

  function updateLabel() {
    const label = video.ended ? 'Replay' : video.paused ? 'Play' : 'Pause';
    button.firstElementChild.textContent = video.paused ? '▶' : 'Ⅱ';
    button.querySelector('.play-label').textContent = label;
    button.setAttribute('aria-label', label + ' opening animation');
  }

  button.addEventListener('click', () => {
    if (video.paused) video.play().catch(updateLabel);
    else video.pause();
  });
  for (const event of ['play', 'pause', 'ended']) video.addEventListener(event, updateLabel);
  video.addEventListener('timeupdate', () => { progress.value = video.currentTime; });
  video.controls = false;
  controls.hidden = false;
  updateLabel();
}
