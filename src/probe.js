// A clock, thrown. It falls freely through the metric of relativity.js, by its own time, and is
// seen as late as its light takes to come back. No page in here either, so it can be tested.
import * as R from './relativity.js';

export const THROW = 2.4; // L/s of proper velocity, whatever c is: an arm knows nothing of light
export const SIZE = 0.09; // L; like the orbs it is drawn larger than it could be

/** How long light takes between two places at rest, in units of time in which light goes `c` far
 *  from everything: ∫ n dl / c along the straight line. By Fermat, bending changes it only in second order. */
export function delay(a, b, bodies, c, steps = 40) {
  const d = R.add(b, a, -1), l = R.len(d);
  let sum = 0;
  for (let i = 0; i < steps; i++) {
    // More of them near both ends, where the holes are.
    const s = (k) => { const q = k / steps; return q * q * (3 - 2 * q); }, [p, q] = [s(i), s(i + 1)];
    const S = Math.min(R.field(R.add(a, d, (p + q) / 2), bodies).S, 0.93);
    sum += ((1 + S) ** 3 / (1 - S)) * (q - p);
  }
  return (sum * l) / c;
}

/** Let a free clock { x, u, tau } fall for `dt` of the time far away. */
export function fall(s, dt, bodies, c) {
  let left = dt;
  for (let i = 0; i < 60 && Math.abs(left) > 1e-9 * (1 + dt); i++) {
    const f = R.field(s.x, bodies), g = Math.sqrt(1 + R.dot(s.u, s.u)), rate = Math.max(f.alpha, 1e-4) / g;
    let near = Infinity;
    for (const b of bodies) near = Math.min(near, R.len(R.add(s.x, b.x, -1)) - 0.93 * b.m);
    const h = Math.min(left, (0.12 * Math.max(near, 0.01)) / (c * (R.len(s.u) / g + Math.sqrt(f.S) + 1e-6)));
    const to = R.fly({ x: s.x, u: s.u, t: 0 }, bodies, c, h * rate);
    if (!to.x.every(Number.isFinite)) break;
    s.x = to.x; s.u = to.u; s.tau += h * rate;
    left -= to.t;
  }
  return s;
}

export class Probe {
  now = null; // where it is, by the time of those at rest
  seen = null; // what light shows of it

  /** From x, by someone who moves with u, towards `dir` in their own frame. */
  launch(x, u, dir, c) {
    const w = R.mul(R.unit(dir), THROW / c);
    this.now = { x: R.add(x, R.unit(dir), 0.35), u: R.compose(u, w), tau: 0 };
    this.t = 0; this.mine = 0; // since the launch: far away, and by my watch
    this.end = null; // { why, name, mine, tau } once it has happened
    this.done = null; // the same, once it is seen
    this.after = 0; // s since then
    this.path = []; this.at = 0;
    this.keep(1);
  }
  clear() { this.now = this.seen = this.end = this.done = null; }
  get on() { return !!this.now; }

  keep(alpha) { const { x, u, tau } = this.now; this.path.push({ t: this.t, x, u, tau, alpha, end: !!this.end }); }

  /** `far` and `mine`: how much time went by there, and for me. */
  step(far, mine, bodies, c, eye) {
    if (!this.now) return;
    this.t += far;
    if (this.done) this.after += mine; else this.mine += mine;
    if (!this.end) {
      fall(this.now, far, bodies, c);
      const { x, u } = this.now;
      for (const b of bodies) {
        const d = R.add(x, b.x, -1), r = R.len(d);
        if (b.gone ? r < 1.12 * b.m : r < b.r && R.dot(u, d) < 0) { this.end = { why: b.gone ? 'hole' : 'ground', name: b.name, mine: this.mine, tau: this.now.tau }; if (!b.gone) this.now.u = [0, 0, 0]; }
      }
      if (!this.end && R.len(R.add(x, eye, -1)) > 30) this.end = { why: 'away', mine: this.mine, tau: this.now.tau };
      this.keep(R.field(x, bodies).alpha);
    }
    // The last moment whose light has arrived by now.
    const p = this.path, came = (q) => q.t + delay(q.x, eye, bodies, c);
    while (this.at + 1 < p.length && came(p[this.at + 1]) <= this.t) this.at++;
    const a = p[this.at], b = p[this.at + 1];
    this.seen = a;
    if (b) {
      const [ta, tb] = [came(a), came(b)], k = Math.max(0, Math.min(1, (this.t - ta) / (tb - ta || 1)));
      this.seen = { ...a, x: R.add(R.mul(a.x, 1 - k), b.x, k), tau: a.tau + (b.tau - a.tau) * k };
    } else if (a.end && !this.done) this.done = this.end;
    if (this.at > 400) { p.splice(0, this.at); this.at = 0; }
  }
}
