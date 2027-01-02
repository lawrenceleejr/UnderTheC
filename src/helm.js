// What your hands can take hold of in the ship: a stick to steer with at the right, and a lever for the engines at the left.
// Who holds a controller there and squeezes its grip has it in hand, and from then on it leans as the controller does.
import { Matrix4, Quaternion, Vector3 } from 'three';

/** Where the two stand, from the eyes at rest (m): this far to each side, and how far down and ahead. */
export const HELM = { x: 0.30, y: -0.556, z: -0.13 };
/** The middle of each handle from its foot, which way it points, how thick it is, and which way the fingers point there. */
const HANDLE = {
  left: { mid: new Vector3(0, 0.088, 0).applyAxisAngle(new Vector3(1, 0, 0), -0.42), along: new Vector3(1, 0, 0), r: 0.0125, ahead: new Vector3(0, 0.42, -0.91) },
  right: { mid: new Vector3(0, 0.083, 0).applyAxisAngle(new Vector3(1, 0, 0), -0.12), along: new Vector3(0, Math.cos(0.12), -Math.sin(0.12)), r: 0.0180, ahead: new Vector3(-0.42, 0, -0.91) },
};
const NEAR = 0.11, FULL = 0.40, PUSH = 0.11, DEAD = 0.08; // m; rad and m of a hand for all there is; and how much of that is not meant
const clamp = (x) => Math.max(-1, Math.min(1, x)), sure = (x) => clamp((Math.sign(x) * Math.max(0, Math.abs(x) - DEAD)) / (1 - DEAD)) + 0;

export const LEAN = 0.38; // rad: as far as they go
export class Helm {
  held = { left: false, right: false }; near = { left: false, right: false };
  at = { left: 0, x: 0, y: 0 }; // the lever, forward; the stick, to the right and forward: −1 to 1
  tight = {}; from = {};
  foot(k, seat, to = new Vector3()) { return to.set(k === 'left' ? -HELM.x : HELM.x, HELM.y, HELM.z).add(seat); }
  /** A controller at `p`, turned by `q`, with its grip squeezed by `squeeze`, 0 to 1. `may`: whether one sits in the ship. Returns 'take' or 'leave' when that happens. */
  hand(k, seat, p, q, squeeze, may) {
    const tight = squeeze > (this.tight[k] ? 0.3 : 0.5), now = tight && !this.tight[k]; this.tight[k] = tight;
    this.near[k] = may && !this.held[k] && !tight && this.foot(k, seat, _v).add(HANDLE[k].mid).distanceTo(p) < NEAR * (this.near[k] ? 1.25 : 1) || (this.near[k] && now);
    if (this.held[k] && (!tight || !may)) { this.free(k); return 'leave'; }
    if (!this.held[k] && now && this.near[k]) { this.held[k] = true; this.near[k] = false; this.from[k] = { p: new Vector3().copy(p), q: new Quaternion().copy(q).invert() }; }
    else if (!this.held[k]) return null;
    // How far the controller leans from where it was taken, whichever way it was held.
    const { p: p0, q: q0 } = this.from[k], fresh = now, up = _v.set(0, 1, 0).applyQuaternion(_q.copy(q).multiply(q0)), ahead = Math.atan2(-up.z, up.y) / FULL;
    if (k === 'left') this.at.left = sure(ahead + (p0.z - p.z) / PUSH); // a lever is pushed as well
    else { this.at.x = sure(Math.atan2(up.x, up.y) / FULL); this.at.y = sure(ahead); }
    return fresh ? 'take' : null;
  }
  free(k) { this.held[k] = false; if (k === 'left') this.at.left = 0; else this.at.x = this.at.y = 0; }
  /** Nobody is at the controls. */
  drop() { for (const k of ['left', 'right']) { if (this.held[k]) this.free(k); this.near[k] = false; } }
}
/** How a handle that leans by `a` (rad: forward, to the right, and the lever forward) is turned around its foot. As in lamps.js. */
export const leaning = (k, a, to = new Quaternion()) => (k === 'left' ? to.setFromAxisAngle(_v.set(1, 0, 0), -a.z) : to.setFromAxisAngle(_v.set(1, 0, 0), -a.x).multiply(_q.setFromAxisAngle(_v.set(0, 0, 1), -a.y)));

/** A hand closed around a handle: where its 25 joints are, from the foot of that handle. `rest`: { name: { p, q } } of the open hand of the model. */
export function grasp(k, rest) {
  const all = Object.fromEntries(Object.entries(rest).map(([n, { p, q }]) => [n, { p: p.clone(), q: q.clone() }])), at = (n) => all[n].p, finger = (f) => ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map((j) => `${f}-${j}`);
  // The axes of the open hand: along the fingers, toward the thumb, and out of the palm.
  const F = at('middle-finger-phalanx-proximal').clone().sub(at('wrist')).normalize(), T = at('index-finger-phalanx-proximal').clone().sub(at('pinky-finger-phalanx-proximal')); T.addScaledVector(F, -T.dot(F)).normalize();
  const N = new Vector3().crossVectors(F, T); if (_v.copy(at('thumb-tip')).sub(at('index-finger-phalanx-proximal')).dot(N) < 0) N.negate();
  const { mid, along, r, ahead } = HANDLE[k], knuckles = at('index-finger-phalanx-proximal').clone().add(at('pinky-finger-phalanx-proximal')).multiplyScalar(0.5), center = knuckles.addScaledVector(N, r + 0.014).addScaledVector(F, -0.004);
  const turn = (names, about, axis, a) => { const o = about.clone(), q = new Quaternion().setFromAxisAngle(axis, a); for (const n of names) { all[n].p.sub(o).applyQuaternion(q).add(o); all[n].q.premultiply(q); } };
  const curl = new Vector3().crossVectors(F, N).normalize(), thick = (0.0180 - r) / 0.0055;
  for (const f of ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger']) { const j = finger(f); [0.98 + 0.12 * thick, 1.28 + 0.14 * thick, 0.80].forEach((a, i) => turn(j.slice(i + 1), at(j[i + 1]), curl, a)); }
  const thumb = ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'];
  const side = F.clone().cross(T).dot(N) < 0 ? 1 : -1; // the left hand is the mirror image
  turn(thumb, at(thumb[0]), F, side * -0.55); turn(thumb, at(thumb[0]), curl, 0.20);
  const bend = new Vector3().crossVectors(at(thumb[3]).clone().sub(at(thumb[1])), _v.copy(center).sub(at(thumb[1]))).normalize(); turn(thumb.slice(1), at(thumb[1]), bend, 0.20); turn(thumb.slice(2), at(thumb[2]), bend, 0.45);
  // And from there to the handle.
  const A = ahead.clone().addScaledVector(along, -ahead.dot(along)).normalize(), P = new Vector3().crossVectors(A, along).multiplyScalar(-side), q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(A, along, new Vector3().crossVectors(A, along))).multiply(new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(F, T, new Vector3().crossVectors(F, T))).invert());
  for (const o of Object.values(all)) { o.p.sub(center).applyQuaternion(q).add(mid); o.q.premultiply(q); }
  return { joints: all, palm: P };
}
const _v = new Vector3(), _q = new Quaternion();
