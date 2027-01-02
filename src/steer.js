// Who flies on the ride. The thing it is about stays where it is in the window, while the ship glides closer or around it, and
// every start and stop is soft. The ship only has its engines and its brakes, as when somebody plays.
import { Quaternion, Vector3 } from 'three';
import * as R from './relativity.js';

const _one = new Quaternion(), _q = new Quaternion(), _v = new Vector3(), _d = new Vector3();
const soft = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * k * (10 + k * (6 * k - 15)));
const FAST = 0.3; // of light: more would turn the sky too much, as light comes from ahead
const RINGS = 2.3; // of Saturn, as wide as they are

/** From one value to another in some time. */
export class Glide {
  constructor(v, to = v, over = 1) { this.from = this.now = v; this.to = to; this.t = 0; this.over = over; }
  go(to, over) { this.from = this.now; this.to = to; this.t = 0; this.over = over; }
  step(dt) { this.t = Math.min(this.over, this.t + dt); return (this.now = this.from + (this.to - this.from) * soft(this.t / this.over)); }
}

export class Steer {
  /** `room`: rad that one sees to the side, and up or down. `lift`: how far above the middle the thing belongs, as there are words under it. */
  constructor(space, room, lift = 0) {
    if (lift) space.turn.multiply(_q.setFromAxisAngle(_v.set(1, 0, 0), -lift)).normalize();
    this.space = space; this.room = room; this.rate = new Glide(0); this.far = new Glide(this.away); this.to = new Glide(0);
    this.at = this.sees().applyQuaternion(_q.copy(space.turn).invert()); // where the thing is, in the ship
  }
  get thing() { return this.space.bodies[0]; }
  get away() { return R.len(R.add(this.thing.x, this.space.x, -1)); }
  /** In which direction one sees it, moving as one does. */
  sees() { const { space } = this; return new Vector3(...R.unit(R.seen(R.unit(R.add(this.thing.x, space.x, -1)), R.mul(space.u, 1 / Math.sqrt(1 + R.dot(space.u, space.u)))))); }
  /** Around it, in rad/s. */
  orbit(rate, over = 5) { this.rate.go(rate, over); }
  /** To where it reaches `size` rad from its middle, or as much as there is room for. */
  near(size, over) {
    this.goal = undefined; const { thing: b, room: [side, up] } = this, r = Math.max(b.r, 2.6 * b.rs), fits = Math.min(size, 0.58 * Math.min(side, up)); this.far.now = this.away;
    this.far.go(Math.max(r / Math.sin(fits), b.kind === 0 && !b.gone ? RINGS / Math.tan(0.86 * side) : 0), over);
  }
  /** To so far from its middle, on the map. */
  apart(far, over) { this.goal = undefined; this.far.now = this.away; this.far.go(far, over); }
  /** To where the lamp is right behind it, in about `over` s. */
  behind(over) { const { space } = this, b = this.thing.x; this.goal = R.add(b, space.lamp, -this.away); this.way = R.add(this.goal, space.x, -1); this.to = new Glide(0, 1, over); }
  /** Into it, ever faster. */
  dive() { this.falls = 0; this.rate.go(0, 2.5); }
  /** Flies on, in small steps where pictures are slow: just above a horizon everything goes fast. Returns what it came to. */
  sail(dt, fly, face) {
    const n = Math.ceil(dt / 0.05);
    for (let i = 0; i < n; i++) { const [x, y, z] = this.space.lost ? [0, 0, 0] : this.step(dt / n), event = fly.step(dt / n, { x: 0, y: 0 }, { x, y, z, roll: 0 }, false, face); if (event === 'horizon' || i === n - 1) return event; }
  }
  /** What the engines do now, in the axes of the ship, −1..1 as from a stick. */
  step(dt) {
    const { space } = this, c = space.speed, here = R.add(this.thing.x, space.x, -1), far = R.len(here), to = R.mul(here, 1 / far);
    const side = _d.set(1, 0, 0).applyQuaternion(space.turn); side.addScaledVector(_v.set(...to), -side.dot(_v)).normalize();
    const was = this.far.now, now = this.far.step(dt), lap = this.rate.step(dt) * far, most = Math.min(1, (FAST * c) / Math.max(Math.abs(lap), 1e-9));
    let v = R.mul(side.toArray(), lap * most);
    if (this.falls !== undefined) { this.falls += dt; v = R.add(v, to, Math.min(0.85, 0.28 * this.falls) * soft(this.falls / 2) * Math.min(1.25, 0.35 + far / 6)); }
    else if (this.goal) { const k = this.to.now, next = this.to.step(dt); v = R.add(R.mul(this.way, (next - k) / dt), R.add(R.add(this.goal, this.way, next - 1), space.x, -1), 1.5); }
    else v = R.add(v, to, (was - now) / dt + 1.5 * (far - now));
    const hold = this.falls === undefined ? 1 : Math.min(1, Math.max(0, far / this.thing.m / 2 - 1)); // so near that it is everywhere ahead, there is nothing to turn to
    if (hold) space.turn.premultiply(_q.setFromUnitVectors(_v.copy(this.at).applyQuaternion(space.turn), this.sees()).slerp(_one, 1 - hold)).normalize();
    const a = _v.set(...R.add(R.mul(v, 2), space.u, -0.3 * c)).applyQuaternion(_q.copy(space.turn).invert()); // the brakes of the ship do the rest
    return [a.x / 0.875, a.y / 0.875, a.z / 1.25];
  }
}
