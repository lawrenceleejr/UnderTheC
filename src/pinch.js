// Two sticks in the air, for bare hands: who pinches takes hold of a stick, and pushes it from there.
import { Vector3 } from 'three';

const FAR = 0.11, DEAD = 0.014; // m: as far as the stick goes, and how much of a pinch is not meant
const clamp = (x) => Math.max(-1, Math.min(1, x)), UP = new Vector3(0, 1, 0), _v = new Vector3();

export class Pinch {
  held = false; from = null; to = new Vector3(); far = false; for = 0; // s
  /** It begins, or ends. At its end: whether it was only a tap. */
  hold(on) { const tap = !on && !!this.from && !this.far && this.for < 0.45; this.held = on; this.from = null; this.far = false; this.for = 0; return tap; }
  /** Where the stick is, as x, y (up) and z, from −1 to 1, for someone who looks along `yaw`; or null. `p`: the hand. */
  stick(p, yaw, dt) {
    if (!this.held) return null;
    this.from ??= new Vector3().copy(p); this.for += dt; this.to.copy(p); _v.copy(p).sub(this.from); const l = _v.length(); if (l > 0.02) this.far = true;
    if (l > 1.9 * FAR) this.from.lerp(p, 1 - (1.9 * FAR) / l); // it comes along, so that the way back is never long
    const k = Math.max(0, l - DEAD) / (FAR - DEAD) / (l || 1); _v.applyAxisAngle(UP, -yaw);
    return { x: clamp(_v.x * k), y: clamp(_v.y * k), z: clamp(_v.z * k), fast: l > 1.5 * FAR, from: this.from, to: this.to };
  }
}
