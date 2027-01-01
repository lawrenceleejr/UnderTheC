// Against motion sickness. It comes from seeing a motion that the body does not feel, and most of that is seen out of the
// corners of the eyes. So while a stick moves or turns one, and only then, the edges of the view go dark.
import { BufferAttribute, BufferGeometry, Mesh, ShaderMaterial, Vector3 } from 'three';

/** How much to darken, 0 to 1: v: m/s, turn: rad/s. At a walk next to nothing. */
export const needed = (v, turn) => Math.min(1, Math.max(0.85 * Math.min(1, Math.max(0, v - 3) / 5), Math.min(1, Math.max(0, turn - 0.15) / 1.5)));
/** How far from the middle the dark begins, in rad. */
export const opening = (k) => 1.15 - 0.45 * k;

const [AROUND, RINGS, SOFT, OUT] = [48, 6, 0.24, 1.5]; // SOFT: rad from clear to dark; OUT: rad, past the corners of any headset
export class Tunnel extends Mesh {
  on = true; k = 0; before = null;
  constructor() {
    const g = new BufferGeometry(), p = [], idx = [];
    for (let i = 0; i <= RINGS + 1; i++) for (let j = 0; j < AROUND; j++) { p.push(i > RINGS ? 0 : i / RINGS, (j / AROUND) * 2 * Math.PI, i > RINGS ? 1 : 0); if (i <= RINGS) { const a = i * AROUND + j, b = i * AROUND + ((j + 1) % AROUND); idx.push(a, b, a + AROUND, b, b + AROUND, a + AROUND); } }
    g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(idx);
    super(g, new ShaderMaterial({
      uniforms: { uFrom: { value: 2 }, uMost: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, side: 2,
      // Around the axis of each eye, as far away as the stars, so that the two rings are seen as one.
      vertexShader: `uniform float uFrom; varying float vK; void main() { vK = position.x; float a = position.z > 0.5 ? ${OUT} : min(uFrom + ${SOFT} * position.x, ${OUT}); gl_Position = projectionMatrix * vec4(sin(a) * cos(position.y), sin(a) * sin(position.y), -cos(a), 0.0); gl_Position.z = 0.0; if (position.z > 0.5) vK = 1.0; }`,
      fragmentShader: 'uniform float uMost; varying float vK; void main() { float k = vK * vK * (3.0 - 2.0 * vK); gl_FragColor = vec4(0.016, 0.014, 0.013, k * uMost); }',
    }));
    this.frustumCulled = false; this.renderOrder = 39; this.visible = false; // under all that one reads
  }
  /** `rig`: what the head stands on in the world; `head`: where it is on that; `own`: of a place where the rig stands still and the world moves, 0 to 1. */
  tick(dt, rig, head, own = 0) {
    const now = _a.copy(head).applyAxisAngle(UP, rig.rotation.y).add(rig.position), yaw = rig.rotation.y; let want = own;
    if (this.before) {
      // The head where it is now, on the floor as it was a frame ago: what is left is no motion of one's own.
      const was = _b.copy(head).applyAxisAngle(UP, this.before.yaw).add(this.before.at), gone = now.distanceTo(was), turned = Math.abs(yaw - this.before.yaw);
      this.v = gone < 0.6 ? gone / dt : 0; this.w = turned < 0.4 ? turned / dt : 0; // more is a change of place, in the dark, or a turn in one step
      want = Math.max(want, needed(this.v, this.w));
    } else this.before = { at: new Vector3(), yaw: 0 };
    this.before.at.copy(rig.position); this.before.yaw = yaw;
    if (!this.on) want = 0;
    this.k += (want - this.k) * (1 - Math.exp(-dt * (want > this.k ? 7 : 2.5))); // soon there, and slowly gone
    this.visible = this.k > 0.02; const U = this.material.uniforms; U.uFrom.value = opening(this.k); U.uMost.value = Math.min(1, this.k * 5) * 0.97;
  }
}
const [_a, _b, UP] = [new Vector3(), new Vector3(), new Vector3(0, 1, 0)];
