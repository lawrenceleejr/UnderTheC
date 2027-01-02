// The ladder that runs through the barn, and the doors that slam behind it and before it. It goes on
// all the time, out in the country; the mode `barn` only gives you a place to watch it from.
import { AddEquation, BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, LessDepth, Mesh, Vector3, Vector4 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BARN, DOOR, LADDER, slam } from './barn.js';
import { lit, relight, LIT_BY } from './sunlit.js';

const f = (x) => x.toFixed(4), LANE = 18; // m to either side of the barn
const uniforms = { uSlam: { value: new Vector3(1e9, 1, 0) }, uBroke: { value: 0 }, uRun: { value: new Vector4(0, 0, 1, 1) }, ...lit() }; // x of its middle, v/c, γ, how thick (it comes out of nothing)

const LIT = /* glsl */ `
/** The sun, and what of the sky comes in under the roof. */
vec3 sunlit(vec3 p, vec3 n) {
  float in_ = smoothstep(${f(BARN.long / 2 + 0.3)}, ${f(BARN.long / 2 - 0.8)}, abs(p.x - ${f(BARN.x)})) * smoothstep(3.4, 1.5, abs(p.z - ${f(BARN.z)}));
  return ambient(n) * (1.0 - 0.45 * in_) + KEY * max(dot(n, SUN), 0.0) * shadow(p + n * 0.04);
}`;
/** Laid flat on the ground, away from the sun: the shadow that a moving thing throws. The light that is missing there passed the
 *  thing when it was still farther back, so the shadow trails. late_: m that light goes from there to the ground; b: v/c along x. */
export const FLAT = /* glsl */ `
#ifdef FLAT
float late_(float y) { return (y - ${f(BARN.y + 0.015)}) / SUN_.y; }
void lay(inout vec3 X, float b) { float l = late_(X.y); X -= (SUN_ + vec3(b, 0.0, 0.0)) * l; }
#endif`;
export const DARK = /* glsl */ 'varying vec3 vN, vL; void main() { vec3 p = eyeAt() + vR; gl_FragColor = vec4(0.0, 0.0, 0.0, 0.66 * floorSun(p)); }';

const LADDER_V = (sun) => `
#define SUN_ ${sun}
uniform vec4 uRun;
varying vec3 vN, vL;
${FLAT}
void main() {
  vL = position;
  vec3 X = vec3(${f(BARN.x)} + uRun.x + position.x / uRun.z, ${f(BARN.y + 1.35)} + position.y * uRun.w, ${f(BARN.z)} + position.z * uRun.w);
  vN = normal;
#ifdef FLAT
  lay(X, uRun.y);
#endif
  placeMoving(X, vec3(uRun.y, 0.0, 0.0));
}`;
const LADDER_F = `${LIT_BY}
varying vec3 vN, vL;
${LIT}
void main() {
  vec3 p = eyeAt() + vR, d = met(normalize(vR)), n = normalize(vN); // as for the ladder itself
  vec4 g = texture2D(uGrain, vec2(vL.x * 0.16, (vL.y + vL.z) * 2.3 + 0.3)), w = texture2D(uGrain, vec2(vL.x * 0.9, (vL.y - vL.z) * 7.0));
  vec3 c = mix(vec3(0.03, 0.34, 0.33), vec3(0.05, 0.50, 0.47), g.r) * (0.72 + 0.5 * w.b); // the color of its band in the diagram
  float rail = step(0.21, abs(vL.y));
  c = mix(c, vec3(0.93, 0.90, 0.82), rail * smoothstep(0.060, 0.050, abs(fract(vL.x + 0.5) - 0.5))); // a mark at every meter of its own
  vec3 e = sunlit(p, n), r = reflect(d, n);
  vec3 L = c * e + (0.03 + 0.4 * pow(1.0 - max(dot(-d, n), 0.0), 5.0)) * (mirror(r) * 0.6 + KEY * 3.0 * pow(max(dot(r, SUN), 0.0), 40.0) * shadow(p + n * 0.04));
  gl_FragColor = finish(L, vec2(0.7, 0.2) * dot(e, LUM));
}`;

