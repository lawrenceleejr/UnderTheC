// The sunken agora: everything one walks through. All of it is lit in the frame in which it is
// at rest; only then is it seen from mine (glsl.js).
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Camera, CylinderGeometry, DepthTexture, DoubleSide, FrontSide, Group, HalfFloatType, IcosahedronGeometry,
  InstancedBufferAttribute, InstancedBufferGeometry, LatheGeometry, LessEqualCompare, LinearFilter, LinearMipmapLinearFilter, Mesh, OrthographicCamera, Points,
  RedFormat, RepeatWrapping, Scene, ShaderMaterial, SphereGeometry, TorusGeometry, UnsignedIntType, Vector2, Vector3, WebGL3DRenderTarget, WebGLRenderTarget,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sea, REL, COLOUR, SEA, PLACE, FLASHES } from './glsl.js';
import * as S from './sealight.js';

const VERT = `${REL}${PLACE}`;
const FRAG = `${REL}${COLOUR}${SEA}
varying vec3 vR;
varying float vOwn;
const vec3 LUM = vec3(0.30, 0.45, 0.25);
/** The end of every surface: water in between, then my motion. */
vec4 finish(vec3 c, vec2 x, float t0) {
  float len = length(vR);
  vec3 d = vR / len;
  through(c, x, eyeAt(), d, len, t0);
  return develop(shift(c, x, dopplerOf(d) * vOwn));
}
vec3 ambient(vec3 n) { return 0.5 * (water(vec3(0.0, 0.0, 1.0)) + mix(${`vec3(${S.DEEP.join(',')})`} * 2.0, vec3(${S.ABOVE.join(',')}), 0.5 + 0.5 * n.y)) + 0.10 * vec3(0.9, 0.8, 0.6) * (0.5 - 0.5 * n.y); }
`;
const make = (vertex, fragment, extra = {}, uniforms = {}) => new ShaderMaterial({ uniforms: { ...sea, ...uniforms }, vertexShader: VERT + vertex, fragmentShader: FRAG + fragment, ...extra });

/* ---------- stone, sand, coral, bronze ---------- */
const STATIC = make(/* glsl */ `
attribute vec4 aPos, aNor, aCol, aGi;
varying vec3 vN, vC;
varying vec4 vGi;
varying float vIr;
flat varying int vMat;
void main() {
  vN = aNor.xyz; vC = aCol.rgb * aCol.rgb; vIr = aCol.a;
  vGi = vec4(aGi.rgb * aGi.rgb * ${S.GI_MAX.toFixed(2)}, aGi.a);
  vMat = int(aPos.w * 32767.0 + 0.5);
  place(aPos.xyz * ${S.HALF.toFixed(1)});
}`, /* glsl */ `
varying vec3 vN, vC;
varying vec4 vGi;
varying float vIr;
flat varying int vMat;
vec4 tri(vec3 p, vec3 n, float s) {
  vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z;
  if (uFine < 0.5) { return w.y > 0.5 ? texture2D(uGrain, p.xz * s) : w.x > w.z ? texture2D(uGrain, p.zy * s) : texture2D(uGrain, p.xy * s); }
  return w.x * texture2D(uGrain, p.zy * s) + w.y * texture2D(uGrain, p.xz * s) + w.z * texture2D(uGrain, p.xy * s);
}
void main() {
  vec3 eye = eyeAt(), p = eye + vR, n = normalize(vN);
  float t0 = eyeTime(), dist = length(vR), t = t0 - dist / uC;
  vec3 c = vC, gi = vGi.rgb;
  float metal = 0.0, wrap = 0.0;
  vec3 m = n;
  if (vMat == 0) { // sand, in ripples that the swell has left
    vec4 a = texture2D(uGrain, p.xz * 0.043), b = texture2D(uGrain, p.xz * 0.61);
    float ph = dot(p.xz, vec2(0.62, 0.78)) * 21.0 + 16.0 * a.r + 3.0 * a.g;
    float keep = 1.0 - smoothstep(0.5, 2.2, fwidth(ph));
    float r = sin(ph + 0.55 * sin(ph));
    float h = 0.011 * r * keep * smoothstep(0.25, 0.6, a.r + 0.2) + 0.006 * b.g;
    m = rough(n, vR, h);
    c *= 0.80 + 0.36 * a.r + 0.10 * r * keep + 0.16 * (b.g - 0.5);
    c = mix(c, c * vec3(0.72, 0.80, 0.62), smoothstep(0.55, 0.8, a.a) * 0.45);
  } else if (vMat == 1) { // travertine: veins, holes, weather, and what has settled on it
    vec4 a = tri(p, n, 0.11), b = tri(p, n, 0.73);
    float pits = smoothstep(0.42, 0.10, b.b) * smoothstep(0.35, 0.65, a.r);
    m = rough(n, vR, (0.012 * (b.g - 0.5) - 0.016 * pits) * (1.0 - smoothstep(10.0, 26.0, dist)));
    c *= 0.66 + 0.60 * a.g * 0.6 + 0.42 * a.r - 0.40 * pits;
    c *= mix(vec3(1.0), vec3(0.80, 0.70, 0.58), smoothstep(0.72, 0.9, b.a) * 0.5);
    float moss = smoothstep(0.50, 0.75, a.r + 0.30 * n.y - 0.055 * p.y + 0.12 * (b.r - 0.5)) * 0.75;
    c = mix(c, vec3(0.12, 0.20, 0.07) * (0.7 + 0.8 * b.g), moss);
    float dust = smoothstep(0.55, 0.95, n.y) * smoothstep(0.42, 0.66, a.a * 0.5 + a.r * 0.6 + 0.1 * b.r) * (p.y < 1.2 ? 1.0 : 0.55);
    c = mix(c, vec3(0.70, 0.59, 0.43), dust * 0.8);
  } else if (vMat == 2) { // rock, overgrown
    vec4 a = tri(p, n, 0.09), b = tri(p, n, 0.5);
    m = rough(n, vR, 0.10 * a.a + 0.03 * b.g);
    c *= 0.6 + 0.9 * b.g;
    c = mix(c, mix(vec3(0.10, 0.17, 0.06), vec3(0.26, 0.07, 0.12), smoothstep(0.45, 0.62, a.g)), smoothstep(0.42, 0.7, a.r + 0.2 * n.y) * 0.8);
  } else if (vMat == 4) { // bronze: bright where it is touched, green where it is not
    vec4 a = tri(p, n, 0.55), b = tri(p, n, 2.1);
    float green = smoothstep(0.40, 0.66, a.r + 0.25 * (0.6 - vGi.a) + 0.15 * (b.g - 0.5));
    m = rough(n, vR, 0.004 * b.g);
    c = mix(c, vec3(0.13, 0.36, 0.30) * (0.6 + 0.7 * b.g), green * 0.85);
    metal = 1.0 - green * 0.9;
  } else { // coral: polyps, and light that goes some way in
    float k = vMat == 5 ? 1.0 : 0.0;
    vec4 b = tri(p, n, vMat == 5 ? 0.62 : 2.3);
    float h = vMat == 5 ? smoothstep(0.35, 0.8, b.a) : smoothstep(0.5, 0.1, b.b);
    m = rough(n, vR, (vMat == 5 ? 0.035 : 0.006) * h * (1.0 - smoothstep(6.0, 20.0, dist)));
    c *= mix(0.60, 1.30, h);
    wrap = 0.35;
  }
  gi *= 1.0 + 0.5 * (m.y - n.y);
  vec3 e = light(p, m, t, gi, dist);
  if (wrap > 0.0) e += KEY * wrap * max(0.45 + 0.55 * dot(m, SUN), 0.0) * 0.35 * (0.3 + 0.7 * vGi.a);
  vec3 L = c * e * (1.0 - 0.85 * metal);
  if (metal > 0.0) {
    vec3 r = reflect(vR / dist, m);
    vec3 s = water(r) * (0.35 + 1.1 * vGi.a) + KEY * 1.6 * pow(max(dot(r, SUN), 0.0), 40.0) * shadow(p + n * 0.05) + vec3(0.32, 0.25, 0.16) * max(-r.y, 0.0) * 2.0;
    L += metal * c * s * 1.7;
  }
  vec2 x = vec2(vIr, 0.45 * c.b + 0.08) * dot(e, LUM);
  L = metric(L, p, n, uGamma * (dist + dot(uBeta, vR)) / uC);
  gl_FragColor = finish(L, x, t0);
}`);

