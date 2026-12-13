// Posters carry the story on their own. Load the silent films when their scene is visible.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const connection = navigator.connection;
const media = [...document.querySelectorAll('[data-film-media]')];
const visible = new Set();

function syncFilms() {
  for (const frame of media) {
    const film = frame.querySelector('video');
    const active = visible.has(frame) && !document.hidden && !reduced.matches &&
      !connection?.saveData;
    if (!active) {
      film.pause();
      if (reduced.matches || connection?.saveData) {
        frame.classList.remove('is-playing');
      }
      continue;
    }
    if (!film.hasAttribute('src')) film.src = film.dataset.filmSrc;
    if (film.paused && !film.ended) film.play().catch(() => {});
  }
}

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    }
    syncFilms();
  }, { threshold: 0.08 });
  for (const frame of media) {
    const film = frame.querySelector('video');
    film.addEventListener('playing', () => frame.classList.add('is-playing'));
    film.addEventListener('error', () => frame.classList.remove('is-playing'));
    observer.observe(frame);
  }
  reduced.addEventListener('change', syncFilms);
  connection?.addEventListener?.('change', syncFilms);
  document.addEventListener('visibilitychange', syncFilms);
}

// Center the router on load and rotation, leaving manual pans intact at the same width.
const mapViewport = document.querySelector('.smap-wrap');
if (mapViewport) {
  let previousWidth;
  const centerRouter = () => {
    const width = mapViewport.clientWidth;
    if (width === previousWidth) return;
    previousWidth = width;
    mapViewport.scrollLeft = (mapViewport.scrollWidth - width) / 2;
  };
  centerRouter();
  if ('ResizeObserver' in window) new ResizeObserver(centerRouter).observe(mapViewport);
  else window.addEventListener('resize', centerRouter);
}

// Open reference material for an incoming link before the browser positions its target.
function revealSection(hash) {
  const target = document.getElementById(hash.slice(1));
  if (!target) return;
  let fold = target.closest('details');
  let opened = false;
  while (fold) {
    if (!fold.open) {
      fold.open = true;
      opened = true;
    }
    fold = fold.parentElement?.closest('details');
  }
  if (opened) requestAnimationFrame(() => target.scrollIntoView({ block: 'start', behavior: 'instant' }));
}

revealSection(location.hash);
window.addEventListener('hashchange', () => revealSection(location.hash));
document.addEventListener('click', event => {
  const link = event.target.closest?.('a[href^="#"]');
  if (link && !event.defaultPrevented && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    revealSection(link.hash);
  }
});
