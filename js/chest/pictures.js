import { app, player } from '../core/state.js';
import { painters } from './painters.js';

/* Es gibt Truhen mit rundem und flachem Deckel, mit und ohne Geheimfach. Die App zeigt immer die eigene.
   app.data.lid: 'arch' oder 'flat'. app.data.drawer: true, false oder null (weiß die App noch nicht). */
const SIZES = {
  chest: { open: [665, 887], closed: [760, 603], jam: [760, 585], half: [760, 832], drawer: [760, 642] },
  flat: { open: [692, 887], closed: [760, 505], jam: [760, 421], half: [760, 765], drawer: [760, 620] },
};

export const isFlat = () => app.data.lid === 'flat';

/** Das Kind kennt das Geheimfach schon. */
export const knowsDrawer = () => app.data.drawer === true && !!player()?.secret;

/** Bild der Truhe: open, closed, jam, half oder drawer. In der App vom 3D-Modell, passend zur eigenen Truhe. */
export function chestPicture(name, cls = '', flat = isFlat()) {
  const drawer = app.data.drawer === null ? !flat : app.data.drawer,
    shot = painters.chest && painters.chest(name, flat, drawer, app.data.colors);
  return shot
    ? `<img${cls && ` class="${cls}"`} src="${shot.src}" alt="" width="${shot.w}" height="${shot.h}">`
    : chestPhoto(name, cls, flat);
}

/** Fertiges Foto aus assets/img, für Heft, Karten und Geräte ohne 3D. */
export function chestPhoto(name, cls = '', flat = isFlat()) {
  const kind = flat ? 'flat' : 'chest',
    [w, h] = SIZES[kind][name];
  return `<img${cls && ` class="${cls}"`} src="./assets/img/${kind}-${name}.webp" alt="" width="${w}" height="${h}">`;
}
