// The rest of the ship: a small empty pod around the seat, open in front. Its walls also save work, as in a headset
// no ray is traced that they or the dashboard would hide.
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Mesh, ShaderMaterial, TubeGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COLOUR } from './glsl.js';

const MID = [0, -0.13, 0.15], HALF = [1.22, 1.05, 1.40]; // m: |x/a|⁴ + |y/b|⁴ + |z/c|⁴ = 1, around the eyes
const FRONT = -0.42, SILL = -0.50; // it is open before the one, and above the other
const v3 = (v) => `vec3(${v.map((x) => x.toFixed(4)).join(', ')})`;

/** pod(): below 0 inside. clearOf(): whether someone at p sees out in the direction d; soft: how far from the edge. */
export const POD = /* glsl */ `
float pod(vec3 p) { p = (p - ${v3(MID)}) / ${v3(HALF)}; p *= p; return dot(p, p) - 1.0; }
float opening(vec3 p, vec3 d) {
  if (d.z > -1e-3) return -1.0;
  float t = (${FRONT.toFixed(3)} - p.z) / d.z;
  return t < 0.0 ? 1.0 : -pod(p + d * t);
}
/** The dashboard is a curved wall up to its hood. */
bool dashed(vec3 p, vec3 d) {
  float A = -0.5088 * d.x * d.x, B = d.z - 1.0176 * p.x * d.x, C = p.z + 1.012 - 0.5088 * p.x * p.x;
  if (C <= 0.0) return false;
  vec3 at = p + d * (2.0 * C / (sqrt(max(B * B - 4.0 * A * C, 0.0)) - B));
  return at.y < (abs(at.x) < 0.70 ? -0.30 : -0.47);
}
bool clearOf(vec3 p, vec3 d) { return opening(p, d) > 0.0 && !dashed(p, d); }`;

