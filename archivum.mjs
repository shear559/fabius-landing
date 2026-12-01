// Posters carry the story on their own. Load the silent films when their scene is visible.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const connection = navigator.connection;
const recall = document.querySelector('#memory-recall');
const media = [...document.querySelectorAll('[data-film-media]')];
const visible = new Set();

function syncFilms() {
  for (const frame of media) {
    const film = frame.querySelector('video');
    const isRecall = frame.closest('.scene-recall') !== null;
    const active = visible.has(frame) && !document.hidden && !reduced.matches &&
      !connection?.saveData && (!isRecall || recall.checked);
    if (!active) {
      film.pause();
      if (reduced.matches || connection?.saveData || (isRecall && !recall.checked)) {
        frame.classList.remove('is-playing');
        if (isRecall && !recall.checked && film.readyState > 0) film.currentTime = 0;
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
  document.querySelector('.memory-steps')?.addEventListener('change', syncFilms);
}
