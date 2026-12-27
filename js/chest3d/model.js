/* Die Truhe und die Riegel als 3D-Modell, nachgebaut nach den Druckdateien. Maße in Millimetern:
   x nach rechts, y nach hinten, z nach oben. Der Boden der Riegel in der Truhe liegt bei z = 7.
   Es gibt alle vier Truhen: Deckel rund oder flach, mit oder ohne Geheimfach. */
import * as T from '../vendor/three.module.min.js';
import { RODS } from '../config.js';
import { tones } from '../chest/bar.js';
import { glow, shade, visible } from '../lib/color.js';
import { comic, picture } from './comic.js';
import {
  SIDEWAYS,
  box,
  cut,
  extrude,
  frontPlate,
  fuse,
  materials,
  mesh,
  nail,
  polygon,
  rect,
  rounded,
} from './shapes.js';

/** Scharnier: Hier dreht sich der Deckel. */
export const HINGE = { y: 68.3, z: 15 };

const PITCH = 22;
const OUTER = [
  [-67, -71],
  [67, -71],
  [71, -67],
  [71, 67],
  [67, 71],
  [-67, 71],
  [-71, 67],
  [-71, -67],
];

/** Lage eines Riegels: in der Truhe quer (H), im Deckel längs mit dem Gesicht nach unten (V). */
export function placeBar(bar, s) {
  const turned = new T.Group(),
    out = new T.Group();
  bar.rotation.x = s.side ? Math.PI : 0;
  turned.add(bar);
  turned.rotation.z = s.flip ? Math.PI : 0;
  out.add(turned);
  if (s.ax === 'H') out.position.set(0, (2 - s.pos) * PITCH, 10);
  else {
    out.applyMatrix4(
      new T.Matrix4().makeBasis(new T.Vector3(0, -1, 0), new T.Vector3(-1, 0, 0), new T.Vector3(0, 0, -1)),
    );
    out.position.set((s.pos - 2) * PITCH, 0, 19.65);
  }
  return out;
}

/* ---------- Riegel ---------- */

const lathe = (points, n) =>
  new T.LatheGeometry(
    points.map(p => new T.Vector2(...p)),
    n,
  );

/** Zeichen der Seite (links) oder Zahl (rechts) als kleines Bild. */
function label(rod, side, isNumber, color) {
  const c = document.createElement('canvas'),
    g = c.getContext('2d');
  c.width = 130;
  c.height = 190;
  g.fillStyle = g.strokeStyle = tones(color).ink;
  g.lineWidth = 16;
  g.textAlign = 'center';
  if (isNumber) {
    const underlined = rod === 6 || rod === 9;
    g.font = '600 124px Fredoka, sans-serif';
    g.fillText(rod, 65, underlined ? 129 : 138);
    if (underlined) g.fillRect(30, 147, 70, 13);
  } else if (side === 0) {
    g.beginPath();
    g.arc(65, 95, 36, 0, 7);
    g.stroke();
  } else {
    g.beginPath();
    g.moveTo(16, 95);
    g.lineTo(108, 43);
    g.lineTo(108, 147);
    g.fill();
  }
  const m = new T.Mesh(new T.PlaneGeometry(9.7, 14.2), picture(c));
  m.position.set(isNumber ? 58.2 : -58, 0, 2.56);
  return m;
}

const KNOB = [
  [0, 0],
  [4, 0],
  [4, 6.2],
  [3.3, 7],
  [0, 7],
];
/* Ring außen und oben, danach die Wand im Loch */
const RING = [
  [7.9, 0],
  [7.9, 5.6],
  [7.75, 6.3],
  [7.35, 6.95],
  [6.75, 7.3],
  [6.4, 7.35],
  [6.05, 7.3],
  [5.45, 6.95],
  [5.05, 6.3],
];
const WELL = [
  [5.05, 6.3],
  [4.9, 5.6],
  [4.9, 0],
];

const bars = new Map();

