// Leaves on the crowns of the trees along the avenue and around the plaza: a smooth crown with a pattern on it looks
// like a stone from up close. They grow from the corners of the baked crowns as the page loads, and take their color
// and their bounced light from there, so nothing more has to be loaded.
import { BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh } from 'three';
import { HALF, GI_MAX } from './daylight.js';
import { inView } from './parts.js';

const VERT = (broad) => /* glsl */ `
attribute vec3 aK; // along 0..1, side, which leaf
attribute vec4 iAt, iUp, iTone, iGi; // place, phase; out of the crown; color; light
varying vec3 vN, vC, vG;
varying vec4 vK;
void main() {
  vec3 N = normalize(iUp.xyz), X = iAt.xyz;
  float t = eyeTime() - length(X - eyeAt()) / uC, s = aK.x, h = fract(sin(aK.z * 12.9 + iAt.w * 78.2) * 437.5), a = aK.z * 2.39996 + iAt.w * 6.2832;
  vec3 A = normalize(cross(N, abs(N.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), B = cross(N, A), T = A * cos(a) + B * sin(a);
  float stir = (0.5 + 0.5 * sin(0.35 * t + 0.09 * X.x + 0.05 * X.z)) * sin((${broad ? '5.1' : '2.3'} + h) * t + 40.0 * h + X.x);
${broad ? `
  vec3 dir = normalize(T + N * (0.15 + 0.75 * h) + vec3(0.0, -0.18 + 0.10 * stir, 0.0)), S = normalize(cross(dir, N + 0.35 * T)), U = cross(S, dir);
  float l = 0.080 + 0.055 * h;
  X += T * 0.075 * fract(h * 7.3) - N * 0.012 + dir * l * s + S * aK.y * l * 0.27 + U * (abs(aK.y) * 0.016 - 0.16 * l * s * s);
  vN = U - S * aK.y * 0.55 + 0.25 * N;` : `
  vec3 dir = normalize(vec3(0.045 * stir, 1.0, 0.03 * stir) + N * (0.16 + 0.34 * h) + T * 0.22), S = normalize(cross(dir, N));
  float l = (0.26 + 0.34 * h) * smoothstep(0.02, 0.10, length(N.xz)), w = 0.030 + 0.022 * h;
  X += T * 0.20 * fract(h * 7.3) - N * 0.05 + dir * l * (s - 0.25) + S * aK.y * w;
  vN = N + S * aK.y * 0.9 + 0.15 * T;`}
  vC = iTone.rgb * iTone.rgb; vG = iGi.rgb * iGi.rgb * ${GI_MAX.toFixed(2)}; vK = vec4(s, aK.y, h, iGi.a);
  place(X);
}`;
const FRAG = (broad) => /* glsl */ `
varying vec3 vN, vC, vG;
varying vec4 vK;
void main() {
  vec3 p = eyeAt() + vR, n = normalize(vN), d = normalize(vR); if (dot(n, d) > 0.0) n = -n;
  float t = eyeTime() - length(vR) / uC, k = dot(n, SUN), sh = shade1(p + SUN * 0.16);
  vec3 c = vC * (${broad ? '0.40 + 1.1' : '0.30 + 0.7'} * vK.z * vK.z) * mix(vec3(1.0), vec3(1.7, 1.15, 0.6), 0.35 * vK.z * vK.x);
  // Deep between them it is dark, and the sun shines through those that stand before it.
  vec3 e = vG * (${broad ? '0.45 + 0.75 * vK.x' : '0.25 + 0.95 * vK.x'}) * (0.8 + 0.35 * n.y) + KEY * sh * (max(k, 0.0) * ${broad ? '1.0' : '(0.35 + 0.65 * vK.x)'} + max(-k, 0.0) * 0.55 * vec3(1.1, 1.25, 0.45)) + echo(p, n, t);
${broad ? `
  c *= 0.78 + 0.5 * vK.y * vK.y + 0.9 * smoothstep(0.10, 0.02, abs(vK.y)) * (1.0 - vK.x); // a pale rib
  vec3 r = reflect(d, n); float f = 0.035 + 0.5 * pow(1.0 - max(dot(-d, n), 0.0), 5.0);
  vec3 L = c * e + f * (mirror(vec3(r.x, abs(r.y), r.z)) * vK.w * (0.4 + 0.6 * step(0.0, r.y)) + KEY * 4.0 * pow(max(dot(r, SUN), 0.0), 22.0) * sh);` : `
  vec3 L = c * e;`}
  gl_FragColor = finish(L, vec2(0.95, 0.35 * c.b + 0.03) * dot(e, LUM));
}`;

