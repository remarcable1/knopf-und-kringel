/* Zeigt Truhe und Riegel als drehbares 3D-Modell.

   Ein einziger WebGL-Zeichner malt alle Ansichten und kopiert sie in kleine Leinwände. Jede Ansicht steht als
   <div class="gl" data-keep data-gl="{...}"> in der Seite, die Angaben schreiben die Seiten selbst hinein.

   In der Schatz-Ansicht liegt über dem Modell weiter die gezeichnete Truhe (css/chest.css) mit ihren Plätzen,
   Nummern und Markierungen. Kamera und CSS-Perspektive sind genau gleich, deshalb trifft jedes Antippen.
   Ohne WebGL bleibt einfach die gezeichnete Truhe zu sehen. */
import * as T from '../vendor/three.module.min.js';
import { setPainters } from '../chest/painters.js';
import { calm } from '../core/state.js';
import { HINGE, buildBar, buildChest, placeBar } from './model.js';

const RAD = Math.PI / 180;
/* wie in css/chest.css: Abstand zum Auge, Neigung der Truhe, offener Deckel, Weg der geschlossenen Truhe nach oben */
const EYE = 900,
  LEAN = 38,
  OPEN = 96,
  LIFT = 52;

const views = new WeakMap();
let gl,
  scene,
  sun,
  holder,
  ground,
  quality = 1;

/* ---------- Licht ---------- */

/** Helle Flächen ringsum, die sich in Gold und Riegeln spiegeln. */
function surroundings() {
  const s = new T.Scene(),
    light = (color, power, size, pos) => {
      const m = new T.Mesh(
        new T.BoxGeometry(...size),
        new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power) }),
      );
      m.position.set(...pos);
      s.add(m);
    };
  s.background = new T.Color('#7d7468');
  light('#ffffff', 5, [5, 0.2, 5], [0, 7, 1]);
  light('#fff2da', 9, [0.2, 4, 4], [-7, 2, 3]);
  light('#dff1ff', 6, [0.2, 4, 4], [7, 2, 2]);
  light('#ffffff', 5, [6, 3, 0.2], [0, 3, 8]);
  light('#5a4632', 1, [14, 0.2, 14], [0, -7, 0]);
  return s;
}

/** Weicher Schatten unter der Truhe. */
function softShadow() {
  const c = document.createElement('canvas'),
    g = c.getContext('2d');
  c.width = c.height = 128;
  g.filter = 'blur(9px)';
  g.fillStyle = 'rgba(40, 18, 4, .55)';
  g.fillRect(24, 24, 80, 80);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return new T.Mesh(
    new T.PlaneGeometry(232, 232),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }),
  );
}

function start() {
  gl = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  gl.setPixelRatio(1);
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.PCFSoftShadowMap;
  gl.toneMapping = T.ACESFilmicToneMapping;
  gl.toneMappingExposure = 0.9;
  gl.setScissorTest(true);
  scene = new T.Scene();
  const pmrem = new T.PMREMGenerator(gl);
  scene.environment = pmrem.fromScene(surroundings(), 0.04).texture;
  pmrem.dispose();
  sun = new T.DirectionalLight('#fff6e8', 1.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.5;
  sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -210, right: 210, top: 210, bottom: -210, near: 50, far: 1100 });
  const fill = new T.DirectionalLight('#e6f0ff', 1.1);
  fill.position.set(300, 120, 260);
  holder = new T.Group();
  ground = softShadow();
  scene.add(sun, sun.target, fill, new T.HemisphereLight('#ffffff', '#a77b4f', 0.35), holder);
}

/** Zeichnet object mit camera und legt das Bild in canvas ab. */
function paint(object, camera, canvas, w, h, light) {
  const size = gl.getDrawingBufferSize(new T.Vector2());
  if (size.x < w || size.y < h) gl.setSize(Math.max(size.x, w), Math.max(size.y, h), false);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  holder.clear();
  holder.add(object);
  sun.position.set(...light);
  gl.setViewport(0, 0, w, h);
  gl.setScissor(0, 0, w, h);
  gl.setClearColor(0, 0);
  gl.clear();
  gl.render(scene, camera);
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, w, h);
  g.drawImage(gl.domElement, 0, gl.domElement.height - h, w, h, 0, 0, w, h);
}

/* ---------- Truhen und Riegel bereithalten ---------- */

