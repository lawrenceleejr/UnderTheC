// Two ships and a thread, out in the country: see bell.js. Each point is drawn where it was, or is, at the
// moment I find it at. A ship and a loose thread keep their length for those aboard; the thread that is
// tied to both does what they do, until it tears.
import { AdditiveBlending, BoxGeometry, BufferAttribute, ConeGeometry, CylinderGeometry, DoubleSide, Group, LatheGeometry, LessDepth, Matrix4, Mesh, Vector2, Vector4 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BELL, FRONT, REAR, along, last, pace, radius, tear } from './bell.js';
import { DARK, FLAT, many } from './ladder.js';

const f = (x) => x.toFixed(4), uniforms = { uBell: { value: new Vector4(0, 1, 1e9, 0) } }; // when they start; c²/a; ct at which the thread tears; 1 if the loose thread is there
const LINE = (sun) => /* glsl */ `
#define SUN_ ${sun}
uniform vec4 uBell;
${FLAT}
/** Where a point is along the way, ct after the start; k: 0 it does as its ship does, 1 it keeps its length. */
float along(float ct, float from, float q, float k) {
  float u = max(ct, 0.0), R = uBell.y + q;
  return from + q + mix(u * u / (sqrt(uBell.y * uBell.y + u * u) + uBell.y), u * u / (sqrt(R * R + u * u) + R), k);
}
/** Puts a point: from which ship, how far from it, and how far to the side. Gives ct there. */
float fly(float from, float q, vec2 side, float k) {
  vec3 eye = eyeAt(), X = vec3(0.0, ${f(BELL.y)} + side.x, ${f(BELL.z)} + side.y);
  float now = (eyeTime() - uBell.x) * uC, lo = now - 160.0, hi = now + 160.0, ago = 0.0;
#ifdef FLAT
  ago = late_(X.y); // m: a shadow shows where the ship was when its light passed
#endif
  for (int i = 0; i < 26; i++) {
    float m = 0.5 * (lo + hi);
    X.x = ${f(BELL.x)} + along(m - ago, from, q, k);
#ifdef FLAT
    vec3 Y = X; lay(Y, 0.0);
#else
    vec3 Y = X;
#endif
    if (m < (when(Y - eye) - uBell.x) * uC) lo = m; else hi = m;
  }
  float h = 0.02 * uBell.y, b = clamp((along(lo + h, from, q, k) - along(lo - h, from, q, k)) / (2.0 * h), 0.0, 0.999);
  X.x = ${f(BELL.x)} + along(lo - ago, from, q, k);
#ifdef FLAT
  lay(X, 0.0);
#endif
  vec3 r = X - eye;
  vOwn = sqrt(1.0 - b * b) / (1.0 + r.x * b / length(r));
  put(r);
  return lo;
}`;