/** Every point of a door is where it was, or is, at its own moment: its light has its own way to go. */
const DOORS_V = (sun) => `
#define SUN_ ${sun}
${DOOR}
uniform float uBroke;
#ifdef BITS
attribute vec4 aBit; // the middle of a splinter, and its number
#endif
attribute vec2 iDoor; // which end, which leaf
varying vec3 vN, vL;
${FLAT}
vec3 leaf(float a, vec3 q) {
  vec3 X = vec3(${f(BARN.x)} + iDoor.x * (${f(BARN.long / 2 + 0.10)} + q.x * sin(a) + q.z * cos(a)), ${f(BARN.y)} + q.y, ${f(BARN.z)} + iDoor.y * (${f(BARN.door)} - q.x * cos(a) + q.z * sin(a)));
#ifdef FLAT
  lay(X, 0.0);
#endif
  return X;
}
void main() {
  vec3 eye = eyeAt(), X = vec3(${f(BARN.x)} + iDoor.x * ${f(BARN.long / 2)}, ${f(BARN.y)} + position.y, ${f(BARN.z)});
  float t = when(X - eye), ago = 0.0;
#ifdef FLAT
  ago = late_(X.y) / uC; // the door that the light of this shadow passed
#endif
  for (int i = 0; i < 3; i++) { X = leaf(doorAt(t - ago), position); t = when(X - eye); }
  t -= ago;
#ifdef BITS
  // Knocked out by the ladder: each splinter flies, turns, falls, and lies there.
  float age = t - uSlam.x, s = fract(aBit.w * 0.618 + 0.3 * iDoor.y + 0.17 * iDoor.x), k = fract(aBit.w * 7.31 + 0.41 * iDoor.x), up = 1.0 + 3.2 * k;
  float land = (up + sqrt(up * up + 19.62 * aBit.y)) / 9.81, T = clamp(age, 0.0, land), w = (5.0 + 9.0 * s) * T;
  vec3 q = position - aBit.xyz, ax = normalize(vec3(s - 0.5, 0.35, k - 0.5));
  q = q * cos(w) + cross(ax, q) * sin(w) + ax * dot(ax, q) * (1.0 - cos(w));
  X = leaf(0.0, aBit.xyz) + vec3((2.5 + 4.5 * k) * T, max(up * T - 4.905 * T * T, 0.05 - aBit.y), iDoor.y * (0.4 + 2.6 * s) * T) + vec3(q.z, q.y, q.x);
  vN = normalize(cross(ax, vec3(sin(w), cos(w), 0.3))); vL = position; vOwn = 1.0;
#ifdef FLAT
  lay(X, 0.0);
#endif
  put(X - eye);
  if (uBroke < 0.5 || age < 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  return;
#endif
  float a = doorAt(t), h = 0.003;
  X = leaf(a, position);
  vec3 b = (leaf(doorAt(t + h), position) - leaf(doorAt(t - h), position)) / (2.0 * h * uC), r = X - eye;
  b *= min(1.0, 0.97 / max(length(b), 1e-5));
  vN = normalize(vec3(iDoor.x * (normal.x * sin(a) + normal.z * cos(a)), normal.y, iDoor.y * (normal.z * sin(a) - normal.x * cos(a))));
  vL = position;
  vOwn = sqrt(1.0 - dot(b, b)) / (1.0 + dot(r, b) / length(r));
  put(r);
  if (uBroke > 0.5 && t > uSlam.x) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const DOORS_F = `