/** Ein Riegel mit beiden Seiten. Vorn (z nach oben) ist die Seite mit dem Kreis. */
export function buildBar(rod, filament) {
  const color = visible(filament);
  const key = rod + color;
  if (!bars.has(key)) {
    /* dieselben Farbtöne wie in der Zeichnung für Heft und Karten */
    const t = tones(color),
      skin = comic(color, { bar: true, light: glow(color, 0.3), dark: shade(color, 0.24) }),
      knob = comic(t.rim, { bar: true, light: glow(color, 0.62), dark: shade(color, 0.2) }),
      rim = comic(glow(color, 0.34), { bar: true, light: glow(color, 0.66), dark: shade(color, 0.16) }),
      hole = comic(t.hole, { bar: true, light: t.hole, dark: t.hole }),
      body = new T.Group(),
      labels = new T.Group(),
      [l, w] = [65, 9.7],
      outline = [
        [-l, -w + 2],
        [-l + 2, -w],
        [l - 2, -w],
        [l, -w + 2],
        [l, w - 2],
        [l - 2, w],
        [-l + 2, w],
        [-l, w - 2],
      ];
    [0, 1].forEach(side => {
      const half = new T.Group(),
        signs = new T.Group();
      half.add(extrude(polygon(outline), 0, 2.5, skin, 0.7));
      [...RODS[rod][side]].forEach((bit, i) => {
        const parts =
          bit === '1'
            ? [mesh(lathe(KNOB, 28), knob)]
            : [
                mesh(lathe(RING, 40), rim),
                mesh(lathe(WELL, 40), hole),
                mesh(new T.CircleGeometry(4.95, 28), hole),
              ];
        parts.forEach(part => {
          const flat = part.geometry.type === 'CircleGeometry';
          if (!flat) part.rotation.x = Math.PI / 2;
          part.position.set((i - 2) * PITCH, 0, flat ? 2.6 : 0);
          half.add(part);
        });
      });
      signs.add(label(rod, side, false, color), label(rod, side, true, color));
      half.rotation.x = signs.rotation.x = side ? Math.PI : 0;
      body.add(half);
      labels.add(signs);
    });
    bars.set(key, [fuse(body), labels]);
  }
  const out = new T.Group();
  bars.get(key).forEach(part => out.add(part.clone()));
  return out;
}

/* ---------- Goldteile ---------- */

function strip(x, z0, z1, nails) {
  const g = new T.Group(),
    { gold } = materials();
  g.add(frontPlate(rounded(x - 6, z0, x + 6, z1, 2), -73.4, -71, gold));
  for (let i = 0; i < nails; i++) g.add(nail(x, -73.4, z0 + ((z1 - z0) * (i + 0.5)) / nails, true));
  return g;
}

/** Flache Scheibe oder flacher Ring auf der Vorderseite. */
function disc(x, y, z, outer, inner, material) {
  const o = mesh(inner ? new T.RingGeometry(inner, outer, 32) : new T.CircleGeometry(outer, 24), material);
  o.rotation.x = Math.PI / 2;
  o.position.set(x, y, z);
  return o;
}

/** Vier Löcher wie bei einem echten Knopf. */
const buttonHoles = (x, y, z, gap, radius, material) =>
  [-gap, gap].flatMap(dx => [-gap, gap].map(dz => disc(x + dx, y, z + dz, radius, 0, material)));

/** Das Zeichen des Spiels auf dem Schloss: ein roter Knopf in einem goldenen Ring. */
function buttonInRing(y, z) {
  const { red, redDeep, redHole, goldDeep } = materials(),
    head = new T.Shape();
  head.absarc(0, z, 5.05, 0, 2 * Math.PI);
  return [
    disc(0, y - 0.05, z, 9.2, 8.5, goldDeep),
    disc(0, y - 0.05, z, 6.5, 0, goldDeep),
    frontPlate(head, y - 0.8, y + 1, red, 0.6),
    disc(0, y - 0.85, z, 3.5, 0, redDeep),
    ...buttonHoles(0, y - 0.9, z, 1.55, 0.9, redHole),
  ];
}

