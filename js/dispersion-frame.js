addEventListener('message', event => {
  const frame = document.querySelector('[data-dispersion-frame], .news-dispersion iframe');
  if (!frame || event.source !== frame.contentWindow || event.data?.type !== 'prime-dispersion-height') return;
  const height = Number(event.data.height);
  if (!Number.isFinite(height) || height < 300 || height > 5000) return;
  const narrow = frame.hasAttribute('data-dispersion-frame')
    ? frame.clientWidth <= 600
    : matchMedia('(max-width: 700px)').matches;
  if (narrow) frame.style.height = `${height + 8}px`;
  else if (frame.hasAttribute('data-dispersion-frame')) frame.style.height = '';
});
