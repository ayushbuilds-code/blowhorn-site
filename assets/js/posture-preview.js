(() => {
  const panel = document.querySelector('[data-posture]');
  const preview = panel?.querySelector('[data-posture-preview]');
  const range = preview?.querySelector('input');
  if (!range) return;
  const stops = [...panel.querySelectorAll('.posture-radio')];
  if (stops.length !== 3 || !stops.every(stop => stop.dataset.postureLabel)) return;
  const render = index => {
    range.value = index;
    range.setAttribute('aria-valuetext', stops[index].dataset.postureLabel);
    preview.dataset.stop = index;
  };
  const sync = () => {
    const index = stops.findIndex(stop => stop.checked);
    if (index >= 0) render(index);
  };
  range.addEventListener('input', () => {
    const index = Number(range.value);
    const stop = stops[index];
    if (stop && !stop.checked) {
      stop.checked = true;
      stop.dispatchEvent(new Event('change', { bubbles: true }));
    }
    render(index);
  });
  panel.addEventListener('change', sync);
  for (const stop of stops) {
    stop.tabIndex = -1;
    stop.setAttribute('aria-hidden', 'true');
  }
  sync();
  preview.hidden = false;
  panel.dataset.posturePreviewReady = '';
})();
