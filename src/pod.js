// The rest of the ship: a small pod around the seat, open in front. Its walls also save work, as in a headset
// no ray is traced that they or the dashboard would hide. Its light is worked out once, at each corner of its model.
import { BufferAttribute, BufferGeometry, Camera, CatmullRomCurve3, DataTexture, FloatType, HalfFloatType, Mesh, NearestFilter, PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, TubeGeometry, Vector3, WebGLRenderTarget } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COLOUR } from './glsl.js';

const MID = [0, -0.13, 0.15], HALF = [1.22, 1.05, 1.40]; // m: |x/a|⁴ + |y/b|⁴ + |z/c|⁴ = 1, around the eyes
const FRONT = -0.42, SILL = -0.50; // it is open before the one, and above the other
const v3 = (v) => `vec3(${v.map((x) => x.toFixed(4)).join(', ')})`;

/** pod(): below 0 inside. clearOf(): whether someone at p sees out in the direction d; soft: how far from the edge. */
export const POD = /* glsl */ `
float pod(vec3 p) { p = (p - ${v3(MID)}) / ${v3(HALF)}; p *= p; return dot(p, p) - 1.0; }
float opening(vec3 p, vec3 d) {
  if (d.z > -1e-3) return -1.0;
  float t = (${FRONT.toFixed(3)} - p.z) / d.z;
  return t < 0.0 ? 1.0 : -pod(p + d * t);
}
/** The dashboard is a curved wall up to its hood. */
bool dashed(vec3 p, vec3 d) {
  float A = -0.5088 * d.x * d.x, B = d.z - 1.0176 * p.x * d.x, C = p.z + 1.012 - 0.5088 * p.x * p.x;
  if (C <= 0.0) return false;
  vec3 at = p + d * (2.0 * C / (sqrt(max(B * B - 4.0 * A * C, 0.0)) - B));
  return at.y < -0.30;
}
bool clearOf(vec3 p, vec3 d) { return opening(p, d) > 0.0 && !dashed(p, d); }`;

/** What a mirror at p shows in the direction r, if it is this rough: the lamps and the walls, or through the window. */
export const AROUND = /* glsl */ `
vec3 around(vec3 p, vec3 r, float a) {
  vec3 in_ = vec3(0.085, 0.083, 0.078) * (0.75 + 0.45 * r.y); float w = 0.05 + 0.6 * a, out_ = r.z < 0.0 ? smoothstep(-w, w, p.z < ${FRONT.toFixed(2)} ? -r.z : opening(p, r)) * smoothstep(-0.55 - 0.4 * a, -0.20, r.y) : 0.0;
  if (r.y > 0.02) { float t = (0.855 - p.y) / r.y; vec3 at = p + r * t; float s = a * a * t + 0.012, x = abs(abs(at.x) - 0.44) - 0.022, z = abs(at.z - 0.63) - 0.46; in_ += vec3(1.0, 0.94, 0.86) * 2.2 * smoothstep(s, -s, x) * smoothstep(s, -s, z) * min(1.0, 0.045 / s); }
  float q = max(dot(r, uPlanet), 0.0);
  return mix(in_, vec3(0.012, 0.015, 0.023) + uGlow * (1.5 * pow(q, 2.0) + mix(6.0, 1.0, a) * pow(q, mix(26.0, 5.0, a))), out_);
}`;

