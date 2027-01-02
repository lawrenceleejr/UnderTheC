// The hull of the ship, the lamps in it, and how all of it is seen. Nothing in there moves but you, so what the lamps give
// is worked out once, before the first flight, together with what each thing is made of (wear.js): for each mm or so of a
// surface how much light falls on it, its color, and how it leans and shines. To draw a point is then to look these up.
import { BufferAttribute, BufferGeometry, Camera, Color, DataTexture, DepthTexture, FloatType, GLSL3, HalfFloatType, LessEqualCompare, LinearFilter, LinearMipmapNearestFilter, Matrix4, Mesh, NearestFilter, PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderTarget } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COLOUR, rel } from './glsl.js';
import { HELM } from './helm.js';
import { BLANK, DRIVE, FLICK, LAMP, METAL, PULSE, WEAR, gloss, surfaces, worn } from './wear.js';

/* ---------- the hull ---------- */
export const MID = [0, -0.13, 0.15], HALF = [1.22, 1.05, 1.40]; // m: |x/a|⁴ + |y/b|⁴ + |z/c|⁴ = 1, around the eyes
export const FRONT = -0.42; // it is open before this
const v3 = (v) => `vec3(${v.map((x) => x.toFixed(4)).join(', ')})`, f4 = (x) => x.toFixed(4);

/** The dashboard ducks down in the middle. How much higher it is x m to the side: a small step beside the middle screen, then a gentle slope. */
const run = (t) => (t <= 0 ? 0 : t >= 1 ? t - 0.5 : t * t * t * (1 - 0.5 * t)), step = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
export const rise = (x) => { const t = (Math.abs(x) - 0.236) / 0.096; return 0.010 * step(t) + 0.0182 * run(t) - 0.045 * run((Math.abs(x) - 0.80) / 0.30); };
export const DASH = { y: -0.615, z: -0.945, tilt: -0.56, x: 0.542, side: -0.803, yaw: 0.50 }; // m and rad: the middle of its band, and where the screens at the sides are

/** pod(): below 0 inside. clearOf(): whether someone at p sees out in the direction d. */
export const POD = /* glsl */ `
float pod(vec3 p) { p = (p - ${v3(MID)}) / ${v3(HALF)}; p *= p; return dot(p, p) - 1.0; }
float opening(vec3 p, vec3 d) {
  if (d.z > -1e-3) return -1.0;
  float t = (${FRONT.toFixed(3)} - p.z) / d.z;
  return t < 0.0 ? 1.0 : -pod(p + d * t);
}
/** The dashboard is a curved wall up to its hood, a little less than the real one. */
bool dashed(vec3 p, vec3 d) {
  float A = -0.48 * d.x * d.x, B = d.z - 0.96 * p.x * d.x, C = p.z + 0.968 - 0.48 * p.x * p.x;
  if (C <= 0.0) return false;
  vec3 at = p + d * (2.0 * C / (sqrt(max(B * B - 4.0 * A * C, 0.0)) - B));
  return at.y < -0.514 + 0.13 * at.x * at.x;
}
bool clearOf(vec3 p, vec3 d) { return opening(p, d) > 0.0 && !dashed(p, d); }`;

