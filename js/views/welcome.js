import { boat, gull, waves } from '../art/figures.js';
import { barPicture } from '../chest/bar.js';
import { chestPicture } from '../chest/pictures.js';
import { LANGS } from '../config.js';
import { app } from '../core/state.js';
import { t } from '../i18n/index.js';
import { esc } from '../lib/text.js';
import { avatarPick, gameName, sayButton } from '../ui/chrome.js';
import { ic } from '../ui/icons.js';
import { logo } from '../art/logo.js';

/* Kind: Geschichte, Name, Übergabe. Erwachsene: Truhe, Farben, Drucken. Dann ist das Kind wieder dran. */
export const STEP = { story: 0, name: 1, handOver: 2, chest: 3, colors: 4, print: 5, ready: 6 };

const dots = on =>
  `<div class="wdots" aria-hidden="true">${[0, 1, 2, 3].map(i => `<i class="${i === on ? 'on' : ''}"></i>`).join('')}</div>`;

const grown = step => `<p class="grown">${ic('gear')}${t('grownStep', { a: step - STEP.chest + 1 })}</p>`;

const languages = () =>
  `<div class="langs">${LANGS.map(l => `<button class="${app.data.lang === l ? 'on' : ''}" aria-pressed="${app.data.lang === l}" data-act="lang" data-l="${l}">${l.toUpperCase()}</button>`).join('')}</div>`;

const back = step =>
  `<button class="ib" data-act="wStep" data-s="${step}" aria-label="${esc(t('back'))}">${ic('back')}</button>`;

/** Die Geschichte. */
const stepStory = () => ({
  head: dots(0),
  top: languages(),
  art: `<div class="tale">${gull('g1')}${gull('g2')}${boat('', 'worry', 'worry')}</div>`,
  card: `<div class="wbrand">${logo()}<span><b>${gameName()}</b><small>${t('tagline')}</small></span>${sayButton()}</div>
    <h1 data-say>${t('motto')}</h1><p data-say>${t('w1P')}</p>
    <button class="btn pri wide" data-act="wStep" data-s="${STEP.name}">${t('w1Go')}</button>`,
});

const stepName = () => ({
  head: dots(1),
  top: back(STEP.story),
  art: `<div class="tale">${boat('', 'hello', 'happy')}</div>`,
  card: `<label for="nm"><h1>${t('nameQ')}</h1></label>
    <div class="field"><input id="nm" maxlength="14" autocomplete="off" value="${esc(app.form.name || '')}" placeholder="${esc(t('namePh'))}"></div>
    <p class="lbl">${t('pickPet')}</p>${avatarPick(app.form.av)}
    <button class="btn pri wide" data-act="wStep" data-s="${STEP.handOver}">${t('goOn')}</button>
    <button class="btn txt wide" data-act="restore">${t('rsHave')}</button>`,
});

/** Ab hier macht ein Erwachsener weiter. Ist gerade niemand da, erinnert die Schatzkarte später daran. */
const stepHandOver = () => ({
  head: dots(2),
  top: back(STEP.name),
  art: `<div class="tale">${boat('', 'point', 'hello')}</div>`,
  card: `<div class="shead"><h1 data-say>${t('grownH')}</h1>${sayButton()}</div><p data-say>${t('grownP')}</p>
    <button class="btn pri wide" data-act="wStep" data-s="${STEP.chest}">${ic('check')}${t('grownGo')}</button>
    <button class="btn txt wide" data-act="wStep" data-s="${STEP.ready}">${t('grownSkip')}</button>`,
});

const tile = (on, act, data, picture, text) =>
  `<button class="${on ? 'on' : ''}" aria-pressed="${on}" data-act="${act}" ${data}>${picture}<b>${text}</b></button>`;

