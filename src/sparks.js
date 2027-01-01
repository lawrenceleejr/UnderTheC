// What flies out of an orb when it is taken: embers, each with a speed of its own. They move as everything does here.
// One sees each where it was when its light left, blue when it comes and red when it goes, so with slow light
// a burst that is round where it happens is not round to see.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, Vector2, Vector4 } from 'three';

const N = 240, LAST = 2.6; // s, by the clocks of the town
const at = { value: new Vector4(0, 0, 0, -1e9) };
const VERT = /* glsl */ `
attribute vec3 aWay; attribute vec4 aKind; // where to; speed in m/s as γv, size in m, heat, how long it burns
uniform vec4 uFrom; uniform vec2 uView;
varying float vT, vA;
void main() {
  float g = sqrt(1.0 + aKind.x * aKind.x / (uC * uC));
  vec3 b = aWay * aKind.x / (uC * g), X = uFrom.xyz + b * uC * (eyeTime() - uFrom.w);
  placeMoving(X, b);
  float len = length(vR), age = (eyeTime() - len / uC - uFrom.w) / g, left = 1.0 - age / (${LAST.toFixed(1)} * aKind.w); // by its own clock
  vT = mix(1900.0, 2800.0 + 1300.0 * aKind.z, clamp(left, 0.0, 1.0));
  float px = aKind.y * projectionMatrix[1][1] * uView.y * 0.5 / max(length(boost(vR)), 0.05);
  vA = age < 0.0 || left <= 0.0 ? 0.0 : left * left * smoothstep(0.15, 0.5, len) * min(1.0, px * px / 4.0);
  gl_PointSize = clamp(px * 5.0, 2.0, 46.0);
  if (vA <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const FRAG = /* glsl */ `
varying float vT, vA;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0, k = smoothstep(0.22, 0.12, r) + 0.10 * max(1.0 - r, 0.0) * max(1.0 - r, 0.0);
  vec3 c = thermal(vT, dopplerOf(vR / length(vR)) * vOwn) * k * vA * 650.0;
  gl_FragColor = vec4(uPost > 0.5 ? c : tone(c * uExposure), 1.0);
}`;

export class Sparks {
  constructor(make) {
    const way = new Float32Array(N * 3), kind = new Float32Array(N * 4); let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < N; i++) {
      const y = 1 - (2 * (i + 0.5)) / N, a = i * 2.39996, r = Math.sqrt(1 - y * y);
      way.set([r * Math.cos(a), y, r * Math.sin(a)], i * 3); kind.set([0.25 + 2.3 * rnd() ** 1.8, 0.007 + 0.014 * rnd() ** 2, rnd(), 0.45 + 0.55 * rnd()], i * 4);
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(way, 3)); g.setAttribute('aWay', g.attributes.position); g.setAttribute('aKind', new BufferAttribute(kind, 4));
    this.view = { value: new Vector2(1280, 720) };
    this.mesh = new Points(g, make(VERT, FRAG, { transparent: true, depthWrite: false, blending: AdditiveBlending }, { uFrom: at, uView: this.view }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 11; this.mesh.visible = false;
  }
  fly(x, t) { at.value.set(x.x, x.y, x.z, t); this.mesh.visible = true; }
  /** `t`: s, the time of the town. The last light of them may still be on its way. */
  update(t, c) { const age = t - at.value.w; if (this.mesh.visible && (age < 0 || age > 2 * LAST + 60 / c)) this.mesh.visible = false; }
}