const SHIP_V = (sun) => `${LINE(sun)}
attribute vec4 aCol; // above 1: a window
attribute float iFrom;
varying vec3 vN, vL, vC;
varying float vE;
void main() { vN = normal; vL = position; vC = aCol.rgb; vE = aCol.a; fly(iFrom, position.x, position.yz, 1.0); }`;
const SHIP_F = `
varying vec3 vN, vL, vC;
varying float vE;
void main() {
  vec3 p = eyeAt() + vR, d = normalize(vR), n = normalize(vN), c = vC;
  n = dot(n, d) > 0.0 ? -n : n;
  float r = length(vL.yz), hull = step(0.02, r) * (1.0 - vE);
  c = mix(c, vec3(0.80, 0.74, 0.62), hull * smoothstep(0.012, 0.004, abs(abs(vL.x - 0.1) - 0.34) - 0.055)); // two bands
  vec3 e = ambient(n) + KEY * max(dot(n, SUN), 0.0) * shadow(p + n * 0.03), q = reflect(d, n);
  float F = 0.05 + 0.75 * pow(1.0 - max(dot(-d, n), 0.0), 5.0);
  vec3 L = c * e + F * (mirror(q) + KEY * 9.0 * pow(max(dot(q, SUN), 0.0), 140.0) * shadow(p + n * 0.03));
  gl_FragColor = finish(L, vec2(0.7, 0.2) * dot(e, LUM));
}`;
/** The flame, from the start on. */
const FLAME_V = (sun) => `${LINE(sun)}
attribute float iFrom;
varying vec3 vQ;
varying float vOn;
void main() {
  float s = -position.x, t = eyeTime();
  float long_ = 0.85 + 0.12 * sin(71.0 * t + iFrom) + 0.08 * sin(113.0 * t);
  float ct = fly(iFrom, -0.98 - s * long_, position.yz * (1.0 + 0.10 * sin(30.0 * s - 60.0 * t)), 1.0);
  vQ = vec3(s, position.yz); vOn = smoothstep(0.0, 0.3, ct);
}`;
const FLAME_F = `
varying vec3 vQ;
varying float vOn;
void main() {
  float s = clamp(vQ.x, 0.0, 1.0);
  vec3 c = mix(vec3(0.55, 0.75, 1.6), vec3(2.4, 0.9, 0.22), smoothstep(0.0, 0.55, s)) * pow(1.0 - s, 1.6) * vOn * 2.2;
  if (vOn < 0.01) discard;
  gl_FragColor = vec4(finish(c, vec2(0.5 * c.r, 0.1)).rgb, 1.0);
}`;
const THREAD_V = (sun) => `${LINE(sun)}
attribute vec4 iThread; // which ship, from q to q, and 0 or 1: held at both ends until it tears, or 2: loose
varying vec3 vN;
varying float vPull;
void main() {
  float u = position.x, q = mix(iThread.y, iThread.z, u), loose = step(1.5, iThread.w), free_ = iThread.w > 0.5 ? 1.0 - u : u;
  float t = eyeTime(), after = ((t - uBell.x) * uC - uBell.z) / uC, off = (1.0 - loose) * smoothstep(0.0, 0.35, after), T = max(after, 0.0);
  float pull = (1.0 - loose) * (1.0 - off) * (sqrt(1.0 + pow(max((t - uBell.x) * uC, 0.0) / uBell.y, 2.0)) - 1.0) / ${f(BELL.tears - 1)};
  vPull = clamp(pull, 0.0, 1.0); vN = vec3(0.0, normal.yz);
  float r = 0.026 * (1.0 - 0.45 * vPull);
  vec2 side = position.yz * r;
  // Torn, the ends spring back, swing, and hang down.
  side.x += off * free_ * (0.30 * exp(-1.4 * T) * sin(5.0 * q - 13.0 * T) - 0.45 * free_ * (1.0 - exp(-1.6 * T)));
  side.y += off * free_ * 0.22 * exp(-1.4 * T) * cos(4.0 * q - 11.0 * T);
  side.x -= loose * 0.62;
  fly(iThread.x, q, side, max(loose, off));
  if (loose > uBell.w + 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const THREAD_F = `
