// The hull of the ship, the lamps in it, and where their light goes. That is worked out once, before the first flight:
// what comes straight from a lamp, with its shadows, for each cm of the larger pieces (a map); what comes back from the
// walls and the things, how open a place is to the window, and from where most of the light comes, at each corner of the model.
import { BufferAttribute, Camera, Color, DataTexture, FloatType, GLSL3, HalfFloatType, LinearFilter, Mesh, NearestFilter, PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderTarget } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ---------- the hull ---------- */
export const MID = [0, -0.13, 0.15], HALF = [1.22, 1.05, 1.40]; // m: |x/a|⁴ + |y/b|⁴ + |z/c|⁴ = 1, around the eyes
export const FRONT = -0.42, SILL = -0.50; // it is open before the one, and above the other
export const v3 = (v) => `vec3(${v.map((x) => x.toFixed(4)).join(', ')})`, f4 = (x) => x.toFixed(4);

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

/* ---------- what stands in it ---------- */
const [CLOTH, PALE, DARK, STEEL, ORANGE] = [[0.060, 0.125, 0.160], [0.40, 0.405, 0.40], [0.070, 0.073, 0.080], [0.30, 0.31, 0.325], [0.78, 0.25, 0.030]];
export const [METAL, SOFT, LAMP, WALL] = [0, 1, 2, 3]; // what it is made of
export const COLORS = { CLOTH, PALE, DARK, STEEL, ORANGE };
// The light of each lamp: a few at work, most of them off. Warm where hands are, cool behind and above.
const TUNGSTEN = [1.0, 0.60, 0.27], AMBER = [1.0, 0.36, 0.07], ICE = [0.30, 0.62, 1.0], DAY = [0.62, 0.84, 1.0], GLASS = [0.28, 0.70, 0.80], TEAL = [0.05, 0.80, 0.70];
const many = (c, k) => c.map((x) => x * k);
/** Rounded boxes: middle, half of each side, radius, in m; `two`: on both sides. They are drawn, and they cast the shadows. */
const along = (f) => [0.34, 0.70, 1.06].map(f);
export const BOXES = [
  { at: [0.83, -0.98, 0.70], b: [0.20, 0.19, 0.53], r: 0.025, c: DARK, two: 1 }, // benches
  ...along((z) => ({ at: [0.815, -0.745, z], b: [0.235, 0.05, 0.174], r: 0.042, c: CLOTH, of: SOFT, two: 1, row: 1 })),
  ...along((z) => ({ at: [1.15, -0.44, z], b: [0.06, 0.21, 0.168], r: 0.048, c: CLOTH, of: SOFT, two: 1, row: 1 })),
  ...along((z) => ({ at: [1.05, 0.50, z], b: [0.15, 0.13, 0.172], r: 0.030, c: PALE, two: 1, row: 1 })), // lockers
  ...along((z) => ({ at: [0.896, 0.43, z], b: [0.006, 0.010, 0.050], r: 0.005, c: ORANGE, two: 1, small: 1 })),
  { at: [0, -0.80, 0.10], b: [0.25, 0.055, 0.25], r: 0.05, c: CLOTH, of: SOFT }, { at: [0, -0.52, 0.37], b: [0.22, 0.27, 0.05], r: 0.046, c: CLOTH, of: SOFT }, // your seat
  { at: [0.30, -0.575, 0.13], b: [0.034, 0.019, 0.17], r: 0.017, c: DARK, two: 1 }, { at: [0.30, -0.71, 0.22], b: [0.016, 0.13, 0.030], r: 0.012, c: STEEL, two: 1 }, { at: [0, -1.01, 0.12], b: [0.11, 0.17, 0.13], r: 0.03, c: DARK },
  { at: [0, 0.905, 0.62], b: [0.17, 0.035, 0.52], r: 0.028, c: PALE }, // a duct
  ...[0.30, 0.38, 0.46, 0.54].map((z) => ({ at: [0, 0.870, z + 0.52], b: [0.115, 0.006, 0.022], r: 0.005, c: DARK, small: 1 })),
  { at: [0.44, 0.885, 0.63], b: [0.042, 0.022, 0.49], r: 0.014, c: STEEL, two: 1, small: 1 }, { at: [0.44, 0.866, 0.63], b: [0.016, 0.012, 0.465], r: 0.010, c: many(ICE, 0.5), of: LAMP, two: 1, small: 1 }, // at night they are turned down to blue
  { at: [0.627, -0.812, 0.70], b: [0.005, 0.005, 0.50], r: 0.004, c: many(AMBER, 2.6), of: LAMP, two: 1, small: 1 }, // a line of light under the cushions
  ...[[-1, 0.70, 1], [1, 1.06, 1], [1, 0.34, 0], [-1, 0.34, 0], [-1, 1.06, 0], [1, 0.70, 0]].map(([s, z, on]) => ({ at: [s * 0.985, 0.366, z], b: [0.020, 0.006, 0.120], r: 0.005, c: on ? many(TUNGSTEN, 7) : [0.05, 0.05, 0.05], of: on ? LAMP : METAL, small: 1 })), // for reading, under the lockers
  { at: [1.172, 0.16, -0.318], b: [0.006, 0.300, 0.006], r: 0.005, c: many(ICE, 2.6), of: LAMP, two: 1, small: 1 }, // beside the window
  { at: [0, 0.765, 1.30], b: [0.17, 0.020, 0.035], r: 0.012, c: DARK, small: 1 }, { at: [0, 0.742, 1.30], b: [0.14, 0.006, 0.014], r: 0.005, c: many(DAY, 5), of: LAMP, small: 1 }, // over the hatch
];