/* ---------- what stands in it ---------- */
const [CLOTH, SHELL, DARK, STEEL, ORANGE] = [[0.085, 0.175, 0.235], [0.46, 0.47, 0.475], [0.085, 0.09, 0.10], [0.36, 0.37, 0.385], [0.80, 0.30, 0.045]];
const [METAL, SOFT, LAMP] = [0, 1, 2]; // what it is made of
/** Rounded boxes: middle, half of each side, radius, in m; `two`: on both sides. They are drawn, and they cast the shadows. */
const along = (f) => [0.34, 0.70, 1.06].map(f);
const BOXES = [
  { at: [0.83, -0.98, 0.70], b: [0.20, 0.19, 0.53], r: 0.025, c: DARK, two: 1 }, // benches
  ...along((z) => ({ at: [0.815, -0.745, z], b: [0.235, 0.05, 0.174], r: 0.042, c: CLOTH, of: SOFT, two: 1 })),
  ...along((z) => ({ at: [1.15, -0.44, z], b: [0.06, 0.21, 0.168], r: 0.048, c: CLOTH, of: SOFT, two: 1 })),
  ...along((z) => ({ at: [1.05, 0.50, z], b: [0.15, 0.13, 0.172], r: 0.030, c: SHELL, two: 1 })), // lockers
  ...along((z) => ({ at: [0.896, 0.43, z], b: [0.006, 0.010, 0.050], r: 0.005, c: ORANGE, two: 1, small: 1 })),
  { at: [0, -0.80, 0.10], b: [0.25, 0.055, 0.25], r: 0.05, c: CLOTH, of: SOFT }, { at: [0, -0.52, 0.37], b: [0.22, 0.27, 0.05], r: 0.046, c: CLOTH, of: SOFT }, // your seat
  { at: [0.30, -0.575, 0.13], b: [0.034, 0.019, 0.17], r: 0.017, c: DARK, two: 1 }, { at: [0.30, -0.71, 0.22], b: [0.016, 0.13, 0.030], r: 0.012, c: STEEL, two: 1 }, { at: [0, -1.01, 0.12], b: [0.11, 0.17, 0.13], r: 0.03, c: DARK },
  { at: [0, 0.905, 0.62], b: [0.17, 0.035, 0.52], r: 0.028, c: SHELL }, // a duct
  ...[0.30, 0.38, 0.46, 0.54].map((z) => ({ at: [0, 0.870, z + 0.52], b: [0.115, 0.006, 0.022], r: 0.005, c: DARK, small: 1 })),
  { at: [0.44, 0.885, 0.63], b: [0.042, 0.022, 0.49], r: 0.014, c: STEEL, two: 1, small: 1 }, { at: [0.44, 0.866, 0.63], b: [0.024, 0.012, 0.465], r: 0.010, c: [1.0, 0.95, 0.88], of: LAMP, two: 1, small: 1 },
  { at: [0.634, -0.805, 0.70], b: [0.0035, 0.0035, 0.50], r: 0.003, c: [1.0, 0.42, 0.10], of: LAMP, two: 1, small: 1 }, // a line of light under the cushions
];
/** A rounded box with enough points for light to change along it. */
function box({ at, b, r }, side = 1) {
  const line = (h) => { const n = Math.max(1, Math.round((h - r) / 0.05)), L = []; for (const q of [1, 0.45]) L.push(-h + r * (1 - q)); for (let i = 0; i <= n; i++) L.push((-1 + (2 * i) / n) * (h - r)); return [...L, ...[0.45, 1].map((q) => h - r * (1 - q))]; };
  const lines = b.map(line), [p, nn, idx] = [[], [], []];
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
    const [u, v] = [(k + 1) % 3, (k + 2) % 3], first = p.length / 3;
    for (const y of lines[v]) for (const x of lines[u]) {
      const q = []; q[k] = s * b[k]; q[u] = x; q[v] = y; const inner = q.map((t, i) => Math.max(r - b[i], Math.min(b[i] - r, t))), d = q.map((t, i) => t - inner[i]), l = Math.hypot(...d) || 1, n = d.map((t) => t / l);
      n.forEach((t, i) => { nn.push(i ? t : t * side); p.push(i ? at[i] + inner[i] + t * r : side * (at[0] + inner[0] + t * r)); });
    }
    const w = lines[u].length; for (let j = 0; j + 1 < lines[v].length; j++) for (let i = 0; i + 1 < w; i++) { const a = first + j * w + i; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  }
  return shape(p, nn, idx);
}
function shape(p, n, idx) { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); if (n) g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); g.setIndex(idx); if (!n) g.computeVertexNormals(); return g; }
const inked = (g, c, of) => { g.deleteAttribute('uv'); const n = g.attributes.position.count; g.setAttribute('aCol', new BufferAttribute(Float32Array.from({ length: 4 * n }, (_, i) => [...c, of][i % 4]), 4)); return g; };
const WALL = 3;

