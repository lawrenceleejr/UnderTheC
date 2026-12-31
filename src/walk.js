// On foot. What the legs change is momentum: w = γv. Speed follows, and stays below c by itself.
import { Vector3 } from 'three';
import { rel } from './glsl.js';

export const [STROLL, RUN] = [4.2, 8.0]; // m/s of proper velocity: ground covered per second of one's own
const BODY = 0.34; // m
const UP = new Vector3(0, 1, 0);

export class Walk {
  x = new Vector3(0, 0, 34); // feet
  w = new Vector3();
  yaw = 0; pitch = 0;
  own = 0; // s, by my clock
  stride = 0;
  eye = new Vector3(); // in the head's frame: sway of the head
  roll = 0;
  gamma = 1; beta = new Vector3();
  trail = []; // [t of the town, x, z]

  constructor(town) { this.town = town; }

  start() {
    this.x.set(0, 0, 34.2); this.x.y = this.town.ground(0, 34.2);
    this.w.set(0, 0, 0); this.yaw = this.pitch = this.own = 0; this.trail = [];
  }

  /** dt: seconds of mine. `dir`: where to, in the world, at most 1 long. */
  step(dt, dir, fast, c) {
    const { x, w, town } = this;
    const want = _a.copy(dir).multiplyScalar(fast ? RUN : STROLL);
    const k = 1 - Math.exp(-dt / (want.lengthSq() > w.lengthSq() ? (fast ? 0.42 : 0.28) : 0.20));
    w.lerp(want, k);
    if (w.lengthSq() < 1e-5 && !dir.lengthSq()) w.set(0, 0, 0);
    // Along each axis alone, so that one slides along walls.
    const n = Math.max(1, Math.ceil((w.length() * dt) / 0.2));
    for (let i = 0; i < n; i++) {
      for (const a of ['x', 'z']) {
        const d = (w[a] * dt) / n, to = x[a] + d;
        const [px, pz] = a === 'x' ? [to + Math.sign(d) * BODY, x.z] : [x.x, to + Math.sign(d) * BODY];
        if (d && town.blocked(px, pz) && !town.blocked(x.x, x.z)) w[a] *= 0.2; else x[a] = to;
      }
    }
    const floor = town.ground(x.x, x.z);
    x.y += (floor - x.y) * (1 - Math.exp(-dt * 11));
    const s = w.length() / c;
    this.gamma = Math.sqrt(1 + s * s);
    this.beta.copy(w).divideScalar(c * this.gamma);
    this.own += dt;
    town.update(dt * this.gamma, c); // the town's clocks run on while I run

    const speed = w.length(), was = this.stride;
    this.stride += (speed * dt) / (1.35 + 0.16 * speed); // steps
    this.foot = speed > 0.8 && Math.floor(this.stride) !== Math.floor(was);
    const t = this.trail;
    if (!t.length || town.time - t[t.length - 1][0] > 0.04) t.push([town.time, x.x, x.z]);
    while (t.length && town.time - t[0][0] > 6) t.shift();
  }

  /** The head on a body that walks: down on every foot, over to the one that carries it. */
  sway(dt, turning, calm) {
    const k = calm ? 0 : Math.min(1, this.w.length() / STROLL), p = this.stride * Math.PI;
    const side = _a.set(1, 0, 0).applyAxisAngle(UP, this.yaw).dot(this.w) / RUN;
    this.eye.set(0.016 * k * Math.sin(p), -0.026 * k * Math.abs(Math.sin(p)) + 0.013 * k, 0);
    // Breath, when standing.
    this.eye.y += calm ? 0 : 0.0035 * Math.sin(this.own * 1.5);
    const want = calm ? 0 : -0.022 * side - 0.010 * Math.max(-1, Math.min(1, turning * 0.35)) + 0.0035 * k * Math.sin(p);
    this.roll += (want - this.roll) * (1 - Math.exp(-dt * 7));
  }

  /** Tell every material where I am, and how I move. */
  tell(head, c) {
    rel.uHead.value.copy(head);
    rel.uNow.value = this.town.time;
    rel.uC.value = c;
    rel.uBeta.value.copy(this.beta);
    rel.uGamma.value = this.gamma;
  }
}
const _a = new Vector3();