varying vec3 vN, vL;
${LIT}
void main() {
  vec3 p = eyeAt() + vR, d = normalize(vR), n = normalize(vN);
  n = dot(n, d) > 0.0 ? -n : n;
  vec4 g = texture2D(uGrain, vec2(vL.x * 2.2, vL.y * 0.15)), w = texture2D(uGrain, vec2(vL.x * 7.0, vL.y * 0.8));
  vec3 c = vec3(0.37, 0.040, 0.028) * (0.70 + 0.5 * g.r) * (0.75 + 0.45 * w.b);
  c *= 1.0 - 0.6 * smoothstep(0.44, 0.48, abs(fract(vL.x / 0.143) - 0.5));
  const vec2 S = vec2(${f(BARN.door)}, ${f(BARN.tall)});
  vec2 m = min(vL.xy, S - vL.xy);
  float half_ = abs(vL.y - S.y * 0.5), y = fract(vL.y / (S.y * 0.5)), cross_ = abs((vL.y < S.y * 0.5 ? 1.0 - y : y) - vL.x / S.x) * 0.70;
  float trim = max(max(step(m.x, 0.085), step(m.y, 0.10)), max(step(half_, 0.055), step(cross_, 0.062)));
  c = mix(c, vec3(0.70, 0.67, 0.61) * (0.72 + 0.45 * w.b), trim);
  vec3 e = sunlit(p, n);
  gl_FragColor = finish(c * e, vec2(0.7, 0.2) * dot(e, LUM));
}`;

/** Dust, knocked out of the frame by each door. */
const DUST_V = `
${DOOR}
attribute vec4 iPuff; // which end, z, height, seed
varying vec3 vQ;
varying float vA;
void main() {
  float s = fract(iPuff.w * 7.31), k = fract(iPuff.w * 17.7);
  vec3 X = vec3(${f(BARN.x)} + iPuff.x * ${f(BARN.long / 2 + 0.15)}, ${f(BARN.y)} + iPuff.z, ${f(BARN.z)} + iPuff.y);
  float age = when(X - eyeAt()) - uSlam.x, on = step(0.0, age) * uSlam.z, go = 1.0 - exp(-3.2 * max(age, 0.0));
  X += vec3(iPuff.x * (0.35 + 1.1 * s), 0.10 + 0.35 * k, iPuff.y * 0.6 + 0.5 * (k - 0.5)) * go;
  float size = on * (0.10 + (0.35 + 0.45 * k) * go);
  vec3 r = X - eyeAt(), d = normalize(r), u = normalize(cross(d, vec3(0.0, 1.0, 0.0)));
  vA = on * exp(-2.1 * max(age, 0.0)) * smoothstep(0.0, 0.03, age);
  vQ = vec3(position.xy, iPuff.w * 9.0 + 0.2 * age);
  place(X + size * (u * position.x + cross(u, d) * position.y));
}`;
const DUST_F = `
varying vec3 vQ;
varying float vA;
void main() {
  float r = length(vQ.xy);
  float n = texture2D(uGrain, vQ.xy * 0.16 + vQ.z).r;
  float a = vA * smoothstep(1.0, 0.25, r) * smoothstep(0.25, 0.75, n + 0.25 * (1.0 - r)) * 0.75;
  if (a < 0.004) discard;
  vec3 p = eyeAt() + vR, e = ambient(vec3(0.0, 1.0, 0.0)) + 0.55 * KEY * shadow(p);
  gl_FragColor = vec4(finish(vec3(0.62, 0.50, 0.36) * e, vec2(0.6, 0.2) * dot(e, LUM)).rgb, a);
}`;

function ladderShape() {
  const parts = [], add = (g, x, y) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.translate(x, y, 0); parts.push(g); }, { long: L } = LADDER;
  for (const y of [-0.27, 0.27]) add(new BoxGeometry(L, 0.10, 0.055, 84, 1, 1), 0, y);
  for (let x = -L / 2 + 0.175; x < L / 2; x += 0.35) add(new CylinderGeometry(0.024, 0.024, 0.46, 10, 1), x, 0);
  return mergeGeometries(parts);
}
/** A leaf in splinters: planks, each broken in three. */
function splinters() {
  const parts = [], n = 6, w = BARN.door / n;
  for (let i = 0; i < n; i++) for (let j = 0, y = 0; j < 3; j++) {
    const h = j === 2 ? BARN.tall - y : BARN.tall * (0.24 + 0.16 * Math.abs(Math.sin(i * 5.1 + j * 2.7))), c = [(i + 0.5) * w, y + h / 2, 0];
    const g = new BoxGeometry(w * 0.94, h * 0.98, 0.045).toNonIndexed().translate(...c), m = g.attributes.position.count; g.deleteAttribute('uv');
    g.setAttribute('aBit', new BufferAttribute(Float32Array.from({ length: m * 4 }, (_, k) => [...c, i * 3 + j][k % 4]), 4)); parts.push(g); y += h;
  }
  return mergeGeometries(parts);
}
export const many = (base, name, list, size) => {
  const g = new InstancedBufferGeometry();
  g.index = base.index;
  for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
  g.setAttribute(name, new InstancedBufferAttribute(new Float32Array(list), size));
  g.instanceCount = list.length / size;
  return g;
};

export class Show {
  group = new Group();
  way = -LANE; from = -LANE; to = LANE; // m, its middle from the middle of the barn
  whole = false; // it does not fade at the ends of its way
  runs = 0;
  force = false; // slam even if the ladder is in the way: then the doors break
  told = [false, false]; // which slams have come to you: at the way in, at the way out
  now = slam(1e9);

  /** `make`: the maker of materials of the town. `sun`: as it is written in a shader. */
  constructor(make, sun) {
    const add = (geometry, v, fr, extra = {}, order = 0) => { const m = new Mesh(geometry, make(v, fr, extra, uniforms)); m.frustumCulled = false; m.renderOrder = order; this.group.add(m); };
    const flat = { defines: { FLAT: 1 }, transparent: true, depthFunc: LessDepth }; // of a box laid flat, the faces that look up cover its shadow just once
    const rungs = ladderShape(), leaf = new BoxGeometry(BARN.door - 0.012, BARN.tall - 0.03, 0.05, 5, 8, 1).translate(BARN.door / 2, BARN.tall / 2, 0);
    const leaves = many(leaf, 'iDoor', [-1, -1, -1, 1, 1, -1, 1, 1], 2);
    add(rungs, LADDER_V(sun), LADDER_F); add(leaves, DOORS_V(sun), DOORS_F, { side: DoubleSide });
    const bits = many(splinters(), 'iDoor', [-1, -1, -1, 1, 1, -1, 1, 1], 2);
    add(bits, DOORS_V(sun), DOORS_F, { defines: { BITS: 1 }, side: DoubleSide }); add(bits, DOORS_V(sun), DARK, { ...flat, defines: { FLAT: 1, BITS: 1 } }, 2);
    add(rungs, LADDER_V(sun), DARK, flat, 2); add(leaves, DOORS_V(sun), DARK, flat, 2);
    const card = new BufferGeometry(), puffs = [];
    card.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); card.setIndex([0, 1, 2, 0, 2, 3]);
    for (const s of [-1, 1]) for (let i = 0; i < 26; i++) { const k = i / 26, e = i % 3; puffs.push(s, e ? (e === 1 ? -1 : 1) * BARN.door * (0.95 + 0.1 * Math.sin(i * 7)) : 0, e ? 0.1 + BARN.tall * k : 0.08 + 1.6 * k, (i * 0.618 + (s + 1) * 0.21) % 1); }
    add(many(card, 'iPuff', puffs, 4), DUST_V, DUST_F, { transparent: true, depthWrite: false, blendEquation: AddEquation }, 9);
  }

  /** dt s of the barn later. */
  update(dt, c, time) {
    const l = this.now = slam(c);
    this.way += l.v * dt;
    this.turned = this.way > this.to;
    if (this.turned || this.way < this.from) { this.way = this.from; this.told = [false, false]; this.runs++; }
    this.at = time - this.way / l.v; // when it is in the middle, and the doors slam
    const u = uniforms.uSlam.value, end = Math.min(this.way - this.from, this.to - this.way);
    u.set(this.at, l.swing, l.fits || this.force ? 1 : 0); uniforms.uBroke.value = this.broke = this.force && !l.fits ? 1 : 0;
    if (this.group.visible) relight(uniforms, _b.set(l.b, 0, 0));
    uniforms.uRun.value.set(this.way, l.b, l.g, this.whole ? 1 : Math.min(1, Math.max(0.001, end / 2)));
  }

  /** The slams that one at `eye` learns of now: by light if `see`, or else as they happen in one's own frame. */
  news(eye, beta, c, time, see) {
    const out = [];
    [-1, 1].forEach((s, i) => {
      if (this.told[i]) return;
      const r = [BARN.x + (s * BARN.long) / 2 - eye.x, BARN.y + 1.2 - eye.y, BARN.z - eye.z], far = Math.hypot(...r);
      const t = time + (see ? -far : r[0] * beta.x + r[1] * beta.y + r[2] * beta.z) / c;
      if (t < this.at) return;
      this.told[i] = true;
      if ((this.now.fits || this.force) && t < this.at + 0.6) out.push({ broke: !!this.broke, end: s, far, x: r[0], z: r[2] });
    });
    return out;
  }
}
const _b = new Vector3();