/** Vorhängeschloss. Mit Geheimfach ist es der Griff, sonst Zierde. */
function padlock() {
  const { gold } = materials(),
    g = new T.Group(),
    bow = mesh(new T.TorusGeometry(9.2, 2.3, 12, 28, Math.PI), gold);
  g.add(frontPlate(rounded(-15, -22.7, 15, -0.7, 5), -78.4, -71.2, gold, 1.4));
  bow.rotation.x = Math.PI / 2;
  bow.position.set(0, -74.2, 1.3);
  g.add(bow, ...buttonInRing(-78.4, -11.7));
  [-9.2, 9.2].forEach(x => {
    const post = mesh(new T.CylinderGeometry(2.3, 2.3, 6, 14), gold);
    post.rotation.x = Math.PI / 2;
    post.position.set(x, -74.2, -0.7);
    g.add(post);
  });
  return g;
}

/** Verschluss am Kasten: Bügel für den Schieberiegel (runder Deckel) oder Bügel für die Schließe (flacher Deckel). */
function catchPlate(flat, drawer) {
  const { gold } = materials(),
    g = new T.Group();
  if (!flat) {
    g.add(
      frontPlate(rounded(-9, 0.3, 9, 13.2, 1), -73.2, -71, gold),
      frontPlate(rounded(-8, 13.5, 8, 37.4, 3), -76.6, -73.8, gold, 0.8),
      frontPlate(rounded(-8, 13.5, 8, 28.3, 1), -74, -71, gold, 0.3),
      frontPlate(rounded(-8, 34.6, 8, 37.2, 0.8), -74, -71.4, gold, 0.2),
      nail(-4.2, -76.6, 18.7, true),
      nail(4.2, -76.6, 18.7, true),
    );
    return g;
  }
  const window = [
    [-5.8, 21],
    [-5.8, 32.5],
    [5.8, 32.5],
    [5.8, 21],
  ];
  /* Runde Kleeblatt-Spitze unter dem Schloss */
  const clover = [
    [-6.2, -12.6, 4.5],
    [6.2, -12.6, 4.5],
    [0, -17.9, 4.8],
  ].map(([x, z, r]) => new T.Shape().absarc(x, z, r, 0, 2 * Math.PI));
  if (drawer)
    g.add(
      frontPlate(rounded(-7.4, 0.3, 7.4, 12, 1), -73.2, -71, gold),
      frontPlate(cut(rounded(-10.3, 9.6, 10.3, 35.8, 4), window), -74.4, -71, gold, 0.7),
      nail(-5, -74.4, 15, true),
      nail(5, -74.4, 15, true),
    );
  else
    g.add(
      frontPlate(cut(rounded(-10.3, 9.6, 10.3, 35.8, 6), window), -74.4, -71, gold, 0.7),
      frontPlate(rounded(-4.5, -17, 4.5, -9, 1), -75.4, -71, gold),
      ...clover.map(c => frontPlate(c, -75.6, -71, gold, 0.8)),
      frontPlate(rounded(-16.5, -11, 16.5, 16, 5), -75.6, -71, gold, 1.1),
      ...buttonInRing(-75.6, 2.5),
    );
  return g;
}

function handles() {
  const { gold } = materials(),
    g = new T.Group();
  [1, -1].forEach(s => {
    const plate = extrude(rounded(-17, -4, 17, 4, 3), 0, 2.4, gold, 0.6),
      bow = mesh(new T.TorusGeometry(12.5, 2, 12, 28, Math.PI), gold);
    plate.applyMatrix4(SIDEWAYS);
    plate.position.set(s > 0 ? 70.8 : -73.2, 0, 9);
    bow.applyMatrix4(
      new T.Matrix4().makeBasis(new T.Vector3(0, 1, 0), new T.Vector3(0, 0, -1), new T.Vector3(-1, 0, 0)),
    );
    bow.position.set(s * 74, 0, 7);
    g.add(plate, bow);
    [-13, 13].forEach(y => {
      const n = nail(s * 73.4, y, 9);
      n.rotation.y = Math.PI / 2;
      g.add(n);
    });
  });
  return g;
}

/* ---------- Geheimfach ---------- */

