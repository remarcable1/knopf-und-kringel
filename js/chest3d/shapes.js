/* Bausteine für die Truhe in 3D. Maße in Millimetern: x nach rechts, y nach hinten, z nach oben. */
import * as T from '../vendor/three.module.min.js';

/** Holzmaserung, immer gleich (fester Zufall). */
function woodTexture() {
  const c = document.createElement('canvas'),
    g = c.getContext('2d');
  let seed = 7;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.width = 1024;
  c.height = 256;
  g.fillStyle = '#b5753f';
  g.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 170; i++) {
    const y = r() * 256,
      a = 2 + r() * 7,
      p = r() * 6;
    g.strokeStyle =
      r() < 0.55 ? `rgba(84,44,16,${0.08 + r() * 0.2})` : `rgba(240,180,120,${0.05 + r() * 0.13})`;
    g.lineWidth = 0.6 + r() * 2.4;
    g.beginPath();
    for (let x = 0; x <= 1024; x += 16)
      g.lineTo(
        x,
        y + Math.sin((x / 1024) * Math.PI * 2 + p) * a + Math.sin((x / 1024) * Math.PI * 6 + p) * a * 0.3,
      );
    g.stroke();
  }
  for (let i = 0; i < 5; i++) {
    const x = r() * 1024,
      y = r() * 256;
    for (let k = 5; k > 0; k--) {
      g.strokeStyle = `rgba(74,36,12,${0.12 + 0.05 * (5 - k)})`;
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(x, y, k * 7, k * 3, 0, 0, 7);
      g.stroke();
    }
  }
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

let kit;
/** Holz in drei Tönen, Innenholz und Gold. Wird einmal angelegt und von allen Truhen benutzt. */
export function materials() {
  if (kit) return kit;
  const map = woodTexture(),
    wood = color => new T.MeshStandardMaterial({ map, color, roughness: 0.62, envMapIntensity: 0.4 });
  return (kit = {
    wood: [wood('#e2c4a8'), wood('#d2b093'), wood('#c5a083')],
    inner: wood('#c49c7c'),
    gold: new T.MeshStandardMaterial({
      color: '#f0b429',
      roughness: 0.32,
      metalness: 0.75,
      envMapIntensity: 0.95,
    }),
    black: new T.MeshStandardMaterial({ color: '#3a2208', roughness: 0.8 }),
    paper: new T.MeshStandardMaterial({ color: '#f6efdf', roughness: 0.85 }),
  });
}

/* ---------- Umrisse ---------- */

/** Vieleck. Die schrägen Außenecken der Truhe werden zu Bögen mit 6 mm Radius. */
export function polygon(points) {
  const corner = q =>
      (Math.abs(q[0]) === 71 && Math.abs(q[1]) === 67) || (Math.abs(q[0]) === 67 && Math.abs(q[1]) === 71),
    pair = (a, b) => corner(a) && corner(b) && Math.abs(a[0] - b[0]) === 4 && Math.abs(a[1] - b[1]) === 4,
    angle = q =>
      Math.atan2(Math.abs(q[0]) === 71 ? 0 : Math.sign(q[1]), Math.abs(q[0]) === 71 ? Math.sign(q[0]) : 0),
    out = [];
  points.forEach((q, i) => {
    const next = points[(i + 1) % points.length],
      prev = points[(i + points.length - 1) % points.length];
    if (pair(q, next)) {
      const cx = Math.sign(q[0]) * 65,
        cy = Math.sign(q[1]) * 65,
        a0 = angle(q);
      let d = angle(next) - a0;
      if (d > Math.PI) d -= 2 * Math.PI;
      if (d < -Math.PI) d += 2 * Math.PI;
      for (let k = 0; k <= 6; k++) {
        const a = a0 + (d * k) / 6;
        out.push([cx + 6 * Math.cos(a), cy + 6 * Math.sin(a)]);
      }
    } else if (!pair(prev, q)) out.push(q);
  });
  const s = new T.Shape();
  out.forEach((q, i) => (i ? s.lineTo(q[0], q[1]) : s.moveTo(q[0], q[1])));
  return s;
}