/** The lamps as points: where, how wide (m), where they shine, how narrow (the cosine where a beam ends; −1: all round), and how bright. */
function points() {
  const all = [], unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const spot = (at, to, edge, c, r = 0.016) => all.push({ at, r, to: unit(to.map((x, i) => x - at[i])), edge, c });
  const line = (a, b, to, n, c, r = 0.03) => { for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; all.push({ at: a.map((x, k) => x + (b[k] - x) * f), r, to: unit(to), edge: -1, c: many(c, 1 / n) }); } };
  spot([-0.150, 0.645, -0.560], [-0.46, -0.48, -0.74], 0.945, many(TUNGSTEN, 2.5)); spot([0.150, 0.645, -0.560], [0.33, -0.50, -0.80], 0.955, many(TUNGSTEN, 1.5)); // over the dashboard
  for (const s of [-1, 1]) {
    line([s * 0.44, 0.845, 0.17], [s * 0.44, 0.845, 1.09], [0, -1, 0], 4, many(ICE, 0.055), 0.09);
    line([s * 0.600, -0.845, 0.20], [s * 0.600, -0.845, 1.20], [-s, -0.5, 0], 6, many(AMBER, 0.075), 0.04);
    line([s * 1.145, -0.12, -0.318], [s * 1.145, 0.44, -0.318], [-s, 0, -0.1], 4, many(ICE, 0.16), 0.03);
    line([s * 0.30, -0.283, -0.90], [s * 0.95, -0.283, -0.58], [-0.3 * s, -0.5, 0.8], 2, many(TUNGSTEN, 0.020), 0.05); // the strip under the hood, for what is far from it
  }
  line([-0.985, 0.352, 0.58], [-0.985, 0.352, 0.82], [0.25, -1, 0], 3, many(TUNGSTEN, 0.34)); line([0.985, 0.352, 0.94], [0.985, 0.352, 1.18], [-0.25, -1, 0], 3, many(TUNGSTEN, 0.28));
  line([-0.13, 0.728, 1.30], [0.13, 0.728, 1.30], [0, -1, 0.12], 3, many(DAY, 0.62)); spot([0, 0.615, 1.33], [0, 0.2, 1.1], -1, many(TEAL, 0.016));
  for (const x of [-1, 0, 1]) for (const k of [-0.11, 0.11]) spot([0.542 * x + k * (x ? 0.88 : 1), -0.383, -0.935 + 0.135 * Math.abs(x) + k * x * 0.48], [0.18 * x, 0.1, 0.4], -1, many(GLASS, 0.022), 0.06); // and the screens
  return all;
}