function coin(x, y, z, spin) {
  const { gold } = materials(),
    c = new T.Group(),
    disc = mesh(new T.CylinderGeometry(16.1, 16.5, 2.4, 40), gold);
  disc.position.y = 1.2;
  c.add(disc);
  [15.2, 6].forEach(r => {
    const rim = mesh(new T.TorusGeometry(r, 1.2, 8, 40), gold);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 2.3;
    rim.scale.z = 0.8;
    c.add(rim);
  });
  for (let k = 0; k <= 5; k++) {
    const dot = mesh(new T.SphereGeometry(k ? 1.6 : 3, 12, 8), gold),
      a = k * Math.PI * 0.4 + spin;
    dot.scale.y = 0.5;
    dot.position.set(k ? 10.6 * Math.sin(a) : 0, 2.35, k ? 10.6 * Math.cos(a) : 0);
    c.add(dot);
  }
  c.rotation.x = Math.PI / 2;
  c.position.set(x, y, z);
  return c;
}

/** Rückseite der obersten Karte: Knopf und Ring. */
function cardTop() {
  const c = document.createElement('canvas'),
    g = c.getContext('2d');
  c.width = 475;
  c.height = 335;
  g.scale(0.5, 0.5);
  g.fillStyle = '#fff8e6';
  g.fillRect(0, 0, 950, 670);
  g.fillStyle = '#1f8fb0';
  g.fillRect(38, 38, 874, 594);
  g.strokeStyle = '#8fdcec';
  g.lineWidth = 16;
  for (let y = 120; y < 640; y += 110) {
    g.beginPath();
    for (let x = 70; x <= 880; x += 6) g.lineTo(x, y + Math.sin(x / 42) * 20);
    g.stroke();
  }
  const dot = (x, r, fill) => {
    g.beginPath();
    g.arc(x, 335, r, 0, 7);
    g.fillStyle = fill;
    g.fill();
  };
  dot(330, 120, '#fff8e6');
  dot(330, 96, '#f7c12f');
  dot(620, 120, '#fff8e6');
  dot(620, 94, '#8b5cf6');
  dot(620, 50, '#fff8e6');
  const m = mesh(new T.PlaneGeometry(95, 67), picture(c));
  m.position.set(0, 17.4, -13.9);
  return m;
}

function drawerBox() {
  const { wood, inner, gold, paper } = materials(),
    g = new T.Group(),
    front = polygon([
      [-67, -71],
      [67, -71],
      [71, -67],
      [71, -57.4],
      [66, -57.4],
      [66, -65],
      [-66, -65],
      [-66, -57.4],
      [-71, -57.4],
      [-71, -67],
    ]),
    frame = polygon([
      [-65.5, -65],
      [65.5, -65],
      [65.5, 66],
      [48, 66],
      [48, 54.3],
      [-48, 54.3],
      [-48, 66],
      [-65.5, 66],
    ]);
  cut(frame, [
    [-49.6, -64.4],
    [-49.6, 52],
    [49.6, 52],
    [49.6, -64.4],
  ]);
  g.add(
    extrude(front, -36.3, -24.7, wood[0], 0.5, 12),
    extrude(front, -24.3, -12.3, wood[1], 0.5, 5),
    extrude(front, -11.9, -0.4, wood[0], 0.5, 6),
    box(130, 122, 2, 0, -5, -35, inner),
    extrude(frame, -34, -10.4, inner, 0, 4),
    strip(-42, -35, -1, 4),
    strip(42, -35, -1, 4),
    padlock(),
    /* Kartenheber */
    frontPlate(rounded(-14.3, -35, 14.3, -13.8, 5), -36, -33, gold, 0.8),
  );
  [
    [-50, -14.8],
    [-6.4, 6.4],
    [14.8, 50],
  ].forEach(([a, b]) => g.add(extrude(rect(a, -19.5, b, -17.1), -34, -10.4, inner, 0, 4)));
  for (let i = 0; i < 14; i++)
    g.add(box(95 - (i % 3) * 0.4, 67 - (i % 2) * 0.4, 1.35, (i % 4) * 0.15, 17.4, -33.2 + i * 1.42, paper));
  [-31.5, 31.5].forEach((x, k) => {
    for (let i = 0; i < 6; i++)
      g.add(
        coin(
          x + Math.sin(i * 2.1 + k) * 0.7,
          -42 + Math.cos(i * 1.7) * 0.7,
          -34 + i * 3.15,
          k * 0.5 + i * 0.3,
        ),
      );
  });
  const out = fuse(g);
  out.add(cardTop());
  return out;
}

