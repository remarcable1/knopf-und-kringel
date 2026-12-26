/* Comic-Optik für die 3D-Modelle: glatte Farbflächen in wenigen Stufen und Umrisslinien wie gezeichnet.
   Es gibt kein echtes Licht. Jede Farbe steht deshalb genau so auf dem Bildschirm, wie sie hier angelegt ist.
   Zuerst entstehen zwei Bilder, eines mit den Farben und eines mit Richtung und Tiefe der Flächen.
   Aus dem zweiten ergeben sich die Linien: überall da, wo eine Fläche aufhört oder abknickt. */
import * as T from '../vendor/three.module.min.js';
import { glow, shade } from '../lib/color.js';

const raw = hex => new T.Color().setStyle(hex, T.LinearSRGBColorSpace);

/* Abstand der Kamera zur Mitte des Modells, für alle Stoffe gemeinsam */
const reach = { value: 900 };

const VERTEX = `
varying vec3 vN, vAxis;
varying vec2 vUv;
varying float vDepth;
void main() {
  vec4 p = modelViewMatrix * vec4(position, 1.);
  vUv = uv;
  vN = normalMatrix * normal;
  vAxis = normalMatrix * vec3(0., 0., position.z < 0. ? -1. : 1.);
  vDepth = -p.z;
  gl_Position = projectionMatrix * p;
}`;

const FRAGMENT = `
layout(location = 0) out vec4 color;
layout(location = 1) out vec4 shape;
varying vec3 vN, vAxis;
varying vec2 vUv;
varying float vDepth;
uniform vec3 light, base, mid, dark;
uniform float reach;
#ifdef GRAIN
uniform sampler2D grain;
#endif
float step2(float edge, float x) {
  float w = max(fwidth(x), .004);
  return smoothstep(edge - w, edge + w, x);
}
void main() {
  vec3 n = normalize(gl_FrontFacing ? vN : -vN);
#ifdef BAR
  /* Riegel: Das Glanzlicht sitzt immer oben links, egal wie der Riegel gerade liegt */
  vec3 a = normalize(vAxis), up = normalize(vec3(-.55, .83, .05));
  float d = dot(n, normalize(a * .8 + normalize(up - a * dot(up, a)) * .6));
  vec3 c = mix(dark, base, step2(.4, d));
  c = mix(c, light, step2(.9, d));
#else
  float d = dot(n, normalize(vec3(-.3, .55, .78)));
  vec3 c = mix(dark, mid, step2(-.12, d));
  c = mix(c, base, step2(.45, d));
  c = mix(c, light, step2(.985, d));
#endif
#ifdef GRAIN
  c *= 1. - .2 * texture(grain, vUv).r;
#endif
  color = vec4(c, 1.);
  shape = vec4(n * .5 + .5, .1 + .9 * clamp((vDepth - reach) / 560. + .5, 0., 1.));
}`;

const PICTURE = `
layout(location = 0) out vec4 color;
layout(location = 1) out vec4 shape;
varying vec2 vUv;
uniform sampler2D map;
void main() {
  color = texture(map, vUv);
  if (color.a < .01) discard;
  shape = vec4(0.);
}`;

const shader = options => new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: VERTEX, ...options });

/** Farbe in Stufen. bar: Riegel, grain: Bild der Holzmaserung. */
export const comic = (color, { bar, grain, light = glow(color, 0.4), mid, dark } = {}) =>
  shader({
    fragmentShader: FRAGMENT,
    defines: { ...(bar && { BAR: 1 }), ...(grain && { GRAIN: 1 }) },
    uniforms: {
      light: { value: raw(light) },
      base: { value: raw(color) },
      mid: { value: raw(mid || shade(color, 0.13)) },
      dark: { value: raw(dark || shade(color, 0.27)) },
      reach,
      grain: { value: grain },
    },
  });

