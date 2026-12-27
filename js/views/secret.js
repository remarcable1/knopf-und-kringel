import { captain, octopus } from '../art/figures.js';
import { chestPicture, isFlat } from '../chest/pictures.js';
import { viewer3d } from '../chest/viewer.js';
import { app } from '../core/state.js';
import { t } from '../i18n/index.js';
import { esc } from '../lib/text.js';
import { sayButton } from '../ui/chrome.js';
import { ic } from '../ui/icons.js';

const page = (cls, pictures, moods, card) =>
  `<main class="full sea secret ${cls}"><div class="scenec"><i class="rays"></i><div class="flipc">${pictures}</div>${captain('peek l', moods[0])}${octopus('peek', moods[1])}</div><div class="wcard">${card}</div></main>`;

/** Die eigene Truhe zum Drehen, das Geheimfach geht auf. */
const model3d = () =>
  viewer3d()
    ? `<div class="gl show" data-keep data-gl="${esc(JSON.stringify({ kind: 'drawer', flat: isFlat(), drawer: true, pull: true }))}"></div>`
    : '';

const head = key => `<div class="shead"><h1 data-say>${t(key)}</h1>${sayButton()}</div>`;

/** Überraschung nach dem ersten Schatz: Die Truhe hat ein Geheimfach. */
export function viewSecret() {
  return page(
    '',
    model3d() || chestPicture('closed', 'a') + chestPicture('drawer', 'b'),
    ['worry', 'happy'],
    `${head('secretH')}<p data-say>${t('secretP')}</p>
    <ol class="mini">${t('secretSteps')
      .map((s, i) => `<li><i>${i + 1}</i><span data-say>${s}</span></li>`)
      .join('')}</ol>
    <p class="note">${t('secretNote')}</p>
    <button class="btn pri wide" data-act="secretDone">${t('secretGo')}</button>`,
  );
}
