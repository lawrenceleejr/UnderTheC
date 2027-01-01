// The air in the ship: a little haze around the lamps, the light that falls from the one over the hatch, and dust in the light of the window.
// All of it is a few cards that add their light to the picture, in two draws.
import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, Mesh, OneFactor, ShaderMaterial, ZeroFactor } from 'three';
import { COLOUR } from './glsl.js';
import { COLD, RED, SHADE, SICK, shine } from './lamps.js';

const [HALO, SHAFT, LINE, BLADE] = [0, 1, 2, 3], STEADY = 0, FLICKERS = 1, SWELLS = 2; // what a card shows, and how its lamp behaves
const many = (c, k) => c.map((v) => v * k);

function cards(list, material) { // each: where its four corners are, or its middle and how large it is; its color; what it is and does
  const g = new BufferGeometry(), p = [], a = [], c = [], k = [], idx = [];
  list.forEach(({ corners, at, size, tint, kind, acts = STEADY }, i) => {
    for (const [j, [u, v]] of [[-1, -1], [1, -1], [-1, 1], [1, 1]].entries()) { p.push(...(corners ? corners[j] : at)); a.push(u, v, size ?? 0); c.push(...tint); k.push(kind, acts); }
    idx.push(4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 1, 4 * i + 3, 4 * i + 2);
  });
  for (const [name, d, n] of [['position', p, 3], ['aSide', a, 3], ['aTint', c, 3], ['aKind', k, 2]]) g.setAttribute(name, new BufferAttribute(new Float32Array(d), n));
  g.setIndex(idx); const m = new Mesh(g, material); m.frustumCulled = false; m.renderOrder = 5; return m;
}
const air = (o) => new ShaderMaterial({ uniforms: shine, transparent: true, depthWrite: false, side: 2, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor, ...o });
const TURNED = /* glsl */ `
/** The corner of a card at p that faces the eye. */
vec3 facing(vec3 p, vec2 side) { vec3 to = normalize(cameraPosition - p), x = normalize(vec3(to.z, 0.0, -to.x)); return p + x * side.x + cross(to, x) * side.y; }`;