/* ---------- its light, worked out once ---------- */
const solid = BOXES.filter((o) => !o.small && o.of !== LAMP && !(o.row && o.at[2] !== 0.70)), LAMPS = points();
const SOLIDS = /* glsl */ `
${POD}
float room(vec3 p) { vec3 q = (p - ${v3(MID)}) / ${v3(HALF)}, g = 4.0 * q * q * q / ${v3(HALF)}; float l = max(length(g), 0.8); return -pod(p) / l; } // m to the wall, about
float block(vec3 q, vec3 b, float r) { q = abs(q) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
float things(vec3 p) {
  float d = 9.0; vec3 a = vec3(abs(p.x), p.yz), row = vec3(a.xy, p.z - 0.36 * clamp(floor((p.z - 0.52) / 0.36), -1.0, 1.0));
${solid.map(({ at, b, r, two, row }) => `  d = min(d, block(${row ? 'row' : two ? 'a' : 'p'} - ${v3(at)}, ${v3(b)}, ${f4(r)}));`).join('\n')}
  vec3 o = p - vec3(0.0, 0.735, -0.47); d = min(d, block(vec3(o.x, 0.5570 * o.y + 0.8305 * o.z, -0.8305 * o.y + 0.5570 * o.z + 0.008), vec3(0.203, 0.103, 0.018), 0.01)); // overhead
  vec3 s = a - vec3(0.30, -0.55, -0.005); s -= vec3(0.0, 0.99, -0.12) * clamp(dot(s, vec3(0.0, 0.99, -0.12)), 0.0, 0.11); d = min(d, length(s) - 0.014); // what the hands hold
  // The dashboard: hood, face, rest for the hands, and front, each a little smaller than it is.
  vec2 q = vec2(min(p.z + 0.945, (a.x - 0.542) * -0.4794 + (p.z + 0.803) * 0.8776), p.y + 0.383);
  float hood = length(max(abs(q - vec2(-0.14, 0.113)) - vec2(0.155, 0.006), 0.0)) - 0.006, rest = length(max(abs(q - vec2(0.085, -0.140)) - vec2(0.046, 0.012), 0.0)) - 0.018;
  return min(d, min(min(hood, rest), min(max(q.x * 0.936 + q.y * 0.352 + 0.014, abs(q.y) - 0.108), max(q.x + 0.014 - 0.07 * (q.y + 0.4), q.y + 0.13))));
}`;
const DIRECT = /* glsl */ `
uniform vec4 uAt[${LAMPS.length}], uTo[${LAMPS.length}]; uniform vec3 uTint[${LAMPS.length}];
/** How much of a lamp r m wide and s m away along d gets to p. */
float free(vec3 p, vec3 d, float s, float r) { float t = 0.010, k = 1.0; for (int i = 0; i < 20 && t < s - 0.05; i++) { float h = things(p + d * t); if (h < 0.0015) return 0.0; k = min(k, h * s / (r * t)); t += clamp(h, 0.010, 0.30); } return k * k * (3.0 - 2.0 * k); }
/** What the lamps give, and in w how much comes from where. */
vec3 direct(vec3 p, vec3 n, out vec4 way) {
  vec3 L = vec3(0.0); way = vec4(0.0);
  for (int i = 0; i < ${LAMPS.length}; i++) {
    vec3 to = uAt[i].xyz - p; float d = length(to); to /= d; float c = -dot(to, uTo[i].xyz), e = max(dot(n, to), 0.0) * (uTo[i].w < 0.0 ? max(c, 0.0) * 0.9 + 0.1 * step(0.0, c) : smoothstep(uTo[i].w, mix(uTo[i].w, 1.0, 0.65), c)) / (d * d + 0.006);
    float l = e * dot(uTint[i], vec3(0.33)); if (l < 4e-4) continue;
    float f = free(p, to, d, uAt[i].w); L += uTint[i] * e * f; way += vec4(to * l * f, l * f);
  }
  return L;
}`;
/** For the map. Its w: how much hides in a corner, from a few looks along the normal. */
const SHARP = /* glsl */ `
precision highp float; in vec3 vP, vN; out vec4 o;
${SOLIDS}
${DIRECT}
void main() {
  vec3 n = normalize(vN), p = vP + n * 0.006; vec4 w; o = vec4(0.0, 0.0, 0.0, 1.0);
  if (things(p) < -0.02 || (p.z < ${f4(FRONT - 0.04)} && p.y > -0.2)) return; // nobody sees it
  float a = 0.0; for (int i = 1; i < 6; i++) { float h = 0.014 * float(i * i) * 0.5; a += max(h - min(things(p + n * h), room(p + n * h)), 0.0) / h * (i < 3 ? 0.20 : 0.16); }
  o = vec4(direct(p, n, w), clamp(1.0 - 0.95 * a, 0.0, 1.0));
}`;
const CORNERS = /* glsl */ `
precision highp float; uniform highp sampler2D uP, uN, uWalls; uniform vec4 uRect; layout(location = 0) out vec4 o; layout(location = 1) out vec4 o2;
${SOLIDS}
${DIRECT}
/** The light on the wall at q, from the map of the hull. */
vec3 walls(vec3 q) { vec3 d = normalize(q - ${v3(MID)}); return uRect.z > 0.0 ? textureLod(uWalls, uRect.xy + uRect.zw * vec2(fract(atan(d.y, d.x) / 6.2831853), acos(clamp(d.z, -1.0, 1.0)) / 3.14159265), 0.0).rgb : vec3(0.015, 0.025, 0.04); }
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy); vec4 N = texelFetch(uN, at, 0); vec3 n = normalize(N.xyz), p = texelFetch(uP, at, 0).xyz + n * 0.008;
  vec4 way; vec3 L = direct(p, n, way), a = normalize(abs(n.y) < 0.9 ? cross(n, vec3(0.0, 1.0, 0.0)) : cross(n, vec3(1.0, 0.0, 0.0))), b = cross(n, a), I = vec3(0.0); float open = 0.0;
  const int RAYS = 64;
  for (int i = 0; i < RAYS; i++) { // what comes from the walls and from the things, and how much one sees of outside
    float u = (float(i) + 0.5) / float(RAYS), f = float(i) * 2.399963; vec3 d = normalize((a * cos(f) + b * sin(f)) * sqrt(u) + n * sqrt(1.0 - u));
    float t = 0.02, h = 1.0; bool thing = false, out_ = opening(p, d) > 0.0;
    for (int k = 0; k < 24; k++) { vec3 q = p + d * t; float w = out_ ? 9.0 : room(q), o = things(q); h = min(w, o); thing = o < w; if (h < 0.006 || t > 3.0) break; t += clamp(h * 0.95, 0.012, 0.5); }
    if (out_ && !(thing && h < 0.01)) { open += 1.0; continue; }
    vec3 q = p + d * t; bool floor_ = q.y < -0.95; I += walls(q) * (thing ? vec3(0.09, 0.10, 0.11) : floor_ ? vec3(0.07) : vec3(0.42, 0.42, 0.41));
  }
  I *= 1.5 / float(RAYS); // and once more, as the walls are light
  float one = way.w > 0.0 ? length(way.xyz) / way.w : 0.0; bool mapped = N.w > 0.5;
  o = vec4(mapped ? I : I + L, open / float(RAYS)); o2 = vec4(way.w > 0.0 ? normalize(way.xyz) : n, one * (mapped ? 1.0 : dot(L, vec3(0.33)) / max(dot(L + I, vec3(0.33)), 1e-6)));
}`;