/** Deckel und Geheimfach. Das Kind erfährt vom Geheimfach erst nach dem ersten Schatz, und ohne Fach gar nichts. */
const stepChest = () => {
  const { lid, drawer } = app.data,
    known = app.form.lid || drawer !== null;
  return {
    head: grown(STEP.chest),
    top: app.form.setup
      ? `<button class="ib" data-act="setupEnd" aria-label="${esc(t('back'))}">${ic('back')}</button>`
      : back(STEP.handOver),
    art: chestPicture('closed', 'pic'),
    card: `<h1>${t('chestH')}</h1><p class="lbl">${t('lidQ')}</p>
    <div class="lids">${['arch', 'flat'].map(l => tile(known && lid === l, 'lid', `data-l="${l}"`, chestPicture('closed', '', l === 'flat', false), t(l))).join('')}</div>
    ${
      known
        ? `<p class="lbl">${t('drawerQ')}</p>
    <div class="lids">${[true, false].map(v => tile(drawer === v, 'drawerPick', `data-v="${+v}"`, chestPicture(v ? 'drawer' : 'closed', '', lid === 'flat', v), t(v ? 'drawerWith' : 'drawerWithout'))).join('')}</div>
    <p class="note">${t('drawerNote')}</p>`
        : ''
    }
    ${drawer !== null ? `<button class="btn pri wide" data-act="wStep" data-s="${STEP.colors}">${t('goOn')}</button>` : ''}
    ${app.form.setup || known ? '' : `<button class="btn txt wide" data-act="noChest">${t('noChest')}</button>`}`,
  };
};

const NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** Farben vergleichen. Wer andere Riegel hat, malt sie gleich hier um und bleibt beim Einrichten. */
const stepColors = () =>
  app.form.paint
    ? {
        head: grown(STEP.colors),
        top: back(STEP.colors),
        art: `<div class="ten paint">${NUMBERS.map(n => `<button data-act="color" data-n="${n}" aria-label="${esc(`${t('stick', { n })}, ${t('color')}`)}">${barPicture(n, 0)}<i>${ic('palette')}</i></button>`).join('')}</div>`,
        card: `<h1>${t('w3PaintH')}</h1><p>${t('w3PaintP')}</p>
    <button class="btn pri wide" data-act="wStep" data-s="${STEP.print}">${ic('check')}${t('w3Done')}</button>`,
      }
    : {
        head: grown(STEP.colors),
        top: back(STEP.chest),
        art: `<div class="ten" aria-hidden="true">${NUMBERS.map(n => barPicture(n, 0)).join('')}</div>`,
        card: `<h1>${t('w3H')}</h1><p>${t('w3P')}</p>
    <button class="btn pri wide" data-act="wStep" data-s="${STEP.print}">${ic('check')}${t('w3Yes')}</button>
    <button class="btn ton wide" data-act="paint">${ic('palette')}${t('w3No')}</button>`,
      };

/** Anleitung drucken, damit das Spiel auch ohne App vollständig ist. Geht auch später von der Schatzkarte aus. */
const stepPrint = () => ({
  head: grown(STEP.print),
  top: back(STEP.colors),
  art: `<div class="tale">${boat('', 'happy', 'happy')}</div>`,
  card: `<h1>${t('paperH')}</h1><p>${t('paperP')}</p>
    <div class="lids paper">${[
      ['a4', 'book', 'paperBook', 'paperBookP'],
      ['c', 'print', 'paperCards', 'paperCardsP'],
    ]
      .map(
        ([v, icon, name, info]) =>
          `<button data-act="printKind" data-v="${v}">${ic(icon)}<b>${t(name)}</b><small>${t(info)}</small></button>`,
      )
      .join('')}</div>
    <button class="btn ${app.form.printed ? 'pri' : 'ton'} wide" data-act="setupDone">${t(app.form.printed ? 'goOn' : 'paperLater')}</button>`,
});

/** Das Kind ist wieder dran: Ohne echte Truhe ergibt die App keinen Sinn. */
const stepReady = () => ({
  head: dots(3),
  top: back(app.data.drawer === null ? STEP.handOver : STEP.print),
  art: chestPicture('open', 'pic has-lids'),
  card: `${app.data.drawer === null ? '' : `<p class="grown">${t('giveBack')}</p>`}<div class="shead"><h1 data-say>${t('w2H')}</h1>${sayButton()}</div><p data-say>${t('w2P')}</p>
    <button class="btn pri wide" data-act="start">${ic('check')}${t('w2Go')}</button>
    ${app.data.drawer === null ? `<button class="btn txt wide" data-act="noChest">${t('noChest')}</button>` : ''}`,
});

const STEPS = [stepStory, stepName, stepHandOver, stepChest, stepColors, stepPrint, stepReady];

export function viewWelcome() {
  const step = app.form.step | 0,
    { head, top, art, card } = STEPS[step]();
  return `<main class="welcome sea s${step}"><div class="wtop">${top}</div><div class="wart">${art}${waves()}</div><div class="wcard">${head}${card}</div></main>`;
}