/* ---------- open water, and the surface above it ---------- */
const DOME = make(/* glsl */ `
varying vec3 vQ;
void main() {
  vec2 q = position.xy;
  vQ = transpose(mat3(viewMatrix)) * vec3((q.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (q.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.0);
  vOwn = 1.0; vR = vec3(0.0);
  gl_Position = vec4(q, 0.99999, 1.0);
}`, /* glsl */ `
varying vec3 vQ;
void main() {
  vec3 d = normalize(unboost(normalize(vQ)));
  vec3 eye = eyeAt(), c = vec3(0.0);
  float t0 = eyeTime(), len = 400.0;
  vec2 x = vec2(0.0);
  if (d.y > 0.02) {
    len = min((TOP - eye.y) / d.y, 400.0);
    vec3 p = eye + d * len;
    float t = t0 - len / uC;
    vec2 g = vec2(0.0);
    vec2 w[6] = vec2[6](vec2(0.9, 0.35), vec2(-0.5, 1.2), vec2(1.7, -0.9), vec2(-2.3, -1.1), vec2(0.7, 3.1), vec2(3.9, 1.6));
    for (int i = 0; i < 6; i++) { float k = length(w[i]); g += w[i] / k * 0.105 / (0.6 + 0.35 * k) * cos(dot(w[i], p.xz) + sqrt(9.8 * k) * 0.55 * t + float(i) * 1.7) * exp(-0.0009 * len * len * k * 0.3); }
    vec3 N = normalize(vec3(g.x, -1.0, g.y));
    vec3 o = refract(d, N, 1.33);
    vec3 below = water(reflect(d, N)) * 0.95 + vec3(0.05, 0.075, 0.06);
    if (dot(o, o) > 0.1) {
      const vec3 A = ${`vec3(${(() => { const [a, , b] = S.SUN; const y = Math.sqrt(1 - 1.7689 * (a * a + b * b)); return [a * 1.33, y, b * 1.33].map((v) => v.toFixed(5)).join(','); })()})`};
      float s = max(dot(o, A), 0.0);
      float fr = pow(1.0 - max(o.y, 0.0), 5.0);
      vec3 sky = mix(vec3(1.05, 1.18, 1.20), vec3(0.42, 0.74, 1.05), smoothstep(0.0, 0.8, o.y)) * 1.35;
      sky += vec3(1.0, 0.93, 0.80) * (min(pow(s, 1400.0) * 420.0, 160.0) + pow(s, 60.0) * 3.2 + pow(s, 8.0) * 0.7);
      c = mix(sky, below, clamp(fr, 0.0, 1.0));
    } else c = below;
    x = vec2(0.8, 0.8) * dot(c, LUM);
  }
  through(c, x, eye, d, len, t0);
  gl_FragColor = develop(shift(c, x, dopplerOf(d)));
}`, { depthWrite: false, depthFunc: 3 });