/** Says that a piece is a grid of so many columns, whose light is to be kept in a map of w × h cells. `at(i)`: 0 … 1 across and along; without it the grid is even. */
export function chart(g, cols, w, h, at = null) {
  const n = g.attributes.position.count, rows = n / cols;
  g.userData.chart = { w: Math.max(3, Math.round(w)), h: Math.max(3, Math.round(h)), at: at ?? ((i) => [(i % cols) / (cols - 1), Math.floor(i / cols) / (rows - 1)]) };
  return g;
}
const SHEET = 1024;
/** One model of many pieces, their charts side by side on one sheet. */
export function assemble(parts) {
  let [x, y, high] = [4, 0, 4];
  for (const c of parts.map((g) => g.userData.chart).filter(Boolean).sort((a, b) => b.h - a.h)) { if (x + c.w > SHEET) { x = 0; y += high; high = 0; } c.x = x; c.y = y; x += c.w; high = Math.max(high, c.h); }
  const tall = y + high;
  for (const g of parts) {
    const n = g.attributes.position.count, c = g.userData.chart, map = new Float32Array(2 * n), spot = new Float32Array(2 * n).fill(-1);
    for (let i = 0; i < n; i++) if (c) { const [u, v] = c.at(i); map.set([(c.x + 0.5 + u * (c.w - 1)) / SHEET, (c.y + 0.5 + v * (c.h - 1)) / tall], 2 * i); spot.set([(c.x + u * c.w) / SHEET, (c.y + v * c.h) / tall], 2 * i); } else map.set([2 / SHEET, 2 / tall], 2 * i);
    g.setAttribute('aMap', new BufferAttribute(map, 2)); g.setAttribute('aSpot', new BufferAttribute(spot, 2)); if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
  }
  const first = parts[0].userData.chart, g = mergeGeometries(parts); g.userData = { tall, first: first && [(first.x + 0.5) / SHEET, (first.y + 0.5) / tall, (first.w - 1) / SHEET, (first.h - 1) / tall] };
  return g;
}