/* ---------- what stands in it ---------- */
const [CLOTH, PALE, DARK, STEEL, ORANGE] = [[0.030, 0.046, 0.052], [0.120, 0.125, 0.122], [0.036, 0.038, 0.041], [0.16, 0.165, 0.17], [0.30, 0.075, 0.012]];
export const COLORS = { CLOTH, PALE, DARK, STEEL, ORANGE };
// The ship is dark. The screens light what is in front of them, a red line runs along the floor to the hatch, a weak lamp is left
// on low in the corner, and the one over the hatch is not quite well. All the others are out.
const GLASS = [0.26, 0.72, 0.80]; export const RED = [1.0, 0.045, 0.012], SICK = [0.86, 0.78, 0.24], COLD = [0.58, 0.95, 0.88];
const many = (c, k) => c.map((x) => x * k);
/** Rounded boxes: middle, half of each side, radius, in m; `two`: on both sides. They are drawn, and they cast the shadows. */
const along = (f) => [0.34, 0.70, 1.06].map(f);
export const BOXES = [
  { at: [0.83, -0.98, 0.70], b: [0.20, 0.19, 0.53], r: 0.025, c: DARK, two: 1 }, // benches
  ...along((z) => ({ at: [0.815, -0.745, z], b: [0.235, 0.05, 0.174], r: 0.042, c: CLOTH, soft: 1, two: 1, row: 1 })),
  ...along((z) => ({ at: [1.15, -0.44, z], b: [0.06, 0.21, 0.168], r: 0.048, c: CLOTH, soft: 1, two: 1, row: 1 })),
  ...along((z) => ({ at: [1.05, 0.50, z], b: [0.15, 0.13, 0.172], r: 0.030, c: PALE, two: 1, row: 1 })), // lockers
  ...along((z) => ({ at: [0.896, 0.43, z], b: [0.006, 0.010, 0.050], c: ORANGE, two: 1, small: 1 })),
  { at: [0, -0.80, 0.10], b: [0.25, 0.055, 0.25], r: 0.05, c: CLOTH, soft: 1 }, { at: [0, -0.52, 0.37], b: [0.22, 0.27, 0.05], r: 0.046, c: CLOTH, soft: 1 }, // your seat
  { at: [0.30, -0.575, (0.30 + HELM.z - 0.035) / 2], b: [0.034, 0.019, (0.335 - HELM.z) / 2], r: 0.017, c: DARK, two: 1 }, { at: [0.30, -0.71, 0.22], b: [0.016, 0.13, 0.030], c: STEEL, two: 1, flat: 1 }, { at: [0, -1.01, 0.12], b: [0.11, 0.17, 0.13], r: 0.03, c: DARK },
  { at: [0, 0.905, 0.62], b: [0.17, 0.035, 0.52], r: 0.028, c: PALE }, // a duct
  ...[0.30, 0.38, 0.46, 0.54].map((z) => ({ at: [0, 0.870, z + 0.52], b: [0.115, 0.006, 0.022], c: DARK, small: 1 })),
  { at: [0.44, 0.885, 0.63], b: [0.042, 0.022, 0.49], c: STEEL, two: 1, small: 1 }, { at: [0.44, 0.866, 0.63], b: [0.016, 0.012, 0.465], c: [0.02, 0.021, 0.022], two: 1, small: 1 }, // these are out
  { at: [0.627, -0.812, 0.70], b: [0.005, 0.005, 0.50], c: many(RED, 0.55), lamp: 1, two: 1, small: 1 }, // a line of light under the cushions
  ...along((z) => ({ at: [0.985, 0.366, z], b: [0.020, 0.006, 0.120], c: [0.02, 0.02, 0.02], two: 1, small: 1 })), // for reading, under the lockers
  { at: [1.172, 0.16, -0.318], b: [0.006, 0.300, 0.006], c: [0.02, 0.021, 0.022], two: 1, small: 1 }, // beside the window
  { at: [0, 0.765, 1.30], b: [0.17, 0.020, 0.035], c: DARK, small: 1 }, { at: [0, 0.742, 1.30], b: [0.14, 0.006, 0.014], c: many(COLD, 1.5), lamp: FLICK, small: 1 }, // over the hatch
  { at: [-0.70, -0.58, 1.462], b: [0.050, 0.030, 0.030], c: DARK, small: 1 }, { at: [-0.70, -0.58, 1.430], b: [0.036, 0.016, 0.004], c: many(SICK, 0.7), lamp: 1, small: 1 }, // low in the corner
  { at: [0.545, 0.10, 1.508], b: [0.010, 0.010, 0.010], c: many(RED, 1.6), lamp: PULSE, small: 1 }, // beside the hatch
];
export const OVER = { y: 0.80, z: -0.36, turn: 0.98 }; // the panel overhead
export const SPOTS = [[[-0.150, 0.722, -0.470], [-0.44, -0.66, -0.76]], [[0.150, 0.722, -0.470], [0.33, -0.68, -0.82]]]; // two small lamps under it: where, and where to

/** The lamps as points: where, how wide (m), where they shine, how narrow (the cosine where a beam ends; −1: all round), and how bright. */
function points() {
  const all = [], unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const spot = (at, to, edge, c, r = 0.016) => all.push({ at, r, to: unit(to.map((x, i) => x - at[i])), edge, c });
  const line = (a, b, to, n, c, r = 0.03) => { for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; all.push({ at: a.map((x, k) => x + (b[k] - x) * f), r, to: unit(to), edge: -1, c: many(c, 1 / n) }); } };
  for (const s of [-1, 1]) {
    line([s * 0.600, -0.845, 0.20], [s * 0.600, -0.845, 1.20], [-s, -0.5, 0], 6, many(RED, 0.050), 0.03);
    line([s * 0.30, DASH.y + 0.085, -0.90], [s * 0.95, DASH.y + 0.20, -0.58], [-0.3 * s, -0.5, 0.8], 2, [0.006, 0.0030, 0.0010], 0.05); // the strip under the hood, for what is far from it
  }
  for (const x of [-1, 0, 1]) for (const k of [-0.11, 0.11]) spot([0.542 * x + k * (x ? 0.88 : 1), DASH.y + rise(0.542 * x + k) + 0.01, -0.925 + 0.135 * Math.abs(x) + k * x * 0.48], [0.18 * x, 0.1, 0.4], -1, many(GLASS, 0.050), 0.07); // the screens
  spot([-0.70, -0.58, 1.415], [0.35, 0.5, -0.9], -1, many(SICK, 0.075), 0.030); spot([0.545, 0.10, 1.48], [0.4, 0.1, 0.6], -1, many(RED, 0.004), 0.02);
  all.steady = all.length; line([-0.13, 0.728, 1.30], [0.13, 0.728, 1.30], [0, -1, 0.12], 3, [0.20, 0.20, 0.20], 0.04); // the one that flickers: only how much
  return all;
}