/* ---------- kelp and sea grass ---------- */
const KELP = make(/* glsl */ `
attribute vec3 aK; // along 0..1, side, blade
attribute vec4 iAt, iShape; // place, turn; height, phase, width, colour
varying vec3 vN;
varying vec4 vK;
void main() {
  vec3 base = iAt.xyz;
  float s = aK.x, a = iAt.w + aK.z * 2.39996;
  float t = eyeTime() - length(base - eyeAt()) / uC;
  float h = iShape.x * (0.65 + 0.35 * fract(sin(aK.z * 91.7 + iShape.y) * 47.0));
  vec2 lean = vec2(cos(a), sin(a)) * (0.10 + 0.20 * s) * h * s * 0.5;
  vec2 swell = vec2(1.0, 0.35) * sin(0.55 * t + iShape.y + 0.10 * base.x - 1.6 * s) + 0.35 * vec2(-0.4, 1.0) * sin(1.15 * t + 2.0 * iShape.y - 3.0 * s);
  vec2 off = lean + swell * 0.13 * h * s * s;
  float w = iShape.z * (0.25 + 0.75 * sin(3.14159 * pow(s, 0.6))) * (1.0 + 0.22 * sin(26.0 * s + iShape.y));
  float turn = a + 1.7 * s + 0.4 * sin(0.4 * t + iShape.y);
  vec3 side = vec3(cos(turn), 0.22 * sin(17.0 * s + aK.y), sin(turn));
  vec3 X = base + vec3(off.x, h * s * (1.0 - 0.10 * s), off.y) + side * w * aK.y;
  vN = normalize(cross(side, vec3(off.x / h, 1.0, off.y / h)));
  vK = vec4(s, aK.y, iShape.w, fract(aK.z * 0.37));
  place(X);
}`, /* glsl */ `
varying vec3 vN;
varying vec4 vK;
void main() {
  vec3 eye = eyeAt(), p = eye + vR, n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
  float t0 = eyeTime(), dist = length(vR), t = t0 - dist / uC;
  vec3 c = mix(vec3(0.23, 0.21, 0.035), vec3(0.09, 0.27, 0.07), vK.z) * (0.45 + 0.85 * vK.x) * (0.85 + 0.3 * vK.w);
  c *= 1.0 - 0.35 * smoothstep(0.16, 0.0, abs(vK.y));
  float k = dot(n, SUN), sh = shade1(p) * caustic(p, t, 1.5);
  vec3 e = ambient(n) * (0.25 + 0.75 * vK.x) + KEY * sh * (0.75 * max(k, 0.0) + vec3(0.62, 0.75, 0.18) * max(-k, 0.0)) + echo(p, n, t);
  gl_FragColor = finish(c * e, vec2(0.95, 0.03) * dot(e, LUM), t0); // leaves are bright in the infrared
}`, { side: DoubleSide });

/* ---------- things that move: fish and the submarine ---------- */
const PATHS = 6;
const paths = { uPathAt: { value: Array.from({ length: PATHS }, () => new Vector3()) }, uPathB: { value: Array.from({ length: PATHS }, () => new Vector3(1e-6, 0, 0)) } };
const MOVING = /* glsl */ `
uniform vec3 uPathAt[${PATHS}], uPathB[${PATHS}];
/** q is measured at rest with the thing; it flies along its own x, and is shorter in the world. */
void fly(int k, vec3 q, vec3 nor, out vec3 X, out vec3 N) {
  vec3 b = uPathB[k];
  vec3 f = normalize(b), s = normalize(cross(f, vec3(0.0, 1.0, 0.0))), u = cross(s, f);
  float g = 1.0 / sqrt(1.0 - dot(b, b));
  X = uPathAt[k] + f * (q.x / g) + u * q.y + s * q.z;
  N = normalize(f * nor.x * g + u * nor.y + s * nor.z);
}`;
const FISH = make(/* glsl */ `
${MOVING}
attribute vec4 iFish; // offset in the school, phase
attribute float iPath;
varying vec3 vN, vL;
varying float vKind;
void main() {
  int k = int(iPath + 0.5);
  float t = eyeTime() - length(uPathAt[k] - eyeAt()) / uC;
  float size = 0.75 + 0.5 * fract(iFish.w * 7.3);
  vec3 q = position * size;
  q.z += 0.05 * size * (0.4 - position.x * 2.2) * sin(9.0 * t + 6.0 * iFish.w - 7.0 * position.x);
  vec3 o = iFish.xyz + 0.35 * vec3(sin(0.7 * t + 9.0 * iFish.w), 0.6 * sin(0.9 * t + 17.0 * iFish.w), cos(0.6 * t + 5.0 * iFish.w));
  vec3 X;
  fly(k, q + o, normal, X, vN);
  vL = position; vKind = float(k);
  placeMoving(X, uPathB[k]);
}`, /* glsl */ `
varying vec3 vN, vL;
varying float vKind;
void main() {
  vec3 eye = eyeAt(), p = eye + vR, n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0), d = normalize(vR);
  float t0 = eyeTime(), dist = length(vR), t = t0 - dist / uC;
  vec3 a = vKind < 1.5 ? vec3(0.95, 0.66, 0.06) : vKind < 2.5 ? vec3(0.10, 0.22, 0.75) : vec3(0.62, 0.66, 0.68);
  vec3 b = vKind < 1.5 ? vec3(0.10, 0.12, 0.35) : vKind < 2.5 ? vec3(0.95, 0.75, 0.10) : vec3(0.18, 0.30, 0.36);
  float band = smoothstep(0.03, 0.05, abs(fract(vL.x * 5.0 + 0.2) - 0.5) - 0.18);
  vec3 c = vKind < 2.5 ? mix(a, b, band * step(-0.17, vL.x)) : mix(vec3(0.85), b, smoothstep(-0.01, 0.05, vL.y));
  c = mix(c, vec3(0.01), smoothstep(0.018, 0.012, length(vec2(vL.x - 0.17, vL.y - 0.012))));
  vec3 e = ambient(n) + KEY * max(dot(n, SUN), 0.0) * caustic(p, t, 1.0) * shade1(p) + echo(p, n, t);
  vec3 r = reflect(d, n);
  vec3 L = c * e + (vKind < 2.5 ? 0.12 : 0.55) * (water(r) + KEY * pow(max(dot(r, SUN), 0.0), 20.0));
  gl_FragColor = finish(L, vec2(0.6, 0.3) * dot(e, LUM), t0);
}`, { side: DoubleSide }, paths);
const SUB = make(/* glsl */ `
${MOVING}
attribute vec4 aCol;
varying vec3 vN, vC, vL;
varying float vE;
void main() {
  vec3 X;
  fly(0, position, normal, X, vN);
  vC = aCol.rgb; vE = aCol.a; vL = position;
  placeMoving(X, uPathB[0]);
}`, /* glsl */ `
varying vec3 vN, vC, vL;
varying float vE;
void main() {
  vec3 eye = eyeAt(), p = eye + vR, n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0), d = normalize(vR);
  float t0 = eyeTime(), dist = length(vR), t = t0 - dist / uC;
  vec3 c = vC;
  // Seams a metre apart, by the submarine's own rulers.
  if (vE < 0.05) c *= 1.0 - 0.55 * (1.0 - smoothstep(0.012, 0.03, abs(fract(vL.x) - 0.5))) * step(length(vL.yz), 1.45);
  vec3 e = ambient(n) + KEY * max(dot(n, SUN), 0.0) * caustic(p, t, 1.0) * shade1(p) + echo(p, n, t);
  vec3 r = reflect(d, n);
  float f = 0.05 + 0.6 * pow(1.0 - max(dot(-d, n), 0.0), 4.0);
  vec3 L = c * e + f * (water(r) * 1.5 + KEY * 2.5 * pow(max(dot(r, SUN), 0.0), 60.0));
  vec2 x = vec2(0.7, 0.2) * dot(e, LUM);
  if (vE > 0.05) { L += vec3(1.0, 0.72, 0.36) * 9.0 * vE; x += 9.0 * vE; }
  gl_FragColor = finish(L, x, t0);
}`, {}, paths);