varying vec3 vN;
varying float vPull;
void main() {
  vec3 p = eyeAt() + vR, n = normalize(vN);
  vec3 c = mix(vec3(0.05, 0.60, 0.56), vec3(1.0, 0.95, 0.85), vPull * vPull), e = ambient(n) + 0.35 + KEY * max(dot(n, SUN), 0.0) * shadow(p);
  gl_FragColor = finish(c * e * (1.0 + 1.6 * vPull * vPull), vec2(0.4, 0.2) * dot(e, LUM));
}`;

function hull() {
  const parts = [], add = (g, c, e = 0) => {
    g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv');
    g.setAttribute('aCol', new BufferAttribute(Float32Array.from({ length: g.attributes.position.count * 4 }, (_, i) => [...c, e][i % 4]), 4)); parts.push(g);
  };
  const [PAINT, STEEL, GLASS] = [[0.80, 0.40, 0.055], [0.30, 0.29, 0.28], [0.012, 0.014, 0.016]], lie = (g) => g.rotateZ(-Math.PI / 2); // its axis along x, the nose ahead
  const body = Array.from({ length: 37 }, (_, i) => { const s = i / 36, x = -0.86 + 1.92 * s; return new Vector2(i === 36 ? 0 : 0.27 * Math.min(1, (0.62 + 1.5 * s) * 1.0) * Math.sqrt(Math.max(0, 1 - Math.max(0, (s - 0.34) / 0.66) ** 2.2)), x); });
  add(lie(new LatheGeometry([new Vector2(0, -0.86), ...body], 40)), PAINT);
  add(lie(new LatheGeometry([[0.09, -0.84], [0.12, -0.90], [0.17, -1.0], [0.15, -1.0], [0.08, -0.88]].map((p) => new Vector2(...p)), 28)), STEEL);
  for (let i = 0; i < 3; i++) add(new BoxGeometry(0.42, 0.34, 0.03, 5, 4, 1).applyMatrix4(new Matrix4().set(1, -0.55, 0, -0.68, 0, 1, 0, 0.30, 0, 0, 1, 0, 0, 0, 0, 1)).rotateX(Math.PI / 3 + (i * 2 * Math.PI) / 3), PAINT);
  for (const s of [-1, 1]) for (const x of [0.18, 0.42]) add(new CylinderGeometry(0.065, 0.065, 0.03, 20).rotateX(Math.PI / 2).translate(x, 0.06, s * (x > 0.3 ? 0.232 : 0.258)), GLASS, 1);
  add(new BoxGeometry(0.05, 0.46, 0.03, 1, 3, 1).translate(0, -0.42, 0), STEEL); // from which the loose thread hangs
  return mergeGeometries(parts);
}
const tube = () => { const g = new CylinderGeometry(1, 1, 1, 6, 120, true).rotateZ(-Math.PI / 2).translate(0.5, 0, 0); g.deleteAttribute('uv'); return g; };

export class Rockets {
  group = new Group();
  run = false; loose = false;
  rear = -1; // ct of the rear ship, for those who fly along
  told = false;

  constructor(make, sun) {
    const add = (geometry, v, fr, extra = {}, order = 0) => { const m = new Mesh(geometry, make(v, fr, extra, uniforms)); m.frustumCulled = false; m.renderOrder = order; this.group.add(m); };
    const flat = { defines: { FLAT: 1 }, side: DoubleSide, transparent: true, depthFunc: LessDepth };
    const ships = many(hull(), 'iFrom', [REAR, FRONT], 1), L = BELL.apart, threads = many(tube(), 'iThread', [REAR, 0, L / 2, 0, FRONT, -L / 2, 0, 1, REAR, 0, L, 2], 4);
    const cone = new ConeGeometry(0.13, 1, 18, 14, true).rotateZ(Math.PI / 2).translate(-0.5, 0, 0);
    add(ships, SHIP_V(sun), SHIP_F, { side: DoubleSide }); add(threads, THREAD_V(sun), THREAD_F);
    add(ships, SHIP_V(sun), DARK, flat, 2);
    add(many(cone, 'iFrom', [REAR, FRONT], 1), FLAME_V(sun), FLAME_F, { side: DoubleSide, transparent: true, depthWrite: false, blending: AdditiveBlending }, 8);
    this.group.visible = false;
  }
  /** Back to the start, `lead` s before the signal. */
  reset(time, c, lead = 0.9) { this.at = time + lead; this.rear = -lead * c; this.told = false; this.runs = (this.runs ?? 0) + 1; }
  /** Before each picture. */
  set(c) { uniforms.uBell.value.set(this.at, radius(c), Math.min(1e9, tear(c)), this.loose ? 1 : 0); }
  /** b and γ of the rear ship, and where it is. */
  aboard(c) { return { ...pace(this.rear, c), x: along(this.rear, REAR, 0, c) }; }
  /** Whether one at `eye` learns of the tear now. */
  news(eye, beta, c, time, see) {
    const ct = tear(c);
    if (this.told || !this.run || ct > last(c)) return null;
    const x = BELL.x + along(ct, REAR, BELL.apart / 2, c), r = [x - eye.x, BELL.y - eye.y, BELL.z - eye.z], far = Math.hypot(...r);
    if (time + (see ? -far : r[0] * beta.x + r[1] * beta.y + r[2] * beta.z) / c < this.at + ct / c) return null;
    this.told = true;
    return { far, x: r[0], z: r[2] };
  }
}
