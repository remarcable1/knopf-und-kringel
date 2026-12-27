/* Testblatt für den beidseitigen Druck. Das Papier wird in der Mitte gefaltet, der Knick zeigt am Lineal,
   wie weit der Drucker danebenliegt.
   - Die Lineale liegen immer ohne Ausgleich in der Blattmitte. Was der Knick anzeigt, ist deshalb genau der Wert,
     der in der App eingestellt gehört, egal was dort gerade steht.
   - Die Vierecke werden mit dem Ausgleich gedruckt, wie die Karten. Liegen sie vorne und hinten
     übereinander, stimmt die Einstellung. */
import { boat } from '../art/figures.js';
import { CARD_PRINT, CARD_PRINT_MAX } from '../config.js';
import { t } from '../i18n/index.js';
import { gameName } from '../ui/chrome.js';
import { numbered, text } from './parts.js';

/* Mitte von A4 in Millimetern */
const MID = { x: 105, y: 148.5 };

/* Die Striche werden nach außen länger, so hat jeder Millimeter Platz für seine Zahl */
const reach = i => 5 + Math.abs(i) * 2.4;

/** Lineal durch die Blattmitte, ein langer Strich je Millimeter. down: für oben und unten. */
function ruler(x, y, down, [before, after]) {
  const marks = [];
  for (let i = -CARD_PRINT_MAX; i <= CARD_PRINT_MAX; i++) {
    const h = reach(i),
      cls = i < 0 ? 'neg' : i > 0 ? 'pos' : 'mid',
      label = !i
        ? down
          ? `x="${h + 1.6}" y="0.8"`
          : `y="${-h - 0.8}"`
        : down
          ? `x="${h}" y="${i < 0 ? i + 1.8 : i - 0.25}" style="text-anchor:end"`
          : `x="${i < 0 ? i + 0.3 : i - 0.3}" y="${1.8 - h}" style="text-anchor:${i < 0 ? 'start' : 'end'}"`;
    marks.push(
      `<path class="${cls}" d="${down ? `M-2 ${i}H${h}` : `M${i} 2V${-h}`}"/>`,
      /* Neben der 0 ist kein Platz für eine 1 auf jeder Seite */
      Math.abs(i) === 1 ? '' : `<text class="${cls}" ${label}>${Math.abs(i)}</text>`,
    );
  }
  const names = down
    ? `<text class="dir neg" y="-12.500">${before}</text><text class="dir pos" y="15.500">${after}</text>`
    : `<text class="dir neg" x="-12" y="1.500" style="text-anchor:end">${before}</text><text class="dir pos" x="12" y="1.500" style="text-anchor:start">${after}</text>`;
  return `<g class="ruler" transform="translate(${x} ${y})">${marks.join('')}${names}</g>`;
}

const side = (name, dx, dy, html, cls, turned) => {
  const [left, right, up, down] = t('fixDir');
  return `<section class="page cards test ${cls}${turned ? ' turned' : ''}"><svg class="plan" viewBox="0 0 210 297" aria-hidden="true">
    <rect class="frame" x="${MID.x - 30 + dx}" y="${MID.y - 30 + dy}" width="60" height="60"/>
    <text class="name" x="${MID.x + dx}" y="${MID.y + 2 + dy}">${name}</text>
    ${ruler(MID.x, 113, false, [left, right])}${ruler(143, MID.y, true, [up, down])}</svg>${html}</section>`;
};

const blanks = () => {
  const [left, right, up, down] = t('fixDir');
  return `<div class="blanks">${[`${left} / ${right}`, `${up} / ${down}`].map(k => `<span><i></i> mm ${k}</span>`).join('')}</div>`;
};

/** Zwei Seiten A4: Vorderseite mit Anleitung, Rückseite. fix: wie bei den Karten, siehe CARD_PRINT in js/config.js. */
export function testPages(fix = CARD_PRINT) {
  const T = text().test,
    fill = s =>
      s
        .replace('{fix}', t('fixH'))
        .replace('{edge}', t('fixEdge'))
        .replace(/ ([?!:»])/g, '\u00a0$1')
        .replace(/« /g, '«\u00a0');
  return (
    side(
      t('fixFront'),
      fix.front_x_mm,
      fix.front_y_mm,
      `<div class="intro"><h2>${gameName()}: ${T.title}</h2>${fill(numbered(T.steps))}</div>
      <div class="outro"><b>${T.note}</b>${blanks()}<p class="cm"><i></i>${T.size}</p></div>${boat()}`,
      'front',
      false,
    ) +
    side(
      t('fixBack'),
      fix.back_x_mm,
      fix.back_y_mm,
      `<div class="intro"><h2>${T.backH}</h2><p>${fill(T.backP)}</p></div><div class="outro"><b>${T.note}</b>${blanks()}</div>`,
      'rear',
      fix.flip_edge === 'short',
    )
  );
}