/* ---------- clocks: all of them agree, in the world's frame ---------- */
const DIAL = make(/* glsl */ `
attribute vec4 iClock; // centre, turn
attribute float iR;
varying vec2 vQ;
varying vec3 vN;
varying float vRad;
void main() {
  float s = sin(iClock.w), c = cos(iClock.w);
  vQ = position.xy; vRad = iR; vN = vec3(s, 0.0, c);
  place(iClock.xyz + iR * (position.x * vec3(c, 0.0, -s) + vec3(0.0, position.y, 0.0)) + vN * 0.015);
}`, /* glsl */ `
varying vec2 vQ;
varying vec3 vN;
varying float vRad;
const float TAU = 6.2831853;
float hand(vec2 q, float turn, float a, float b, float w) {
  float s = sin(turn), c = cos(turn);
  vec2 r = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
  float e = fwidth(length(q)) + 1e-4;
  return smoothstep(e, -e, max(abs(r.x) - w, max(a - r.y, r.y - b)));
}
void main() {
  float r = length(vQ), e = fwidth(r) + 1e-4;
  if (r > 1.0) discard;
  vec3 eye = eyeAt(), p = eye + vR;
  float t0 = eyeTime(), dist = length(vR), t = t0 - dist / uC; // when this light left the clock
  float a = atan(vQ.x, vQ.y) / TAU;
  float k = abs(fract(a * 12.0 + 0.5) - 0.5) / 12.0 * TAU * r;
  float m = abs(fract(a * 60.0 + 0.5) - 0.5) / 60.0 * TAU * r;
  float q3 = abs(fract(a * 4.0 + 0.5) - 0.5) / 4.0 * TAU * r;
  float ink = smoothstep(e, -e, max(k - 0.014, abs(r - 0.86) - 0.055));
  ink = max(ink, smoothstep(e, -e, max(q3 - 0.026, abs(r - 0.84) - 0.075)));
  ink = max(ink, 0.6 * smoothstep(e, -e, max(m - 0.004, abs(r - 0.90) - 0.015)));
  ink = max(ink, hand(vQ, t / 144.0 * TAU, -0.14, 0.56, 0.034));
  float red = max(hand(vQ, t / 12.0 * TAU, -0.2, 0.88, 0.016), smoothstep(e, -e, r - 0.055)); // once round in 12 s
  vec3 g = ambient(vN) + echo(p, vN, t);
  float glow = 1.15 - 0.45 * r * r;
  vec3 c = vec3(0.90, 0.84, 0.70) * (g * 0.8 + glow * vec3(1.0, 0.86, 0.62));
  c = mix(c, vec3(0.02, 0.018, 0.016), ink);
  c = mix(c, vec3(1.3, 0.10, 0.03), red);
  gl_FragColor = finish(c, vec2(0.9, 0.2) * dot(c, LUM), t0);
}`);

/* ---------- orbs: warm bodies at 3000 K ---------- */
const orbs = { uPulse: { value: 0 } };
const BOB = /* glsl */ `
attribute vec4 iOrb; // place, size (0 when taken)
vec3 orb(out float t) { t = eyeTime() - length(iOrb.xyz - eyeAt()) / uC; return iOrb.xyz + vec3(0.0, 0.10 * sin(1.3 * t + iOrb.x * 3.0), 0.0); }
varying float vT;`;
const ORB = make(/* glsl */ `${BOB}
varying vec3 vN;
void main() { vN = normalize(position); vec3 X = orb(vT); place(X + position * iOrb.w); }`, /* glsl */ `
varying vec3 vN;
varying float vT;
void main() {
  vec3 d = normalize(vR), n = normalize(vN);
  float k = max(dot(-d, n), 0.0);
  float swirl = texture2D(uGrain, n.xy * 0.35 + vec2(0.03, 0.05) * vT).r * texture2D(uGrain, n.zy * 0.5 - vec2(0.04, 0.02) * vT).g;
  float T = 2500.0 + 1300.0 * k + 1800.0 * swirl;
  float len = length(vR);
  vec3 c = thermal(T, dopplerOf(d)) * (30.0 * k * k + 5.0 + 60.0 * swirl * swirl);
  vec3 g = vec3(0.0); vec2 x = vec2(0.0);
  through(g, x, eyeAt(), d, len, eyeTime());
  gl_FragColor = develop(c * exp(-0.012 * len) + shift(g, x, dopplerOf(d)));
}`);
const HALO = make(/* glsl */ `${BOB}
varying vec2 vQ;
void main() {
  vQ = position.xy; vOwn = 1.0;
  vec3 r = orb(vT) - eyeAt(), q = boost(r);
  vR = r;
  float s = 9.0 * iOrb.w * length(q) / length(r); // what is small keeps its shape, and grows with D
  gl_Position = projectionMatrix * (vec4(mat3(viewMatrix) * q, 1.0) + vec4(position.xy * s, 0.0, 0.0));
}`, /* glsl */ `
varying vec2 vQ;
varying float vT;
void main() {
  float r = dot(vQ, vQ);
  if (r > 1.0) discard;
  float len = length(vR), D = dopplerOf(vR / len);
  float g = (0.020 / (0.012 + r) - 0.0198) * (1.0 + 0.10 * sin(2.0 * vT));
  vec3 c = thermal(3000.0, D) * g * 7.0 * exp(-0.010 * len);
  gl_FragColor = vec4(uPost > 0.5 ? c : tone(c * uExposure), 1.0);
}`, { transparent: true, depthWrite: false, blending: AdditiveBlending });