const chests = new Map();
function chestFor({ flat, drawer }) {
  const key = `${!!flat}${!!drawer}`;
  if (!chests.has(key)) chests.set(key, buildChest({ flat: !!flat, drawer: !!drawer }));
  return chests.get(key);
}

const barKey = b => [b.k, b.r, b.s, b.f, b.c].join();
const barAt = b => placeBar(buildBar(b.r, b.c), { ax: b.k[0], pos: +b.k[1], side: b.s, flip: b.f });

function fill(chest, list) {
  chest.inBox.clear();
  chest.inLid.clear();
  list.forEach(o => (o.b.k[0] === 'H' ? chest.inBox : chest.inLid).add(o.object));
}

/* ---------- Bewegung ---------- */

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  smooth = t => t * t * (3 - 2 * t),
  part = (now, from, ms) => clamp((now - from) / ms, 0, 1);

const running = new Set();
let frame = 0;
function animate(view) {
  running.add(view);
  if (!frame) frame = requestAnimationFrame(tick);
}
let slow = 0;
function tick(now) {
  frame = 0;
  const began = performance.now();
  for (const view of [...running]) {
    running.delete(view);
    if (!view.host.isConnected) continue;
    if (view.step(now)) running.add(view);
    else view.sharpen();
  }
  /* Auf langsamen Geräten lieber etwas gröber als ruckelig */
  slow = performance.now() - began > 34 ? slow + 1 : 0;
  if (slow > 5 && quality > 0.5) {
    quality = quality > 0.75 ? 0.75 : 0.5;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    slow = 0;
  }
  if (running.size && !frame) frame = requestAnimationFrame(tick);
}

class View {
  constructor(host) {
    this.host = host;
    this.canvas = document.createElement('canvas');
    host.replaceChildren(this.canvas);
    this.yaw = this.tilt = 0;
    this.goal = null;
  }
  redraw() {
    animate(this);
  }
  /** Steht das Bild still, wird es auch auf langsamen Geräten noch einmal scharf gezeichnet. */
  sharpen() {
    clearTimeout(this.later);
    if (quality === 1) return;
    this.later = setTimeout(() => {
      if (running.has(this) || !this.host.isConnected) return;
      const coarse = quality;
      quality = 1;
      this.step(performance.now());
      quality = coarse;
    }, 200);
  }
  /** Zurück in die Ausgangslage drehen. */
  straighten() {
    if (!this.yaw && !this.tilt) return;
    this.yaw = ((((this.yaw + 180) % 360) + 360) % 360) - 180;
    this.goal = { yaw: this.yaw, tilt: this.tilt, at: performance.now() };
    this.redraw();
  }
  /** Einmal hin und her schwenken, damit man sieht, dass sich das Modell drehen lässt. */
  wave() {
    this.goal = { wave: true, at: performance.now() };
    this.redraw();
  }
  turning(now) {
    const g = this.goal;
    if (!g) return false;
    const t = calm() ? 1 : part(now, g.at, g.wave ? 1900 : 450);
    if (g.wave) {
      this.yaw = 34 * Math.sin(t * 2 * Math.PI) * (1 - t * 0.3);
      this.tilt = 0;
    } else {
      this.yaw = g.yaw * (1 - smooth(t));
      this.tilt = g.tilt * (1 - smooth(t));
    }
    if (t < 1) return true;
    this.yaw = this.tilt = 0;
    this.goal = null;
    return false;
  }
}

/* ---------- Die Truhe beim Spielen ---------- */

class FoldView extends View {
  constructor(host) {
    super(host);
    this.fold = host.closest('.fold');
    this.table = this.fold.querySelector('.table3d');
    this.bars = new Map();
    this.camera = new T.Camera();
    this.turn = new T.Group();
    this.lean = new T.Group();
    this.lean.add(this.turn);
    this.open = this.lift = null;
    new ResizeObserver(() => this.redraw()).observe(this.fold);
    this.drag();
  }

  update(data) {
    const now = performance.now(),
      shut = !!data.shut,
      first = !this.data,
      next = new Map();
    data.bars.forEach(b => {
      const key = barKey(b),
        old = this.bars.get(key),
        moving = b.in !== undefined && !calm(),
        object = old ? old.object : barAt(b);
      next.set(key, {
        b,
        object,
        /* Der feste Platz. Nicht aus einem Riegel ablesen, der gerade noch gleitet. */
        base: old ? old.base : object.position.clone(),
        /* Klappt der Deckel zu, sitzt jeder Riegel sofort */
        from: shut ? 0 : moving ? now + b.in + 120 : old ? old.from : 0,
      });
    });
    this.bars = next;
    if (first) {
      this.open = shut && !data.closing ? 0 : OPEN;
      this.lift = shut && !data.closing ? LIFT : 0;
    }
    if (first ? data.closing : shut !== !!this.data.shut)
      this.lid = { at: now, open: this.open, lift: this.lift, bounce: data.closing };
    /* Beim nächsten Schritt steht die Truhe wieder gerade */
    if (!first && data.step !== this.data.step) this.straighten();
    this.data = data;
    this.fold.classList.toggle('free', shut);
    this.redraw();
  }