function build() {
  const parts = [], [nu, nv] = [128, 72], [p, idx] = [[], []];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const [a, b] = [(i / nu) * 2 * Math.PI, (j / nv) * Math.PI], d = [Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a), Math.cos(b)], l = d.reduce((s, x, k) => s + (x / HALF[k]) ** 4, 0) ** -0.25;
    p.push(...d.map((x, k) => MID[k] + x * l));
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); }
  const n = []; for (let i = 0; i < p.length; i += 3) { const q = HALF.map((h, k) => -(((p[i + k] - MID[k]) / h) ** 3) / h), l = Math.hypot(...q); n.push(...q.map((x) => x / l)); }
  parts.push(inked(shape(p, n, idx), [0, 0, 0], WALL));
  // Flat arches, padded, and a thicker one round the opening.
  const arch = (z, wide, deep, c, of, from = -Math.PI / 2, to = 1.5 * Math.PI) => {
    const [N, M] = [72, 8], q = [], at = [], m = [];
    for (let i = 0; i <= N; i++) for (let k = 0; k <= M; k++) {
      const a = from + ((to - from) * i) / N, t = (k / M) * Math.PI, e = (x) => Math.sign(x) * Math.abs(x) ** 0.45, dz = -Math.cos(t), zz = z + wide * e(dz), up = deep * e(Math.sin(t));
      const w = (1 - ((zz - MID[2]) / HALF[2]) ** 4) ** 0.25, [C, S] = [Math.cos(a), Math.sin(a)], l = (C ** 4 + S ** 4) ** -0.25 * w; q.push(MID[0] + (HALF[0] + 0.012) * C * l - up * C * l, MID[1] + (HALF[1] + 0.012) * S * l - up * S * l, zz);
      const r = [-(C ** 3) / HALF[0], -(S ** 3) / HALF[1]], h = Math.hypot(...r), o = [r[0] / h * Math.sin(t) * 1.6, r[1] / h * Math.sin(t) * 1.6, dz], L = Math.hypot(...o); m.push(...o.map((x) => x / L)); // inwards, and rounded
    }
    for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) { const a = i * (M + 1) + k; at.push(a, a + M + 1, a + 1, a + 1, a + M + 1, a + M + 2); }
    parts.push(inked(shape(q, m, at), c, of));
  };
  arch(FRONT + 0.035, 0.045, 0.045, DARK, METAL, -0.42, Math.PI + 0.42); for (const z of [0.16, 0.52, 0.88, 1.24]) arch(z, 0.018, 0.030, STEEL, METAL);
  for (const one of BOXES) for (const s of one.two ? [1, -1] : [1]) parts.push(inked(box(one, s), one.c, one.of ?? METAL));
  const tube = (points, r, c, closed = false, n = 48) => parts.push(inked(new TubeGeometry(new CatmullRomCurve3(points.map((q) => new Vector3(...q)), closed, 'catmullrom', 0.3), n, r, 10, closed), c, METAL));
  for (const s of [1, -1]) tube([[1.02, 0.34, 0.16], [0.93, 0.325, 0.20], [0.925, 0.32, 0.70], [0.93, 0.325, 1.20], [1.02, 0.34, 1.24]].map(([x, y, z]) => [s * x, y, z]), 0.011, ORANGE); // rails to hold
  // The hatch: a raised frame, and a bar that locks it.
  const back = (x, y, off) => [x, y, MID[2] + HALF[2] * (1 - ((x - MID[0]) / HALF[0]) ** 4 - ((y - MID[1]) / HALF[1]) ** 4) ** 0.25 - off];
  const ring = Array.from({ length: 72 }, (_, i) => { const a = (i / 72) * 2 * Math.PI, [C, S] = [Math.cos(a), Math.sin(a)], e = (x) => Math.sign(x) * Math.abs(x) ** 0.42; return back(0.43 * e(C), -0.20 + 0.72 * e(S), 0.008); }); tube(ring, 0.026, SHELL, true, 220);
  tube([back(-0.17, -0.16, 0.0), back(-0.165, -0.16, 0.05), back(0, -0.16, 0.062), back(0.165, -0.16, 0.05), back(0.17, -0.16, 0.0)], 0.014, ORANGE);
  return mergeGeometries(parts);
}

