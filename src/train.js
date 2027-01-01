// The railway of the levels: rails, a platform, the train, and what is put on it: lightning at both ends,
// light clocks, a lamp of one color. Every point is drawn where it was, or is, at the moment I find it at.
import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Group, LessDepth, Mesh, PlaneGeometry, SphereGeometry, Vector3, Vector4 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAB, relative, train } from './lab.js';
import { DARK, FLAT, many } from './ladder.js';
import { lit, relight, OWN } from './sunlit.js';

const f = (x) => x.toFixed(4), N = 14; // crests
const uniforms = { uTrain: { value: new Vector4(0, 0, 1, 1) }, uLab: { value: new Vector4(0, 0, 0, 0) }, uStart: { value: 0 }, ...lit() };
const LINE = (sun = 'vec3(0.0, 1.0, 0.0)') => /* glsl */ `
#define SUN_ ${sun}
uniform vec4 uTrain, uLab; // x of its middle, v/c, γ, whether the car is there; when it is at the platform, and whether there are strikes, clocks, a lamp
uniform float uStart;
const vec3 O = vec3(${f(LAB.x)}, ${f(LAB.y)}, ${f(LAB.z)});
${FLAT}
const vec4 GONE = vec4(2.0, 2.0, 2.0, 1.0);
/** Where q of the platform (mv 0) or of the train (1) is at the moment I find it at; and that moment. */
float meet(vec3 q, float mv, out vec3 X) {
  vec3 eye = eyeAt(); X = O + q;
  if (mv < 0.5) return when(X - eye);
  float lo = eyeTime() - 60.0, hi = eyeTime() + 60.0;
  for (int i = 0; i < 30; i++) { float m = 0.5 * (lo + hi); X.x = O.x + uTrain.y * uC * (m - uLab.x) + q.x / uTrain.z; if (m < when(X - eye)) lo = m; else hi = m; }
  return lo;
}
/** An event, put where it happened in my own frame. */
void event(vec3 X, float t) {
  vec3 r = X - eyeAt(); vR = r; vOwn = 1.0;
  float p = dot(r, uBeta);
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * (r + uBeta * (uGamma * uGamma / (uGamma + 1.0) * p - uGamma * uC * (t - eyeTime()))), 1.0);
}`;
/** What stands (iMove 0) or rides (1), as a solid. */
const SOLID_V = (sun) => `${LINE(sun)}
attribute vec4 aCol; attribute float aMove;
varying vec3 vN, vL, vC; varying float vE, vAge0, vAge1, vMove;
void main() {
  vN = normal; vMove = aMove; vL = position; vC = aCol.rgb; vE = aCol.a;
  vec3 X = O + vec3(mix(position.x, uTrain.x + position.x / uTrain.z, aMove), position.yz), Y;
  float t = vE > 0.5 ? meet(position, aMove, Y) - uLab.x : 0.0, h = ${f(LAB.long / 2)} / uTrain.z / uC, b = uTrain.y * aMove;
  vAge0 = t - h / (1.0 - b); vAge1 = t - h / (1.0 + b); // since the light from behind, and from ahead, has come here
#ifdef FLAT
  lay(X, b);
#endif
  placeMoving(X, vec3(b, 0.0, 0.0));
}`;
const SOLID_F = `${OWN}
uniform vec4 uLab;
varying vec3 vN, vL, vC; varying float vE, vAge0, vAge1, vMove;
float lit(float a) { return step(0.0, a) * exp(-1.6 * a); }
void main() {
  bool rides = vMove > 0.5;
  vec3 p = eyeAt() + vR, d = rides ? met(normalize(vR)) : normalize(vR), n = normalize(vN), c = vC; // as for the thing itself
  n = dot(n, d) > 0.0 ? -n : n;
  vec4 g = texture2D(uGrain, (abs(n.y) > 0.5 ? vL.xz : abs(n.z) > 0.5 ? vL.xy : vL.zy) * 0.7);
  c *= 0.75 + 0.5 * g.r;
  if (vE < -0.5) c = mix(c, vec3(0.93, 0.70, 0.30), smoothstep(0.045, 0.035, abs(fract(vL.x + 0.5) - 0.5)) * step(2.9, vL.z)); // a meter each, along the platform
  vec3 e = (rides ? ownAmbient(n) : ambient(n)) + (rides ? uOwnKey * max(dot(n, uOwnSun), 0.0) : KEY * max(dot(n, SUN), 0.0)) * shadow(p + n * 0.04), r = reflect(d, n);
  vec3 L = c * e + (0.03 + 0.4 * pow(1.0 - max(dot(-d, n), 0.0), 5.0)) * mirror(r) * 0.7;
  if (vE > 0.5) L += uLab.y * vec3(7.0, 5.2, 2.6) * (lit(vAge0) + lit(vAge1)); // a head that light has reached
  gl_FragColor = finish(L, vec2(0.7, 0.2) * dot(e, LUM));
}`;
/** The car itself, as in the town. */
const CAR_V = (sun) => `${LINE(sun)}
attribute vec4 aCol;
varying vec3 vN, vC, vL; varying float vE;
void main() {
  vec3 X = O + vec3(uTrain.x + position.x / uTrain.z, position.yz);
  vN = normal; vC = aCol.rgb; vE = aCol.a; vL = position;
#ifdef FLAT
  lay(X, uTrain.y);
#endif
  placeMoving(X, vec3(uTrain.y, 0.0, 0.0));
  if (uTrain.w < 0.5) gl_Position = GONE;
}`;
/** Things of light alone. iWhat: 0 a bolt, 1 light on its way, 2 the way it came, 3 a pulse between mirrors, 4 the way of that. */
const GLOW_V = `${LINE()}
attribute vec4 iWhat; // which; which end, or whose clock; direction
varying vec4 vG;
float tri(float x) { return abs(mod(x + 1.0, 2.0) - 1.0); }
float bounce(float t, float mv) { return 0.95 + ${f(LAB.h)} * tri(uC * (t - uStart) / mix(1.0, uTrain.z, mv) / ${f(LAB.h)}); }
vec3 clockAt(float t, float mv) { return O + vec3(mix(${f(LAB.clock)}, uTrain.y * uC * (t - uLab.x), mv), bounce(t, mv), mix(2.4, 0.0, mv)); }
void main() {
  float w = iWhat.x, e = iWhat.y, h = ${f(LAB.long / 2)} / uTrain.z, blind = 1.0 - uSee;
  vec3 eye = eyeAt(), X;
  vG = vec4(uv * 2.0 - 1.0, 0.0, w);
  if (w < 0.5) {
    float s = uv.y, y = 12.0 * s, j = (sin(9.1 * y + e) + 0.6 * sin(23.7 * y + 2.0 * e)) * 0.17 * s;
    X = O + vec3(e * h + j + (uv.x - 0.5) * 0.30, 0.1 + y, 0.0);
    float age = when(X - eye) - uLab.x;
    vG.z = uLab.y * step(0.0, age) * exp(-9.0 * max(age, 0.0)); // one moment, and a glow after it
    place(X);
  } else if (w < 2.5) {
    float lo = uLab.x, hi = uLab.x + 14.0 / uC, dir = -e;
    for (int i = 0; i < 24; i++) { float m = 0.5 * (lo + hi); X = O + vec3(e * h + dir * uC * (m - uLab.x), ${f(LAB.top)}, 0.0); if (m < when(X - eye)) lo = m; else hi = m; }
    float gone = uC * (lo - uLab.x), a = uLab.y * blind * smoothstep(0.05, 0.3, gone) * smoothstep(14.0, 9.0, gone);
    if (w < 1.5) { X = O + vec3(e * h + dir * gone, ${f(LAB.top)}, 0.0); vec3 r = X - eye; vec3 u = normalize(cross(normalize(r), vec3(0.0, 1.0, 0.0))); vG.z = a; place(X + u * vG.x * 0.34 + vec3(0.0, vG.y * 0.34, 0.0)); }
    else { float t = mix(uLab.x, lo, uv.x); vG.z = a * 0.5 * uv.x; event(O + vec3(e * h + dir * uC * (t - uLab.x), ${f(LAB.top)} + vG.y * 0.035, 0.0), t); }
  } else {
    float lo = eyeTime() - 30.0, hi = eyeTime() + 30.0;
    for (int i = 0; i < 30; i++) { float m = 0.5 * (lo + hi); if (m < when(clockAt(m, e) - eye)) lo = m; else hi = m; }
    float slow = smoothstep(60.0, 20.0, uC);
    if (w < 3.5) { X = clockAt(lo, e); vec3 u = normalize(cross(normalize(X - eye), vec3(0.0, 1.0, 0.0))); vG.z = uLab.z * 1.2 * slow; place(X + u * vG.x * 0.22 + vec3(0.0, vG.y * 0.22, 0.0)); }
    else { float t = lo - (1.0 - uv.x) * 9.0 / uC; X = clockAt(t, e); vG.z = uLab.z * blind * 0.55 * uv.x * uv.x * slow; event(X + vec3(0.0, vG.y * 0.028, 0.0), t); }
  }
  if (vG.z < 0.002) gl_Position = GONE;
}`;
const GLOW_F = `
varying vec4 vG;
void main() {
  float a = vG.w < 0.5 ? exp(-7.0 * vG.x * vG.x) + 3.0 * exp(-90.0 * vG.x * vG.x) : vG.w < 1.5 || (vG.w > 2.5 && vG.w < 3.5) ? (0.9 * exp(-5.0 * dot(vG.xy, vG.xy)) + 6.0 * smoothstep(0.42, 0.30, length(vG.xy))) * smoothstep(1.0, 0.8, length(vG.xy)) : 1.0;
  vec3 c = vG.w < 0.5 ? vec3(1.5, 1.7, 2.6) : vec3(1.7, 1.25, 0.62);
  gl_FragColor = vec4(develop(c * a * vG.z * 1.7).rgb, 1.0);
}`;
/** A lamp of sodium on the roof, and the crests of its light as they run over the ground. */
const LAMP_V = `${LINE()}
varying float vA;
void main() { vec3 X = O + vec3(uTrain.x, ${f(LAB.top)}, 0.0) + position * vec3(1.0 / uTrain.z, 1.0, 1.0); placeMoving(X, vec3(uTrain.y, 0.0, 0.0)); if (uLab.w < 0.5) gl_Position = GONE; }`;
const LAMP_F = 'void main() { gl_FragColor = develop(line(589.0, dopplerOf(normalize(vR)) * vOwn) * 26.0); }';
const CREST_V = `${LINE()}
attribute float iK;
varying float vA; varying float vS; varying float vD;
void main() {
  // Sent at whole numbers of crests by the train's own clock; the last one before this moment of mine is the first.
  float T = ${f(LAB.crest)} / uC, own = (eyeTime() - uLab.x) / uTrain.z, last = floor(own / T) + 3.0, t = (last - iK) * T * uTrain.z + uLab.x;
  vec3 E = O + vec3(uTrain.y * uC * (t - uLab.x), -0.02, 0.0), eye = eyeAt(), n = vec3(cos(uv.x * 6.28318531), 0.0, sin(uv.x * 6.28318531));
  float R = (uC * (eyeTime() - t) + dot(E - eye, uBeta)) / (1.0 - dot(n, uBeta)); // so that all of it is at one instant of mine
  vA = uLab.w * (1.0 - uSee) * smoothstep(0.1, 0.8, R) * exp(-R / 7.0); vS = uv.y * 2.0 - 1.0;
  float b = (uTrain.y - uBeta.x) / (1.0 - uTrain.y * uBeta.x), way = (n.x - uBeta.x) / (1.0 - n.x * uBeta.x);
  vD = sqrt(1.0 - b * b) / (1.0 - b * way); // the shift for someone who stands there
  place(E + n * max(R + vS * 0.13, 0.0));
  if (vA < 0.004) gl_Position = GONE;
}`;
const CREST_F = 'varying float vA; varying float vS; varying float vD; void main() { float t = clamp(log(vD) * 3.2, -1.0, 1.0); gl_FragColor = vec4(develop(mix(vec3(1.7, 1.0, 0.22), t > 0.0 ? vec3(0.12, 0.55, 2.6) : vec3(3.0, 0.20, 0.06), abs(t)) * 1.1 * vA * (1.0 - vS * vS) * 1.6).rgb, 1.0); }';