  /** Deckel und Platz der Truhe zum Zeitpunkt now. */
  moveLid(now) {
    const { lid } = this;
    if (!lid) return false;
    const shut = !!this.data.shut,
      t = calm() ? 1 : part(now, lid.at, lid.bounce ? 950 : 800),
      up = calm() ? 1 : part(now, lid.at + (lid.bounce ? 450 : 0), 800),
      goal = shut ? 0 : OPEN;
    if (lid.bounce) {
      const fall = clamp(t / 0.84, 0, 1);
      this.open = lid.open * (1 - fall ** 2.2);
      if (t > 0.84 && t < 1) this.open = 5 * Math.sin(((t - 0.84) / 0.16) * Math.PI);
    } else this.open = lid.open + (goal - lid.open) * smooth(t);
    this.lift = lid.lift + ((shut ? LIFT : 0) - lid.lift) * smooth(up);
    if (t < 1 || up < 1) return true;
    this.lid = null;
    return false;
  }

  /** Riegel einlegen: in die Truhe von oben, in den Deckel hineinschieben. */
  moveBars(now) {
    let busy = false;
    for (const o of this.bars.values()) {
      const h = o.b.k[0] === 'H',
        t = o.from ? part(now, o.from, h ? 830 : 930) : 1,
        { position: p } = o.object,
        inner = o.object.children[0];
      o.object.visible = !o.from || now >= o.from;
      if (h) {
        const down = clamp((t - 0.22) / 0.62, 0, 1) ** 2,
          rest = 1 - down;
        p.set(o.base.x, o.base.y - 14 * rest, o.base.z + 62 * rest);
        o.object.rotation.y = -0.16 * (1 - clamp((t - 0.3) / 0.7, 0, 1));
      } else {
        const rest = 1 - smooth(clamp((t - 0.12) / 0.88, 0, 1));
        p.set(o.base.x, o.base.y - 106 * rest, o.base.z);
      }
      inner.updateMatrix();
      if (t < 1) busy = true;
      else o.from = 0;
    }
    return busy;
  }

  step(now) {
    if (!this.fold.clientWidth) return false;
    const more = [this.turning(now), this.moveLid(now), this.moveBars(now)].some(Boolean);
    this.draw();
    return more;
  }