/* ---------- Kasten ---------- */

function chestBox(flat, drawer) {
  const { wood, inner } = materials(),
    g = new T.Group(),
    walls = cut(polygon(OUTER), [
      [-65.6, -65.6],
      [-65.6, 65.6],
      [65.6, 65.6],
      [65.6, -65.6],
    ]),
    top = polygon([
      [-67, -71],
      [67, -71],
      [71, -67],
      [71, -57.2],
      [65.6, -57.2],
      [65.6, -65.6],
      [-65.6, -65.6],
      [-65.6, -57.2],
      [-71, -57.2],
      [-71, -67],
    ]);
  if (drawer) {
    const sleeve = polygon([
      [-71, -57],
      [-66, -57],
      [-66, 60],
      [66, 60],
      [66, -57],
      [71, -57],
      [71, 67],
      [67, 71],
      [-67, 71],
      [-71, 67],
    ]);
    g.add(
      extrude(polygon(OUTER), -38.8, -36.6, wood[2], 0.4, 3),
      extrude(sleeve, -36.3, -24.7, wood[2], 0.5, 11),
      extrude(sleeve, -24.3, -12.3, wood[0], 0.5, 1),
      extrude(sleeve, -11.9, -0.4, wood[1], 0.5, 2),
    );
  } else
    g.add(
      extrude(polygon(OUTER), -23.8, -12.3, wood[0], 0.5, 1),
      extrude(polygon(OUTER), -11.9, -0.4, wood[1], 0.5, 2),
    );
  g.add(
    extrude(walls, 0, 14.8, wood[2], 0.5, 4),
    extrude(rect(-65.6, -65.6, 65.6, 65.6), 0, 3, inner, 0),
    extrude(top, 15.1, 27, wood[0], 0.5, 7),
    catchPlate(flat, drawer),
    handles(),
  );
  if (!drawer && !flat) g.add(padlock());
  for (let i = 0; i < 6; i++)
    [-61.8, 61.8].forEach(x => g.add(box(9.6, 1.8, 9.5, x, -55 + 22 * i, 7.7, inner)));
  [-42, 42].forEach(x => g.add(drawer ? strip(x, 0.4, 25.5, 3) : strip(x, -21.5, 25.5, 4)));
  for (let i = 0; i < 9; i++) {
    const pin = mesh(new T.CylinderGeometry(2.6, 2.6, 13.6, 16), wood[i % 2 ? 1 : 2]);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(-56.9 + 14.22 * i, HINGE.y, HINGE.z);
    g.add(pin);
  }
  return fuse(g);
}

/* ---------- Deckel ---------- */

/* Das runde Dach ist ein Bogen mit diesem Radius um diese Achse. */
const ARC = { r: 125.57, z: -67.57 };
const roofZ = (y, r = ARC.r) => ARC.z + Math.sqrt(r * r - y * y);

