/* Frage beim ersten Start im Browser: als App installieren?
   Chrome, Edge und Samsung Internet melden selbst, wann die App installiert werden kann, frühestens nach
   einem Tipp und 30 Sekunden. Bis dahin, und auf iPhone und iPad immer, hilft eine kurze Anleitung. */
import { app, save } from '../core/state.js';
import { t } from '../i18n/index.js';
import { esc } from '../lib/text.js';
import { ACTIONS } from '../actions/registry.js';
import { gameName } from '../ui/chrome.js';
import { ic } from '../ui/icons.js';
import { logo } from '../art/logo.js';
import { closeSheet, openSheet, sheetOpen } from '../ui/sheet.js';

let ready = null;

const agent = navigator.userAgent;
/* Das iPad gibt sich als Mac aus, hat aber einen Bildschirm zum Antippen */
const apple = /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1),
  android = /Android/.test(agent);

const installed = () =>
  navigator.standalone === true ||
  ['standalone', 'fullscreen', 'minimal-ui'].some(m => matchMedia(`(display-mode: ${m})`).matches);

/* Ohne Manifest oder in einem fremden Rahmen kann man nichts installieren */
export const canInstall = () =>
  !installed() &&
  window.top === window &&
  !!document.querySelector('link[rel=manifest]') &&
  !!(ready || apple || android);

const name = () => ({ name: gameName() });

/** Auf iPhone und iPad hat die installierte App einen eigenen Speicher. */
const movesOut = () => apple && app.data.players.length > 0;

function askSheet() {
  openSheet(
    `<div class="inst">${logo()}</div><h2>${t('instH')}</h2><p>${t('instP', name())}</p><div class="stack"><button class="btn pri wide" data-act="install">${ic('check')}${t('instYes')}</button><button class="btn txt wide" data-act="closeSheet">${t('instNo')}</button></div>`,
  );
}

function guideSheet() {
  openSheet(
    `<h2>${t('instGuideH')}</h2><ol class="mini inststeps">${t(apple ? 'instApple' : 'instAndroid')
      .map(
        (s, i) =>
          `<li><i>${i + 1}</i><span>${s.replace('{name}', gameName()).replace('{icon}', `<em class="inl">${ic(apple ? 'share' : 'more')}</em>`)}</span></li>`,
      )
      .join(
        '',
      )}</ol>${movesOut() ? `<p class="note">${t('instMove')}</p>` : ''}<div class="stack" id="instnow">${ready ? nowButton() : ''}<button class="btn ton wide" data-act="closeSheet">${t('close')}</button></div>`,
  );
}

const nowButton = () =>
  `<button class="btn pri wide" data-act="install">${ic('check')}${t('instNow')}</button>`;

let timer = 0;

/** Fragt ein einziges Mal, und nur auf der ersten Seite oder der Schatzkarte. */
export function offerInstall() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    const calmPlace = !app.data.players.length ? !(app.form.step | 0) : app.route.view === 'home';
    if (app.data.installAsked || !canInstall() || movesOut() || !calmPlace) return;
    if (sheetOpen() || document.getElementById('pov')) return;
    app.data.installAsked = true;
    save();
    askSheet();
  }, 1200);
}

Object.assign(ACTIONS, {
  async install() {
    if (!ready) return guideSheet();
    const event = ready;
    ready = null;
    closeSheet();
    try {
      await event.prompt();
    } catch (e) {
      guideSheet();
    }
  },
});

window.addEventListener('beforeinstallprompt', e => {
  if (!document.querySelector('link[rel=manifest]')) return;
  e.preventDefault();
  ready = e;
  /* Die Anleitung ist gerade offen: Jetzt geht es auch mit einem Tipp */
  const open = document.getElementById('instnow');
  if (open && !open.querySelector('[data-act=install]')) open.insertAdjacentHTML('afterbegin', nowButton());
  offerInstall();
});

window.addEventListener('appinstalled', () => {
  ready = null;
  if (installed()) return;
  openSheet(
    `<div class="inst">${logo()}</div><h2>${t('instDoneH')}</h2><p>${t('instDoneP', name())}</p><div class="stack"><button class="btn pri wide" data-act="closeSheet">${ic('check')}${esc(t('close'))}</button></div>`,
  );
});
