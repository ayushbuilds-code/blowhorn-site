/* Mark the current heading in both renderings of the docs contents list. */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  const sections = new Map();
  const links = document.querySelectorAll('#TableOfContents a[href^="#"], .docs-toc-inline__list a[href^="#"]');
  for (const link of links) {
    let id;
    try { id = decodeURIComponent(link.getAttribute('href').slice(1)); } catch { continue; }
    const heading = document.getElementById(id);
    if (!heading) continue;
    if (!sections.has(heading)) sections.set(heading, []);
    sections.get(heading).push(link);
  }
  if (!sections.size) return;
  let active = null;
  let scheduled = false;
  const update = () => {
    scheduled = false;
    const readingLine = Math.min(window.innerHeight / 4, 160);
    let current = null;
    let nearest = -Infinity;
    for (const heading of sections.keys()) {
      const top = heading.getBoundingClientRect().top;
      if (top <= readingLine && top >= nearest) {
        current = heading;
        nearest = top;
      }
    }
    if (current === active) return;
    if (active) for (const link of sections.get(active)) link.removeAttribute('aria-current');
    active = current;
    if (active) for (const link of sections.get(active)) link.setAttribute('aria-current', 'location');
  };
  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    window.requestAnimationFrame(update);
  };
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('hashchange', schedule);
  window.addEventListener('pageshow', schedule);
  schedule();
})();