function solids() {
  const parts = [], add = (g, c, move = 0, e = 0) => {
    g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count;
    g.setAttribute('aCol', new BufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => [...c, e][i % 4]), 4)); g.setAttribute('aMove', new BufferAttribute(new Float32Array(n).fill(move), 1)); parts.push(g);
  };
  const [IRON, WOOD, STONE, GOLD, WHITE] = [[0.20, 0.19, 0.18], [0.16, 0.10, 0.055], [0.50, 0.43, 0.33], [0.72, 0.42, 0.08], [0.80, 0.76, 0.68]];
  for (const z of [-0.74, 0.74]) add(new BoxGeometry(84, 0.10, 0.08, 84, 1, 1).translate(0, -0.05, z), IRON);
  for (let i = -52; i <= 52; i++) add(new BoxGeometry(0.22, 0.07, 2.1, 1, 1, 3).translate(i * 0.8, -0.115, 0), WOOD);
  add(new BoxGeometry(LAB.long, 0.42, 1.7, 40, 1, 3).translate(0, 0.02, 2.4), STONE, 0, -1);
  const pawn = (z, from, color, move) => { // someone, in the middle: only the head matters
    add(new CylinderGeometry(0.045, 0.13, LAB.top - 0.2 - from, 14, 6).translate(0, (LAB.top - 0.2 + from) / 2, z), color, move);
    add(new SphereGeometry(0.21, 20, 14).translate(0, LAB.top, z), color, move, 1);
  };
  const people = [parts.length]; pawn(1.8, 0.23, GOLD, 0); pawn(0, 2.88, WHITE, 1);
  people.push(parts.length);
  for (const [x, z, foot, move] of [[LAB.clock, 2.4, 0.23, 0], [0, 0, 0.62, 1]]) { // the mirrors and what holds them
    for (const y of [0.90, 1.0 + LAB.h]) add(new CylinderGeometry(0.42, 0.42, 0.07, 28).translate(x, y, z), WHITE, move);
    for (const s of [-1, 1]) add(new CylinderGeometry(0.022, 0.022, LAB.h + 0.1, 8, 6).translate(x + s * 0.37, 0.95 + LAB.h / 2, z - 0.1), move ? WHITE : GOLD, move);
    add(new CylinderGeometry(0.05, 0.09, 0.9 - foot, 10).translate(x, (0.9 + foot) / 2, z), move ? WHITE : GOLD, move);
  }
  add(new BoxGeometry(LAB.long, 0.16, 1.9, 40, 1, 3).translate(0, 0.54, 0), [0.42, 0.03, 0.02], 1);
  for (const x of [-3.4, -2.4, 2.4, 3.4]) for (const z of [-0.74, 0.74]) add(new CylinderGeometry(0.36, 0.36, 0.1, 22).rotateX(Math.PI / 2).translate(x, 0.36, z), IRON, 1);
  return [parts.slice(0, people[0]), parts.slice(people[0], people[1]), parts.slice(people[1])].map((p) => mergeGeometries(p));
}