const WIDE = 256;
const lamps = { uAt: { value: LAMPS.map((l) => new Vector4(...l.at, l.r)) }, uTo: { value: LAMPS.map((l) => new Vector4(...l.to, l.edge)) }, uTint: { value: LAMPS.map((l) => new Vector3(...l.c)) } };
/** Works out the light on each of these models. `hull`: the one whose walls send light back to all. */
export function bake(renderer, meshes, hull) {
  const was = [renderer.getRenderTarget(), renderer.xr.enabled, renderer.getClearColor(new Color()), renderer.getClearAlpha(), renderer.autoClear], eye = new Camera(), gl = renderer.getContext(); renderer.xr.enabled = false;
  const draw = (mesh, to, bands) => { renderer.setRenderTarget(to); const scene = new Scene().add(mesh); mesh.frustumCulled = false; to.scissorTest = true; renderer.autoClear = false; // in bands: a telephone stops what takes the chip too long at once
    for (let i = 0; i < bands; i++) { const a = Math.floor((to.height * i) / bands); to.scissor.set(0, a, to.width, Math.floor((to.height * (i + 1)) / bands) - a); renderer.setRenderTarget(to); renderer.render(scene, eye); gl.flush(); } to.scissorTest = false; };
  const sharp = new ShaderMaterial({ glslVersion: GLSL3, uniforms: lamps, side: 2, vertexShader: 'in vec2 aSpot; out vec3 vP, vN; void main() { vP = position; vN = normal; gl_Position = vec4(aSpot * 2.0 - 1.0, 0.0, 1.0); }', fragmentShader: SHARP, depthTest: false, depthWrite: false });
  for (const m of meshes) {
    const { tall } = m.geometry.userData, to = new WebGLRenderTarget(SHEET, tall, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
    renderer.setClearColor(0x000000, 2); renderer.setRenderTarget(to); renderer.clear(); // the first cells stay black, with a 2: pieces without a chart look there
    draw(new Mesh(m.geometry, sharp), to, tall > 64 ? 6 : 1); m.material.uniforms.uMap.value = to.texture; m.material.uniforms.uMap.to = to; m.geometry.deleteAttribute('aSpot');
  }
  const walls = hull?.material.uniforms.uMap.value, rect = walls ? new Vector4(...hull.geometry.userData.first) : new Vector4();
  for (const m of meshes) {
    const { position: p, normal: n, aMap } = m.geometry.attributes, tall = Math.ceil(p.count / WIDE);
    const table = (a, w) => { const d = new Float32Array(4 * WIDE * tall); for (let i = 0; i < a.count; i++) { d[4 * i] = a.getX(i); d[4 * i + 1] = a.getY(i); d[4 * i + 2] = a.getZ(i); d[4 * i + 3] = w(i); } const t = new DataTexture(d, WIDE, tall, RGBAFormat, FloatType); t.needsUpdate = true; return t; };
    const [uP, uN] = [table(p, () => 1), table(n, (i) => (aMap.getX(i) * SHEET > 2.01 || aMap.getY(i) * m.geometry.userData.tall > 2.01 ? 1 : 0))], to = new WebGLRenderTarget(WIDE, tall, { count: 2, type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false });
    const quad = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ glslVersion: GLSL3, uniforms: { ...lamps, uP: { value: uP }, uN: { value: uN }, uWalls: { value: walls }, uRect: { value: rect } }, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: CORNERS, depthTest: false, depthWrite: false }));
    draw(quad, to, Math.ceil(tall / 60)); [m.material.uniforms.uLight.value, m.material.uniforms.uWay.value] = to.textures; m.material.uniforms.uLight.to = to;
    uP.dispose(); uN.dispose(); quad.geometry.dispose(); quad.material.dispose();
  }
  sharp.dispose(); renderer.setRenderTarget(was[0]); renderer.xr.enabled = was[1]; renderer.setClearColor(was[2], was[3]); renderer.autoClear = was[4];
}