/* ---------- its light, worked out once ---------- */
const solid = BOXES.filter((o) => !o.small && !(o.row && o.at[2] !== 0.70)), LAMPS = points(), [CT, ST] = [Math.cos(DASH.tilt), -Math.sin(DASH.tilt)];
const SOLIDS = /* glsl */ `
${POD}
float rise(float x) { float t = (x - 0.236) / 0.096, s = clamp(t, 0.0, 1.0), u = (x - 0.80) / 0.30, r = clamp(u, 0.0, 1.0); return 0.010 * s * s * (3.0 - 2.0 * s) + 0.0182 * (s * s * s * (1.0 - 0.5 * s) + max(t - 1.0, 0.0)) - 0.045 * (r * r * r * (1.0 - 0.5 * r) + max(u - 1.0, 0.0)); }
float room(vec3 p) { vec3 q = (p - ${v3(MID)}) / ${v3(HALF)}, g = 4.0 * q * q * q / ${v3(HALF)}; float l = max(length(g), 0.8); return -pod(p) / l; } // m to the wall, about
float block(vec3 q, vec3 b, float r) { q = abs(q) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
float things(vec3 p) {
  float d = 9.0; vec3 a = vec3(abs(p.x), p.yz), row = vec3(a.xy, p.z - 0.36 * clamp(floor((p.z - 0.52) / 0.36), -1.0, 1.0));
${solid.map(({ at, b, r = 0.004, two, row }) => `  d = min(d, block(${row ? 'row' : two ? 'a' : 'p'} - ${v3(at)}, ${v3(b)}, ${f4(r)}));`).join('\n')}
  vec3 o = p - vec3(0.0, ${f4(OVER.y)}, ${f4(OVER.z)}); d = min(d, block(vec3(o.x, 0.5570 * o.y + 0.8305 * o.z, -0.8305 * o.y + 0.5570 * o.z + 0.008), vec3(0.203, 0.103, 0.018), 0.01)); // overhead
  vec3 s = a - vec3(${f4(HELM.x)}, ${f4(HELM.y + 0.006)}, ${f4(HELM.z)}); s -= vec3(0.0, 0.99, -0.12) * clamp(dot(s, vec3(0.0, 0.99, -0.12)), 0.0, 0.11); d = min(d, length(s) - 0.014); // what the hands hold
#ifdef SCREEN
  return d; // there, one sees no more of the dashboard than its top
#endif
  // The dashboard: hood, face, rest for the hands, and front, each a little smaller than it is.
  vec2 q = vec2(min(p.z + 0.945, (a.x - 0.542) * -0.4794 + (p.z + 0.803) * 0.8776), p.y - ${f4(DASH.y)} - rise(a.x));
  float hood = length(max(abs(q - vec2(-0.045, 0.106)) - vec2(0.046, 0.003), 0.0)) - 0.005, rest = length(max(abs(q - vec2(0.115, -0.131)) - vec2(0.036, 0.010), 0.0)) - 0.018;
  return min(d, min(min(hood, rest), min(max(q.x * ${f4(CT)} + q.y * ${f4(ST)} + 0.014, abs(q.y) - 0.092), max(q.x - 0.006 - 0.10 * (q.y + 0.4), q.y + 0.13))));
}`;
const DIRECT = /* glsl */ `
uniform vec4 uAt[${LAMPS.length}], uTo[${LAMPS.length}]; uniform vec3 uTint[${LAMPS.length}]; float blink; // what the last lamps give, which flicker
/** How much of a lamp r m wide and s m away along d gets to p. */
float free(vec3 p, vec3 d, float s, float r) { float t = 0.010, k = 1.0; for (int i = 0; i < 20 && t < s - 0.05; i++) { float h = things(p + d * t); if (h < 0.0015) return 0.0; k = min(k, h * s / (r * t)); t += clamp(h, 0.010, 0.30); } return k * k * (3.0 - 2.0 * k); }
/** What the lamps give, and in w how much comes from where. */
vec3 direct(vec3 p, vec3 n, out vec4 way) {
  vec3 L = vec3(0.0); way = vec4(0.0); blink = 0.0;
  for (int i = 0; i < ${LAMPS.length}; i++) {
    vec3 to = uAt[i].xyz - p; float d = length(to); to /= d; float c = -dot(to, uTo[i].xyz), e = max(dot(n, to), 0.0) * (uTo[i].w < 0.0 ? max(c, 0.0) * 0.9 + 0.1 * step(0.0, c) : smoothstep(uTo[i].w, mix(uTo[i].w, 1.0, 0.65), c)) / (d * d + 0.006);
    float l = e * dot(uTint[i], vec3(0.33)); if (l < 1e-4) continue;
    float f = free(p, to, d, uAt[i].w); if (i < ${LAMPS.steady}) L += uTint[i] * e * f; else blink += uTint[i].r * e * f; way += vec4(to * l * f, l * f);
  }
  return L;
}`;
/** What comes straight from the lamps, each 4 × 4 cells of the sheet. Its w: how much hides in a corner, from a few looks along the normal. */
const SHARP = /* glsl */ `
precision highp float; in vec3 vP, vN; layout(location = 0) out vec4 o; layout(location = 1) out vec4 o2;
${SOLIDS}
${DIRECT}
void main() {
  vec3 n = normalize(vN), p = vP + n * 0.006; vec4 w; o = vec4(0.0, 0.0, 0.0, 1.0); o2 = vec4(0.0);
  if (things(p) < -0.02) return; // nobody sees it
  float a = 0.0; for (int i = 1; i < 6; i++) { float h = 0.014 * float(i * i) * 0.5; a += max(h - min(things(p + n * h), room(p + n * h)), 0.0) / h * (i < 3 ? 0.20 : 0.16); }
  o = vec4(direct(p, n, w), clamp(1.0 - 0.95 * a, 0.0, 1.0)); o2.r = blink;
}`;
const CORNERS = /* glsl */ `
precision highp float; uniform highp sampler2D uP, uN, uWalls, uWalls2; uniform vec4 uRect; layout(location = 0) out vec4 o; layout(location = 1) out vec4 o2;
${SOLIDS}
${DIRECT}
/** The light on the wall at q, from the map of the hull. */
vec4 walls(vec3 q) { q = (q - ${v3(MID)}) / ${v3(HALF)}; vec2 r = q.xy * q.xy; q.xy = uRect.xy + uRect.zw * vec2(fract(atan(q.y, q.x) / 6.2831853), min(atan(sqrt(sqrt(dot(r, r))), q.z) / ${f4(polar(FRONT))}, 1.0)); return uRect.z > 0.0 ? vec4(textureLod(uWalls, q.xy, 0.0).rgb, textureLod(uWalls2, q.xy, 0.0).r) : vec4(0.002, 0.003, 0.003, 0.0); }
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy); vec4 N = texelFetch(uN, at, 0); vec3 n = normalize(N.xyz), p = texelFetch(uP, at, 0).xyz + n * 0.008;
  vec4 way; vec3 L = direct(p, n, way); float own = blink; vec3 a = normalize(abs(n.y) < 0.9 ? cross(n, vec3(0.0, 1.0, 0.0)) : cross(n, vec3(1.0, 0.0, 0.0))), b = cross(n, a); vec4 I = vec4(0.0); float open = 0.0;
  const int RAYS = 64;
  for (int i = 0; i < RAYS; i++) { // what comes from the walls and from the things, and how much one sees of outside
    float u = (float(i) + 0.5) / float(RAYS), f = float(i) * 2.399963; vec3 d = normalize((a * cos(f) + b * sin(f)) * sqrt(u) + n * sqrt(1.0 - u));
    float t = 0.02, h = 1.0; bool thing = false, out_ = opening(p, d) > 0.0;
    for (int k = 0; k < 24; k++) { vec3 q = p + d * t; float w = out_ ? 9.0 : room(q), o = things(q); h = min(w, o); thing = o < w; if (h < 0.006 || t > 3.0) break; t += clamp(h * 0.95, 0.012, 0.5); }
    if (out_ && !(thing && h < 0.01)) { open += 1.0; continue; }
    vec3 q = p + d * t; bool floor_ = q.y < -0.95; I += walls(q) * (thing ? 0.06 : floor_ ? 0.035 : 0.13);
  }
  I *= 1.1 / float(RAYS);
  float one = way.w > 0.0 ? length(way.xyz) / way.w : 0.0; bool mapped = N.w > 0.5;
  float all = dot(L, vec3(0.33)) + own; o = vec4(mapped ? I.rgb : I.rgb + L, open / float(RAYS)); o2 = vec4(way.w > 0.0 ? normalize(way.xyz) * one * (mapped ? 1.0 : all / max(all + dot(I.rgb, vec3(0.33)) + I.a, 1e-7)) : vec3(0.0), mapped ? I.a : I.a + own);
}`;
/** Where z is on the curve from the middle of the back wall round to the front, in rad. */
export function polar(z) { const c = (z - MID[2]) / HALF[2]; return Math.atan2((1 - c ** 4) ** 0.25, c); }