  draw() {
    const { fold, table, canvas, data } = this,
      mm = fold.clientWidth / 182,
      /* Fluchtpunkt der CSS-Perspektive */
      cx = table.offsetLeft + 82 * mm,
      cy = table.offsetTop + 145.7 * mm,
      box = fold.getBoundingClientRect(),
      zoom = box.width / fold.clientWidth || 1,
      around = fold.closest('.bbox'),
      room = (around || fold).getBoundingClientRect(),
      /* Platz neben der Truhe, für ihren Schatten und zum Drehen */
      roomy = (around ? 60 : 24) * mm,
      x0 = around ? Math.max(-roomy, (room.left - box.left) / zoom) : -roomy,
      x1 = around
        ? Math.min(fold.clientWidth + roomy, (room.right - box.left) / zoom)
        : fold.clientWidth + roomy,
      y0 = Math.max(-roomy, ((fold.closest('.view') || fold).getBoundingClientRect().top - box.top) / zoom),
      y1 = Math.min(fold.clientHeight + roomy, (room.bottom - box.top) / zoom),
      sharp = Math.min(2, (window.devicePixelRatio || 1) * zoom) * quality,
      near = 100,
      k = near / (EYE * mm);
    Object.assign(canvas.style, {
      left: `${x0}px`,
      top: `${y0}px`,
      width: `${x1 - x0}px`,
      height: `${y1 - y0}px`,
    });
    /* dieselben Drehungen für die Plätze zum Antippen */
    const css = fold.style;
    css.setProperty('--yaw', `${this.yaw.toFixed(2)}deg`);
    css.setProperty('--tilt', `${this.tilt.toFixed(2)}deg`);
    css.setProperty('--lid', `${(this.open - 180).toFixed(2)}deg`);
    css.setProperty('--lift', this.lift.toFixed(2));
    fold.classList.toggle('turned', !!(this.yaw || this.tilt));

    this.camera.projectionMatrix.makePerspective(
      (x0 - cx) * k,
      (x1 - cx) * k,
      (cy - y0) * k,
      (cy - y1) * k,
      near,
      2600,
      gl.coordinateSystem,
    );
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    this.camera.position.set(0, 0, EYE);
    this.camera.updateMatrixWorld();

    const chest = chestFor(data);
    fill(chest, [...this.bars.values()]);
    chest.open(this.open);
    chest.pull(0);
    chest.boxParts.concat(chest.inBox).forEach(o => (o.visible = data.half !== 'lid'));
    chest.lidParts.forEach(o => (o.visible = data.half !== 'box'));
    /* Das Modell hängt mit dem Scharnier im Nullpunkt und dreht sich um die Mitte der Truhe */
    chest.group.position.set(0, 0, -HINGE.z);
    ground.position.set(0, 0, chest.floor - HINGE.z);
    ground.visible = data.half !== 'lid';
    this.turn.clear();
    this.turn.add(chest.group, ground);
    this.turn.position.set(0, -HINGE.y, 0);
    this.turn.rotation.z = -this.yaw * RAD;
    this.lean.rotation.x = -(LEAN + this.tilt) * RAD;
    this.lean.position.set(0, this.lift, 0);
    paint(
      this.lean,
      this.camera,
      canvas,
      Math.max(1, Math.round((x1 - x0) * sharp)),
      Math.max(1, Math.round((y1 - y0) * sharp)),
      [-190, 120, 500],
    );
  }

  /** Mit dem Finger drehen. Kurzes Antippen bleibt Antippen. */
  drag() {
    const whole = !!this.fold.closest('#chest');
    onDrag(this.fold, 9, (dx, dy) => {
      const shut = !!this.data.shut;
      this.goal = null;
      this.yaw = shut ? this.yaw - dx * 0.55 : clamp(this.yaw - dx * 0.4, -52, 52);
      if (whole) this.tilt = clamp(this.tilt - dy * 0.3, -30, shut ? 40 : 22);
      this.redraw();
    });
  }
}

/** Ruft move(dx, dy) auf, solange jemand auf el zieht, und am Ende done(). Kürzere Wege als start zählen nicht. */
function onDrag(el, start, move, done) {
  el.addEventListener('pointerdown', down => {
    if (!down.isPrimary || down.button) return;
    const over = new AbortController(),
      listen = (type, fn) => window.addEventListener(type, fn, { signal: over.signal });
    let last = [down.clientX, down.clientY],
      moved = false;
    listen('pointermove', e => {
      if (!e.isPrimary || !el.isConnected) return;
      const dx = e.clientX - last[0],
        dy = e.clientY - last[1];
      if (!moved && Math.hypot(dx, dy) < start) return;
      moved = true;
      last = [e.clientX, e.clientY];
      move(dx, dy);
    });
    const end = e => {
      if (!e.isPrimary) return;
      over.abort();
      if (!moved) return;
      if (e.type === 'pointerup') ignoreClick();
      if (done) done();
    };
    listen('pointerup', end);
    listen('pointercancel', end);
  });
}

/** Nach dem Drehen zählt das Loslassen nicht als Antippen. */
function ignoreClick() {
  const stop = e => {
    e.stopPropagation();
    e.preventDefault();
  };
  window.addEventListener('click', stop, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 60);
}

/* ---------- Schaubilder ---------- */

/** Kamera wie bei einem Foto auf dem Tisch. */
function photo(w, h, { yaw = -32, pitch = 26, dist = 620, fov = 24, y = 0, z = 10 }) {
  const cam = new T.PerspectiveCamera(fov, w / h, 10, 3000),
    [a, e] = [yaw * RAD, pitch * RAD];
  cam.up.set(0, 0, 1);
  cam.position.set(
    Math.sin(a) * Math.cos(e) * dist,
    y - Math.cos(a) * Math.cos(e) * dist,
    z + Math.sin(e) * dist,
  );
  cam.lookAt(0, y, z);
  cam.updateMatrixWorld();
  return cam;
}