/* ---------- jellyfish: they glow at one wavelength, 490 nm ---------- */
const JELLY = make(/* glsl */ `
attribute vec4 iJelly; // place, phase
varying vec3 vN, vL;
varying float vT;
void main() {
  float t = eyeTime() - length(iJelly.xyz - eyeAt()) / uC;
  float beat = sin(1.5 * t + iJelly.w * 6.0);
  vec3 q = position;
  float low = smoothstep(0.35, -0.2, q.y);
  if (q.y > -0.25) { q.xz *= 1.0 + 0.16 * beat * low; q.y *= 1.0 - 0.10 * beat; }
  else { float s = -q.y - 0.25; q.xz += 0.13 * s * vec2(sin(1.1 * t - 2.6 * s + iJelly.w * 9.0 + q.x * 9.0), cos(0.9 * t - 2.2 * s + iJelly.w * 5.0)); }
  float size = 0.55 + 0.5 * fract(iJelly.w * 3.7);
  vec3 at = iJelly.xyz + vec3(1.6 * sin(0.05 * t + iJelly.w * 7.0), 1.1 * sin(0.11 * t + iJelly.w * 5.0) + 0.07 * beat, 1.6 * cos(0.043 * t + iJelly.w * 3.0));
  vN = normal; vL = position; vT = t + iJelly.w * 9.0;
  place(at + q * size);
}`, /* glsl */ `
varying vec3 vN, vL;
varying float vT;
void main() {
  vec3 d = normalize(vR), n = normalize(vN);
  float len = length(vR), rim = pow(1.0 - abs(dot(d, n)), 2.0);
  float ribs = pow(0.5 + 0.5 * cos(atan(vL.x, vL.z) * 16.0), 6.0) * smoothstep(0.5, 0.0, vL.y);
  float run = pow(0.5 + 0.5 * sin(vL.y * 9.0 + vT * 1.8), 8.0);
  float g = vL.y > -0.25 ? 0.05 + 0.5 * rim + 0.35 * ribs * (0.4 + run) : 0.10 + 0.5 * run;
  float D = dopplerOf(d);
  vec3 c = line(490.0, D) * g * 0.75 + shift(vec3(0.75, 0.32, 0.62) * (0.25 * g + 0.05), vec2(0.2), D);
  c *= exp(-0.03 * len);
  gl_FragColor = vec4(uPost > 0.5 ? c : tone(c * uExposure) * 0.8, 1.0);
}`, { transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending });

/* ---------- what drifts in the water: it shows how the world streams by ---------- */
const SNOW = make(/* glsl */ `
attribute vec3 aSeed;
varying float vA;
uniform vec2 uScreen;
void main() {
  float t = eyeTime();
  vec3 q = position + vec3(0.10 * t, -0.05 * t, 0.06 * t) + 0.15 * sin(t * (0.2 + 0.3 * aSeed) + 40.0 * aSeed.yzx);
  vec3 r = (fract(q / 26.0 - eyeAt() / 26.0) - 0.5) * 26.0;
  vOwn = 1.0; vR = r;
  vec3 b = boost(r);
  float len = length(r), D = length(b) / len;
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * b, 1.0);
  float px = (0.008 + 0.014 * aSeed.x * aSeed.x) * projectionMatrix[1][1] * uScreen.y * 0.5 / len;
  gl_PointSize = clamp(px, 1.4, 14.0);
  vA = min(px * px / 1.96, 1.0) * smoothstep(13.0, 8.0, len) * smoothstep(0.3, 1.2, len) * (0.35 + 0.65 * aSeed.y);
}`, /* glsl */ `
varying float vA;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  vec3 d = normalize(vR), p = eyeAt() + vR;
  vec3 e = water(d) + KEY * 0.32 * shade1(p) * (0.3 + 1.2 * pow(max(dot(d, SUN), 0.0), 3.0)) * caustic(p, eyeTime(), 2.0);
  vec3 c = shift(e * vA * smoothstep(0.5, 0.1, length(q)) * 0.6, vec2(dot(e, LUM) * vA * 0.2), dopplerOf(d));
  gl_FragColor = vec4(uPost > 0.5 ? c : tone(c * uExposure), 1.0);
}`, { transparent: true, depthWrite: false, blending: AdditiveBlending }, { uScreen: { value: new Vector2(1280, 720) } });

/* ---------- geometry that is made here ---------- */
const instanced = (base, attributes, n) => {
  const g = new InstancedBufferGeometry();
  g.index = base.index;
  for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
  for (const k in attributes) g.setAttribute(k, new InstancedBufferAttribute(new Float32Array(attributes[k][0]), attributes[k][1]));
  g.instanceCount = n;
  return g;
};
let seed = 77;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const span = (a, b) => a + (b - a) * rnd();