/* ---------- its light, worked out once ---------- */
const solid = BOXES.filter((o) => !o.small && o.of !== LAMP), f4 = (x) => x.toFixed(4);
const BAKE = /* glsl */ `
precision highp float; uniform highp sampler2D uP, uN; uniform float uDesk; // whether things cast shadows: not on the dashboard, which has too few corners for them 
${POD}
float room(vec3 p) { vec3 q = (p - ${v3(MID)}) / ${v3(HALF)}, g = 4.0 * q * q * q / ${v3(HALF)}; float l = max(length(g), 0.8); return -pod(p) / l; } // m to the wall, about
float things(vec3 p) { float d = 9.0; vec3 q; if (uDesk < 0.5) return d;
${solid.map(({ at, b, r, two }) => `  q = abs(vec3(${two ? 'abs(p.x)' : 'p.x'}, p.yz) - ${v3(at)}) - ${v3(b.map((x) => x - r))}; d = min(d, length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - ${f4(r)});`).join('\n')}
  return min(d, max(p.z + 1.17 - 0.5088 * p.x * p.x, p.y + 0.40)); } // the dashboard, a little smaller than it is
/** How much of a light s m away along d gets to p. */
float free(vec3 p, vec3 d, float s) { float t = 0.012, k = 1.0; for (int i = 0; i < 22 && t < s; i++) { float h = things(p + d * t); if (h < 0.002) return 0.0; k = min(k, 9.0 * h / t); t += clamp(h, 0.008, 0.22); } return clamp(k, 0.0, 1.0); }
const vec3 WARM = vec3(1.0, 0.94, 0.86), AMBER = vec3(1.0, 0.42, 0.10), SCREEN = vec3(0.45, 0.72, 0.80);
vec3 direct(vec3 p, vec3 n, bool fine) {
  vec3 L = vec3(0.0); int m = fine ? 7 : 2;
  for (int s = 0; s < 2; s++) for (int i = 0; i < m; i++) {
    float side = s == 0 ? -1.0 : 1.0, f = (float(i) + 0.5) / float(m);
    vec3 to = vec3(side * 0.44, 0.845, mix(0.17, 1.09, f)) - p; float d = length(to); to /= d;
    float e = max(dot(n, to), 0.0) * max(to.y, 0.05) / (d * d + 0.02); if (e > 0.0) L += WARM * 0.66 / float(m) * e * (fine ? free(p, to, d - 0.03) : 1.0);
    to = vec3(side * 0.625, -0.81, mix(0.20, 1.20, f)) - p; d = length(to); to /= d;
    e = max(dot(n, to), 0.0) * max(0.0, 0.35 - side * to.x * -0.65) / (d * d + 0.01); if (e > 0.0) L += AMBER * 0.020 / float(m) * e * (fine ? free(p, to, d - 0.03) : 1.0);
  }
  for (int i = 0; i < 3; i++) { float x = float(i - 1); vec3 at = vec3(0.542 * x, -0.383, -0.90 + 0.10 * abs(x)), to = at - p; float d = length(to); to /= d; L += SCREEN * 0.016 * max(dot(n, to), 0.0) * max(dot(-to, normalize(vec3(-0.5 * x, 0.36, 0.9))), 0.0) / (d * d + 0.04); }
  return L;
}
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy); vec3 n = normalize(texelFetch(uN, at, 0).xyz), p = texelFetch(uP, at, 0).xyz + n * 0.006;
  vec3 a = normalize(abs(n.y) < 0.9 ? cross(n, vec3(0.0, 1.0, 0.0)) : cross(n, vec3(1.0, 0.0, 0.0))), b = cross(n, a), L = direct(p, n, true), I = vec3(0.0); float open = 0.0;
  const int RAYS = 72;
  for (int i = 0; i < RAYS; i++) { // what comes from the walls and from the things, and how much one sees of outside
    float u = (float(i) + 0.5) / float(RAYS), f = float(i) * 2.399963; vec3 d = normalize((a * cos(f) + b * sin(f)) * sqrt(u) + n * sqrt(1.0 - u));
    if (opening(p, d) > 0.0 && (uDesk < 0.5 || !dashed(p, d)) && free(p, d, 1.2) > 0.3) { open += 1.0; continue; }
    float t = 0.02, h = 1.0; bool thing = false;
    for (int k = 0; k < 26; k++) { vec3 q = p + d * t; float w = room(q), o = things(q); h = min(w, o); thing = o < w; if (h < 0.006) break; t += clamp(h * 0.9, 0.01, 0.4); }
    vec3 q = p + d * t, g = (q - ${v3(MID)}) / ${v3(HALF)}, m = thing ? -d : -normalize(g * g * g / ${v3(HALF)});
    I += direct(q + m * 0.01, m, false) * (thing ? vec3(0.16, 0.18, 0.19) : m.y > 0.75 ? vec3(0.08) : vec3(0.42, 0.42, 0.41)) * (thing ? 0.6 : 1.0);
  }
  I /= float(RAYS);
  gl_FragColor = vec4(L + I * 2.4, open / float(RAYS)); // and once more, as the walls are light
}`;
const WIDE = 256, baker = (uniforms) => new ShaderMaterial({ uniforms, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: BAKE, depthTest: false, depthWrite: false });
/** A texture with the light at each corner of `geometry`: what the lamps give it, and how open it is to the front. */
function bake(renderer, geometry, desk) {
  const { position: p, normal: n } = geometry.attributes, tall = Math.ceil(p.count / WIDE);
  const table = (a) => { const d = new Float32Array(4 * WIDE * tall); for (let i = 0; i < a.count; i++) { d[4 * i] = a.getX(i); d[4 * i + 1] = a.getY(i); d[4 * i + 2] = a.getZ(i); } const t = new DataTexture(d, WIDE, tall, RGBAFormat, FloatType); t.needsUpdate = true; return t; };
  const [uP, uN] = [table(p), table(n)], to = new WebGLRenderTarget(WIDE, tall, { type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false });
  const quad = new Mesh(new PlaneGeometry(2, 2), baker({ uP: { value: uP }, uN: { value: uN }, uDesk: { value: desk ? 1 : 0 } })); quad.frustumCulled = false;
  const scene = new Scene().add(quad), was = [renderer.getRenderTarget(), renderer.xr.enabled]; renderer.xr.enabled = false; renderer.setRenderTarget(to); renderer.render(scene, new Camera()); renderer.setRenderTarget(was[0]); renderer.xr.enabled = was[1];
  uP.dispose(); uN.dispose(); quad.geometry.dispose(); quad.material.dispose();
  return to;
}
/** For a vertex shader: that light. */
export const LIT = `uniform highp sampler2D uLight; vec4 lit() { return texelFetch(uLight, ivec2(gl_VertexID % ${WIDE}, gl_VertexID / ${WIDE}), 0); }`;

