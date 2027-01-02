// In the ship: how it steers, and the light that falls into its cockpit (cabin.js).
import { Group, Matrix4, Quaternion, Vector3 } from 'three';
import { dashboard, ledge } from './cabin.js';
import { dust, haze } from './haze.js';
import { LEAN } from './helm.js';
import { bake, COLD, shadow, shine } from './lamps.js';
import * as R from './relativity.js';
import { STOPS, SUNWARD } from './stops.js';
import { pod } from './pod.js';
import { SUN, table, TEMP, WIDTH } from './spectrum.js';

const THRUST = 1.25, clamp1 = (x) => Math.max(-1, Math.min(1, x)); // L/s²

export class Fly {
  board = dashboard();
  spin = new Vector3(); // rad/s
  push = new Vector3();
  lean = new Vector3(); leanV = new Vector3(); // the head against the seat
  assist = true;
  course = null; // which thing it flies to by itself
  looked = 9; // s since somebody steered
  cabin = new Group();

  constructor(space) { this.space = space; this.plain = ledge(); this.pod = pod(); this.cabin.add(this.plain, this.pod, dust()); this.pod.add(haze()); this.board.renderOrder = -2; this.pod.renderOrder = -1; } // from the front to the back, so that little is drawn that is then hidden

  /** Makes the cockpit and the light in it, once. `vr`: the one for a headset, all around you; else what one sees of it on a screen. */
  light(renderer, vr) { this.renderer = renderer; const job = this.job(vr); while (!job.next().done); }
  /** The same a little at a time, while the title is on the screen. */
  async dawn(renderer, vr) {
    this.renderer = renderer; const job = this.job(vr);
    for (;;) { await new Promise((ok) => (globalThis.requestIdleCallback ?? setTimeout)(ok, { timeout: 200 })); if (renderer.xr.isPresenting || job.next().done) return; }
  }
  job(vr) { const k = vr ? 'vr' : 'flat', hull = vr ? this.pod : null; const { renderer } = this; return ((this.jobs ??= {})[k] ??= (function* (all) { for (const m of all) { m.geometry = m.make(); yield; } yield* bake(renderer, all, hull); })(vr ? [this.pod, this.board] : [this.plain])); }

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
      const f = _v.set(0, 0, -1).applyQuaternion(space.turn), n = _w.set(...space.inside.n), off = Math.acos(Math.max(-1, Math.min(1, f.dot(n)))) - 1.5;
      if (off > 0) { const axis = f.cross(n); if (axis.lengthSq() < 1e-3) axis.set(1, 0, 0).applyQuaternion(space.turn); space.turn.premultiply(_q.setFromAxisAngle(axis.normalize(), Math.min(off, 0.75 * dt * Math.min(1, space.inside.t) * Math.min(1, 0.15 + off)))).normalize(); }
    }
    spin.multiplyScalar(Math.exp(-dt * (this.assist ? 5.5 : 3.5)));
    this.looked = look.x || look.y ? 0 : this.looked + dt;
    if (space.watch) { space.roam(dt, move, boost); return null; } // only an eye now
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

  /** The stick and the lever go the way the ship does, or lie in your hands: `helm` of helm.js, or null. */
  lever(dt, helm) {
    const u = shine.uHelm.value, { spin, push } = this, k = 1 - Math.exp(-dt * 9), held = helm?.held, at = helm?.at;
    const to = (is, mine, x) => (mine === undefined ? is + (clamp1(x) * LEAN - is) * k : is + (mine * LEAN - is) * (1 - Math.exp(-dt * 40)));
    u.x = to(u.x, held?.right ? at.y : undefined, -spin.x / 1.6); u.y = to(u.y, held?.right ? at.x : undefined, -spin.y / 1.6); u.z = to(u.z, held?.left ? at.left : undefined, -push.z / (THRUST * 1.6));
  }

  /** The light in the cockpit. */
  shine() {
    const { space } = this, u = shine, here = space.here();
    this.cabin.visible = !space.heavy; // a ship would weigh more than you
    if (!this.cabin.visible) return;
    const b = R.mul(space.u, 1 / here.g), sun = R.unit(SUNWARD), vr = this.renderer?.xr.isPresenting, mine = vr ? [this.board, this.pod] : [this.plain], t = still?.matches ? 0 : performance.now() / 1000;
    u.uTime.value = t; u.uPulse.value = 0.55 - 0.45 * Math.cos(t * 1.1); u.uFlick.value.set(...COLD).multiplyScalar(flicker(t)); u.uThrust.value = this.thrust ?? 0;
    _q.copy(space.turn).invert();
    if (space.inside) { u.uKeyC.value.multiplyScalar(0.94); u.uSky.value.sub(STARS).multiplyScalar(0.94).add(STARS); return; }
    const main = here.main, to = R.mul(R.add(main.x, space.x, -1), 1), r = R.len(to);
    const away = Math.acos(Math.max(-1, Math.min(1, R.dot(R.unit(to), sun)))), size = Math.asin(Math.min(1, Math.max(main.r, 2.6 * main.rs) / r));
    const on = Math.min(1, Math.max(0, (away - size) / 0.06 + 0.5)); _sun.set(...sunlight(R.doppler(sun, b) / Math.max(here.alpha, 0.02), u.uColor.value, u.uBeam.value)).multiplyScalar(on);
    const lit = space.dark ? 0 : main.gone ? (main.kind ? 0 : 1.2 * (size / 1.57) ** 2) : 1.05 * (size / 1.57) ** 2 * (0.5 - 0.5 * Math.cos(away)) * (1 - main.dense * 0.6); // of a hole only the disk shines
    _near.set(...[[1, 0.82, 0.58], [0.45, 0.65, 1], [0.8, 0.8, 0.8], [0.3, 0.28, 0.27], [0.2, 0.4, 0.9], [1, 1, 1]][main.kind]).multiplyScalar(lit);
    u.uSky.value.copy(STARS).addScaledVector(_sun, 0.02).addScaledVector(_near, 0.5);
    // One of them casts shadows: the sun, or, once that is so far behind that it cannot shine in, what is near.
    _v.set(...R.unit(R.seen(sun, b))).applyQuaternion(_q); let k = Math.max(-1, Math.min(1, (0.2 - _v.z) / 0.1)); if (on === 0) k = -1;
    if (k > 0) { u.uKeyC.value.copy(_sun).multiplyScalar(k); u.uSoft.value = 1.4; u.uBlades.value = 1; u.uKey.value.set(_v.x, _v.y, _v.z, 1000); }
    else { _v.set(...R.unit(R.seen(to, b))).applyQuaternion(_q); u.uKeyC.value.copy(_near).multiplyScalar(-k); u.uSoft.value = 1 + 2 * Math.min(1, size); u.uBlades.value = 0; u.uKey.value.set(_v.x, _v.y, _v.z, 2 / Math.max(size, 0.05) ** 2); }
    if (mine[0].geometry.index) shadow(this.renderer, mine, vr ? 'vr' : 'flat');
  }
}
/** The sun through a Doppler shift by D, as thermal() in glsl.js has it. */
function sunlight(D, color, beam) {
  const { data } = table(), D3 = D ** 3, at = (x) => { const f = Math.max(0, Math.min(WIDTH - 1, x * (WIDTH - 1))), i = Math.min(WIDTH - 2, Math.floor(f)), o = 4 * (6 * WIDTH + i); return [0, 1, 2].map((k) => Math.max(0, data[o + k] + (data[o + 4 + k] - data[o + k]) * (f - i))); };
  const body = (T) => at((Math.log2(Math.max(T, 256)) - TEMP[0]) / (TEMP[1] - TEMP[0])), a = body(SUN), b = body(SUN * D);
  return a.map((v, i) => (v * D3 * (1 - color) + b[i] * color) * (1 / D3 * (1 - beam) + beam));
}
const still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
/** The lamp over the hatch: it hums along, and two or three times a minute it sinks for a moment and comes back. Every change takes its time, as quick ones are bad for some eyes. */
function flicker(t) {
  const n = Math.floor(t / 24), x = t - 24 * n - 4 - 12 * ((n * 0.618) % 1), ease = (a) => { const k = Math.max(0, Math.min(1, a)); return k * k * (3 - 2 * k); };
  return 0.96 + 0.04 * Math.sin(t * 0.9) - 0.72 * ease(x / 0.8) * (1 - ease((x - 2.2) / 1.2)) - (n % 2 ? 0.45 * ease((x - 4.6) / 0.8) * (1 - ease((x - 5.8) / 1.5)) : 0);
}
const STARS = new Vector3(0.0035, 0.0050, 0.0070), _sun = new Vector3(), _near = new Vector3();
const _q = new Quaternion();
const _v = new Vector3();
const _w = new Vector3();
const _m = new Matrix4();
const _up = new Vector3(0, 1, 0);