function archRoof() {
  const { wood, gold } = materials(),
    g = new T.Group(),
    rows = [-71, -52, -31, -10.4, 10.4, 31, 52, 71];
  for (let i = 0; i < 7; i++) {
    const a = rows[i] + 0.35,
      b = rows[i + 1] - 0.35,
      s = new T.Shape();
    s.moveTo(a, 36.5);
    for (let k = 0; k <= 6; k++) {
      const y = a + ((b - a) * k) / 6;
      s.lineTo(y, roofZ(y) - (k % 6 ? 0 : 0.8));
    }
    s.lineTo(b, 36.5);
    const plank = new T.ExtrudeGeometry(s, {
      depth: 141,
      steps: 28,
      bevelEnabled: true,
      bevelSize: 0.4,
      bevelThickness: 0.5,
      bevelOffset: -0.4,
      bevelSegments: 1,
    });
    plank.translate(0, 0, -70.5);
    /* Enden abrunden wie die Ecken der Truhe */
    const p = plank.attributes.position,
      u = plank.attributes.uv;
    for (let j = 0; j < p.count; j++) {
      let y = p.getX(j),
        z = p.getY(j),
        x = p.getZ(j) / 71;
      x = 71 * Math.sign(x) * (1 - Math.pow(1 - Math.min(1, Math.abs(x)), 1.8));
      const ax = Math.abs(x);
      if (ax > 65) {
        const m = 65 + Math.sqrt(Math.max(0, 36 - (ax - 65) ** 2));
        y = Math.max(-m, Math.min(m, y));
      }
      if (z > 38) {
        z = Math.min(z, roofZ(y));
        if (ax > 67) z -= 4 - Math.sqrt(Math.max(0, 16 - (ax - 67) ** 2));
      }
      p.setXYZ(j, y, z, x);
      u.setXY(j, x / 190 + i * 0.31, y / 62 + i * 0.17);
    }
    plank.computeVertexNormals();
    plank.applyMatrix4(SIDEWAYS);
    g.add(mesh(plank, wood[i % 3]));
  }
  [-42, 42].forEach(x => {
    const s = new T.Shape(),
      n = 36;
    for (let k = 0; k <= n; k++) {
      const y = -72.2 + (144.4 * k) / n,
        z = ARC.z + Math.sqrt(127.4 ** 2 - Math.min(y * y, 72 ** 2));
      if (k) s.lineTo(y, z);
      else s.moveTo(y, z);
    }
    s.lineTo(72.2, 29);
    s.lineTo(70.2, 29);
    for (let k = n; k >= 0; k--) {
      const y = -70.2 + (140.4 * k) / n;
      s.lineTo(y, roofZ(y, 124.4));
    }
    s.lineTo(-70.2, 29);
    s.lineTo(-72.2, 29);
    const band = new T.ExtrudeGeometry(s, {
      depth: 11,
      bevelEnabled: true,
      bevelSize: 0.5,
      bevelThickness: 0.5,
      bevelSegments: 1,
    });
    band.translate(0, 0, -5.5);
    band.applyMatrix4(SIDEWAYS);
    band.translate(x, 0, 0);
    g.add(mesh(band, gold));
    [-55.6, -28.4, 0, 28.4, 55.6].forEach(y => {
      const o = nail(x, y, roofZ(y, 127.8));
      o.rotation.x = -Math.asin(y / 127);
      g.add(o);
    });
  });
  /* Schieberiegel mit rundem Griff, beim Spielen steht er links = offen */
  const { goldDeep } = materials(),
    grip = new T.Shape();
  grip.absarc(-31.6, 32.55, 4.4, -0.735, Math.PI + 0.735);
  grip.closePath();
  g.add(
    frontPlate(rounded(-35.4, 29.8, -8.4, 34.2, 1), -74.2, -71, gold),
    frontPlate(grip, -78.8, -71, gold, 0.8),
    disc(-31.6, -78.85, 32.55, 3.2, 2.7, goldDeep),
    ...buttonHoles(-31.6, -78.85, 32.55, 1, 0.6, goldDeep),
  );
  return g;
}