/** The pod, empty until it is first needed, by a headset. `light(renderer, others)` builds it, and lights other things in it too. */
export function pod(uniforms) {
  const own = { ...uniforms, uLight: { value: null } }, m = new Mesh(new BufferGeometry(), new ShaderMaterial({
    uniforms: own, side: 2,
    vertexShader: `${LIT} attribute vec4 aCol; varying vec3 vN, vP; varying vec4 vC, vL; flat varying vec3 vSun; uniform float uSunD, uSunOn; ${COLOUR.split('float dither')[0]} void main() { vSun = thermal(5800.0, uSunD) * uSunOn; vN = normal; vP = position; vC = aCol; vL = lit(); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `${COLOUR}
uniform vec3 uSun, uPlanet, uGlow; varying vec3 vN, vP; varying vec4 vC, vL; flat varying vec3 vSun;
${POD}
float seam(float d, float w) { float px = max(fwidth(d), 1e-5); return clamp((w - abs(d)) / px + 0.5, 0.0, 1.0) * min(1.0, 2.0 * w / px); }
float slab(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main() {
  if (vC.a > 1.5 && vC.a < 2.5) { gl_FragColor = develop(vC.rgb * 2.4); return; } // a lamp
  bool wall = vC.a > 2.5, soft = vC.a > 0.5 && !wall;
  if (wall && vP.z < ${FRONT.toFixed(3)} && vP.y > ${SILL.toFixed(3)}) discard;
  vec3 n = normalize(vN), v = normalize(cameraPosition - vP), c = vC.rgb, glow = vec3(0.0); float gloss = soft ? 0.10 : 0.55, rough = soft ? 0.30 : 0.07, nook = 1.0;
  if (wall) {
    c = vec3(0.47, 0.475, 0.47); gloss = 0.22; rough = 0.16;
    if (n.y > 0.75) { // the floor: rubber, with ridges
      float f = abs(fract(vP.x * 16.0) - 0.5), px = max(fwidth(vP.x * 16.0), 1e-4), far = clamp(1.2 - px * 1.6, 0.0, 1.0); c = vec3(0.085, 0.09, 0.098); gloss = 0.35; rough = 0.14;
      nook = 1.0 - 0.55 * far * smoothstep(0.30, 0.42, f); n = normalize(n + vec3(0.45 * far * sign(fract(vP.x * 16.0) - 0.5) * smoothstep(0.16, 0.30, f) * (1.0 - smoothstep(0.34, 0.42, f)), 0.0, 0.0));
    } else if (abs(n.z) > 0.6) { // the back, with the hatch
      vec2 h = vP.xy - vec2(0.0, -0.20); float d = slab(h, vec2(0.43, 0.72), 0.17), in_ = slab(h, vec2(0.33, 0.62), 0.11);
      if (d < 0.0) c = vec3(0.37, 0.385, 0.40);
      nook = (1.0 - 0.55 * exp(-abs(d) * 28.0)) * (1.0 - 0.6 * seam(in_, 0.0025)) * (1.0 - 0.18 * smoothstep(0.02, 0.0, in_) * step(0.0, in_));
      n = normalize(n + vec3(normalize(h + 1e-5) * 0.5 * smoothstep(0.018, 0.0, abs(in_ + 0.010)), 0.0));
      float lamp = slab(h - vec2(0.0, 0.80), vec2(0.085, 0.010), 0.009); glow += vec3(0.05, 0.60, 0.54) * clamp(0.5 - lamp / max(fwidth(lamp), 1e-5), 0.0, 1.0) + vec3(0.01, 0.10, 0.09) * exp(-max(lamp, 0.0) * 30.0);
      float bolt = length(vec2(abs(h.x) - 0.505, mod(h.y + 0.09, 0.18) - 0.09)) - 0.008; if (abs(h.y) < 0.68) { c = mix(c, vec3(0.20), clamp(0.5 - bolt / max(fwidth(bolt), 1e-5), 0.0, 1.0)); nook *= 1.0 - 0.4 * exp(-max(bolt, 0.0) * 160.0); }
    } else { // padding, a cushion between every two arches and every two seams
      vec2 q = vec2(fract((vP.z - 0.16) / 0.36) - 0.5, fract((vP.y - 0.14) / 0.30) - 0.5) * 2.0, e = pow(abs(q), vec2(7.0)) * sign(q);
      float up = max(smoothstep(0.76, 0.80, abs(vP.y)), smoothstep(0.25, 0.50, abs(n.z))); // not at the ceiling, nor round the corner at the back
      vec3 puff = vec3(0.0, e.y, e.x) * 0.55 * (1.0 - up); n = normalize(n - puff * vec3(0.0, 1.0, 1.0));
      vec2 w = pow(abs(q), vec2(22.0)); nook = 1.0 - 0.62 * (1.0 - up) * max(w.y, w.x * 0.6);
      c = mix(c, vec3(0.40, 0.41, 0.42), up); soft = up < 0.5; c *= 1.0 - 0.45 * smoothstep(-0.758, -0.762, vP.y);
    }
  }
  if (dot(n, v) < 0.0 && !wall) n = -n;
  // The lamps, as they were worked out; a relief turns a little toward them, or away.
  vec3 base = normalize(vN), up = normalize(vec3(sign(vP.x) * 0.44, 0.86, clamp(vP.z, 0.17, 1.09)) - vP);
  float turn = clamp(1.0 + 1.1 * (dot(n, up) - dot(dot(base, v) < 0.0 && !wall ? -base : base, up)), 0.25, 1.9);
  vec3 L = c * vL.rgb * turn * nook;
  // And mirrored: where the way back from the eye meets the ceiling, how near is a lamp?
  vec3 r = reflect(-v, n); float edge = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  if (r.y > 0.02) { float t = (0.855 - vP.y) / r.y; vec3 at = vP + r * t; float s = rough * t + 0.01, x = abs(abs(at.x) - 0.44) - 0.022, z = abs(at.z - 0.63) - 0.46, near = smoothstep(s, -s, x) * smoothstep(s, -s, z) * min(1.0, 0.05 / s); L += vec3(1.0, 0.94, 0.86) * gloss * (edge + 0.03) * near * 2.2 * nook * smoothstep(0.0, 0.06, dot(vL.rgb, vec3(0.33))); }
  // What falls in through the front: the sun as a patch, the light of what is near, and the stars.
  float open = vL.a * nook, patch_ = 0.0, facing = dot(n, uSun); vec3 sun = vSun;
  if (uSun.z < 0.0 && facing > 0.0 && vL.a > 0.0) patch_ = smoothstep(0.0, 0.10, opening(vP, uSun)) * (dashed(vP, uSun) ? 0.0 : 1.0);
  L += c * sun * (0.55 * facing * patch_ * min(1.0, 4.0 * vL.a) + 0.12 * open * max(-uSun.z, 0.0)) + c * uGlow * 2.6 * open * (0.4 + 0.6 * max(-uPlanet.z, 0.0)) + c * vec3(0.014, 0.018, 0.028) * open;
  L += gloss * edge * (uGlow * 0.5 + vec3(0.008, 0.010, 0.016)) * smoothstep(0.1, 0.9, -r.z) * smoothstep(0.0, 0.1, open);
  gl_FragColor = develop(L + glow);
}`,
  }));
  m.frustumCulled = false; m.visible = false;
  /** Builds the program that works out the light, which takes long, before it is needed. It lasts as long as `spare` does. */
  m.ready = (renderer) => { m.spare = new Mesh(new PlaneGeometry(2, 2), baker({ uP: { value: null }, uN: { value: null }, uDesk: { value: 0 } })); const to = new WebGLRenderTarget(1, 1), was = renderer.getRenderTarget(); renderer.setRenderTarget(to); const done = renderer.compileAsync(new Scene().add(m.spare), new Camera()); renderer.setRenderTarget(was); return done; };
  m.light = (renderer, others = []) => { if (own.uLight.value) return; m.geometry = build(); m.glow(renderer, ...others, m); };
  m.glow = (renderer, ...all) => { for (const o of all) if (!o.material.uniforms.uLight.value) o.material.uniforms.uLight.value = bake(renderer, o.geometry, o === m).texture; };
  return m;
}
