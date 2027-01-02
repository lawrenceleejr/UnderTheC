// On foot. What the legs change is momentum: w = γv. Speed follows, and stays below c by itself.
import { Vector3 } from 'three';
import { rel } from './glsl.js';

export const [STROLL, RUN] = [4.2, 8.0]; // m/s of proper velocity: ground covered per second of one's own
const BODY = 0.34; // m
const MIDDLE = -12, HILLS = [145, 175]; // m: z of the middle, and how far from it the hills begin to hold one back
const UP = new Vector3(0, 1, 0);

/** How fast the head itself goes over the floor, in m/s: as the headset says, or else from where it was. All of the sky moves with it, so
 *  it is calm while the head is at rest, and there within a frame or two when the head moves. */
export class Neck {
  v = new Vector3(); x = new Vector3(); at = null;
  /** `x`: where the head is at `t`, in ms; `said`: what the headset says, if it does. */
  read(x, t, said = null) {
    const dt = this.at === null ? 0 : (t - this.at) / 1000; this.at = t;
    if (!(dt > 0 && dt < 0.2)) this.v.set(0, 0, 0);
    else { if (said) _a.set(said.x, said.y, said.z); else _a.copy(x).sub(this.x).divideScalar(dt); _a.clampLength(0, 2); this.v.lerp(_a, 1 - Math.exp(-dt * (14 + 12000 * this.v.distanceToSquared(_a)))); }
    this.x.copy(x); return this.v;
  }
  /** It has been put somewhere else. */
  forget() { this.at = null; }
}

export class Walk {
  x = new Vector3(0, 0, 34); // feet
  w = new Vector3();
  neck = new Vector3(); // what the head does beside that, in a headset: it is the eye's motion that counts for what one sees
  yaw = 0; pitch = 0; way = null; faced = null; // where one looks; where forward is, if that is somewhere else; and where it was a step ago
  own = 0; // s, by my clock
  stride = 0;
  eye = new Vector3(); // in the head's frame: sway of the head
  roll = 0;
  gamma = 1; beta = new Vector3();
  glide = false; // on the ride one does not bounce
  soft = false; lift = 0; // in a headset; m/s upward
  trail = []; // [t of the town, x, z]

  constructor(town) { this.town = town; }

  start() {
    this.x.set(0, 0, 34.2); this.x.y = this.town.ground(0, 34.2);
    this.w.set(0, 0, 0); this.yaw = this.pitch = this.own = 0; this.faced = null; this.trail = [];
  }

  /** How fast the eye is, from w and the neck: gamma and v/c. */
  feel(c) { const { beta } = this, s = beta.copy(this.w).add(this.neck).length() / c; this.gamma = Math.sqrt(1 + s * s); beta.divideScalar(c * this.gamma); }
  /** dt: seconds of mine. `dir`: where to, in the world, at most 1 long. */
  step(dt, dir, fast, c) {
    const { x, w, town } = this;
    // Who turns while walking goes the new way at once: only how fast one is takes time. In a headset only the stick turns one, and the head is free to look around.
    // A turn by more than half a radian is none, but a look straight up or down.
    const ahead = this.way ?? this.yaw; let turn = this.faced === null ? 0 : ahead - this.faced; this.faced = ahead; turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI;
    if (turn && Math.abs(turn) < 0.6 && dir.lengthSq() && !this.glide) w.applyAxisAngle(UP, turn);
    const want = _a.copy(dir).multiplyScalar(fast ? RUN : STROLL);
    const k = 1 - Math.exp(-dt / (want.lengthSq() > w.lengthSq() ? (fast ? 0.42 : 0.28) : 0.20));
    w.lerp(want, k);
    if (w.lengthSq() < 1e-5 && !dir.lengthSq()) w.set(0, 0, 0);
    // Out in the hills it gets steeper and steeper, until one goes no further out.
    const out = _b.set(x.x, 0, x.z - MIDDLE), r = out.length(), k2 = Math.min(1, Math.max(0, (r - HILLS[0]) / (HILLS[1] - HILLS[0])));
    if (k2 > 0) { out.divideScalar(r); const o = w.dot(out), most = RUN * (1 - k2) ** 2; if (o > most) w.addScaledVector(out, most - o); }
    const n = Math.max(1, Math.ceil((w.length() * dt) / 0.12));
    for (let i = 0; i < n; i++) {
      x.x += (w.x * dt) / n; x.z += (w.z * dt) / n;
      // What is in the way pushes back, and only straight away from it: along it one glides.
      for (let j = 0; j < 3; j++) {
        const gap = BODY - town.room(x.x, x.z);
        if (gap <= 0) break;
        const e = 0.13, away = _b.set(town.room(x.x + e, x.z) - town.room(x.x - e, x.z), 0, town.room(x.x, x.z + e) - town.room(x.x, x.z - e));
        if (away.lengthSq() < 1e-8) break;
        away.normalize();
        x.addScaledVector(away, gap);
        const into = w.dot(away);
        if (into < 0) w.addScaledVector(away, -into);
      }
    }
    const floor = town.ground(x.x, x.z);
    if (this.soft && !this.glide) { // in a headset, where every jolt is felt: as on good springs
      const k = 5, off = floor - x.y; this.lift = (this.lift + k * k * off * dt) / (1 + k * dt) ** 2; x.y += Math.abs(off) > 1 ? off : this.lift * dt;
    } else { this.lift = 0; x.y += (floor - x.y) * (1 - Math.exp(-dt * (this.glide ? 2 : 11))); }
    this.feel(c); this.own += dt;
    town.update(dt * this.gamma, c); // the town's clocks run on while I run

    const speed = w.length(), was = this.stride;
    this.stride += (speed * dt) / (1.35 + 0.16 * speed); // steps
    this.foot = speed > 0.8 && Math.floor(this.stride) !== Math.floor(was);
    const t = this.trail;
    if (!t.length || town.time - t[t.length - 1][0] > 0.04) t.push([town.time, x.x, x.z]);
    while (t.length && town.time - t[0][0] > 6) t.shift();
  }

  /** The head on a body that walks: down on every foot, over to the one that carries it. */
  sway(dt, calm) {
    calm ||= this.glide;
    const k = calm ? 0 : Math.min(1, this.w.length() / STROLL), p = this.stride * Math.PI;
    const side = _a.set(1, 0, 0).applyAxisAngle(UP, this.yaw).dot(this.w) / RUN;
    this.eye.set(0.016 * k * Math.sin(p), -0.026 * k * Math.abs(Math.sin(p)) + 0.013 * k, 0);
    // Breath, when standing.
    this.eye.y += calm ? 0 : 0.0035 * Math.sin(this.own * 1.5);
    const want = calm ? 0 : -0.022 * side + 0.0035 * k * Math.sin(p); // not by how fast one turns: that comes after the turn, and feels late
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
const _b = new Vector3();