/* ---------- pieces, and the sheet they share ---------- */
const SHEET = 2048, EDGE = 4, WIDE = 256, four = (x) => Math.max(1, Math.round(x / 4)) * 4;
/** Says that a piece is a grid of so many columns, kept on w × h cells of the sheet. `at(i)`: 0 … 1 across and along; without it the grid is even. */
export function chart(g, cols, w, h, at = null) {
  const rows = g.attributes.position.count / cols;
  g.userData.chart = { cols, rows, w: Math.min(SHEET - 2 * EDGE, four(w)), h: four(h), at: at ?? ((i) => [(i % cols) / (cols - 1), Math.floor(i / cols) / (rows - 1)]) };
  return g;
}
/** Gives a piece its color, what it is made of (wear.js), and up to four numbers for each corner, mostly m along and across it. */
export function paint(g, c, of, at = null) {
  const n = g.attributes.position.count, uv = new Float32Array(4 * n); if (at) for (let i = 0; i < n; i++) { const [a = 0, b = 0, p = 9, q = 0] = at(i); uv.set([a, b, p, q], 4 * i); }
  g.deleteAttribute('uv'); g.userData.uv = uv; g.userData.of = [...c, of];
  return g;
}
/** One model of many pieces, with their charts side by side on one sheet, and a second one that is that sheet: each piece laid out flat, with a margin. */
export function assemble(parts) {
  let [x, y, high] = [16, 0, 16];
  for (const c of parts.map((g) => g.userData.chart).filter(Boolean).sort((a, b) => b.h - a.h || b.w - a.w)) { const [w, h] = [c.w + 2 * EDGE, c.h + 2 * EDGE]; if (x + w > SHEET) { x = 0; y += high; high = 0; } c.x = x + EDGE; c.y = y + EDGE; x += w; high = Math.max(high, h); }
  const tall = y + high, flat = { p: [], n: [], u: [], c: [], s: [], id: [], idx: [] }, lay = (i, P, N, U, C, sx, sy, id) => { flat.p.push(P.getX(i), P.getY(i), P.getZ(i)); flat.n.push(N.getX(i), N.getY(i), N.getZ(i)); flat.u.push(U[4 * i], U[4 * i + 1], U[4 * i + 2], U[4 * i + 3]); flat.c.push(...C); flat.s.push(sx / SHEET, sy / tall); flat.id.push(id); };
  let base = 0; const first = parts[0].userData.chart;
  for (const g of parts) {
    const { position: P, normal: N } = g.attributes, n = P.count, { chart: c, uv, of } = g.userData, map = new Float32Array(2 * n).fill(-1), kind = of[3], m = kind === METAL ? 1 : 0;
    g.setAttribute('aCol', new BufferAttribute(Float32Array.from({ length: 4 * n }, (_, i) => (i % 4 < 3 ? of[i % 4] : kind === FLICK ? 16 : kind === PULSE ? 12 : kind === DRIVE ? 8 : kind === LAMP ? 4 : 2 * m + gloss(kind))), 4));
    if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
    // Every side faces the way its corners lean, so that the backs need not be drawn.
    const I = g.index.array, good = [], A = (i) => [P.getX(i), P.getY(i), P.getZ(i)]; for (let i = 0; i < I.length; i += 3) { const [a, b, d] = [I[i], I[i + 1], I[i + 2]], [p, q, r] = [A(a), A(b), A(d)], e = q.map((v, k) => v - p[k]), f = r.map((v, k) => v - p[k]), t = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], on = t[0] * (N.getX(a) + N.getX(b) + N.getX(d)) + t[1] * (N.getY(a) + N.getY(b) + N.getY(d)) + t[2] * (N.getZ(a) + N.getZ(b) + N.getZ(d)); if (Math.hypot(...t) < 1e-10) continue; good.push(a, ...(on < 0 ? [d, b] : [b, d])); } g.setIndex(good);
    if (c) {
      for (let i = 0; i < n; i++) { const [u, v] = c.at(i); map.set([(c.x + u * c.w) / SHEET, (c.y + v * c.h) / tall], 2 * i); }
      const o = flat.id.length, W = c.cols + 2; // laid out, with its outer corners once more a margin further out
      for (let j = -1; j <= c.rows; j++) for (let i = -1; i <= c.cols; i++) { const [a, b] = [Math.max(0, Math.min(c.cols - 1, i)), Math.max(0, Math.min(c.rows - 1, j))], k = b * c.cols + a; lay(k, P, N, uv, of, map[2 * k] * SHEET + EDGE * (i - a), map[2 * k + 1] * tall + EDGE * (j - b), base + k); if (i < c.cols && j < c.rows) { const q = o + (j + 1) * W + i + 1; flat.idx.push(q, q + 1, q + W, q + 1, q + W + 1, q + W); } }
    }
    g.setAttribute('aMap', new BufferAttribute(map, 2)); base += n;
  }
  const o = flat.id.length, P = parts[0].attributes.position; for (const [sx, sy] of [[0, 0], [16, 0], [0, 16], [16, 16]]) lay(0, P, parts[0].attributes.normal, parts[0].userData.uv, [0, 0, 0, BLANK], sx, sy, 0); flat.idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); // what the small things without a chart look up: nothing
  const g = mergeGeometries(parts), s = new BufferGeometry(), put = (k, a, n) => s.setAttribute(k, new BufferAttribute(new Float32Array(a), n));
  put('position', flat.p, 3); put('normal', flat.n, 3); put('aUv', flat.u, 4); put('aCol', flat.c, 4); put('aSpot', flat.s, 2); put('aId', flat.id, 1); s.setIndex(flat.idx);
  g.userData = { tall, flat: s, first: first && [first.x / SHEET, first.y / tall, first.w / SHEET, first.h / tall] };
  return g;
}

