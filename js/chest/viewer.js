/* Holt die 3D-Ansicht nach dem Start im Hintergrund dazu. Sie ist groß, deshalb wartet die App nicht darauf. */
let stage = null;

/** Die laufende 3D-Ansicht oder null. */
export const viewer3d = () => stage;

export async function loadViewer(redraw) {
  if (new URLSearchParams(location.search).get('3d') === '0') return;
  try {
    const module = await import('../chest3d/stage.js');
    if (!(await module.start3d())) return;
    stage = module;
    redraw();
    module.scan();
  } catch (e) {
    /* Kein WebGL oder altes Gerät: Die gezeichnete Truhe bleibt stehen. */
  }
}
