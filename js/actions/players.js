import { MW_URL } from '../config.js';
import { newPlayer } from '../core/progress.js';
import { go, render } from '../core/router.js';
import { openShared } from '../core/shared-link.js';
import { app, save } from '../core/state.js';
import { t } from '../i18n/index.js';
import { sfx } from '../lib/feedback.js';
import { esc } from '../lib/text.js';
import { ic } from '../ui/icons.js';
import { closeSheet, confirmSheet, openSheet, sheetOpen } from '../ui/sheet.js';
import { profileSheet, settingsSheet } from '../views/settings.js';
import { STEP } from '../views/welcome.js';
import { ACTIONS } from './registry.js';

Object.assign(ACTIONS, {
  profile() {
    app.form.av = app.data.players.length % 6;
    profileSheet(false);
  },

  addForm() {
    profileSheet(true);
    setTimeout(() => {
      const i = document.getElementById('nm2');
      if (i) i.focus();
    }, 50);
  },

  av(d) {
    app.form.av = +d.i;
    document
      .querySelectorAll('#avpick button')
      .forEach((b, i) => b.classList.toggle('on', i === app.form.av));
  },

  addPlayer() {
    const i = document.getElementById('nm2');
    newPlayer(i ? i.value : '', app.form.av);
    closeSheet();
    go('home', null, true);
  },

  switch(d) {
    app.data.active = d.id;
    save();
    closeSheet();
    go('home', null, true);
  },

  askRemove(d) {
    const p = app.data.players.find(q => q.id === d.id);
    confirmSheet(
      t(app.data.players.length > 1 ? 'removeQ' : 'removeLastQ', { name: p.name }),
      'remove',
      d.id,
      esc(t('removePlayer', { name: p.name })),
    );
  },

  remove(d) {
    app.data.players = app.data.players.filter(p => p.id !== d.id);
    if (!app.data.players.length) return ACTIONS.wipe();
    if (!app.data.players.some(p => p.id === app.data.active)) app.data.active = app.data.players[0].id;
    save();
    closeSheet();
    go('home', null, true);
  },

  /* Einrichten, die Schritte stehen in js/views/welcome.js */
  wStep(d) {
    const name = document.getElementById('nm');
    if (name) app.form.name = name.value;
    app.form.step = +d.s;
    app.form.paint = false;
    sfx.tap();
    render(true);
    if (+d.s === STEP.name)
      setTimeout(() => document.getElementById('nm')?.focus({ preventScroll: true }), 400);
  },

  /* Runder oder flacher Deckel: Danach zeigt die App immer die eigene Truhe */
  lid(d) {
    app.data.lid = d.l;
    save();
    sfx.tap();
    app.form.lid = true;
    render(false);
    if (sheetOpen()) settingsSheet();
  },

  drawerPick(d) {
    app.data.drawer = !!+d.v;
    save();
    sfx.tap();
    render(false);
  },

  /* Von der Schatzkarte aus fertig einrichten */
  setup() {
    app.form = { av: 0, setup: true, step: STEP.chest };
    sfx.tap();
    render(true);
  },

  setupEnd() {
    app.form = { av: 0 };
    render(true);
  },

  /* Gedruckt oder auf später verschoben. Dann erinnert die Schatzkarte daran. */
  setupDone() {
    app.data.printTodo = !app.form.printed;
    app.data.setupHide = false;
    save();
    if (app.form.setup) ACTIONS.setupEnd();
    else ACTIONS.wStep({ s: STEP.ready });
  },

  setupHide() {
    app.data.setupHide = true;
    save();
    sfx.tap();
    render(false);
  },

  noChest() {
    sfx.tap();
    openSheet(
      `<h2>${t('noChestH')}</h2><p>${t('noChestP')}</p><div class="stack">${MW_URL ? `<a class="btn pri wide" href="${esc(MW_URL)}" target="_blank" rel="noopener">${ic('print')}${t('mwH')}</a>` : ''}<button class="btn ton wide" data-act="lookAround">${t('noChestLook')}</button></div>`,
    );
  },

  lookAround() {
    closeSheet();
    ACTIONS.start();
  },

  /* Andere Farben: Die Riegel werden gleich in der Einführung umgemalt */
  paint() {
    app.form.paint = true;
    sfx.tap();
    render(true);
  },

  start() {
    newPlayer(app.form.name, app.form.av);
    app.form = { av: 0 };
    sfx.step();
    app.route = { view: 'home' };
    try {
      history.replaceState({ view: 'home' }, '');
    } catch (e) {}
    if (!openShared()) render(true);
  },
});