/* ---------- and how it is seen ---------- */
/** For a vertex shader. vE: when the eye opens up for a dark sky or closes for a bright one, the lamps follow halfway, so that one can always read the dashboard. */
export const LIT = /* glsl */ `
uniform highp sampler2D uLight, uWay; attribute vec2 aMap; varying vec4 vL, vD; varying vec2 vM; flat varying float vE;
void lit() { ivec2 at = ivec2(gl_VertexID % ${WIDE}, gl_VertexID / ${WIDE}); vL = texelFetch(uLight, at, 0); vD = texelFetch(uWay, at, 0); vD.xyz *= vD.w; vM = aMap; vE = uPost > 0.5 ? 1.0 : clamp(pow(max(uExposure, 1e-3), -0.6), 0.25, 12.0); }`;
export const SHINE = /* glsl */ `
uniform sampler2D uMap; varying vec4 vL, vD; varying vec2 vM; flat varying float vE;
float ggx(float h, float a) { a *= a; float d = h * h * (a - 1.0) + 1.0; return a / (3.14159 * d * d); }
float pow5(float x) { float y = x * x; return y * y * x; }
/** What the lamps give a surface of this color that leans as n, out of n0: as it was worked out, and turned toward most of the light or away from it. \`m\`: what the map says here. */
vec3 lamplit(vec4 m, vec3 c, vec3 F, vec3 n, vec3 n0, vec3 v, float rough, float nook) {
  float k = clamp(length(vD.xyz), 0.0, 1.0); vec3 d = vD.xyz / max(k, 1e-4), straight = m.rgb + (m.a > 1.5 ? vL.rgb * k : vec3(0.0)), round_ = m.a > 1.5 ? vL.rgb * (1.0 - k) : vL.rgb * m.a;
  float was = max(dot(n0, d), 0.10), now = max(dot(n, d), 0.0), a = rough + 0.22 * (1.0 - k), turn = mix(1.0, min(now / was, 3.0), k);
  return ((c * turn + F * min(0.8 * ggx(max(dot(n, normalize(d + v)), 0.0), a * a) * now / was, 30.0)) * straight * (0.4 + 0.6 * nook) + (c + F * 1.3) * round_ * nook) * vE;
}`;