function flatRoof() {
  const { wood, gold, goldDeep, black } = materials(),
    g = new T.Group(),
    bar = (x0, y0, x1, y1) => g.add(extrude(rounded(x0, y0, x1, y1, 1.6), 31, 33, gold, 0.6)),
    disc = (r0, r1, z0, z1) => {
      const s = new T.Shape();
      s.absarc(0, 0, r0, 0, 2 * Math.PI);
      if (r1) {
        const h = new T.Path();
        h.absarc(0, 0, r1, 0, 2 * Math.PI, true);
        s.holes.push(h);
      }
      g.add(extrude(s, z0, z1, gold, 0.5));
    };
  [
    [-71, -42.8],
    [-42.4, -14.4],
    [-14, 14],
    [14.4, 42.4],
    [42.8, 71],
  ].forEach(([a, b], i) => {
    const front = [
        [-67, a],
        [67, a],
        [71, a + 4],
      ],
      back = [
        [71, b - 4],
        [67, b],
        [-67, b],
        [-71, b - 4],
      ],
      points =
        i === 0
          ? [...front, [71, b], [-71, b], [-71, a + 4]]
          : i === 4
            ? [[-71, a], [71, a], ...back]
            : [
                [-71, a],
                [71, a],
                [71, b],
                [-71, b],
              ];
    g.add(extrude(polygon(points), 30.2, 31.2, wood[i % 3], 0.35, i * 3 + 1));
  });
  [-1, 1].forEach(q =>
    g.add(
      extrude(rounded(q > 0 ? 11.5 : -26, -75.4, q > 0 ? 26 : -11.5, -66, 2.5), 27.6, 31.2, wood[1], 0.8, 4),
    ),
  );
  [-42, 42].forEach(x => {
    bar(x - 6, -72.4, x + 6, 70.6);
    [-64, -32, 0, 32, 62].forEach(y => g.add(nail(x, y, 33)));
  });
  /* Schließe, beim Spielen hinten = offen */
  bar(-8, -63.4, 8, -18);
  bar(-4.9, -67.2, 4.9, -60);
  [-5.2, 5.2].forEach(x =>
    g.add(nail(x, -60.2, 33, false, 0.7), box(0.7, 28, 0.3, x * 0.69, -47.5, 33.05, black)),
  );
  /* Pfeil: dorthin schieben = zu */
  const arrow = mesh(
    new T.ShapeGeometry(
      polygon([
        [0, -31],
        [4, -25],
        [-4, -25],
      ]),
    ),
    goldDeep,
  );
  arrow.position.z = 33.05;
  g.add(arrow);
  disc(23, 0, 31, 33);
  disc(23, 20.6, 32.5, 34.4);
  disc(14.5, 9.6, 32.5, 35);
  disc(5.6, 0, 32.5, 35);
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6;
    g.add(nail(17.5 * Math.cos(a), 17.5 * Math.sin(a), 33, false, 0.62));
  }
  return g;
}

function chestLid(flat) {
  const { wood, inner } = materials(),
    g = new T.Group(),
    walls = polygon([
      [-71, -56.8],
      [-65.6, -56.8],
      [-65.6, 65.6],
      [65.6, 65.6],
      [65.6, -56.8],
      [71, -56.8],
      [71, 67],
      [67, 71],
      [-67, 71],
      [-71, 67],
    ]);
  g.add(
    extrude(walls, 15.2, 27.2, wood[1], 0.5, 8),
    extrude(polygon(OUTER), 27.5, flat ? 30.6 : 36.3, wood[2], flat ? 0.8 : 0.5, 9),
    box(131, 131, 0.4, 0, 0, 27.3, inner),
    flat ? flatRoof() : archRoof(),
  );
  for (let i = 0; i < 6; i++)
    g.add(box(1.8, 130, 10, -55 + 22 * i, 0, 22, inner), box(4.8, 130, 1.4, -55 + 22 * i, 0, 17, inner));
  return fuse(g);
}

/**
 * Baut eine der vier Truhen. open(grad): 0 = zu, 96 = offen. pull(mm): Geheimfach herausziehen.
 * inBox und inLid nehmen die Riegel auf (siehe placeBar).
 */
export function buildChest({ flat, drawer }) {
  const group = new T.Group(),
    box3 = chestBox(flat, drawer),
    hinge = new T.Group(),
    lid = new T.Group(),
    inBox = new T.Group(),
    inLid = new T.Group(),
    pulled = drawer ? drawerBox() : null;
  hinge.position.set(0, HINGE.y, HINGE.z);
  lid.position.set(0, -HINGE.y, -HINGE.z);
  hinge.add(lid);
  lid.add(chestLid(flat), inLid);
  group.add(box3, inBox, hinge);
  if (pulled) group.add(pulled);
  return {
    group,
    inBox,
    inLid,
    floor: drawer ? -38.8 : -23.8,
    boxParts: [box3, pulled].filter(Boolean),
    lidParts: [hinge],
    open: deg => (hinge.rotation.x = (-deg * Math.PI) / 180),
    pull: mm => pulled && (pulled.position.y = -mm),
  };
}