function pose(chest, { open = 0, pull = 0, bars = [], floor = true }) {
  fill(
    chest,
    bars.map(b => ({ b, object: barAt(b) })),
  );
  chest.open(open);
  chest.pull(pull);
  chest.boxParts.concat(chest.inBox, chest.lidParts).forEach(o => (o.visible = true));
  chest.group.position.set(0, 0, 0);
  const g = new T.Group();
  g.add(chest.group);
  if (floor) {
    ground.position.set(0, 0, chest.floor);
    ground.visible = true;
    g.add(ground);
  }
  return g;
}

/** Die geschlossene Truhe, deren Geheimfach aufgeht. Lässt sich ringsum drehen. */
class DrawerView extends View {
  constructor(host) {
    super(host);
    this.began = performance.now();
    new ResizeObserver(() => this.redraw()).observe(host);
    freeTurn(this, host, dy => (this.tilt = clamp(this.tilt + dy * 0.3, -20, 50)));
  }
  update(data) {
    this.data = data;
    this.redraw();
  }
  step(now) {
    const { host, data } = this,
      [w, h] = [host.clientWidth, host.clientHeight];
    if (!w) return false;
    const t = !data.pull ? 0 : calm() ? 1 : part(now, this.began + 900, 1100),
      sharp = Math.min(2, window.devicePixelRatio || 1) * quality,
      chest = chestFor(data),
      busy = this.turning(now);
    paint(
      pose(chest, { pull: 105 * smooth(t) }),
      photo(w, h, {
        yaw: -32 - this.yaw,
        pitch: 27 + this.tilt,
        dist: w > h * 1.15 ? 610 : 690,
        y: -30 * smooth(t),
        z: -8 * smooth(t),
      }),
      this.canvas,
      Math.round(w * sharp),
      Math.round(h * sharp),
      [-190, -260, 420],
    );
    return busy || (!!data.pull && t < 1);
  }
}

/** Ein einzelner Riegel zum Drehen in der Hand. Nach dem Loslassen zeigt er wieder eine seiner zwei Seiten. */
class BarView extends View {
  constructor(host) {
    super(host);
    new ResizeObserver(() => this.redraw()).observe(host);
    freeTurn(
      this,
      host,
      dy => (this.tilt = clamp(this.tilt + dy * 0.6, -50, 24)),
      () => {
        const half = Math.round(this.yaw / 180);
        this.settle(half * 180);
        if (Math.abs(half % 2) !== this.data.side)
          host.dispatchEvent(new CustomEvent('side', { bubbles: true }));
      },
    );
  }
  settle(goal) {
    this.fall = { yaw: this.yaw, tilt: this.tilt, goal, at: performance.now() };
    this.redraw();
  }
  update(data) {
    const first = !this.data,
      at = this.fall ? this.fall.goal : this.yaw,
      half = Math.round(at / 180);
    this.data = data;
    if (first) this.yaw = data.side * 180;
    else if (Math.abs(half % 2) !== data.side) this.settle((half - 1) * 180);
    this.redraw();
  }
  step(now) {
    const { host, data, fall } = this,
      [w, h] = [host.clientWidth, host.clientHeight];
    if (!w) return false;
    let busy = false;
    if (fall) {
      const t = calm() ? 1 : part(now, fall.at, 520),
        e = smooth(t);
      this.yaw = fall.yaw + (fall.goal - fall.yaw) * e;
      this.tilt = fall.tilt * (1 - e);
      busy = t < 1;
      if (!busy) this.fall = null;
    }
    const sharp = Math.min(2, window.devicePixelRatio || 1) * quality,
      g = new T.Group(),
      bar = buildBar(data.bar, data.color);
    bar.rotation.y = -this.yaw * RAD;
    g.add(bar);
    g.rotation.x = this.tilt * RAD;
    paint(
      g,
      photo(w, h, { yaw: 0, pitch: 56, dist: 560, fov: (2 * Math.atan((72 * h) / w / 560)) / RAD, z: 0 }),
      this.canvas,
      Math.round(w * sharp),
      Math.round(h * sharp),
      [-160, -200, 420],
    );
    return busy;
  }
}

/** Ziehen mit Finger oder Maus: quer dreht, hoch und runter ruft tilt auf. */
function freeTurn(view, host, tilt, done) {
  onDrag(
    host,
    6,
    (dx, dy) => {
      view.goal = view.fall = null;
      view.yaw -= dx * 0.5;
      tilt(dy);
      view.redraw();
    },
    done,
  );
}

/* ---------- Standbilder ---------- */

