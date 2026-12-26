/* Sobald die 3D-Ansicht läuft, liefert sie auch die Bilder von Riegeln und Truhe. Bis dahin, und auf Geräten
   ohne WebGL, zeichnen bar.js und pictures.js wie im Druck. */
export const painters = { bar: null, chest: null };

export function setPainters({ bar = null, chest = null } = {}) {
  Object.assign(painters, { bar, chest });
}
