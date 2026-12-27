/* Käpt'n Knopf und Krake Kringel passen sich der Insel an: Ausrüstung und Stimmung je Insel.
   Bewegungen dazu (.o0 bis .o4) stehen in css/land.css. */

import { captain, octopus } from './figures.js';

const flower = (x, y, s, color) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path d="M12 6c10-2 18 4 22 12-10 2-18-2-22-12z" fill="#2f9e58"/>${[
    0, 72, 144, 216, 288,
  ]
    .map(a => `<ellipse cx="0" cy="-11" rx="8" ry="11" fill="${color}" transform="rotate(${a})"/>`)
    .join('')}<circle r="6" fill="#ffd257"/></g>`;

const drop = (x, y, cls) =>
  `<path class="drip ${cls}" d="M${x} ${y}c5 7 8 11 8 15a8 8 0 0 1-16 0c0-4 3-8 8-15z" fill="#7fd3f2" stroke="#3ba4cf" stroke-width="2"/>`;

const blush = (x1, x2, y) =>
  `<g fill="#ff5a3c" opacity=".45"><ellipse cx="${x1}" cy="${y}" rx="11" ry="8"/><ellipse cx="${x2}" cy="${y}" rx="11" ry="8"/></g>`;

/* Fernrohr am rechten Auge, gehalten von der erhobenen Hand */
const spyglass =
  '<g transform="translate(116 90) rotate(-16)"><g stroke="#5a3410" stroke-width="2.5"><rect x="-8" y="-11" width="20" height="22" rx="4" fill="#ffd257"/><rect x="12" y="-9" width="26" height="18" fill="#8c5626"/><rect x="38" y="-13" width="28" height="26" rx="4" fill="#ffd257"/></g><path d="M62-9v18" stroke="#bfeaf7" stroke-width="5" stroke-linecap="round"/><circle cx="28" cy="7" r="10" fill="#fff" stroke="#cfd9e4" stroke-width="2"/></g>';

/* Laterne auf dem erhobenen Fangarm */
const lantern =
  '<circle class="glow" cx="156" cy="56" r="33" fill="#ffe58a" opacity=".45"/><g stroke="#4b3322" stroke-width="3" stroke-linejoin="round"><path d="M147 36c0-13 18-13 18 0" fill="none"/><path d="M143 44l7-8h12l7 8z" fill="#7a4a24"/><rect x="145" y="44" width="22" height="28" rx="3" fill="#fff3b8"/><rect x="141" y="72" width="30" height="9" rx="3" fill="#7a4a24"/></g><path d="M156 68c-7-3-6-10 0-16 6 6 7 13 0 16z" fill="#ff9a2e"/>';

/* Zusammengekniffene Augen, um im Nebel besser zu sehen */
const squint = (y, skin) =>
  `<g fill="${skin}">${[76, 116].map(x => `<path d="M${x - 16} ${y - 4}v-12h32v12c-9-4-23-4-32 0zM${x - 16} ${y + 9}v8h32v-8c-9 4-23 4-32 0z"/>`).join('')}</g>`;

const shades =
  '<g transform="rotate(-3 96 42)"><path d="M60 40h72" stroke="#14283a" stroke-width="5"/><path d="M58 36h34v6c0 18-32 18-34 0zM100 36h34c-2 24-34 24-34 6z" fill="#14283a"/><path d="M65 41l8 9M107 41l8 9" stroke="#5f8fb3" stroke-width="4" stroke-linecap="round"/></g>';

const cream =
  '<g fill="#fff" stroke="#cfe3ee" stroke-width="2"><rect x="46" y="101" width="17" height="9" rx="4.5" transform="rotate(14 54 105)"/><rect x="129" y="101" width="17" height="9" rx="4.5" transform="rotate(-14 138 105)"/></g>';

const CALM = ['hello', 'think', 'look', 'point'];

/** Je Insel: [Käpt'n, Krake], jeweils mood -> [gezeichnete Stimmung, Ausrüstung] */
const ISLANDS = [
  [m => [m, cream], m => [m, shades]],
  [m => [m, flower(150, 40, 0.95, '#ff6f9c')], m => [m, flower(138, 36, 1.05, '#ff8a3c')]],
  [
    m => (CALM.includes(m) ? [m === 'point' || m === 'look' ? 'spot' : 'hello', spyglass] : [m, '']),
    m =>
      CALM.includes(m)
        ? [m === 'point' ? m : 'hello', squint(82, '#8f63e6') + (m === 'point' ? '' : lantern)]
        : [m, ''],
  ],
  [
    m => [m, blush(56, 136, 110) + drop(40, 74, 'd1') + drop(160, 84, 'd2')],
    m => [m, blush(58, 134, 101) + drop(50, 38, 'd1') + drop(148, 50, 'd2')],
  ],
  [
    m => [
      m === 'point' || !CALM.includes(m) ? m : 'worry',
      m === 'shoo' || m === 'happy' ? '' : drop(158, 70, 'd2'),
    ],
    m => [
      m === 'point' || !CALM.includes(m) ? m : 'worry',
      m === 'shoo' || m === 'happy' ? '' : drop(146, 40, 'd2'),
    ],
  ],
];

/** Figur passend zur Insel. who: 0 = Käpt'n Knopf, 1 = Krake Kringel */
export function dressed(who, mood, cls, lv) {
  const [drawn, extra] = ISLANDS[lv][who](mood);
  return (who ? octopus : captain)(`${cls} o${lv}`, drawn).replace('</svg>', `${extra}</svg>`);
}

/** Der kleine Geist von der Geisterinsel. Er hilft und erschreckt die Möwen. */
export const ghost = () =>
  '<svg class="fig" viewBox="0 0 120 130" aria-hidden="true"><path d="M14 122C4 50 26 8 60 8s56 42 46 114c-9-13-17-13-23 0-7-13-15-13-23 0-8-13-16-13-23 0-6-13-14-13-23 0z" fill="#f7f4ff" stroke="#b9addf" stroke-width="3"/><path d="M18 74C8 66 4 54 8 44M102 74c10-8 14-20 10-30" fill="none" stroke="#f7f4ff" stroke-width="13" stroke-linecap="round"/><g fill="#2a2240"><ellipse cx="45" cy="52" rx="7" ry="10"/><ellipse cx="75" cy="52" rx="7" ry="10"/><ellipse cx="60" cy="80" rx="11" ry="13"/></g><circle cx="48" cy="48" r="2.500" fill="#fff"/><circle cx="78" cy="48" r="2.500" fill="#fff"/><g fill="#ffb3d1" opacity=".8"><ellipse cx="32" cy="68" rx="7" ry="5"/><ellipse cx="88" cy="68" rx="7" ry="5"/></g></svg>';