/** `solid`: all that stands still, from the bake. */
export function leaves(make, solid) {
  const [P, N, C, G] = ['aPos', 'aNor', 'aCol', 'aGi'].map((k) => solid.attributes[k].array), lists = [[], []]; // oranges, cypresses
  for (let i = 0; i < P.length; i += 4) {
    if (P[i + 3] !== 3) continue; // leaves, and not far out
    const [x, y, z] = [P[i], P[i + 1], P[i + 2]].map((v) => (v / 32767) * HALF);
    if (Math.abs(x) > (z < -28 ? 30 : 14) || y < 0.5) continue;
    const orange = C[i + 1] / C[i] > 1.4; // their greens differ
    if (orange || (i * 0.1545085) % 1 < 0.5) lists[orange ? 0 : 1].push(i, x, y, z);
  }
  return lists.flatMap((l, kind) => {
    const broad = kind === 0, [p, q] = [[], []], each = 3;
    for (let b = 0; b < each; b++) { const at = p.length / 3; if (broad) { p.push(0, 0, b, 0.45, -1, b, 0.45, 1, b, 1, 0, b); q.push(at, at + 3, at + 1, at, at + 2, at + 3); } else { p.push(0, -1, b, 0, 1, b, 1, 0, b); q.push(at, at + 1, at + 2); } }
    const material = make(VERT(broad), FRAG(broad), { side: DoubleSide }), all = Array.from({ length: l.length / 4 }, (_, j) => 4 * j);
    // In patches, so that only what is in view is drawn; in each of them they lie in no order, so that any share of them is spread evenly.
    const patch = (some) => {
      const ends = [1, 2, 3].map((c) => some.reduce(([a, b], j) => [Math.min(a, l[j + c]), Math.max(b, l[j + c])], [1e9, -1e9]));
      if (some.length > 1800) { const c = ends[0][1] - ends[0][0] > ends[2][1] - ends[2][0] ? 1 : 3; some.sort((a, b) => l[a + c] - l[b + c]); const h = some.length >> 1; return [...patch(some.slice(0, h)), ...patch(some.slice(h))]; }
      some.sort((a, b) => ((a * 0.1887194) % 1) - ((b * 0.1887194) % 1));
      const g = new InstancedBufferGeometry(), n = some.length, at = new Float32Array(n * 4), up = new Int8Array(n * 4), tone = new Uint8Array(n * 4), gi = new Uint8Array(n * 4);
      for (let j = 0; j < n; j++) { const o = some[j], i = l[o]; at.set([l[o + 1], l[o + 2], l[o + 3], (o * 0.1545085) % 1], j * 4); for (let k = 0; k < 4; k++) { up[j * 4 + k] = N[i + k]; tone[j * 4 + k] = C[i + k]; gi[j * 4 + k] = G[i + k]; } }
      g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('aK', g.attributes.position); g.setIndex(q);
      g.setAttribute('iAt', new InstancedBufferAttribute(at, 4)); g.setAttribute('iUp', new InstancedBufferAttribute(up, 4, true)); g.setAttribute('iTone', new InstancedBufferAttribute(tone, 4, true)); g.setAttribute('iGi', new InstancedBufferAttribute(gi, 4, true));
      g.instanceCount = n;
      const m = new Mesh(g, material); m.frustumCulled = false; m.renderOrder = -1; // first, so that nothing behind them is worked out for nothing
      inView(m, [...ends.map(([a, b]) => (a + b) / 2), Math.hypot(...ends.map(([a, b]) => (b - a) / 2)) + 0.8], q.length, 1e9); return [m]; // a leaf reaches 0.8 m at most
    };
    return patch(all);
  });
}
