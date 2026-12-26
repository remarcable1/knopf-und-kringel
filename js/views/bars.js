import { barPicture } from '../chest/bar.js';
import { viewer3d } from '../chest/viewer.js';
import { app } from '../core/state.js';
import { symChar, t } from '../i18n/index.js';
import { esc } from '../lib/text.js';
import { navBar, sayButton, topBar } from '../ui/chrome.js';
import { ic } from '../ui/icons.js';
import { colorOf } from '../ui/theme.js';

/** Riegel zum Umdrehen. id unterscheidet Liste und Fenster. */
export function turnBar(n, id = n) {
  const side = app.sides[id] | 0;
  if (id === 's' && viewer3d())
    return `<div class="turnbar live" data-act="turnBar" data-n="${n}" data-id="${id}" role="button" tabindex="0" aria-label="${esc(`${t('stick', { n })}, ${t('turnIt')}`)}"><div class="gl" data-keep data-gl="${esc(JSON.stringify({ kind: 'bar', bar: n, color: colorOf(n), side }))}"></div></div>`;
  return `<button class="turnbar" data-act="turnBar" data-n="${n}" data-id="${id}" aria-label="${esc(`${t('stick', { n })}, ${t('turnIt')}`)}"><span class="tb${side ? ' back' : ''}">${barPicture(n, 0)}${barPicture(n, 1)}</span></button>`;
}

export function viewBars() {
  const row = n =>
    `<div class="brow">${turnBar(n)}<div class="bmeta"><b>${t('stick', { n })}</b><small id="sd${n}">${t('side', { sym: symChar(app.sides[n] | 0) })}</small></div><button class="ib" data-act="color" data-n="${n}" aria-label="${esc(`${t('stick', { n })}, ${t('color')}`)}">${ic('palette')}</button></div>`;
  return `<main class="view barsv"><section class="phead sea">${topBar()}<div class="shead"><h1 data-say>${t('barsH')}</h1>${sayButton()}</div><p data-say>${t('barsP')}</p></section>
    <div class="body"><div class="blist">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(row).join('')}</div></div>${navBar()}</main>`;
}