function ribbons(blades, segments) {
  const [p, k, i] = [[], [], []];
  for (let b = 0; b < blades; b++) {
    const at = k.length / 3;
    for (let s = 0; s <= segments; s++) for (const e of [-1, 1]) { p.push(0, 0, 0); k.push(s / segments, e, b); }
    for (let s = 0; s < segments; s++) { const a = at + s * 2; i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('aK', new BufferAttribute(new Float32Array(k), 3));
  g.setIndex(i);
  return g;
}
function fish() {
  const body = new SphereGeometry(1, 10, 7).scale(0.24, 0.085, 0.028);
  const p = body.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); const k = x < 0 ? 1 + 1.4 * x : 1; p.setY(i, p.getY(i) * k); p.setZ(i, p.getZ(i) * (k * 0.9 + 0.1)); }
  body.computeVertexNormals();
  const tri = (v) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(v), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(v.map((_, i) => (i % 3 === 2 ? 1 : 0))), 3)); return g; };
  body.deleteAttribute('uv');
  return mergeGeometries([body.toNonIndexed(), tri([-0.20, 0, 0, -0.34, 0.10, 0, -0.29, 0, 0, -0.20, 0, 0, -0.29, 0, 0, -0.34, -0.10, 0, 0.05, 0.07, 0, -0.12, 0.05, 0, -0.10, 0.12, 0])]);
}
function submarine() {
  const parts = [];
  const add = (g, c, e = 0, move = [0, 0, 0]) => {
    g = g.index ? g.toNonIndexed() : g;
    g.deleteAttribute('uv');
    g.translate(...move);
    g.setAttribute('aCol', new BufferAttribute(Float32Array.from({ length: g.attributes.position.count * 4 }, (_, i) => [...c, e][i % 4]), 4));
    parts.push(g);
  };
  const lathe = (pts, n = 36) => new LatheGeometry(pts.map(([r, x]) => new Vector2(r, x)), n).rotateZ(-Math.PI / 2);
  const hull = [];
  for (let i = 0; i <= 26; i++) { const t = -1 + (2 * i) / 26; const x = t * 4.6; hull.push([Math.max(0.001, 1.35 * (1 - Math.abs(t) ** (t < 0 ? 2.2 : 3.4)) ** 0.62), x]); }
  add(lathe(hull), [0.86, 0.52, 0.06]);
  const [brass, dark] = [[0.55, 0.36, 0.14], [0.05, 0.06, 0.07]];
  for (const x of [-2.4, 0, 2.4]) add(new TorusGeometry(x ? 1.24 : 1.35, 0.05, 8, 48).rotateY(Math.PI / 2), brass, 0, [x, 0, 0]);
  add(new CylinderGeometry(0.62, 0.78, 1.15, 28, 4).scale(1.5, 1, 1), [0.86, 0.52, 0.06], 0, [0.3, 1.7, 0]);
  add(new TorusGeometry(0.62, 0.05, 8, 36).rotateX(Math.PI / 2).scale(1.5, 1, 1), brass, 0, [0.3, 2.28, 0]);
  add(new CylinderGeometry(0.05, 0.05, 1.3, 10, 3), brass, 0, [0.7, 2.9, 0]);
  add(new CylinderGeometry(0.06, 0.06, 0.35, 10).rotateZ(Math.PI / 2), brass, 0, [0.82, 3.5, 0]);
  for (const s of [-1, 1]) for (const x of [-1.7, -0.55, 0.6, 1.75]) {
    add(new TorusGeometry(0.30, 0.055, 8, 24), brass, 0, [x, 0.28, s * 1.31]);
    add(new CylinderGeometry(0.27, 0.27, 0.04, 20).rotateX(Math.PI / 2), [0.1, 0.08, 0.05], 0.8, [x, 0.28, s * 1.33]);
  }
  add(new SphereGeometry(0.62, 24, 14), [0.03, 0.05, 0.06], 0.10, [4.12, 0.1, 0]);
  add(new TorusGeometry(0.60, 0.07, 8, 32).rotateY(Math.PI / 2), brass, 0, [4.22, 0.1, 0]);
  add(new SphereGeometry(0.16, 14, 10), [1, 1, 1], 4, [4.35, -0.75, 0]);
  for (let k = 0; k < 4; k++) add(new CylinderGeometry(0.04, 0.10, 1.5, 6, 2).scale(3.2, 1, 0.5).translate(0, 0.72, 0).rotateX((k * Math.PI) / 2), [0.72, 0.20, 0.05], 0, [-3.9, 0, 0]);
  add(new TorusGeometry(0.85, 0.05, 8, 36).rotateY(Math.PI / 2), brass, 0, [-4.75, 0, 0]);
  for (let k = 0; k < 3; k++) add(new CylinderGeometry(0.02, 0.14, 0.82, 6).scale(0.4, 1, 1.6).translate(0, 0.42, 0).rotateX((k * 2 * Math.PI) / 3), dark, 0, [-4.75, 0, 0]);
  return mergeGeometries(parts);
}
function jelly() {
  const bell = [];
  for (let i = 0; i <= 12; i++) { const a = (i / 12) * 1.75; bell.push(new Vector2(0.5 * Math.sin(a) + 1e-3, 0.42 * Math.cos(a) - 0.05)); }
  const parts = [new LatheGeometry(bell, 32)];
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * 6.283, r = k % 3 ? 0.42 : 0.13, l = k % 3 ? 1.7 : 1.1;
    parts.push(new CylinderGeometry(k % 3 ? 0.007 : 0.035, 0.003, l, 5, 14, true).translate(r * Math.cos(a), -0.12 - l / 2, r * Math.sin(a)));
  }
  parts.forEach((g) => g.deleteAttribute('uv'));
  return mergeGeometries(parts);
}

async function unpack(url, progress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const total = +res.headers.get('content-length') || 3.3e6;
  let got = 0;
  const counted = res.body.pipeThrough(new TransformStream({ transform(chunk, to) { got += chunk.length; progress(Math.min(1, got / total)); to.enqueue(chunk); } }));
  // Some servers have unpacked it already on the way.
  const reader = counted.getReader();
  const chunks = [];
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); }
  const blob = new Blob(chunks);
  const first = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  if (first[0] !== 0x1f || first[1] !== 0x8b) return blob.arrayBuffer();
  return new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export const ORBS = [
  [0, 29], [-2, 23.5], [2, 17.5], [0, 11.5], [9.4, 14.2], [15, 21], [22.5, 13], [18, 3], [10, -3.8], [0, -4],
  [-9.4, -7.8], [-16, -3], [-19, 8], [-13, 15.5], [-2, 5], [1.5, -13], [-1, -21], [0, -29], [-9, -38], [-20.3, -44], [-15.8, -55], [15.8, -55], [20.3, -44], [4.5, -42],
];

export class Sea {
  group = new Group();
  time = 0; // s, by the clocks of the town
  way = [-70, 20, 45, -30, 60, -10]; // m, how far along its line each thing is