/** The haze around the lamps, for the whole ship. */
export function haze() {
  const shaft = (x0, x1, z0, z1, k) => ({ corners: [[-x1, -0.72, z1], [x1, -0.72, z1], [-x0, 0.735, z0], [x0, 0.735, z0]], tint: many(COLD, k), kind: SHAFT, acts: FLICKERS });
  return cards([
    { at: [0, 0.725, 1.24], size: 0.46, tint: many(COLD, 0.030), kind: HALO, acts: FLICKERS }, shaft(0.13, 0.50, 1.27, 0.98, 0.020), shaft(0.13, 0.42, 1.29, 1.16, 0.020),
    { at: [-0.68, -0.57, 1.37], size: 0.36, tint: many(SICK, 0.022), kind: HALO }, { at: [0.535, 0.10, 1.45], size: 0.085, tint: many(RED, 0.030), kind: HALO, acts: SWELLS },
    ...[-1, 1].map((s) => ({ corners: [[s * 0.585, -1.02, 0.12], [s * 0.585, -1.02, 1.28], [s * 0.585, -0.60, 0.12], [s * 0.585, -0.60, 1.28]], tint: many(RED, 0.012), kind: LINE })),
    ...[[0.150, 0.055, -0.341, 0.940, 1], [-0.463, -0.080, -0.171, 0.985, 0.5]].map(([x, y, a, b, k]) => { const end = (s) => [x + s * a, y + s * b, -1]; return { corners: [end(-0.9), end(0.9), end(-0.9), end(0.9)], tint: [k, k, k], kind: BLADE }; }), // the sun through the two seams (lamps.js)
  ], air({
    vertexShader: /* glsl */ `uniform vec3 uFlick, uKeyC; uniform vec4 uKey; uniform float uPulse; uniform mat4 uKeyM; attribute vec3 aSide, aTint; attribute vec2 aKind; varying vec3 vC, vAt; varying vec2 vUv; varying vec3 vS; varying float vKind;
${SHADE}
${TURNED}
void main() { vUv = aSide.xy; vKind = aKind.x; vC = aTint * (aKind.y > 1.5 ? uPulse : aKind.y > 0.5 ? uFlick.g : 1.0); vec3 p = aSide.z > 0.0 ? facing(position, aSide.xy * aSide.z) : position;
  if (aKind.x > 2.5) { p -= uKey.xyz * (1.3 + 1.3 * aSide.y); vC = aTint * uKeyC * (uBlades > 0.5 && uKey.z < -0.08 ? 0.026 : 0.0); } vAt = p; vS = (uKeyM * vec4(p, 1.0)).xyz * 0.5 + 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: /* glsl */ `${COLOUR}
uniform float uE, uTime; uniform vec4 uKey; varying vec3 vC, vAt, vS; varying vec2 vUv; varying float vKind;
${SHADE}
void main() {
  float k, r = dot(vUv, vUv), x = 1.0 - vUv.x * vUv.x, y = 0.5 + 0.5 * vUv.y;
  if (vKind < 0.5) { k = max(1.0 - r, 0.0); k *= k * 0.16 / (0.16 + r); }
  else if (vKind < 1.5) k = x * x * y * y * (0.55 + 0.45 * y) * (1.0 + 0.30 * sin(vAt.x * 9.0 + vAt.y * 5.0 + uTime * 0.11) * sin(vAt.y * 7.0 - vAt.x * 4.0 - uTime * 0.17)); // slow smoke
  else if (vKind > 2.5) { k = vC.g > 0.0 ? lets(vS, 1.5) * x * smoothstep(0.10, 0.45, y) * exp(-1.6 * y) * (1.0 - y) * (0.25 + 0.75 * pow(max(dot(normalize(vAt - cameraPosition), uKey.xyz), 0.0), 3.0)) * (1.0 + 0.35 * sin(vAt.x * 11.0 + vAt.y * 8.0 - uTime * 0.13) * sin(vAt.z * 9.0 + uTime * 0.19)) / max(uE, 1.0) : 0.0; }
  else k = x * exp(-14.0 * (vUv.y + 0.17) * (vUv.y + 0.17)) * (1.0 - vUv.y * vUv.y);
  vec3 L = vC * k * uE; if (L.r + L.g < 2e-5) discard;
  gl_FragColor = develop(L);
}` }));
}

/** Dust that drifts past the window. One sees it where the sun or a planet shines in. */
export function dust(n = 120) {
  let s = 7; const roll = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return cards(Array.from({ length: n }, () => ({ at: [1.5 * roll() - 0.75, 1.1 * roll() - 0.5, 1.15 * roll() - 0.85], size: 0.0006 + 0.0010 * roll() ** 3, tint: [roll(), roll(), roll()], kind: 0 })), air({
    vertexShader: /* glsl */ `uniform mat4 uKeyM; uniform vec4 uKey; uniform vec3 uKeyC; uniform float uTime; attribute vec3 aSide, aTint; varying vec2 vUv; varying vec3 vC;
${SHADE}
${TURNED}
void main() {
  vec3 p = position + 0.05 * sin(uTime * (0.05 + 0.10 * aTint) + 6.2832 * aTint.yzx) + 0.015 * sin(uTime * (0.25 + 0.2 * aTint.zxy) + 6.2832 * aTint), d = p - cameraPosition; float far = length(d); d /= far;
  vec3 a = uKeyC * lets((uKeyM * vec4(p, 1.0)).xyz * 0.5 + 0.5, 1.0) * (0.06 + blades(through(p, uKey.xyz))) * (0.15 + 0.85 * pow(max(dot(d, uKey.xyz), 0.0), 6.0));
  vC = a * 0.35 * smoothstep(0.22, 0.45, far) * (0.3 + 0.7 * aTint.x); vUv = aSide.xy;
  gl_Position = dot(vC, vC) > 1e-9 ? projectionMatrix * modelViewMatrix * vec4(facing(p, aSide.xy * aSide.z * 1.8), 1.0) : vec4(0.0, 0.0, 2.0, 1.0);
}`,
    fragmentShader: /* glsl */ `${COLOUR}
varying vec2 vUv; varying vec3 vC; void main() { float k = max(1.0 - dot(vUv, vUv), 0.0); gl_FragColor = develop(vC * k * k); }` }));
}
