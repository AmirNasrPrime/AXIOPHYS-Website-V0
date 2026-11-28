addEventListener('message', event => {
  const frame = document.querySelector('.news-dispersion iframe');
  if (!frame || event.source !== frame.contentWindow || event.data?.type !== 'prime-dispersion-height') return;
  const height = Number(event.data.height);
  if (!Number.isFinite(height) || height < 300 || height > 5000) return;
  if (matchMedia('(max-width:700px)').matches) frame.style.height = `${height + 8}px`;
});
