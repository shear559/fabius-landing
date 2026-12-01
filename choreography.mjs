const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// Share the pointer response between the two opening illustrations.
const precisePointer = matchMedia('(hover: hover) and (pointer: fine)');
function bindPointerArtwork(sceneSelector, artworkSelector) {
  const scene = document.querySelector(sceneSelector);
  const artwork = scene?.querySelector(artworkSelector);
  if (!artwork) return;

  let frame = null;
  let clientX = 0;
  let clientY = 0;
  let displaced = false;
  const canMove = () => precisePointer.matches && !reduced.matches &&
    !document.hidden && document.body.dataset.motion !== 'paused' && scene.dataset.motionOffscreen !== 'true';
  const reset = () => {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    if (!displaced) return;
    artwork.style.removeProperty('--pointer-x');
    artwork.style.removeProperty('--pointer-y');
    displaced = false;
  };
  scene.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || !canMove()) return;
    clientX = event.clientX;
    clientY = event.clientY;
    if (frame !== null) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      if (!canMove()) return reset();
      const rect = scene.getBoundingClientRect();
      if (!rect.width || !rect.height) return reset();
      const x = ((clientX - rect.left) / rect.width - .5) * 16;
      const y = ((clientY - rect.top) / rect.height - .5) * 12;
      artwork.style.setProperty('--pointer-x', `${x.toFixed(2)}px`);
      artwork.style.setProperty('--pointer-y', `${y.toFixed(2)}px`);
      displaced = true;
    });
  }, { passive: true });
  scene.addEventListener('pointerleave', reset);
  scene.addEventListener('pointercancel', reset);
  document.addEventListener('fabius:motion', () => { if (!canMove()) reset(); });
  reduced.addEventListener('change', reset);
  precisePointer.addEventListener('change', reset);
}
bindPointerArtwork('.hero-intro', '.tool-orbit');
bindPointerArtwork('.fabius-stage', '.stage-scene');