export class Train {
  group = new Group();
  way = -20; from = -20; to = 20; // m, its middle from the middle of the platform
  runs = 0; told = [false, false]; ticks = [0, 0]; // of the platform's clock and the train's, since the run began, as I count them
  has = { car: true, strikes: false, clocks: false, lamp: false };
  now = train(1e9); at = 0;

  constructor(make, sun, car, carF, pane) {
    const add = (geometry, v, fr, extra = {}, order = 0) => { const m = new Mesh(geometry, make(v, fr, extra, uniforms)); m.frustumCulled = false; m.renderOrder = order; this.group.add(m); return m; };
    const flat = { defines: { FLAT: 1 }, side: DoubleSide, transparent: true, depthFunc: LessDepth }, light = { side: DoubleSide, transparent: true, depthWrite: false, blending: AdditiveBlending };
    const [track, people, clocks] = solids(), pair = (g) => [add(g, SOLID_V(sun), SOLID_F, { side: DoubleSide }), add(g, SOLID_V(sun), DARK, flat, 2)];
    add(track, SOLID_V(sun), SOLID_F, { side: DoubleSide });
    this.people = pair(people); this.clocks = pair(clocks);
    add(car.body, CAR_V(sun), carF); add(car.panes, CAR_V(sun), carF, pane, 3); add(car.body, CAR_V(sun), DARK, flat, 2);
    const card = new PlaneGeometry(1, 1, 96, 24);
    add(many(card, 'iWhat', [0, -1, 0, 0, 0, 1, 0, 0, 1, -1, 0, 0, 1, 1, 0, 0, 2, -1, 0, 0, 2, 1, 0, 0, 3, 0, 0, 0, 3, 1, 0, 0, 4, 0, 0, 0, 4, 1, 0, 0], 4), GLOW_V, GLOW_F, light, 9);
    add(new SphereGeometry(0.24, 24, 16), LAMP_V, LAMP_F);
    add(many(new PlaneGeometry(1, 1, 128, 2), 'iK', Array.from({ length: N }, (_, i) => i), 1), CREST_V, CREST_F, light, 8);
    this.group.visible = false;
  }
  /** Back to where a run begins. */
  begin() { this.way = this.from; this.told = [false, false]; this.ticks = [0, 0]; }
  /** dt s of the platform later. `me`: my speed over c; `own`: how much later that is for me. */
  update(dt, c, time, me = 0, own = 0) {
    const l = this.now = train(c);
    this.way += l.v * dt;
    this.ticks[0] += (own * c) / LAB.h / relative(0, me).g; this.ticks[1] += (own * c) / LAB.h / relative(l.b, me).g;
    this.turned = this.way > this.to;
    if (this.turned || this.way < this.from) { this.begin(); this.runs++; }
    this.at = time - this.way / l.v;
    const { car, strikes, clocks, lamp, people } = this.has;
    uniforms.uTrain.value.set(this.way, l.b, l.g, car ? 1 : 0); uniforms.uLab.value.set(this.at, +strikes, +clocks, +lamp); uniforms.uStart.value = time - (this.way - this.from) / l.v;
    if (this.group.visible) relight(uniforms, _b.set(l.b, 0, 0));
    for (const m of this.people) m.visible = !!(strikes || people);
    for (const m of this.clocks) m.visible = clocks;
  }
  /** The strikes that one at `eye` learns of now. */
  news(eye, beta, c, time, see) {
    const out = [];
    if (this.has.strikes) [-1, 1].forEach((s, i) => {
      if (this.told[i]) return;
      const r = [LAB.x + (s * this.now.long) / 2 - eye.x, LAB.y + 2 - eye.y, LAB.z - eye.z], far = Math.hypot(...r);
      const t = time + (see ? -far : r[0] * beta.x + r[1] * beta.y + r[2] * beta.z) / c;
      if (t < this.at) return;
      this.told[i] = true;
      if (t < this.at + 0.6) out.push({ far, x: r[0], z: r[2], end: s });
    });
    return out;
  }
}
const _b = new Vector3();