/** Ein flaches Bild auf einer Fläche, ohne eigene Umrisslinie. */
export const picture = canvas => {
  const map = new T.CanvasTexture(canvas);
  map.anisotropy = 4;
  return shader({
    fragmentShader: PICTURE,
    uniforms: { map: { value: map } },
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
};

/* ---------- Umrisslinien ---------- */

const LINES = `
out vec4 color;
uniform sampler2D colors, shapes;
uniform float width;
uniform ivec2 size;
ivec2 at(vec2 off) {
  return clamp(ivec2(gl_FragCoord.xy + off), ivec2(0), size - 1);
}
void main() {
  vec4 own = texelFetch(colors, at(vec2(0.)), 0), s = texelFetch(shapes, at(vec2(0.)), 0);
  vec3 n = s.rgb * 2. - 1.;
  bool here = s.a > .05;
  float line = 0., rim = 0.;
  bool edge = false;
  vec3 tint = vec3(0.);
  for (int i = 0; i < 4; i++) {
    float w = float(i) * .7854;
    vec2 off = vec2(cos(w), sin(w)) * width;
    ivec2 p = at(off), q = at(-off);
    vec4 a = texelFetch(shapes, p, 0), b = texelFetch(shapes, q, 0);
    if (!here) {
      if (a.a > .05) { rim += 1.; tint += texelFetch(colors, p, 0).rgb; }
      if (b.a > .05) { rim += 1.; tint += texelFetch(colors, q, 0).rgb; }
    } else if (a.a < .05 || b.a < .05) {
      line = 1.2;
      edge = true;
    }
    else {
      line = max(line, smoothstep(6., 10., abs(a.a + b.a - 2. * s.a) * 622.));
      float turn = min(dot(a.rgb * 2. - 1., n), dot(b.rgb * 2. - 1., n));
      line = max(line, .8 * smoothstep(.3, .75, 1. - turn));
    }
  }
  if (here) {
    /* Am Rand halb gefüllte Bildpunkte gehören noch zum Strich */
    vec3 full = own.rgb / max(own.a, .01);
    color = vec4(full * mix(1., .6, line), 1.);
    if (edge && own.a < .98) color.rgb = full * .5;
  }
  else {
    float k = clamp(rim / 2., 0., 1.);
    color = mix(own, vec4(rim > 0. ? tint / rim * .5 : vec3(0.), 1.), k);
  }
}`;

/** Zeichnet eine Szene samt Umrisslinien auf die Leinwand von gl. width: Strichbreite in Bildpunkten. */
export class ComicRenderer {
  constructor(gl) {
    this.gl = gl;
    this.target = new T.WebGLRenderTarget(4, 4, { count: 2, samples: 4 });
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.lines = new T.ShaderMaterial({
      glslVersion: T.GLSL3,
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: LINES,
      depthTest: false,
      depthWrite: false,
      blending: T.NoBlending,
      uniforms: {
        colors: { value: this.target.textures[0] },
        shapes: { value: this.target.textures[1] },
        width: { value: 1 },
        size: { value: new T.Vector2() },
      },
    });
    this.sheet = new T.Scene();
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.lines);
    quad.frustumCulled = false;
    this.sheet.add(quad);
  }

  draw(scene, camera, w, h, { width, dist }) {
    const { gl, target, lines } = this;
    if (target.width < w || target.height < h)
      target.setSize(Math.max(target.width, w), Math.max(target.height, h));
    reach.value = dist;
    lines.uniforms.width.value = width;
    lines.uniforms.size.value.set(w, h);
    target.viewport.set(0, 0, w, h);
    target.scissor.set(0, 0, w, h);
    target.scissorTest = true;
    gl.setClearColor(0, 0);
    gl.setRenderTarget(target);
    gl.clear();
    gl.render(scene, camera);
    gl.setRenderTarget(null);
    gl.setViewport(0, 0, w, h);
    gl.setScissor(0, 0, w, h);
    gl.clear();
    gl.render(this.sheet, this.camera);
  }
}