const lamps = { uAt: { value: LAMPS.map((l) => new Vector4(...l.at, l.r)) }, uTo: { value: LAMPS.map((l) => new Vector4(...l.to, l.edge)) }, uTint: { value: LAMPS.map((l) => new Vector3(...l.c)) } };
const FLAT = /* glsl */ `in vec2 aSpot; out vec3 vP, vN; void main() { vP = position; vN = normal; gl_Position = vec4(aSpot * 2.0 - 1.0, 0.0, 1.0); }`;
const TOOLS = {};
/** Works out the light on each of these models, in steps: call next() until it is done. `hull`: the one whose walls send light back to all. */
export function* bake(renderer, meshes, hull) {
  const eye = new Camera(), gl = renderer.getContext();
  const safe = (f) => { const was = [renderer.getRenderTarget(), renderer.xr.enabled, renderer.getClearColor(new Color()), renderer.getClearAlpha(), renderer.autoClear]; renderer.xr.enabled = renderer.autoClear = false; f(); renderer.setRenderTarget(was[0]); renderer.xr.enabled = was[1]; renderer.setClearColor(was[2], was[3]); renderer.autoClear = was[4]; };
  const empty = (to, a = 0) => safe(() => { renderer.setClearColor(0x000000, a); renderer.setRenderTarget(to); renderer.clear(); });
  const draw = function* (mesh, to, bands, last) { // in bands: a telephone stops what takes the chip too long at once
    mesh.frustumCulled = false; const scene = new Scene().add(mesh);
    for (let i = 0; i < bands; i++) { const a = Math.floor((to.height * i) / bands); safe(() => { to.scissorTest = true; to.scissor.set(0, a, to.width, Math.floor((to.height * (i + 1)) / bands) - a); if (i === bands - 1) last?.(); renderer.setRenderTarget(to); renderer.render(scene, eye); gl.flush(); to.scissorTest = false; }); yield; }
  };
  const shader = (o) => new ShaderMaterial({ glslVersion: GLSL3, side: 2, depthTest: false, depthWrite: false, defines: hull ? {} : { SCREEN: 1 }, ...o });
  const tools = TOOLS[hull ? 'vr' : 'flat'] ??= {
    sharp: shader({ uniforms: lamps, vertexShader: FLAT, fragmentShader: SHARP }),
    corners: shader({ uniforms: { ...lamps, uP: { value: null }, uN: { value: null }, uWalls: { value: null }, uWalls2: { value: null }, uRect: { value: new Vector4() } }, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: CORNERS }),
    wear: shader({ uniforms: { uFine: { value: null }, uWorn: { value: null }, uStraight: { value: null }, uBlink: { value: null }, uLight: { value: null }, uWay: { value: null } }, fragmentShader: WEAR,
      vertexShader: `in vec2 aSpot; in float aId; in vec4 aUv, aCol; out vec3 vP, vN; out vec4 vU, vL, vD; out vec2 vM; flat out vec4 vC; uniform highp sampler2D uLight, uWay;
void main() { int i = int(aId + 0.5); ivec2 at = ivec2(i % ${WIDE}, i / ${WIDE}); vL = texelFetch(uLight, at, 0); vD = texelFetch(uWay, at, 0); vP = position; vN = normal; vU = aUv; vC = aCol; vM = aSpot; gl_Position = vec4(aSpot * 2.0 - 1.0, 0.0, 1.0); }` }),
  };
  const { sharp, corners, wear } = tools, W = wear.uniforms; W.uFine.value = TOOLS.fine ??= surfaces(); yield; W.uWorn.value = TOOLS.worn ??= worn(); yield;
  const light = new Map();
  for (const m of meshes) {
    const { tall, flat } = m.geometry.userData, to = new WebGLRenderTarget(SHEET / 4, tall / 4, { count: 2, type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
    empty(to, 1); yield* draw(new Mesh(flat, sharp), to, 8); light.set(m, to); m.light.sharp = to;
  }
  const walls = hull?.light.sharp, rect = walls ? hull.geometry.userData.first : [0, 0, 0, 0], quad = new Mesh(new PlaneGeometry(2, 2), corners), C = corners.uniforms;
  for (const m of meshes) {
    const { position: p, normal: n, aMap } = m.geometry.attributes, tall = Math.ceil(p.count / WIDE);
    const table = (a, w) => { const d = new Float32Array(4 * WIDE * tall); for (let i = 0; i < a.count; i++) { d[4 * i] = a.getX(i); d[4 * i + 1] = a.getY(i); d[4 * i + 2] = a.getZ(i); d[4 * i + 3] = w(i); } const t = new DataTexture(d, WIDE, tall, RGBAFormat, FloatType); t.needsUpdate = true; return t; };
    const [uP, uN] = [table(p, () => 1), table(n, (i) => (aMap.getX(i) < 0 ? 0 : 1))], to = new WebGLRenderTarget(WIDE, tall, { count: 2, type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false });
    C.uP.value = uP; C.uN.value = uN; C.uWalls.value = walls?.textures[0] ?? null; C.uWalls2.value = walls?.textures[1] ?? null; C.uRect.value.set(...rect);
    yield* draw(quad, to, Math.ceil(tall / 12)); uP.dispose(); uN.dispose();
    // And now what it all looks like.
    const { tall: high, flat } = m.geometry.userData, skin = new WebGLRenderTarget(SHEET, high, { count: 3, minFilter: LinearMipmapNearestFilter, magFilter: LinearFilter, generateMipmaps: false, depthBuffer: false });
    [W.uStraight.value, W.uBlink.value] = light.get(m).textures; [W.uLight.value, W.uWay.value] = to.textures; empty(skin);
    yield* draw(new Mesh(flat, wear), skin, 6, () => { for (const t of skin.textures) t.generateMipmaps = true; });
    const U = m.material.uniforms; [U.uLight.value, U.uWay.value] = to.textures; [U.uA.value, U.uB.value, U.uC.value] = skin.textures; m.light.to = to; m.light.skin = skin; U.uBlank.value.set(8 / SHEET, 8 / high);
    flat.dispose(); delete m.geometry.userData.flat; if (m !== hull) { light.get(m).dispose(); delete m.light.sharp; }
  }
  quad.geometry.dispose();
}

/* ---------- and how it is seen ---------- */
/** Shared by everything in the ship. */
export const shine = {
  uExposure: rel.uExposure, uPost: rel.uPost, uSpec: rel.uSpec, uColor: rel.uColor, uBeam: rel.uBeam,
  uKey: { value: new Vector4(0, 0, 1, 1000) }, uKeyC: { value: new Vector3() }, uSoft: { value: 1 }, // what falls in: from where, how sharp its mirror image is, how bright, and how blurred its shadows are (cells, 1 m from the window)
  uBlades: { value: 0 }, // 1 for the sun, which the glass holds back
  uSky: { value: new Vector3() }, // what comes in from all over the window
  uThrust: { value: 0 }, uHelm: { value: new Vector3() }, // how far the stick leans forward and to the right, and the lever forward (rad)
  uE: { value: 1 }, // when the eye opens up for a dark sky or closes for a bright one, the lamps follow halfway, so that one can always read the dashboard
  uFlick: { value: new Vector3() }, uPulse: { value: 1 }, uTime: { value: 0 }, // the lamp over the hatch, and the small ones that swell
  uShade: { value: null }, uKeyM: { value: new Matrix4() },
};
/** How much of a light gets here through the window, from the picture of what is in its way. */
export const SHADE = /* glsl */ `
uniform highp sampler2DShadow uShade; uniform float uSoft, uBlades;
/** Where what falls in on p came through the glass (x, y), and how far from there that is, in m. */
vec3 through(vec3 p, vec3 key) { float t = (-1.0 - p.z) / min(key.z, -0.04); return vec3(p.xy + key.xy * t, t); }
/** The glass turns black where the sun burns on it, but for two seams, and those are dirty. The further in, the more blurred. */
float blades(vec3 h) {
  if (uBlades < 0.5) return 1.0; if (h.z < 0.0) return 0.0;
  vec2 d = abs(vec2(dot(h.xy, vec2(0.940, 0.341)) - 0.16, dot(h.xy, vec2(0.985, 0.171)) + 0.47)), w = vec2(0.046, 0.016); float s = 0.003 + 0.009 * h.z, y = h.y;
  vec2 k = 1.0 - smoothstep(w - min(vec2(s), w), w + s, d); return (k.x + 0.55 * k.y * min(w.y / s, 1.0)) * (0.62 + 0.38 * sin(y * 9.0 + 1.0) * sin(y * 23.0)) * exp(-0.35 * h.z);
}
float lets(vec3 p, float far) { if (max(abs(p.x - 0.5), abs(p.y - 0.5)) > 0.49) return 0.0; vec2 w = vec2(1.0, 0.4) * uSoft * clamp(far, 0.4, 2.0) / 1024.0; return 0.25 * (textureLod(uShade, p + vec3(w, 0.0), 0.0) + textureLod(uShade, p - vec3(w, 0.0), 0.0) + textureLod(uShade, p + vec3(w.y, -w.x, 0.0), 0.0) + textureLod(uShade, p + vec3(-w.y, w.x, 0.0), 0.0)); }`;
export const look = () => new ShaderMaterial({
  uniforms: { ...shine, uLight: { value: null }, uWay: { value: null }, uA: { value: null }, uB: { value: null }, uC: { value: null }, uBlank: { value: new Vector2() } },
  // What has a chart finds all in its maps; for a small thing the corners say it, and the maps add nothing.
  vertexShader: /* glsl */ `
uniform highp sampler2D uLight, uWay; uniform mat4 uKeyM; uniform vec2 uBlank; uniform float uThrust, uPulse; uniform vec3 uFlick, uHelm; uniform vec4 uKey; attribute vec2 aMap; attribute vec4 aCol; varying vec2 vM; varying vec3 vV, vS, vH; varying vec4 vL, vC, vN, vD;
${SHADE}
/** The stick and the lever lean around their feet, as in helm.js. Their boot gives on the way, and their plates stay. */
vec3 leans(vec3 p) {
  vec3 o = p - vec3(sign(p.x) * ${f4(HELM.x)}, ${f4(HELM.y)}, ${f4(HELM.z)}); if (abs(o.x) > 0.06 || abs(o.z) > 0.11 || o.y < 0.0030 || o.y > 0.17) return p;
  vec3 a = uHelm; if (p.x > 0.0) a *= smoothstep(0.006, 0.034, o.y); else if (o.y < 0.0115 && o.y > 0.0095) return p;
  if (p.x > 0.0) { float c = cos(a.y), s = sin(a.y); o.xy = vec2(c * o.x + s * o.y, c * o.y - s * o.x); } else a.x = a.z;
  float c = cos(a.x), s = sin(a.x); o.yz = vec2(c * o.y + s * o.z, c * o.z - s * o.y); return p - (p - vec3(sign(p.x) * ${f4(HELM.x)}, ${f4(HELM.y)}, ${f4(HELM.z)})) + o;
}
void main() {
  ivec2 at = ivec2(gl_VertexID % ${WIDE}, gl_VertexID / ${WIDE}); vec4 way = texelFetch(uWay, at, 0); vD = vec4(way.xyz, length(way.xyz)); vM = aMap; vL = vC = vN = vec4(0.0);
  if (aMap.x < 0.0) {
    vM = uBlank; float k = aCol.a;
    if (k > 3.5) { vL.rgb = aCol.rgb * (k > 15.5 ? uFlick.g : k > 11.5 ? uPulse : k > 7.5 ? 0.12 + 1.2 * uThrust : 1.0); vC.rgb = vec3(1.0); vN.z = 1.0; vD = vec4(0.0); } // a lamp
    else { float m = step(1.5, k); vL = texelFetch(uLight, at, 0); vL.rgb += uFlick * way.w; vC = vec4(aCol.rgb, m); vN = vec4(normal, k - 2.0 * m); }
  }
  vV = cameraPosition - position; vS = (uKeyM * vec4(position + normal * 0.008, 1.0)).xyz * 0.5 + 0.5; vH = through(position, uKey.xyz); gl_Position = projectionMatrix * modelViewMatrix * vec4(leans(position), 1.0);
}`,
  fragmentShader: /* glsl */ `${COLOUR}
uniform sampler2D uA, uB, uC; uniform vec4 uKey; uniform vec3 uKeyC, uSky, uFlick; uniform float uE; varying vec2 vM; varying vec3 vV, vS, vH; varying vec4 vL, vC, vN, vD;
${SHADE}
void main() {
  vec4 A = texture(uA, vM), B = texture(uB, vM), C = texture(uC, vM); A *= A; B.rgb *= B.rgb; B.a *= B.a;
  float metal = clamp(2.0 * C.a - 0.5, 0.0, 1.0) + vC.a, K = exp2(clamp(40.0 * abs(C.a - 0.5) - 10.0, 0.0, 10.0) + 10.0 * vN.a);
  vec3 E = (A.rgb * A.rgb + uFlick * (B.a * B.a)) * 2.0 + vL.rgb, c = B.rgb + vC.rgb, n = normalize(C.xyz * 2.0 - 1.0 + vN.xyz), v = normalize(vV); float open = A.a + vL.a;
  float nv = dot(n, v), f = 1.0 - max(nv, 0.0), f2 = f * f; vec3 r = 2.0 * nv * n - v, F = mix(vec3(0.04), c, metal); F += (1.0 - F) * 0.6 * f2 * f2 * f * min(0.02 * K + 0.2, 1.0); c *= 1.0 - metal;
  // The lamps: what falls here, and their blurred mirror image, where most of it comes from.
  vec3 L = E * uE * (c + F * (0.35 + vD.w * (0.25 + 0.30 * K) * exp2(K * (dot(r, vD.xyz) - vD.w))));
  // The stars in the window.
  float s = clamp(0.3 - 2.0 * r.z, 0.0, 1.0) * open;
  L += (c * open + F * s * 2.0) * uSky;
  // And what falls in, unless something is in the way.
  float d = dot(n, uKey.xyz); if (d > 0.0 && uKeyC.g > 1e-4) { float k = min(K, uKey.w); L += uKeyC * (lets(vS, vH.z) * blades(vH) * d) * (c * 1.7 + F * min((0.1 + 0.10 * k) * exp2(k * (dot(r, uKey.xyz) - 1.0)), 20.0)); }
  gl_FragColor = develop(L);
}`,
});
/** An empty model; `make()` gives its shape when it is first needed. */
export function model(make) {
  const m = new Mesh(new BufferGeometry(), look()); m.frustumCulled = false; m.make = make; m.light = {};
  m.onBeforeRender = () => { shine.uE.value = shine.uPost.value > 0.5 ? 1 : Math.max(0.25, Math.min(12, Math.max(shine.uExposure.value, 1e-3) ** -0.6)); };
  return m;
}

/* ---------- what falls in through the window ---------- */
const S = 1024, R = 1.36, CORE = new Vector3(0, 0.05, -0.60); // cells, and m around the window
let shade = null;
/** What stands in the way of the light that falls in, as a picture from there. It is only drawn anew when the light has moved, or `mark` is another. */
export function shadow(renderer, meshes, mark) {
  if (!shade) { const depth = new DepthTexture(S, S); depth.compareFunction = LessEqualCompare; depth.minFilter = depth.magFilter = LinearFilter; shade = { last: new Vector3(), to: new WebGLRenderTarget(S, S, { depthTexture: depth }), by: new ShaderMaterial({ side: 2, colorWrite: false, uniforms: { uKeyM: shine.uKeyM }, vertexShader: 'uniform mat4 uKeyM; void main() { gl_Position = uKeyM * vec4(position, 1.0); }', fragmentShader: 'void main() {}' }), scene: new Scene(), eye: new Camera() }; shine.uShade.value = depth; }
  const { x, y, z } = shine.uKey.value, l = new Vector3(x, y, z); if (shade.mark === mark && shade.last.distanceToSquared(l) < 6e-6) return;
  if (shade.mark !== mark) { shade.mark = mark; shade.scene.clear(); for (const m of meshes) { const o = new Mesh(m.geometry, shade.by); o.frustumCulled = false; shade.scene.add(o); } }
  shade.last.copy(l); const a = new Vector3(0, 1, 0).cross(l); if (a.lengthSq() < 1e-4) a.set(1, 0, 0); a.normalize(); const b = new Vector3().crossVectors(l, a), e = shine.uKeyM.value.elements, set = (k, v, w) => { e[k] = v.x * w; e[4 + k] = v.y * w; e[8 + k] = v.z * w; e[12 + k] = -CORE.dot(v) * w; };
  set(0, a, 1 / R); set(1, b, 1 / R); set(2, l, -1 / 2.6); e[3] = e[7] = e[11] = 0; e[15] = 1;
  const [xr, to, clear] = [renderer.xr.enabled, renderer.getRenderTarget(), renderer.autoClear]; renderer.xr.enabled = false; renderer.autoClear = true; renderer.setRenderTarget(shade.to); renderer.render(shade.scene, shade.eye); renderer.setRenderTarget(to); renderer.xr.enabled = xr; renderer.autoClear = clear;
}
