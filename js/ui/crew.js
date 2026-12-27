import { captain, octopus } from '../art/figures.js';
import { dressed } from '../art/outfits.js';
import { t } from '../i18n/index.js';

/* Käpt'n Knopf (0) kümmert sich um die Truhe, Krake Kringel (1) um den Deckel. */
/* Mit lv sind sie passend zur Insel ausgerüstet. */
export const figure = (who, mood, cls = '', lv) =>
  lv === undefined ? (who ? octopus : captain)(cls, mood) : dressed(who, mood, cls, lv);

/** Eine Figur sagt etwas: Sprechblase mit Namen. */
export const speech = (who, text, mood = 'hello', lv) =>
  `<div class="talk w${who}"><div class="bubble2"><small>${t('who')[who]}</small><p data-say>${text}</p></div>${figure(who, mood, '', lv)}</div>`;

export const crewName = who => `<small class="who">${t('who')[who]}</small>`;