  async load(progress) {
    const [data, info] = await Promise.all([unpack('./world.bin.gz', progress), fetch('./world.json').then((r) => r.json())]);
    const [nv, ni] = new Uint32Array(data, 0, 2);
    let at = 8;
    const take = (T, n) => { const a = new T(data, at, n); at += a.byteLength; return a; };
    const g = new BufferGeometry();
    g.setAttribute('aPos', new BufferAttribute(take(Int16Array, nv * 4), 4, true));
    g.setAttribute('aNor', new BufferAttribute(take(Int8Array, nv * 4), 4, true));
    g.setAttribute('aCol', new BufferAttribute(take(Uint8Array, nv * 4), 4, true));
    g.setAttribute('aGi', new BufferAttribute(take(Uint8Array, nv * 4), 4, true));
    g.setAttribute('position', g.attributes.aPos);
    g.setIndex(new BufferAttribute(take(Uint32Array, ni), 1));
    this.info = info;
    const add = (geometry, material, order = 0) => { const m = new Mesh(geometry, material); m.frustumCulled = false; m.renderOrder = order; this.group.add(m); return m; };
    this.solid = add(g, STATIC);

    const quad = new BufferGeometry();
    quad.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.dome = add(quad, DOME, 5);

    // Kelp stands in a forest to the west, grass wherever there is sand.
    const { G, W, H, X0, Z0, heights, solid } = info.grid;
    const cell = (x, z) => Math.min(H - 1, Math.max(0, Math.round((z - Z0) / G))) * W + Math.min(W - 1, Math.max(0, Math.round((x - X0) / G)));
    this.ground = (x, z) => {
      const u = Math.min(W - 1.001, Math.max(0, (x - X0) / G)), v = Math.min(H - 1.001, Math.max(0, (z - Z0) / G));
      const [i, j] = [Math.floor(u), Math.floor(v)], [a, b] = [u - i, v - j], h = (k, l) => heights[(j + l) * W + i + k];
      return (h(0, 0) * (1 - a) + h(1, 0) * a) * (1 - b) + (h(0, 1) * (1 - a) + h(1, 1) * a) * b;
    };
    this.blocked = (x, z) => solid[cell(x, z)] === '1' || Math.hypot(x, z + 12) > 46;
    const paved = (x, z) => (Math.abs(x) < 7.4 && z < 36 && z > -30) || Math.hypot(x - info.plaza[0], z - info.plaza[1]) < 23.5;
    const [ka, ks] = [[], []];
    const plant = (x, z, h, w, c) => { ka.push(x, this.ground(x, z) - 0.05, z, rnd() * 6.3); ks.push(h, rnd() * 6.3, w, c); };
    for (let i = 0; i < 1500 && ka.length < 4 * 190; i++) {
      const a = rnd() * 6.283, r = 17 * Math.sqrt(rnd());
      const x = -29 + r * Math.cos(a), z = 2 + 1.7 * r * Math.sin(a);
      if (!paved(x, z) && !this.blocked(x, z)) plant(x, z, span(5, 13), span(0.10, 0.17), 0);
    }
    const kelp = ka.length / 4;
    add(instanced(ribbons(5, 18), { iAt: [ka, 4], iShape: [ks, 4] }, kelp), KELP);
    ka.length = ks.length = 0;
    const cos2 = (x, z) => Math.sin(x * 0.31 + 1) * Math.cos(z * 0.27) + 0.6 * Math.sin(x * 0.13 - z * 0.17);
    for (let i = 0; i < 9000 && ka.length < 4 * 1300; i++) {
      const [x, z] = [span(-38, 38), span(-40, 44)];
      if (!paved(x, z) && !this.blocked(x, z) && cos2(x, z) > 0.35) plant(x, z, span(0.35, 0.95), 0.016, 1);
    }
    add(instanced(ribbons(5, 4), { iAt: [ka, 4], iShape: [ks, 4] }, ka.length / 4), KELP);

    // Shoals 1 to 5; path 0 is the submarine's.
    this.lines = [[[0, 9.6, -12], [1, 0, -0.16], 5.2], [[3, 2.6, 12], [-0.5, 0, -1], 2.4], [[17, 3.6, 4], [0.35, 0, 1], 2.0], [[0, 6.4, -30], [1, 0.02, 0.3], 3.2], [[-13, 4.6, 0], [0.1, 0, -1], 2.9], [[6, 10.5, 10], [-1, 0, 0.4], 3.6]]
      .map(([x, d, w]) => ({ x: new Vector3(...x), d: new Vector3(...d).normalize(), w }));
    const [fa, fp] = [[], []];
    for (let k = 1; k < PATHS; k++) for (let i = 0; i < [0, 34, 40, 90, 60, 110][k]; i++) {
      const u = rnd() * 6.3, r = Math.sqrt(rnd());
      fa.push(4.5 * r * Math.cos(u) + span(-1.2, 1.2), 1.3 * r * Math.sin(u) * (k > 2 ? 1.2 : 0.7), span(-1.7, 1.7), rnd()); fp.push(k);
    }
    add(instanced(fish(), { iFish: [fa, 4], iPath: [fp, 1] }, fp.length), FISH);
    add(submarine(), SUB);

    const cs = info.clocks;
    const dial = new BufferGeometry();
    const [dp, di] = [[], []];
    for (let j = 0; j <= 8; j++) for (let i = 0; i <= 8; i++) dp.push(i / 4 - 1, j / 4 - 1, 0);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const a = j * 9 + i; di.push(a, a + 1, a + 9, a + 1, a + 10, a + 9); }
    dial.setAttribute('position', new BufferAttribute(new Float32Array(dp), 3));
    dial.setIndex(di);
    add(instanced(dial, { iClock: [cs.flatMap((c) => [...c.x, c.a]), 4], iR: [cs.map((c) => c.r), 1] }, cs.length), DIAL);

    const spots = [[8, 8, 12], [19, 6, 7], [-12, 8, -14], [-20, 6, 16], [6, 13, -34], [-9, 11, -48], [13, 9, -22], [-4, 15, 4], [25, 9, -10], [2, 12, 24]];
    add(instanced(jelly(), { iJelly: [spots.flatMap((s) => [...s, rnd()]), 4] }, spots.length), JELLY, 11);

    const n = 1500;
    const snow = new BufferGeometry();
    snow.setAttribute('position', new BufferAttribute(Float32Array.from({ length: n * 3 }, () => rnd() * 26), 3));
    snow.setAttribute('aSeed', new BufferAttribute(Float32Array.from({ length: n * 3 }, rnd), 3));
    this.snow = new Points(snow, SNOW);
    this.snow.frustumCulled = false;
    this.snow.renderOrder = 12;
    this.group.add(this.snow);

