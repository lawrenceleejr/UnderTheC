// In the ship: how it steers, and the cockpit around you. The cockpit is at rest with you; only
// the light that falls into it has gone through your motion and through gravity.
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Group, Matrix4, Mesh, Quaternion, ShaderMaterial, TubeGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rel, COLOUR } from './glsl.js';
import * as R from './relativity.js';
import { STOPS, SUNWARD } from './stops.js';

const THRUST = 1.25; // L/s²

const METAL = new ShaderMaterial({
  uniforms: { ...rel, uSun: { value: new Vector3() }, uSunD: { value: 1 }, uSunOn: { value: 1 }, uPlanet: { value: new Vector3() }, uGlow: { value: new Vector3() }, uThrust: { value: 0 }, uOut: { value: 0 } },
  vertexShader: 'attribute vec4 aCol; varying vec3 vN, vP; varying vec4 vC; void main() { vN = normal; vP = position; vC = aCol; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `${COLOUR}
uniform vec3 uSun, uPlanet, uGlow; uniform float uSunD, uSunOn, uThrust; varying vec3 vN, vP; varying vec4 vC;
float ggx(float h, float a) { float d = h * h * (a - 1.0) + 1.0; return a / (3.14159 * d * d); }
void main() {
  if (vC.a > 0.5) { gl_FragColor = develop(vC.rgb * (0.5 + 2.2 * uThrust * step(0.85, vC.a))); return; }
  vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
  if (dot(n, v) < 0.0) n = -n;
  float grain = 0.94 + 0.06 * sin(vP.x * 900.0) * sin(vP.x * 311.0);
  vec3 sun = thermal(5800.0, uSunD) * uSunOn;
  float k = max(dot(n, uSun), 0.0), h = max(dot(n, normalize(uSun + v)), 0.0), f = 0.55 + 0.45 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  vec3 c = vC.rgb;
  vec3 L = c * sun * k * 0.55 * grain + c * f * sun * ggx(h, 0.10) * k * 0.55;
  float p = max(0.5 + 0.5 * dot(n, uPlanet), 0.0), q = pow(max(dot(reflect(-v, n), uPlanet), 0.0), 6.0);
  L += c * uGlow * (p * p + 1.6 * q * f);
  L += c * vec3(0.004, 0.005, 0.009) * (1.2 + n.y) + c * vec3(0.030, 0.014, 0.004) * max(-n.y * 0.5 + 0.5, 0.0) * smoothstep(0.3, -0.5, vP.y); // starlight, and the glow of the dials
  gl_FragColor = develop(L);
}`,
});

const paint = (g, c, e = 0) => { if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); g.setAttribute('aCol', new BufferAttribute(Float32Array.from({ length: g.attributes.position.count * 4 }, (_, i) => [...c, e][i % 4]), 4)); return g; };
function surface(nu, nv, f) {
  const [p, idx] = [[], []];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(...f(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const bar = (points, r) => new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), 40, r, 14);

function cockpit() {
  const [FRAME, DARK] = [[0.42, 0.42, 0.43], [0.035, 0.036, 0.040]];
  const squared = (a, n) => [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** n, Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** n];
  const dash = (r) => surface(64, 40, (s, t) => { const u = s * 2 - 1, [a, b] = squared(t * 2 * Math.PI, 0.45); return [1.30 * u, -0.575 + 0.075 * u * u + 0.085 * b * r, -0.98 + 0.50 * u * u + 0.16 * a * r]; });
  const parts = [
    paint(dash(1), DARK),
    paint(bar([[-1.02, -0.55, -0.70], [-0.90, 0.05, -0.86], [-0.60, 0.50, -0.84], [-0.45, 0.80, -0.25], [-0.40, 0.86, 0.5]], 0.019), FRAME),
    paint(bar([[1.02, -0.55, -0.70], [0.90, 0.05, -0.86], [0.60, 0.50, -0.84], [0.45, 0.80, -0.25], [0.40, 0.86, 0.5]], 0.019), FRAME),
    paint(bar([[-0.61, 0.49, -0.84], [-0.32, 0.545, -0.90], [0, 0.565, -0.92], [0.32, 0.545, -0.90], [0.61, 0.49, -0.84]], 0.015), FRAME),
    paint(bar([[-0.92, -0.462, -0.66], [-0.5, -0.468, -0.93], [0, -0.470, -1.02], [0.5, -0.468, -0.93], [0.92, -0.462, -0.66]].map(([x, y, z]) => [x, y - 0.012, z + 0.04]), 0.0022), [0.95, 0.42, 0.10], 0.9),
  ];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) parts.push(paint(bar([[s * (0.18 + i * 0.09), -0.489, -0.93 + 0.03 * i], [s * (0.22 + i * 0.09), -0.489, -0.92 + 0.03 * i]], 0.0022), i === 1 ? [0.10, 0.55, 0.55] : [0.6, 0.45, 0.25], 0.7));
  const m = new Mesh(mergeGeometries(parts), METAL);
  m.frustumCulled = false;
  return m;
}

export class Fly {
  spin = new Vector3(); // rad/s
  push = new Vector3();
  lean = new Vector3(); leanV = new Vector3(); // the head against the seat
  assist = true;
  course = null; // which thing it flies to by itself
  looked = 9; // s since somebody steered
  cabin = new Group();

  constructor(space) { this.space = space; this.cabin.add(cockpit()); }

  /** Where the engines push to get there: straight on, but round what is in the way. In L/s². */
  pilot(dt, face) {
    const { space } = this, s = STOPS[this.course], c = space.speed;
    const to = R.add(s.at, space.x, -1), far = R.len(to), left = far - R.len(s.from);
    if (left < 0.3) { this.course = null; return null; }
    let dir = R.mul(to, 1 / far);
    space.bodies.forEach((b) => {
      const o = R.add(b.x, space.x, -1), t = R.dot(o, dir), p = R.add(o, dir, -t), l = R.len(p);
      if (b.id === s.id || t < 0 || t > far || l > 3.5) return;
      const side = l > 0.01 ? R.mul(p, -1 / l) : [0, 1, 0];
      dir = R.unit(R.add(dir, side, (1.3 * (3.5 - l)) / Math.max(t, 1)));
    });
    if (face && this.looked > 1.2) {
      const q = _q.setFromRotationMatrix(_m.lookAt(_v.set(0, 0, 0), _w.set(...dir), _up));
      space.turn.slerp(q, 1 - Math.exp(-dt * 1.7));
    }
    const w = Math.min(8, 0.2 + left, 1.2 * c); // proper velocity, L/s
    const a = R.add(R.mul(R.add(R.mul(dir, w), space.u, -c), 2.5), space.u, 1.7 * c), l = R.len(a);
    return l > 14 ? R.mul(a, 14 / l) : a;
  }

  /** `look`: rad to turn; `move`: −1..1 along the ship's own axes. `face`: whether it may turn you to where it goes. */
  step(dt, look, move, boost, face = true) {
    const { space, spin } = this;
    spin.y += -look.x * 5.5; spin.x += -look.y * 5.5; spin.z += move.roll * dt * 5;
    const most = 2.4;
    spin.clampLength(0, most);
    const a = spin.length() * dt;
    if (a > 1e-7) space.turn.multiply(_q.setFromAxisAngle(_v.copy(spin).normalize(), a)).normalize();
    // In a hole all light comes from behind. Unless you steer, it swings round, until its edge is in view.
    if (space.inside && face && this.looked >= space.inside.t) {
      const f = _v.set(0, 0, -1).applyQuaternion(space.turn), n = _w.set(...space.inside.n), off = Math.acos(Math.max(-1, Math.min(1, f.dot(n)))) - 1.25;
      if (off > 0) { const axis = f.cross(n); if (axis.lengthSq() < 1e-3) axis.set(1, 0, 0).applyQuaternion(space.turn); space.turn.premultiply(_q.setFromAxisAngle(axis.normalize(), Math.min(off, 0.75 * dt * Math.min(1, space.inside.t) * Math.min(1, 0.15 + off)))).normalize(); }
    }
    spin.multiplyScalar(Math.exp(-dt * (this.assist ? 5.5 : 3.5)));
    this.looked = look.x || look.y ? 0 : this.looked + dt;
    if (Math.hypot(move.x, move.y, move.z) > 0.2) this.course = null; // your hands count more
    const auto = this.course === null ? null : this.pilot(dt, face);
    const force = THRUST * (boost ? 2.2 : 1) * (1 + 0.35 * Math.max(0, space.near - 6)); // more, out where nothing is
    _v.set(move.x * 0.7, move.y * 0.7, move.z).multiplyScalar(force);
    if (auto) _v.set(...auto).applyQuaternion(_q.copy(space.turn).invert());
    this.push.lerp(_v, 1 - Math.exp(-dt * 9));
    const e = space.step(dt, _w.copy(this.push).applyQuaternion(space.turn).toArray(), this.assist || !!auto);
    _v.copy(this.push).clampLength(0, THRUST * 2.2);
    // The head lags behind the ship.
    const want = _w.set(-_v.x * 0.010 + spin.y * 0.010, -_v.y * 0.010 - spin.x * 0.008, -_v.z * 0.020);
    this.leanV.addScaledVector(want.sub(this.lean), dt * 60).multiplyScalar(Math.exp(-dt * 11));
    this.lean.addScaledVector(this.leanV, dt);
    this.thrust = Math.min(1, this.push.length() / (THRUST * 2.2));
    return e;
  }

  /** The light in the cockpit. */
  shine() {
    const { space } = this, u = METAL.uniforms, here = space.here();
    this.cabin.visible = !space.heavy; // a ship would weigh more than you
    if (!this.cabin.visible) return;
    const b = R.mul(space.u, 1 / here.g), sun = R.unit(SUNWARD);
    _q.copy(space.turn).invert();
    u.uSun.value.set(...R.unit(R.seen(sun, b))).applyQuaternion(_q);
    u.uSunD.value = R.doppler(sun, b) / Math.max(here.alpha, 0.02);
    if (space.inside) { u.uSunOn.value *= 0.94; u.uGlow.value.multiplyScalar(0.94); u.uThrust.value = this.thrust ?? 0; return; }
    const main = here.main, to = R.mul(R.add(main.x, space.x, -1), 1), r = R.len(to);
    const away = Math.acos(Math.max(-1, Math.min(1, R.dot(R.unit(to), sun)))), size = Math.asin(Math.min(1, Math.max(main.r, 2.6 * main.rs) / r));
    u.uSunOn.value = Math.min(1, Math.max(0, (away - size) / 0.06 + 0.5));
    u.uPlanet.value.set(...R.unit(R.seen(to, b))).applyQuaternion(_q);
    const lit = main.gone ? 0 : 0.35 * (size / 1.57) ** 2 * (0.5 - 0.5 * Math.cos(away)) * (1 - main.dense * 0.6) * 3;
    u.uGlow.value.set(...[[1, 0.82, 0.58], [0.45, 0.65, 1], [0.8, 0.8, 0.8], [0.3, 0.28, 0.27], [0.2, 0.4, 0.9], [1, 1, 1]][main.kind]).multiplyScalar(lit);
    u.uThrust.value = this.thrust ?? 0;
  }
}
const _q = new Quaternion();
const _v = new Vector3();
const _w = new Vector3();
const _m = new Matrix4();
const _up = new Vector3(0, 1, 0);