const stills = new Map();
function still(key, w, h, object, camera, light) {
  if (!stills.has(key)) {
    const c = document.createElement('canvas');
    paint(object(), camera, c, w, h, light);
    stills.set(key, c.toDataURL('image/png'));
  }
  return stills.get(key);
}

/** Riegel wie in bar.js, von schräg oben fotografiert. turn: 0 = Zeichen links, 90 = Zeichen oben. */
function barStill(rod, side, turn, color) {
  const flat = turn % 180 === 0,
    [w, h] = flat ? [134, 24] : [24, 134],
    lean = flat ? 34 : 24,
    cam = new T.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, 1000),
    dy = flat ? 1.6 : 1.4;
  cam.position.set(0, -400 * Math.sin(lean * RAD) + dy, 400 * Math.cos(lean * RAD));
  cam.lookAt(0, dy, 0);
  cam.updateMatrixWorld();
  return still(
    `b${rod},${side},${turn},${color}`,
    w * 5,
    h * 5,
    () => {
      const g = new T.Group(),
        bar = buildBar(rod, color);
      bar.rotation.y = side ? Math.PI : 0;
      g.add(bar);
      g.rotation.z = -turn * RAD;
      return g;
    },
    cam,
    [-160, 120, 420],
  );
}

/* Schatz 1 mit allen Riegeln, für die Bilder der offenen Truhe */
const SHOWN = [
  ['H0', 7, 0, 0],
  ['H1', 2, 0, 0],
  ['H2', 9, 1, 0],
  ['H3', 10, 0, 0],
  ['H4', 5, 1, 1],
  ['V0', 8, 0, 1],
  ['V1', 6, 0, 0],
  ['V2', 4, 1, 0],
  ['V3', 3, 1, 0],
  ['V4', 1, 1, 0],
];
const POSES = {
  closed: { cam: { dist: 660, z: 2 }, size: [760, 640] },
  jam: { open: 9, cam: { dist: 660, z: 4 }, size: [760, 640], bars: true },
  drawer: { pull: 105, cam: { dist: 760, y: -26, z: -4 }, size: [760, 680] },
};

/** Bild der eigenen Truhe: closed, jam oder drawer. */
function chestStill(name, flat, drawer, colors) {
  const p = POSES[name];
  if (!p) return null;
  const [w, h] = p.size,
    kind = { flat, drawer: name === 'drawer' || drawer },
    src = still(
      `c${name}${kind.flat}${kind.drawer}${p.bars ? colors : ''}`,
      w,
      h,
      () =>
        pose(chestFor(kind), {
          ...p,
          bars: p.bars ? SHOWN.map(([k, r, s, f]) => ({ k, r, s, f, c: colors[r - 1] })) : [],
        }),
      photo(w, h, p.cam),
      [-190, -260, 420],
    );
  return { src, w, h };
}

/* ---------- Anschluss an die Seite ---------- */

const KINDS = { fold: FoldView, drawer: DrawerView, bar: BarView };

export function scan() {
  document.querySelectorAll('.gl[data-gl]').forEach(host => {
    const raw = host.dataset.gl;
    let view = views.get(host);
    if (view && view.raw === raw) return;
    const data = JSON.parse(raw);
    if (!view || view.kind !== data.kind) {
      view = new KINDS[data.kind](host);
      view.kind = data.kind;
      views.set(host, view);
    }
    view.raw = raw;
    view.update(data);
    /* sofort zeichnen, sonst blitzt beim Seitenwechsel eine leere Truhe auf */
    if (!view.shown && view.step(performance.now())) animate(view);
    view.shown = true;
  });
}

export const viewOf = el => views.get(el.querySelector('.gl'));

/** Startet die 3D-Ansicht. Ergibt false, wenn das Gerät das nicht kann. */
export async function start3d() {
  try {
    await document.fonts.load('600 124px Fredoka', '0123456789');
    start();
  } catch (e) {
    return false;
  }
  const root = document.documentElement.classList;
  gl.domElement.addEventListener('webglcontextlost', () => {
    root.remove('gl-on');
    setPainters();
  });
  gl.domElement.addEventListener('webglcontextrestored', () => location.reload());
  root.add('gl-on');
  setPainters({ bar: barStill, chest: chestStill });
  new MutationObserver(scan).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['data-gl'],
  });
  window.addEventListener('resize', () =>
    document.querySelectorAll('.gl[data-gl]').forEach(h => views.get(h)?.redraw()),
  );
  return true;
}
