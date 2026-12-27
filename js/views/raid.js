/* Kleine Szenen am Rand, solange ein Schatz offen ist: Eine Möwe will an die Truhe, Käpt'n Knopf oder
   Krake Kringel verscheuchen sie. Alles liegt hinter der Truhe und der Karte, lässt sich nicht antippen und
   bleibt weg, wenn „Bewegte Bilder“ aus ist. */

import { coin, gull } from '../art/figures.js';
import { ghost } from '../art/outfits.js';
import { taskPhase } from '../core/progress.js';
import { app, calm } from '../core/state.js';
import { TASKS } from '../core/tasks.js';
import { t } from '../i18n/index.js';
import { patch } from '../lib/dom.js';
import { figure } from '../ui/crew.js';
import { sheetOpen } from '../ui/sheet.js';
import { guide, speaker } from './task.js';

const LENGTH = 6200,
  /* So weit ist die Szene, wenn die Möwe bemerkt wird, wie in css/raid.css */
  NOTICED = 0.46,
  /* Pause bis zur ersten Möwe und zwischen zwei Möwen, in Millisekunden */
  FIRST = [9000, 13000],
  PAUSE = [24000, 42000];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  between = ([a, b]) => a + Math.random() * (b - a),
  $ = id => document.getElementById(id);

let timer = 0,
  current = null,
  round = 0;

const allowed = () =>
  app.route.view === 'task' &&
  app.drawn === app.route &&
  ['setup', 'solve'].includes(taskPhase(TASKS[app.route.i])) &&
  !calm() &&
  !document.hidden &&
  !sheetOpen();

const word = () => `<b class="shoo">${t('shoo')[round % t('shoo').length]}</b>`;

/** Freier Platz rechts neben der Truhe. Dort kommt die andere Figur hinter der Truhe hervor. */
function besideChest(box) {
  const fold = document.querySelector('#chest .fold'),
    side = document.querySelector('.view.task .side');
  if (!fold || !side) return null;
  const f = fold.getBoundingClientRect(),
    s = side.getBoundingClientRect(),
    /* Der Rahmen ist etwas breiter als die Truhe darin */
    edge = f.right - f.width * 0.12,
    /* Quer steht rechts die Karte */
    end = s.top < f.bottom - 40 ? s.left : box.right,
    room = end - edge;
  if (room < 40) return null;
  const size = clamp(room * 0.84, 46, 104);
  return {
    x: edge - box.left + Math.min(size * 0.25, room - size),
    y: f.bottom - box.top,
    size,
    room,
    high: f.height * 0.42,
  };
}

/** Die Möwe lugt rechts hinter der Karte hervor, die Figur auf der Karte schimpft. */
function behindCard(box) {
  const dock = $('dock'),
    figureNow = $('guide') && $('guide').querySelector('.f');
  if (!dock || !figureNow || !figureNow.getClientRects().length) return null;
  const d = dock.getBoundingClientRect(),
    size = figureNow.getBoundingClientRect().width * 0.86;
  return { x: d.right - box.left - size - 14, y: d.top - box.top, size };
}

const SCENES = {
  /* Die Möwe fliegt an und will hinter die Truhe */
  swoop: {
    place: besideChest,
    html: (who, lv) => `${gull('fly', false)}<i class="guard">${figure(who, 'shoo', '', lv)}${word()}</i>`,
  },
  /* Die Möwe hat schon eine Münze und lässt sie vor Schreck fallen */
  steal: {
    place: besideChest,
    html: (who, lv) =>
      `${gull('fly', false)}<i class="loot">${coin(3)}</i><i class="guard">${figure(who, 'shoo', '', lv)}${word()}</i>`,
  },
  /* Auf der Geisterinsel hilft ein kleiner Geist */
  spook: {
    place: besideChest,
    html: () => `${gull('fly', false)}<i class="guard">${ghost()}<b class="shoo">${t('boo')}</b></i>`,
  },
  sneak: { place: behindCard, html: () => gull('fly', false) },
};

function finish() {
  if (!current) return;
  const { el, end, scolds, route } = current;
  current = null;
  clearTimeout(end);
  el.remove();
  const g = $('guide');
  if (!scolds || !g) return;
  g.classList.remove('scold');
  if (app.route === route) patch(g, guide(TASKS[route.i]));
}

/** Jetzt bemerkt die Figur auf der Karte die Möwe. */
function scold(scene) {
  const g = $('guide');
  if (current !== scene || !g) return;
  patch(g, figure(scene.who, 'shoo', 'f', TASKS[app.route.i].lv) + word());
  g.style.setProperty('--time', `${LENGTH}ms`);
  g.classList.add('scold');
}

/** Eine Szene zeigen. Ohne Platz passiert nichts. */
export function raid(name) {
  finish();
  const host = $('raid');
  if (!host || !allowed()) return false;
  const el = document.createElement('div');
  el.className = name;
  host.append(el);
  const box = host.getBoundingClientRect(),
    spot = SCENES[name].place(box);
  if (!spot) {
    el.remove();
    return false;
  }
  /* Anteile statt Bildpunkte, damit es auch bei vergrößerter Schrift passt */
  for (const [k, v] of Object.entries(spot))
    el.style.setProperty(
      `--${k}`,
      `${((v / (k === 'y' || k === 'high' ? box.height : box.width)) * 100).toFixed(2)}%`,
    );
  el.style.setProperty('--time', `${LENGTH}ms`);
  const { route } = app,
    who = speaker(TASKS[route.i])[0],
    scolds = name === 'sneak';
  /* Neben der Truhe hilft immer die Figur, die gerade nicht auf der Karte steht */
  el.innerHTML = SCENES[name].html(1 - who, TASKS[route.i].lv);
  current = { el, scolds, route, who, end: setTimeout(finish, LENGTH) };
  if (scolds) setTimeout(scold, LENGTH * NOTICED, current);
  round++;
  return true;
}

/** Nach jedem Tippen: Passt die Szene noch zu dem, was auf der Karte steht? */
export function raidCheck() {
  if (!current) return;
  if (app.route !== current.route || !allowed() || speaker(TASKS[app.route.i])[0] !== current.who) finish();
}

const ORDER = ['swoop', 'sneak', 'steal'],
  GHOSTLY = ['spook', 'sneak', 'spook', 'steal'];

function next() {
  if (!current && allowed()) {
    const order = TASKS[app.route.i].lv === 4 ? GHOSTLY : ORDER,
      i = round % order.length;
    if (!raid(order[i])) raid(order[(i + 1) % order.length]);
  }
  plan(PAUSE);
}

function plan(wait) {
  clearTimeout(timer);
  timer = setTimeout(next, between(wait));
}

/** Neue Ansicht: Die nächste Möwe lässt sich erst einmal Zeit. */
export function raidStart() {
  finish();
  if (app.route.view === 'task') plan(FIRST);
  else clearTimeout(timer);
}