    // Orbs hang where there is room for them.
    this.orbs = ORBS.map(([x, z]) => {
      for (let r = 0; r < 4; r += 0.25) for (let a = 0; a < 6.28; a += 0.5) { const [u, v] = [x + r * Math.cos(a), z + r * Math.sin(a)]; if (!this.blocked(u, v)) return { x: new Vector3(u, this.ground(u, v) + 1.25, v), left: true }; }
      return { x: new Vector3(x, 1.5, z), left: true };
    });
    const at4 = this.orbs.flatMap((o) => [o.x.x, o.x.y, o.x.z, 0.15]);
    this.orbMesh = add(instanced(new IcosahedronGeometry(1, 3), { iOrb: [at4, 4] }, this.orbs.length), ORB, 1);
    const card = new BufferGeometry();
    card.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    card.setIndex([0, 1, 2, 0, 2, 3]);
    this.haloMesh = add(instanced(card, { iOrb: [at4, 4] }, this.orbs.length), HALO, 10);
  }

  /** What is drawn once: the shadow of all that stands still, and a loop of the light under waves. */
  prepare(renderer, small) {
    const xr = renderer.xr.enabled;
    renderer.xr.enabled = false;
    const size = small ? 2048 : 4096;
    const target = new WebGLRenderTarget(size, size, { format: RedFormat });
    target.depthTexture = new DepthTexture(size, size, UnsignedIntType);
    target.depthTexture.compareFunction = LessEqualCompare;
    target.depthTexture.minFilter = target.depthTexture.magFilter = LinearFilter;
    const camera = new OrthographicCamera(-52, 52, 52, -52, 1, 190);
    camera.position.set(...S.SUN).multiplyScalar(95).add(new Vector3(0, 3, -16));
    camera.lookAt(0, 3, -16);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    sea.uToSun.value.makeTranslation(0.5, 0.5, 0.5).scale(new Vector3(0.5, 0.5, 0.5)).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
    const mesh = new Mesh(this.solid.geometry, new ShaderMaterial({
      vertexShader: `attribute vec4 aPos; void main() { gl_Position = projectionMatrix * viewMatrix * vec4(aPos.xyz * ${S.HALF.toFixed(1)}, 1.0); }`,
      fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }', side: DoubleSide, polygonOffset: true, polygonOffsetFactor: 2.5, polygonOffsetUnits: 4,
    }));
    mesh.frustumCulled = false;
    const scene = new Scene();
    scene.add(mesh);
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, camera);
    sea.uShadow.value = target.depthTexture;

    const [n, layers] = [small ? 192 : 256, small ? 32 : 48];
    const loop = new WebGL3DRenderTarget(n, n, layers, { format: RedFormat, type: HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
    loop.texture.wrapS = loop.texture.wrapT = loop.texture.wrapR = RepeatWrapping;
    const m = 220;
    const [p, idx] = [[], []];
    for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) p.push((i / m) * 1.5 - 0.25, (j / m) * 1.5 - 0.25, 0);
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const a = j * (m + 1) + i; idx.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); }
    const sheet = new BufferGeometry();
    sheet.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
    sheet.setIndex(idx);
    // Waves that repeat in space and in time, and where they send straight light.
    const waves = [[1, 2, 1], [2, -1, 1], [-2, 2, 1], [3, 1, 2], [-1, 3, 2], [2, 3, 2], [-3, 2, 2], [4, -1, 2], [1, -4, 3], [-4, -3, 3], [5, 2, 3], [-2, 5, 3], [3, -5, 3]];
    const wave = new ShaderMaterial({
      uniforms: { uT: { value: 0 } }, depthTest: false, depthWrite: false, transparent: true, blending: AdditiveBlending, side: DoubleSide,
      vertexShader: `uniform float uT; varying vec4 vJ;
void main() {
  vec2 p = position.xy, g = vec2(0.0); vec3 h = vec3(0.0); // slope, and its derivatives
  ${waves.map(([a, b, w], i) => `{ vec2 k = 6.2831853 * vec2(${a}.0, ${b}.0); float s = dot(k, p) + 6.2831853 * ${w}.0 * uT + ${(i * 2.4).toFixed(2)}; float a = ${(0.00052 / Math.hypot(a, b) ** 1.25).toFixed(7)}; g += a * k * cos(s); h -= a * sin(s) * vec3(k.x * k.x, k.x * k.y, k.y * k.y); }`).join('\n  ')}
  vJ = vec4(1.0 + h.x, h.y, h.y, 1.0 + h.z);
  gl_Position = vec4((p + g) * 2.0 - 1.0, 0.0, 1.0);
}`,
      fragmentShader: 'varying vec4 vJ; void main() { gl_FragColor = vec4(min(1.0 / max(abs(vJ.x * vJ.w - vJ.y * vJ.z), 0.09), 9.0), 0.0, 0.0, 1.0); }',
    });
    wave.blending = AdditiveBlending;
    wave.premultipliedAlpha = true;
    const wm = new Mesh(sheet, wave);
    wm.frustumCulled = false;
    const ws = new Scene();
    ws.add(wm);
    const wc = new Camera();
    const clear = renderer.getClearAlpha();
    renderer.setClearColor(0x000000, 0);
    for (let i = 0; i < layers; i++) {
      wave.uniforms.uT.value = i / layers;
      loop.texture.generateMipmaps = i === layers - 1;
      renderer.setRenderTarget(loop, i);
      renderer.clear();
      renderer.render(ws, wc);
    }
    renderer.setClearAlpha(clear);
    renderer.setRenderTarget(null);
    sea.uCaustic.value = loop.texture;
    renderer.xr.enabled = xr;
  }

  /** Move on by dt seconds of the world. */
  update(dt, c) {
    this.time += dt;
    this.lines?.forEach((l, i) => {
      const b = l.w / Math.sqrt(c * c + l.w * l.w); // the same push, whatever light does
      const L = i ? 150 : 190;
      this.way[i] = ((this.way[i] + b * c * dt + L / 2) % L) - L / 2;
      paths.uPathAt.value[i].copy(l.x).addScaledVector(l.d, this.way[i]);
      paths.uPathB.value[i].copy(l.d).multiplyScalar(Math.max(b, 1e-6));
    });
  }

  take(i) {
    this.orbs[i].left = false;
    this.show(i, 0);
  }
  show(i, size) {
    for (const m of [this.orbMesh, this.haloMesh]) { const a = m.geometry.attributes.iOrb; a.setW(i, size); a.needsUpdate = true; }
  }
  reset() { this.orbs.forEach((o, i) => { o.left = true; this.show(i, 0.15); }); }

  flash(x, t) {
    const v = sea.uFlash.value;
    v.unshift(v.pop());
    v[0].set(x.x, x.y, x.z, t);
  }
  /** Flashes long gone cost nothing. */
  tidy(t, c) { for (const v of sea.uFlash.value) if (v.w > -1e8 && t - v.w > 4 + 240 / c) v.w = -1e9; }

  setScreen(w, h) { SNOW.uniforms.uScreen.value.set(w, h); }
}