/** Rechteck mit runden Ecken. */
export function rounded(x0, y0, x1, y1, r) {
  const s = new T.Shape(),
    q = Math.PI / 2;
  s.moveTo(x0 + r, y0);
  s.lineTo(x1 - r, y0);
  s.absarc(x1 - r, y0 + r, r, -q, 0);
  s.lineTo(x1, y1 - r);
  s.absarc(x1 - r, y1 - r, r, 0, q);
  s.lineTo(x0 + r, y1);
  s.absarc(x0 + r, y1 - r, r, q, 2 * q);
  s.lineTo(x0, y0 + r);
  s.absarc(x0 + r, y0 + r, r, 2 * q, 3 * q);
  return s;
}

export const rect = (x0, y0, x1, y1) =>
  polygon([
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ]);

/** Loch in einen Umriss schneiden. */
export function cut(shape, points) {
  const h = new T.Path();
  points.forEach((q, i) => (i ? h.lineTo(...q) : h.moveTo(...q)));
  shape.holes.push(h);
  return shape;
}

/* ---------- Körper ---------- */

const solid = mesh => {
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
};

/** Maserung in Millimetern auftragen, damit alle Bretter gleich grob gemasert sind. */
function grain(g, seed) {
  const p = g.attributes.position,
    n = g.attributes.normal,
    u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const up = Math.abs(n.getZ(i)) > 0.8,
      side = Math.abs(n.getX(i)) > Math.abs(n.getY(i)),
      a = !up && side ? p.getY(i) : p.getX(i),
      b = up ? p.getY(i) : p.getZ(i);
    u.setXY(i, a / 190 + seed * 0.37, b / 62 + seed * 0.23);
  }
  return g;
}

/** Umriss von z0 bis z1 hochziehen, mit gebrochenen Kanten. */
export function extrude(shape, z0, z1, material, bevel = 0.5, seed = 0) {
  const g = new T.ExtrudeGeometry(shape, {
    depth: z1 - z0 - 2 * bevel,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    bevelSegments: 2,
    curveSegments: 16,
  });
  g.translate(0, 0, z0 + bevel);
  return solid(new T.Mesh(grain(g, seed), material));
}

/** Umriss in x und z, nach vorn von y1 bis y0 (vorn = kleineres y). */
export function frontPlate(shape, y0, y1, material, bevel = 0.6) {
  const m = extrude(shape, 0, y1 - y0, material, bevel);
  m.rotation.x = Math.PI / 2;
  m.position.y = y1;
  return m;
}

/** Umriss in y und z, nach rechts gezogen. */
export const SIDEWAYS = new T.Matrix4().makeBasis(
  new T.Vector3(0, 1, 0),
  new T.Vector3(0, 0, 1),
  new T.Vector3(1, 0, 0),
);

export function box(w, d, h, x, y, z, material) {
  const m = solid(new T.Mesh(new T.BoxGeometry(w, d, h), material));
  m.position.set(x, y, z);
  return m;
}

export function nail(x, y, z, front, size = 1) {
  const g = new T.SphereGeometry(2.3 * size, 14, 8);
  g.scale(1, 1, 0.55);
  const m = solid(new T.Mesh(g, materials().gold));
  m.position.set(x, y, z);
  if (front) m.rotation.x = Math.PI / 2;
  return m;
}

export const mesh = (geometry, material) => solid(new T.Mesh(geometry, material));

/** Alle unbewegten Teile einer Gruppe zu einem Körper je Material verschmelzen. Das zeichnet sich viel schneller. */
export function fuse(group) {
  group.updateMatrixWorld(true);
  const home = group.matrixWorld.clone().invert(),
    byMaterial = new Map();
  group.traverse(o => {
    if (!o.isMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(home, o.matrixWorld));
    if (!byMaterial.has(o.material)) byMaterial.set(o.material, []);
    byMaterial.get(o.material).push(g);
    o.geometry.dispose();
  });
  const out = new T.Group();
  for (const [material, list] of byMaterial) {
    const g = new T.BufferGeometry();
    for (const [name, size] of [
      ['position', 3],
      ['normal', 3],
      ['uv', 2],
    ]) {
      const all = new Float32Array(list.reduce((n, q) => n + q.attributes[name].count * size, 0));
      let at = 0;
      for (const q of list) {
        all.set(q.attributes[name].array, at);
        at += q.attributes[name].array.length;
      }
      g.setAttribute(name, new T.BufferAttribute(all, size));
    }
    list.forEach(q => q.dispose());
    out.add(solid(new T.Mesh(g, material)));
  }
  return out;
}