export function pod(uniforms) {
  const p = [], idx = [], [nu, nv] = [120, 72], put = ([x, y, z], up = 1) => { const l = (((x / HALF[0]) ** 4 + (y / HALF[1]) ** 4 + (z / HALF[2]) ** 4) ** -0.25) * up; return [MID[0] + x * l, MID[1] + y * l, MID[2] + z * l]; };
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [a, b] = [(i / nu) * 2 * Math.PI, (j / nv) * Math.PI]; p.push(...put([Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a), Math.cos(b)])); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); }
  const wall = new BufferGeometry(); wall.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); wall.setIndex(idx);
  // Ribs, and a frame round the opening.
  const hoop = (z, r, up, from = 0, to = 2 * Math.PI) => new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 61 }, (_, i) => {
    const a = from + ((to - from) * i) / 60, w = (1 - ((z - MID[2]) / HALF[2]) ** 4) ** 0.25, [c, s] = [Math.cos(a), Math.sin(a)], l = (c ** 4 + s ** 4) ** -0.25 * w * up;
    return new Vector3(MID[0] + HALF[0] * c * l, MID[1] + HALF[1] * s * l, z);
  })), 120, r, 10);
  const parts = [wall.toNonIndexed(), hoop(FRONT, 0.026, 0.995, -0.42, Math.PI + 0.42), ...[0.12, 0.66, 1.14].map((z) => hoop(z, 0.020, 1))].map((g, i) => {
    g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); if (!g.attributes.normal) g.setAttribute('normal', new BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
    g.setAttribute('aRib', new BufferAttribute(new Float32Array(g.attributes.position.count).fill(i ? 1 : 0), 1)); return g;
  });
  const m = new Mesh(mergeGeometries(parts), new ShaderMaterial({
    uniforms, side: 2,
    vertexShader: 'attribute float aRib; varying vec3 vN, vP; varying float vR; void main() { vN = normal; vP = position; vR = aRib; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${COLOUR}
uniform vec3 uSun, uPlanet, uGlow; uniform float uSunD, uSunOn; varying vec3 vN, vP; varying float vR;
${POD}
float stroke(float d, float w) { float px = max(fwidth(d), 1e-5); return clamp((w - abs(d)) / px + 0.5, 0.0, 1.0) * min(1.0, 2.0 * w / px); }
float slab(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main() {
  bool rib = vR > 0.5;
  if (!rib && vP.z < ${FRONT.toFixed(3)} && vP.y > ${SILL.toFixed(3)}) discard;
  vec3 q = (vP - ${v3(MID)}) / ${v3(HALF)}, n = rib ? normalize(vN) : -normalize(q * q * q / ${v3(HALF)}), v = normalize(cameraPosition - vP);
  if (rib && dot(n, v) < 0.0) n = -n;
  vec3 c = vec3(0.30, 0.31, 0.32), glow = vec3(0.0); float gloss = 0.05;
  if (rib) { c = vec3(0.34, 0.34, 0.35); gloss = 0.25; }
  else if (n.y > 0.75) { // the floor: dark, with grooves
    c = vec3(0.075, 0.078, 0.085) * (1.0 - 0.45 * stroke(fract(vP.x * 14.0) - 0.5, 0.10));
  } else {
    float ahead = abs(n.z), low = smoothstep(-0.63, -0.66, vP.y);
    if (ahead > 0.6) { // the hatch at the back
      vec2 h = vP.xy - vec2(0.0, -0.20); float d = slab(h, vec2(0.40, 0.70), 0.16);
      c *= 1.0 - 0.8 * stroke(d, 0.007); c = mix(c, vec3(0.36, 0.37, 0.38), 0.7 * clamp(-d / max(fwidth(d), 1e-5), 0.0, 1.0));
      c *= 1.0 - 0.45 * stroke(slab(h, vec2(0.33, 0.63), 0.11), 0.003);
      float grip = slab(h - vec2(0.24, -0.05), vec2(0.022, 0.105), 0.02); c = mix(c, vec3(0.72, 0.36, 0.08), clamp(0.5 - grip / max(fwidth(grip), 1e-5), 0.0, 1.0));
      float lamp = slab(h - vec2(0.0, 0.79), vec2(0.075, 0.010), 0.009); glow += vec3(0.05, 0.55, 0.50) * clamp(0.5 - lamp / max(fwidth(lamp), 1e-5), 0.0, 1.0);
    } else { // the walls: padded above, plates below
      c *= 1.0 - 0.45 * stroke(vP.y + 0.645, 0.004) - 0.30 * stroke(vP.y - 0.30, 0.003) - 0.30 * stroke(fract(vP.z / 0.27) * 0.27 - 0.135, 0.0025) * step(-0.645, vP.y);
      c = mix(c, vec3(0.13, 0.135, 0.145), low);
    }
    float strip = abs(abs(vP.x) - 0.44) - 0.018; // two lamps along the ceiling
    if (n.y < -0.5 && vP.z > 0.17 && vP.z < 1.09) { float px = max(fwidth(vP.x), 1e-5); glow += vec3(1.0, 0.74, 0.48) * 0.62 * clamp(0.5 - strip / px, 0.0, 1.0) * (1.0 - smoothstep(0.42, 0.46, abs(vP.z - 0.63))); }
  }
  // Their light, as from three points on each; softer the nearer the corner.
  vec3 L = vec3(0.0);
  for (int i = 0; i < 6; i++) { vec3 to = vec3(i < 3 ? -0.44 : 0.44, 0.86, 0.29 + 0.34 * float(i % 3)) - vP; float d2 = dot(to, to) + 0.05; to = normalize(to); L += c * vec3(1.0, 0.74, 0.48) * 0.020 * (0.25 + 0.75 * max(dot(n, to), 0.0)) * max(to.y, 0.12) / d2 + vec3(1.0, 0.74, 0.48) * gloss * 0.010 * pow(max(dot(n, normalize(to + v)), 0.0), 60.0); }
  // What falls in through the front: the sun as a patch on the wall, the light of what is near, the stars.
  vec3 in_ = vec3(0.0, 0.15, -0.8) - vP; float d2 = dot(in_, in_) + 0.3, way = max(dot(n, normalize(in_)), 0.0) / d2;
  float patch_ = smoothstep(0.0, 0.10, opening(vP, uSun)) * (dashed(vP, uSun) ? 0.0 : 1.0);
  vec3 sun = thermal(5800.0, uSunD) * uSunOn;
  L += c * sun * (0.55 * max(dot(n, uSun), 0.0) * patch_ + 0.030 * way * max(-uSun.z, 0.0)) + c * uGlow * way * (0.4 + 0.6 * max(-uPlanet.z, 0.0)) + c * vec3(0.010, 0.013, 0.020) * way;
  gl_FragColor = develop(L + glow);
}`,
  }));
  m.frustumCulled = false;
  return m;
}
