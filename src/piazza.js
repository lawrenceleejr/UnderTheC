// The piazza: everything one walks through. All of it is lit in the frame in which it is
// at rest; only then is it seen from mine (glsl.js).
import { leaves } from './leaves.js';
import { Sparks } from './sparks.js';
import { Show } from './ladder.js';
import { Rockets } from './rockets.js';
import { trolley } from './trolley.js';
import { Train } from './train.js';
import {
  AdditiveBlending, BackSide, BoxGeometry, Camera, CubeCamera, CustomBlending, HalfFloatType, LinearMipmapLinearFilter, OneFactor, SrcAlphaFactor, WebGLCubeRenderTarget, ZeroFactor, BufferAttribute, BufferGeometry, DepthTexture, DoubleSide, Group, IcosahedronGeometry, InstancedBufferAttribute,
  InstancedBufferGeometry, LessEqualCompare, LinearFilter, Matrix4, Mesh, NearestFilter, OrthographicCamera, Points, RedFormat, Scene, ShaderMaterial, Sphere, SphereGeometry, UnsignedShortType,
  Vector2, Vector3, WebGLRenderTarget,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { day, rel, REL, COLOUR, DAY, FACE, PLACE } from './glsl.js';
import { file } from './files.js';
import { FLOOR, sunOnFloor } from './floor.js';
import { coarser, inParts, inView, inViewMoving, sight } from './parts.js';
import { unpack } from './unpack.js';
import * as S from './daylight.js';
import { lit, relight, LIT_BY } from './sunlit.js';

const VERT = `${REL}${PLACE}`;
const FRAG = `${REL}${COLOUR}${DAY}
varying vec3 vR;
varying float vOwn;
/** The end of every surface: the air in between, then my motion. */
vec4 finish(vec3 c, vec2 x, vec4 ink) {
  float len = length(vR);
  vec3 d = vR / len;
  through(c, x, eyeAt(), d, len);
  c = shift(c, x, dopplerOf(d) * vOwn);
  return develop(mix(c, ink.rgb * (0.35 + 1.5 * dot(c, vec3(0.2126, 0.7152, 0.0722))), ink.a));
}
vec4 finish(vec3 c, vec2 x) { return finish(c, x, vec4(0.0)); }
/** Light from all around, for things that move or are many and so are not in the bake. */
vec3 ambient(vec3 n) { return mix(vec3(0.34, 0.27, 0.17), vec3(0.40, 0.47, 0.62), 0.5 + 0.5 * n.y); }
vec3 reflection(vec3 r) { return r.y > 0.0 ? heaven(r) : mix(heaven(vec3(r.x, 0.0, r.z)), vec3(0.32, 0.25, 0.15), smoothstep(0.0, -0.12, r.y)); }
#ifdef WORN
vec3 mirror(vec3 r) { return textureCube(uMirror, r).rgb; }
#else
vec3 mirror(vec3 r) { return reflection(r); }
#endif
`;
const maps = { uMirror: { value: null }, uAir: { value: null }, uClouds: { value: null } };
/** Each material has a twin for a headset, with the same uniforms: its program has nothing in it that is switched off in there, and looks up what it can. */
export const make = (vertex, fragment, extra = {}, uniforms = {}) => {
  const o = { uniforms: { ...day, ...uniforms, ...maps }, vertexShader: VERT + vertex, fragmentShader: FRAG + fragment, ...extra }, m = new ShaderMaterial(o);
  m.twin = new ShaderMaterial({ ...o, defines: { ...extra.defines, WORN: 1 } }); m.twin.twin = m; return m;
};

/* ---------- all that stands still ---------- */
const STATIC = make(/* glsl */ `
attribute vec4 aPos, aNor, aCol, aGi;
varying vec3 vN, vC;
varying vec4 vGi;
varying float vIr;
flat varying int vMat;
void main() {
  vN = aNor.xyz; vC = aCol.rgb * aCol.rgb; vIr = aCol.a;
  vGi = vec4(aGi.rgb * aGi.rgb * ${S.GI_MAX.toFixed(2)}, aGi.a);
  int w = int(aPos.w * 32767.0 + 0.5); // +100: far out
  vMat = w % 100;
  vec3 X = aPos.xyz * (w > 99 ? ${(2 * S.HALF).toFixed(1)} : ${S.HALF.toFixed(1)});
  if (vMat == 5) { // a banner hangs from its beam and moves in the wind, as it was when its light left
    float t = eyeTime() - length(X - eyeAt()) / uC, h = max(5.6 - X.y, 0.0) / 2.9, a = 1.7 * t - 2.2 * X.y + 1.1 * X.z, b = 0.6 * t + 0.35 * X.z;
    X.x += h * h * (0.075 * sin(a) + 0.11 * sin(b)); vN = normalize(vN - vec3(0.0, sign(vN.x) * h * h * 0.165 * cos(a), -sign(vN.x) * h * h * 0.08 * cos(a)));
  }
  place(X);
}`, /* glsl */ `
varying vec3 vN, vC;
varying vec4 vGi;
varying float vIr;
flat varying int vMat;
vec4 tri(vec3 p, vec3 n, float s) {
#ifdef WORN
  vec3 k = n * n; k *= k; return k.y > k.x + k.z ? texture2D(uGrain, p.xz * s) : k.x > k.z ? texture2D(uGrain, p.zy * s) : texture2D(uGrain, p.xy * s);
#else
  vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z;
  if (uFine < 0.5) { return w.y > 0.5 ? texture2D(uGrain, p.xz * s) : w.x > w.z ? texture2D(uGrain, p.zy * s) : texture2D(uGrain, p.xy * s); }
  return w.x * texture2D(uGrain, p.zy * s) + w.y * texture2D(uGrain, p.xz * s) + w.z * texture2D(uGrain, p.xy * s);
#endif
}
void main() {
  vec3 eye = eyeAt(), p = eye + vR, n = normalize(vN), m = n;
  float dist = length(vR), t = eyeTime() - dist / uC;
  vec3 view = vR / dist, c = vC, gi = vGi.rgb * (1.1 + 0.4 * vGi.a); // under an open sky the shadows are a little lighter than they would be
  float metal = 0.0, thin = 0.0, gloss = 0.0, near = 1.0 - smoothstep(9.0, 28.0, dist);
#ifdef WORN
  beside = smoothstep(16.0, 8.0, dist);
#endif
  if (vMat == 6) { gl_FragColor = develop(thermal(2700.0, dopplerOf(view)) * 700.0); return; }
  if (vMat == 0) { // a field at the end of summer, and gravel along the rails
    vec4 a = texture2D(uGrain, p.xz * 0.031), b = texture2D(uGrain, p.xz * 0.47), e = texture2D(uGrain, p.xz * 2.7);
    c = mix(c, vec3(0.42, 0.30, 0.095), smoothstep(0.35, 0.70, a.r * 0.7 + b.r * 0.3));
    c = mix(c, vec3(0.13, 0.17, 0.045), smoothstep(0.50, 0.75, a.a * 0.6 + b.g * 0.35));
    float bed = smoothstep(1.9, 1.5, abs(p.z - 6.0) + 0.5 * (b.r - 0.5)), pave = smoothstep(9.2, 7.6, abs(p.x) + 1.2 * (b.r - 0.5)) * step(-30.0, p.z) * step(p.z, 37.0);
    float gravel = max(bed, max(pave * 0.8, smoothstep(24.5, 22.5, length(p.xz - vec2(0.0, -42.0)) + 1.5 * (b.r - 0.5))));
    c = mix(c, mix(vec3(0.40, 0.34, 0.26), vec3(0.60, 0.53, 0.43), e.b) * (0.75 + 0.5 * b.g), gravel);
    float straw = texture2D(uGrain, p.xz * vec2(1.9, 0.63) + 0.2 * b.rg).g; // short grass, combed by the wind
    m = bump(n, relief(p, n, 0.47, near * vec2(0.022 * (1.0 - gravel), 0.0)) + relief(p, n, 2.7, near * vec2(0.007 * (1.0 - gravel), 0.009 * gravel)));
    c *= mix(0.60 + 0.52 * straw + 0.35 * smoothstep(0.55, 0.75, straw) * (1.0 - smoothstep(12.0, 50.0, dist)), 0.70 + 0.55 * e.b, gravel);
  } else if (vMat == 1) { // travertine: veins, holes and weather
    vec4 a = tri(p, n, 0.11), b = tri(p * vec3(1.0, 1.9, 1.0), n, 0.73); // its beds lie flat, and so do its holes
    float some = smoothstep(0.46, 0.66, a.r + 0.25 * (b.a - 0.5)) * (p.y < 0.6 ? 0.45 : 1.0), pits = smoothstep(0.40, 0.08, b.b) * some;
    m = bump(n, relief(p * vec3(1.0, 1.9, 1.0), n, 0.73, near * vec2(0.0045, 0.0080 * some * smoothstep(0.75, 0.35, b.b))));
    float wet = smoothstep(0.58, 0.72, a.r + 0.16 * (b.r - 0.5) + 0.05 * (b.b - 0.5)) * smoothstep(0.985, 0.998, n.y) * step(p.y, 0.6); // it has rained: a few stones are still damp, and shine a little more
    c *= 0.72 + 0.36 * a.g + 0.34 * a.r - 0.36 * pits * (1.0 - wet);
    c *= mix(vec3(1.0), vec3(0.82, 0.72, 0.60), smoothstep(0.72, 0.9, b.a) * 0.5);
    // Rain runs down it and leaves it dark; lichen likes what faces the sky.
    float run = smoothstep(0.52, 0.80, texture2D(uGrain, vec2(p.x + p.z, p.y * 0.07) * 0.55).r + 0.10 * (b.r - 0.5)) * (1.0 - abs(n.y));
    c *= 1.0 - 0.42 * run;
    c = mix(c, vec3(0.30, 0.27, 0.15), (p.y < 0.6 ? 0.12 : 0.55) * smoothstep(0.58, 0.74, a.r * 0.75 + 0.25 * b.g + 0.10 * n.y));
    gloss = 0.35 * smoothstep(0.8, 1.0, n.y) + 0.30 * wet;
    c *= mix(vec3(1.0), vec3(0.82, 0.84, 0.87), wet); m = normalize(mix(m, n, 0.7 * wet));
  } else if (vMat == 2) {
    vec4 a = tri(p, n, 0.16), b = tri(p, n, 0.9);
    m = bump(n, relief(p, n, 0.16, near * vec2(0.12, 0.05)) + relief(p, n, 0.9, near * vec2(0.02, 0.0)));
    c *= 0.55 + 0.9 * b.g;
  } else if (vMat == 3) { // leaves: a rough skin that the light gets into
    vec4 b = tri(p, n, 0.45), e = tri(p * vec3(1.0, 0.45, 1.0), n, 1.3);
    float h = clamp(1.25 * e.g + 0.9 * (b.r - 0.5), 0.0, 1.0);
    m = bump(n, relief(p, n, 0.9, vec2(0.030, 0.0) * (1.0 - smoothstep(20.0, 60.0, dist))));
    c *= 0.25 + 1.9 * h * h * h;
    c *= mix(vec3(1.0), vec3(1.5, 1.05, 0.7), smoothstep(0.45, 0.7, b.g));
    gi *= 0.35 + 1.1 * h;
    c *= 1.0 - 0.6 * near;
    thin = 0.35;
  } else if (vMat == 4) { // bronze: bright where it is touched, green where it is not
    vec4 a = tri(p, n, 0.55), b = tri(p, n, 2.1);
    float green = smoothstep(0.46, 0.70, a.r + 0.25 * (0.6 - vGi.a) + 0.15 * (b.g - 0.5)) * step(0.05, c.r - c.b);
    m = bump(n, relief(p, n, 2.1, near * vec2(0.0025, 0.0)));
    c = mix(c, vec3(0.13, 0.33, 0.27) * (0.6 + 0.7 * b.g), green * 0.8);
    metal = 1.0 - green * 0.9;
  } else if (vMat == 7) { // oranges
    m = bump(n, relief(p, n, 5.0, near * vec2(0.0, 0.0012)));
    gloss = 0.8; thin = 0.1;
  } else if (vMat == 8) { // boards
    float u = abs(n.z) > abs(n.x) ? p.x : p.z, v = abs(n.y) > 0.6 ? p.z : p.y;
    if (abs(n.y) > 0.6) u = p.x;
    vec4 g = texture2D(uGrain, vec2(u * 2.2, v * 0.13)), w = texture2D(uGrain, vec2(u * 7.0, v * 0.7));
    c *= (0.70 + 0.5 * g.r) * (0.75 + 0.45 * w.b);
    c *= 1.0 - 0.6 * smoothstep(0.44, 0.48, abs(fract(u / 0.19) - 0.5)) * near;
    gloss = 0.10;
  } else { // cloth
    vec2 q = vec2(p.z - 2.0 - 4.0 * floor((p.z - 2.0) / 4.0 + 0.5), p.y - 2.72), w = fwidth(p.zy) + 1e-4; // across, and up from the hem
    c *= 0.95 + 0.10 * (sin(q.y * 240.0) * smoothstep(0.012, 0.004, w.y) + 0.5 * sin(q.x * 260.0) * smoothstep(0.012, 0.004, w.x)) + 0.16 * (tri(p, n, 0.8).g - 0.5);
    // A border in gold thread, and a light cone: the future and the past of one event.
    vec2 k = abs(q - vec2(0.0, 1.45)); float e = w.x + w.y, rim = min(0.545 - abs(q.x), min(q.y - 0.10, 2.72 - q.y));
    float gold = max(smoothstep(e, 0.0, abs(rim) - 0.014), smoothstep(e, 0.0, max(abs(k.x - k.y) - 0.016, k.y - 0.34)) + smoothstep(e, 0.0, abs(length(k * vec2(1.0, 3.4) - vec2(0.0, 0.34 * 3.4)) - 0.34) * 0.6 - 0.008));
    c = mix(0.68 * c, vec3(0.78, 0.50, 0.15) * (0.8 + 0.4 * sin(q.x * 180.0 + q.y * 180.0) * smoothstep(0.012, 0.004, e)), min(gold, 1.0) * 0.9); gloss = 0.8 * min(gold, 1.0);
    thin = 0.50;
  }
  gi *= 1.0 + 0.5 * (m.y - n.y);
  float k = dot(m, SUN), sun = k <= 0.0 ? 0.0 : ${FLOOR('vMat', 'p', 'n')} ? floorSun(p) : shadow(p + n * 0.03);
  vec3 e = gi + echo(p, m, t) + KEY * max(k, 0.0) * sun;
  if (thin > 0.0) e += KEY * thin * max(0.15 - k, 0.0) * (vMat == 5 ? shadow(p + SUN * 0.10) : 0.5 * vGi.a);
  vec3 L = c * e * (1.0 - 0.85 * metal);
  vec3 r = reflect(view, m);
  if (metal > 0.0) {
    vec3 s = mirror(r) * (0.25 + 0.9 * vGi.a) + KEY * 7.0 * pow(max(dot(r, SUN), 0.0), 60.0) * shadow(p + n * 0.05);
    L += metal * c * s * 1.25;
  } else if (gloss > 0.0 || vMat == 3) { // worn stone shines at a glance
    float f = 0.03 + 0.5 * pow(1.0 - max(dot(-view, m), 0.0), 5.0);
    L += (vMat == 3 ? 0.35 : gloss) * f * (mirror(r) * vGi.a + KEY * 3.0 * pow(max(dot(r, SUN), 0.0), 14.0) * sun);
  }
  vec2 x = vec2(vIr, 0.35 * c.b + 0.04) * dot(e, LUM);
  gl_FragColor = finish(L, x, metric(p, n, uGamma * (dist + dot(uBeta, vR)) / uC));
}`);

/* ---------- the sky: exact for every pixel, as it is only a direction ---------- */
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
  vec3 c = firmament(d);
  vec2 x = vec2(0.75, 0.45) * dot(c, LUM);
  // Of the sun in the air before it one sees too little here to look for shadows in it.
  float s = max(dot(d, SUN), 0.0); c += KEY * (0.10 + 0.9 * s * s * s * s + 1.6 * pow(s, 24.0)) * 0.018;
  gl_FragColor = develop(shift(c, x, dopplerOf(d)));
}`, { depthWrite: false, depthFunc: 3 });

/* ---------- grass ---------- */
const GRASS = make(/* glsl */ `
attribute vec3 aK; // along 0..1, side, blade
attribute vec4 iAt, iShape; // place, turn; height, phase, width, color
varying vec3 vN;
varying vec4 vK;
void main() {
  vec3 base = iAt.xyz;
  float s = aK.x, a = iAt.w + aK.z * 2.39996;
  float t = eyeTime() - length(base - eyeAt()) / uC;
  float h = iShape.x * (0.55 + 0.45 * fract(sin(aK.z * 91.7 + iShape.y) * 47.0));
  vec2 out_ = vec2(cos(a), sin(a));
  float gust = 0.6 + 0.4 * sin(0.35 * t + 0.09 * base.x + 0.05 * base.z);
  vec2 wind = vec2(0.8, 0.45) * gust * (0.16 + 0.10 * sin(1.9 * t + 0.35 * base.x + 0.21 * base.z) + 0.04 * sin(5.3 * t + iShape.y));
  vec2 off = out_ * (0.05 + 0.10 * iShape.x) * (0.4 + s) + (out_ * 0.30 + wind) * h * s * s;
  float bloom = step(0.955, fract(sin(aK.z * 37.1 + iShape.y * 5.3) * 91.0)) * step(iShape.w, 0.62); // some are poppies
  float w = mix(iShape.z * (1.0 - 0.88 * s), s > 0.9 ? 0.038 : s > 0.6 ? 0.010 : 0.005, bloom);
  vec3 side = vec3(-out_.y, 0.0, out_.x);
  vec3 X = base + vec3(off.x, h * s * (1.0 - 0.16 * s), off.y) + side * w * aK.y;
  vN = normalize(vec3(out_.x, 0.55, out_.y));
  vK = vec4(s, aK.y, bloom > 0.5 ? 2.0 : iShape.w, fract(aK.z * 0.37 + iShape.y));
  place(X);
}`, /* glsl */ `
varying vec3 vN;
varying vec4 vK;
void main() {
  vec3 p = eyeAt() + vR, n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
  float t = eyeTime() - length(vR) / uC;
  vec3 c = mix(vec3(0.15, 0.20, 0.045), vec3(0.62, 0.43, 0.14), clamp(vK.z + 0.5 * vK.x * vK.w, 0.0, 1.0)) * (0.35 + 0.9 * vK.x) * (0.8 + 0.4 * vK.w);
  if (vK.z > 1.5) c = mix(vec3(0.10, 0.15, 0.04), vec3(0.80, 0.045, 0.02), smoothstep(0.70, 0.76, vK.x));
  float k = dot(n, SUN), sh = shade1(p + vec3(0.0, 0.05, 0.0));
  vec3 e = ambient(vec3(0.0, 1.0, 0.0)) * (0.35 + 0.65 * vK.x) + KEY * sh * (0.25 + 0.55 * abs(k)) + echo(p, vec3(0.0, 1.0, 0.0), t);
  gl_FragColor = finish(c * e, vec2(0.95, 0.03) * dot(e, LUM)); // leaves are bright in the infrared
}`, { side: DoubleSide });

/* ---------- things that move: birds and the tram ---------- */
const PATHS = 4;
const paths = { uPathAt: { value: Array.from({ length: PATHS }, () => new Vector3()) }, uPathB: { value: Array.from({ length: PATHS }, () => new Vector3(1e-6, 0, 0)) }, uPathFade: { value: new Float32Array(PATHS) } };
const MOVING = /* glsl */ `
uniform vec3 uPathAt[${PATHS}], uPathB[${PATHS}];
uniform float uPathFade[${PATHS}];
/** q and the normal are measured at rest with the thing; it moves along its own x, and is shorter in the world. */
void fly(int k, vec3 q, vec3 nor, out vec3 X, out vec3 N) {
  vec3 b = uPathB[k];
  vec3 f = normalize(b), s = normalize(cross(f, vec3(0.0, 1.0, 0.0))), u = cross(s, f);
  float g = 1.0 / sqrt(1.0 - dot(b, b));
  X = uPathAt[k] + f * (q.x / g) + u * q.y + s * q.z;
  N = normalize(f * nor.x + u * nor.y + s * nor.z);
}`;
const BIRD = make(/* glsl */ `
${MOVING}
attribute vec4 iBird; // offset in the flock, phase
attribute float iPath;
varying vec3 vN, vL;
void main() {
  int k = int(iPath + 0.5);
  float t = eyeTime() - length(uPathAt[k] - eyeAt()) / uC;
  float glide = smoothstep(-0.2, 0.5, sin(0.5 * t + 9.0 * iBird.w)), flap = sin(13.0 * t + 40.0 * iBird.w) * glide + 0.22 * (1.0 - glide);
  vec3 q = position * 1.15 * uPathFade[k];
  q.y += abs(position.z) * (0.85 * flap) - position.z * position.z * 0.5;
  vec3 o = iBird.xyz + vec3(0.9 * sin(0.4 * t + 9.0 * iBird.w), 0.7 * sin(0.6 * t + 17.0 * iBird.w), 0.9 * cos(0.35 * t + 5.0 * iBird.w));
  vec3 X;
  fly(k, q + o, normal, X, vN);
  vL = position;
  placeMoving(X, uPathB[k]);
}`, /* glsl */ `
varying vec3 vN, vL;
void main() {
  vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 c = mix(vec3(0.70, 0.66, 0.62), vec3(0.10, 0.11, 0.14), smoothstep(0.24, 0.40, abs(vL.z)));
  vec3 e = ambient(n) + KEY * (max(dot(n, SUN), 0.0) + 0.35 * max(-dot(n, SUN), 0.0));
  gl_FragColor = finish(c * e, vec2(0.6, 0.3) * dot(e, LUM));
}`, { side: DoubleSide }, paths);
const TRAM_V = /* glsl */ `
${MOVING}
attribute vec4 aCol; // color; and 0 paint, 0.3 metal, 1 glass, -0.35 indoors, -0.65 a soft light, -1 the headlight
varying vec3 vN, vC, vL;
varying float vE;
void main() {
  vec3 X;
  fly(0, position, normal, X, vN);
  vC = aCol.rgb; vE = aCol.a; vL = position;
  placeMoving(X, uPathB[0]);
}`, TRAM_F = /* glsl */ `
${LIT_BY}varying vec3 vN, vC, vL;
varying float vE;
void main() {
  vec3 p = eyeAt() + vR, n = normalize(vN), d = met(normalize(vR)), c = vC; // n and d: as for the tram itself
  float t = eyeTime() - length(vR) / uC;
  if (vE < -0.8) { gl_FragColor = develop(thermal(2900.0, dopplerOf(normalize(vR)) * vOwn) * 900.0); return; }
  if (vE < -0.5) { gl_FragColor = finish(c * 3.2, vec2(1.4, 0.05) * c.r); return; }
  if (vE < -0.2) { // indoors: a warm lamp every two meters, daylight from all sides, and the sun where a window lets it in
    float k = (abs(fract(vL.x / 2.04) - 0.5) * 2.04); // m along to the nearest lamp
    vec3 q = vec3(k, 2.5 - vL.y, vL.z); float l = dot(q, q) + 0.12;
    vec2 w = vL.xy + SUN.xy * ((sign(SUN.z) * 1.05 - vL.z) / SUN.z); // where the way to the sun passes the wall
    float open = step(1.6, w.y) * step(w.y, 2.42) * step(abs(w.x), 2.97) * step(abs(fract(w.x / 1.02) - 0.5), 0.41) * step(0.012, abs(w.y - 2.12));
    vec3 e = ambient(n) * 0.30 + ambient(vec3(0.0, 0.2, sign(n.z + 1e-4))) * 0.22 + vec3(1.0, 0.62, 0.30) * 0.42 * (0.35 + 0.65 * max(-n.y * 0.0 + dot(n, normalize(vec3(0.0, 2.5 - vL.y, -vL.z))), 0.0)) / l + KEY * max(dot(n, SUN), 0.0) * open * shadow(p);
    gl_FragColor = finish(c * e, vec2(0.7, 0.1) * dot(e, LUM)); return;
  }
  bool metal = vE > 0.15 && vE < 0.5, paint = abs(vE) < 0.1;
  // Marks along the skirt, a meter apart by the tram's own rulers.
  if (paint && abs(vL.y - 0.78) < 0.07 && abs(vL.z) > 1.0) c = mix(c, vec3(0.93, 0.86, 0.68), smoothstep(0.032, 0.024, abs(fract(vL.x + 0.5) - 0.5)));
  if (paint && abs(vL.z) > 1.0 && vL.y < 1.45) { // a gold line, and a thin one inside it
    vec2 b = vec2(3.06 - abs(vL.x), min(vL.y - 0.90, 1.40 - vL.y)); float m = min(b.x, b.y), a = max(fwidth(vL.y) + 0.7 * fwidth(vL.x) * step(b.x, b.y), 1e-4); // m to a pixel
    if (abs(vL.x) < 3.19) c = mix(c, vec3(0.80, 0.55, 0.17), max(clamp((0.008 - abs(m)) / a + 0.5, 0.0, 1.0) * min(1.0, 0.016 / a), clamp((0.0035 - abs(m - 0.030)) / a + 0.5, 0.0, 1.0) * min(1.0, 0.007 / a)));
  }
  float up = smoothstep(0.0, 1.0, vL.y), under = 0.35 + 0.65 * smoothstep(0.30, 0.75, vL.y);
  vec3 e = ambient(n) * (0.25 + 0.75 * up) * under + KEY * max(dot(n, SUN), 0.0) * shadow(p + n * 0.05) * (vL.y < 0.62 && abs(vL.z) < 0.9 ? 0.25 : 1.0) + echo(p, n, t);
  vec3 r = reflect(d, n); float side = pow(1.0 - max(dot(-d, n), 0.0), 5.0), sun = max(dot(r, SUN), 0.0) * 1.0;
  if (vE > 0.5) { // a pane: what it mirrors, and through it what is behind
    float f = 0.06 + 0.9 * side; vec3 L = f * (min(mirror(r), 5.0) + KEY * 6.0 * pow(sun, 700.0) * shadow(p + n * 0.05));
    gl_FragColor = vec4(finish(L, vec2(0.7, 0.2) * dot(L, LUM)).rgb, (1.0 - f) * 0.90); return;
  }
  vec3 f = metal ? c + (1.0 - c) * side * 0.6 : vec3(0.045 + 0.75 * side);
  vec3 gloss = metal ? KEY * 0.7 * pow(sun, 40.0) : KEY * 1.5 * pow(sun, 120.0);
  vec3 L = c * e * (metal ? 0.35 : 1.0) + f * (min(mirror(r), 5.0) * under * (metal ? 0.8 : 1.0) + gloss * shadow(p + n * 0.05));
  vec2 x = vec2(0.7, 0.2) * dot(e, LUM);
  gl_FragColor = finish(L, x);
}`;
const PANE = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: SrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor }; // over what is behind it
const tram = { ...paths, ...lit() }, TRAM = make(TRAM_V, TRAM_F, {}, tram), PANES = make(TRAM_V, TRAM_F, PANE, tram);

/* ---------- clocks: all of them agree, in the world's frame ---------- */
const DIAL = make(/* glsl */ `
attribute vec4 iClock; // center, turn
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
${FACE}
void main() {
  float r = length(vQ), e = fwidth(r) + 1e-4;
  if (r > 1.0) discard;
  vec3 eye = eyeAt(), p = eye + vR;
  float t = when(vR); // when this light left the clock
  float now = t + uDay + (t < uZero.x ? uZero.y : 0.0); // the time of day; all were set at one instant of the town; the news of it comes with the light
  vec2 ink = face(vQ / 0.97, handsAt(now), e);
  vec3 g = ambient(vN) + echo(p, vN, t);
  float glow = 1.15 - 0.45 * r * r;
  vec3 c = vec3(0.90, 0.89, 0.85) * (g * 0.7 + 1.3 * glow * vec3(1.0, 0.92, 0.78) + KEY * max(dot(vN, SUN), 0.0) * 0.8 * shadow(p + vN * 0.12));
  c = mix(c, vec3(0.012), ink.x);
  c = mix(c, vec3(1.25, 0.035, 0.03), ink.y);
  // It lies deep in its case, behind glass.
  vec3 d = vR / length(vR), m = reflect(d, vN); float f = 0.04 + 0.7 * pow(1.0 - max(dot(-d, vN), 0.0), 5.0);
  c = c * (1.0 - 0.45 * smoothstep(0.90, 1.0, r + 0.03 * vQ.y)) * (1.0 - f) + f * min(mirror(m), 4.0);
  gl_FragColor = finish(c, vec2(0.9, 0.2) * dot(c, LUM));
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
  vec2 q = n.xz / (1.0 + abs(n.y)) + n.y * vec2(0.5, -0.3);
  float swirl = texture2D(uGrain, q * 0.27 + vec2(0.03, 0.05) * vT).r * texture2D(uGrain, q.yx * 0.40 - vec2(0.04, 0.02) * vT).a * 1.25;
  float T = 2480.0 + 320.0 * k * k + 2000.0 * swirl * swirl; // cool enough to have a color: gold, with fire in it
  float len = length(vR);
  vec3 c = thermal(T, dopplerOf(d)) * (190.0 + 1100.0 * swirl * swirl * swirl);
  gl_FragColor = develop(c * exp(-0.004 * len));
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
  float g = (0.020 / (0.012 + r) - 0.0198) * (1.0 + 0.10 * sin(2.0 * vT)) * mix(0.45, 1.0, smoothstep(2.0, 26.0, len));
  vec3 c = thermal(3000.0, D) * g * (uPost > 0.5 ? 60.0 : 9.0) * exp(-0.004 * len);
  gl_FragColor = vec4(uPost > 0.5 ? c : tone(c * uExposure), 1.0);
}`, { transparent: true, depthWrite: false, blending: AdditiveBlending });

/* ---------- dust in the sun: it shows how the world streams by ---------- */
const DUST = make(/* glsl */ `
attribute vec3 aSeed;
varying float vA;
uniform vec2 uScreen;
void main() {
  float t = eyeTime();
  vec3 q = position + vec3(0.12 * t, -0.03 * t, 0.07 * t) + 0.15 * sin(t * (0.2 + 0.3 * aSeed) + 40.0 * aSeed.yzx);
  vec3 r = (fract(q / 22.0 - eyeAt() / 22.0) - 0.5) * 22.0;
  vOwn = 1.0; vR = r;
  vec3 b = boost(r);
  float len = length(r);
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * b, 1.0);
  float px = (0.004 + 0.008 * aSeed.x * aSeed.x) * projectionMatrix[1][1] * uScreen.y * 0.5 / len;
  gl_PointSize = clamp(px, 1.4, 9.0);
  float glint = 0.4 + 0.6 * pow(0.5 + 0.5 * sin(t * (0.5 + aSeed.x) + 60.0 * aSeed.y), 4.0);
  vA = min(px * px / 1.96, 1.0) * smoothstep(11.0, 7.0, len) * smoothstep(0.3, 1.2, len) * glint;
}`, /* glsl */ `
varying float vA;
void main() {
  vec3 d = normalize(vR), p = eyeAt() + vR;
  float s = max(dot(d, SUN), 0.0);
  vec3 e = KEY * shade1(p) * (0.10 + 1.1 * s * s * s * s);
  vec3 c = shift(e * vA * smoothstep(0.5, 0.1, length(gl_PointCoord - 0.5)) * 0.8, vec2(dot(e, LUM) * vA * 0.4), dopplerOf(d));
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
  for (let b = 0; b < blades; b++) { const a = 2 * b * (segments + 1), z = a + 2 * segments; i.push(a, a + 1, z, a + 1, z + 1, z); } // and each once more in one piece, for far away
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('aK', new BufferAttribute(new Float32Array(k), 3));
  g.setIndex(i);
  return g;
}
function bird() {
  const v = [];
  const quad = (a, b, c, d) => v.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (const s of [-1, 1]) { quad([0.10, 0, 0.02 * s], [-0.07, 0, 0.02 * s], [-0.05, 0, 0.22 * s], [0.09, 0, 0.20 * s]); quad([0.09, 0, 0.20 * s], [-0.05, 0, 0.22 * s], [-0.10, 0, 0.42 * s], [-0.07, 0, 0.44 * s]); }
  v.push(-0.12, 0, 0, -0.27, 0, 0.055, -0.27, 0, -0.055);
  const wings = new BufferGeometry();
  wings.setAttribute('position', new BufferAttribute(new Float32Array(v), 3));
  wings.computeVertexNormals();
  const body = new SphereGeometry(1, 7, 5).scale(0.17, 0.042, 0.042).toNonIndexed();
  body.deleteAttribute('uv');
  return mergeGeometries([wings, body]);
}

async function download(url, progress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const total = +res.headers.get('content-length') || 2.4e6, reader = res.body.getReader(), chunks = [];
  for (let got = 0; ;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); progress(Math.min(1, (got += value.length) / total)); }
  // Some servers have unpacked it already on the way.
  const blob = new Blob(chunks), first = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  if (first[0] !== 0x1f || first[1] !== 0x8b) return blob.arrayBuffer();
  return new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
const breath = () => new Promise((r) => setTimeout(r, 0)); // so that the page does not stand still

export const ORBS = [
  [0, 29], [-2, 23.5], [2, 17.5], [0, 11.5], [9.4, 14.2], [15, 21], [22.5, 13], [18, 3], [10, -3.8], [0, -4],
  [-9.4, -7.8], [-16, -3], [-19, 8], [-13, 15.5], [-2, 5], [1.5, -13], [-1, -21], [0, -29], [-9, -38], [-20.3, -44], [-15.8, -55], [15.8, -55], [20.3, -44], [4.5, -42],
];

export class Piazza {
  group = new Group();
  time = 0; // s, by the clocks of the town
  way = [-64, 20, 45, -30]; // m, how far along its line each thing is

  async load(progress) {
    // What is made here is made while the rest is on its way.
    const coming = download(file('world.pack'), progress); coming.catch(() => {}); await breath();
    const sun = `vec3(${S.SUN.map((x) => x.toFixed(5))})`, car = trolley(); await breath();
    this.train = new Train(make, sun, car, TRAM_F, PANE); await breath();
    this.ladder = new Show(make, sun); this.rockets = new Rockets(make, sun);
    const { info, map, parts, index, pos, nor, col, gi } = unpack(await coming), g = new BufferGeometry();
    for (const [k, a] of [['aPos', pos], ['aNor', nor], ['aCol', col], ['aGi', gi]]) g.setAttribute(k, new BufferAttribute(a, 4, true));
    g.setAttribute('position', g.attributes.aPos);
    g.setIndex(new BufferAttribute(index, 1)); g.boundingSphere = new Sphere(new Vector3(), 330); // three.js asks for it when it sorts what it draws
    for (const a of [...Object.values(g.attributes), g.index]) a.onUpload(function () { this.array = null; }); // the graphics chip has it now
    this.info = info;
    const add = (geometry, material, order = 0) => { const m = new Mesh(geometry, material); m.frustumCulled = false; m.renderOrder = order; this.group.add(m); return m; };
    this.solid = add(g, STATIC); this.parts = parts;
    for (const m of leaves(make, g)) this.group.add(m);
    this.sparks = new Sparks(make); this.group.add(this.sparks.mesh);

    const quad = new BufferGeometry();
    quad.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.dome = add(quad, DOME, 5);

    // Between the points of the map everything is smooth, so that one glides along a round wall.
    const { G, W, H, X0, Z0, ROOM, heights, room } = map;
    const at2 = (a, k, { G, W, H, X0, Z0 } = map) => (x, z) => {
      const u = Math.min(W - 1.001, Math.max(0, (x - X0) / G)), v = Math.min(H - 1.001, Math.max(0, (z - Z0) / G));
      const i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j, n = j * W + i;
      return ((a[n] * (1 - p) + a[n + 1] * p) * (1 - q) + (a[n + W] * (1 - p) + a[n + W + 1] * p) * q) * k;
    };
    const inside = (x, z) => x > X0 && x < X0 + (W - 1) * G && z > Z0 && z < Z0 + (H - 1) * G;
    const [near, far, by] = [at2(heights, 0.01), at2(map.far.heights, 0.01, map.far), at2(room, ROOM / 255)];
    this.ground = (x, z) => (inside(x, z) ? near : far)(x, z);
    this.room = (x, z) => { let r = inside(x, z) ? by(x, z) : ROOM; for (const p of map.posts) { const dx = x - p[0], dz = z - p[1], l = p[2] + ROOM; if (dx * dx + dz * dz < l * l) r = Math.min(r, Math.hypot(dx, dz) - p[2]); } return r; };
 // m to the nearest thing in the way, up to half a meter
    this.blocked = (x, z) => this.room(x, z) < 0.32;
    const paved = (x, z) => (Math.abs(x) < 7.6 && z < 36 && z > -30) || Math.hypot(x - info.plaza[0], z - info.plaza[1]) < 24 || Math.abs(z - info.track) < 1.7;
    const [ka, ks] = [[], []];
    for (let i = 0; i < 30000 && ks.length < 4 * 3600; i++) {
      const side = span(-1, 1), [x, z] = [Math.sign(side) * (7.4 + 44.6 * Math.abs(side) ** 1.6), span(-62, 48)], k = Math.sin(x * 0.31 + 1) * Math.cos(z * 0.27) + 0.6 * Math.sin(x * 0.13 - z * 0.17);
      if (paved(x, z) || this.blocked(x, z) || k < span(-1.2, 0.6)) continue;
      ka.push(x, this.ground(x, z) - 0.03, z, rnd() * 6.3); ks.push(span(0.30, 0.75) * (0.8 + 0.3 * k), rnd() * 6.3, 0.012, Math.min(1, Math.max(0, 0.45 + 0.5 * k * rnd())));
    }
    const close = ks.length / 4;
    // Out in the country it stands in tufts.
    for (let i = 0; i < 260; i++) {
      const [a, r] = [rnd() * 6.283, span(60, 170)], [cx, cz] = [r * Math.sin(a), r * Math.cos(a) - 10];
      for (let k = 0; k < 13; k++) { const [x, z] = [cx + span(-3, 3) * rnd(), cz + span(-3, 3) * rnd()]; if (paved(x, z)) continue; ka.push(x, this.ground(x, z) - 0.05, z, rnd() * 6.3); ks.push(span(0.35, 0.8), rnd() * 6.3, 0.022, rnd()); }
    }
    // In patches, so that only what is in view is drawn.
    const patch = (l, blades, cut) => {
      const ends = [0, 1, 2].map((c) => l.reduce(([a, b], i) => [Math.min(a, ka[i + c]), Math.max(b, ka[i + c])], [1e9, -1e9])), mid = ends.map(([a, b]) => (a + b) / 2);
      if (l.length > 450) { const c = ends[0][1] - ends[0][0] > ends[2][1] - ends[2][0] ? 0 : 2; l.sort((p, q) => ka[p + c] - ka[q + c]); patch(l.slice(0, l.length >> 1), blades, cut); patch(l.slice(l.length >> 1), blades, cut); return; }
      l.sort((p, q) => ((p * 0.1545085) % 1) - ((q * 0.1545085) % 1)); // in no order, so that any share of them is spread evenly
      const of = (a) => l.flatMap((i) => a.slice(i, i + 4));
      inView(add(instanced(blades, { iAt: [of(ka), 4], iShape: [of(ks), 4] }, l.length), GRASS), [...mid, Math.hypot(...ends.map(([a, b], c) => b - mid[c])) + 1.4], cut, 40); // a blade reaches 1.4 m at most
    };
    const all = Array.from({ length: ka.length / 4 }, (_, i) => 4 * i); patch(all.slice(0, close), ribbons(4, 3), 4 * 3 * 6); patch(all.slice(close), ribbons(3, 2), 3 * 2 * 6);

    // Flocks are 1 to 3; path 0 is the tram's.
    this.lines = [[[0, 0.275, info.track], [1, 0, 0], 6.0, 136], [[4, 13, 4], [-0.6, 0, -1], 7.0, 170], [[-8, 17, -30], [1, 0, 0.45], 8.0, 170], [[10, 11, -20], [-1, 0, 0.3], 6.5, 170]]
      .map(([x, d, w, L]) => ({ x: new Vector3(...x), d: new Vector3(...d).normalize(), w, L }));
    const [fa, fp] = [[], []];
    for (let k = 1; k < PATHS; k++) for (let i = 0; i < [0, 22, 34, 16][k]; i++) { fa.push(span(-6, 6), span(-1.5, 1.5), span(-5, 5), rnd()); fp.push(k); }
    add(instanced(bird(), { iBird: [fa, 4], iPath: [fp, 1] }, fp.length), BIRD);
    const ride = [paths.uPathAt.value[0], paths.uPathB.value[0], 5.9]; // m, from its middle
    inViewMoving(add(car.body, TRAM), ...ride, -1e8, 30); inViewMoving(add(car.panes, PANES, 3), ...ride);
    this.distant = () => inViewMoving(add(coarser(car.body, 0.05), TRAM), ...ride, 30);
    this.group.add(this.train.group, this.ladder.group, this.rockets.group);

    const cs = info.clocks;
    const dial = new BufferGeometry();
    const [dp, di] = [[], []];
    for (let j = 0; j <= 8; j++) for (let i = 0; i <= 8; i++) dp.push(i / 4 - 1, j / 4 - 1, 0);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const a = j * 9 + i; di.push(a, a + 1, a + 9, a + 1, a + 10, a + 9); }
    dial.setAttribute('position', new BufferAttribute(new Float32Array(dp), 3));
    dial.setIndex(di);
    add(instanced(dial, { iClock: [cs.flatMap((c) => [...c.x, c.a]), 4], iR: [cs.map((c) => c.r), 1] }, cs.length), DIAL);

    const n = 1100;
    const dust = new BufferGeometry();
    dust.setAttribute('position', new BufferAttribute(Float32Array.from({ length: n * 3 }, () => rnd() * 22), 3));
    dust.setAttribute('aSeed', new BufferAttribute(Float32Array.from({ length: n * 3 }, rnd), 3));
    this.dust = new Points(dust, DUST);
    this.dust.frustumCulled = false;
    this.dust.renderOrder = 12;
    this.group.add(this.dust);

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

  /** What is drawn once: the shadow of all that stands still. */
  prepare(renderer, small) {
    const xr = renderer.xr.enabled;
    renderer.xr.enabled = false;
    const mesh = new Mesh(this.solid.geometry, new ShaderMaterial({
      uniforms: { uAway: { value: 1 } },
      vertexShader: `attribute vec4 aPos; void main() { gl_Position = projectionMatrix * viewMatrix * vec4(aPos.xyz * (aPos.w * 32767.0 > 50.0 ? ${(2 * S.HALF).toFixed(1)} : ${S.HALF.toFixed(1)}), 1.0); }`,
      fragmentShader: 'uniform float uAway; void main() { gl_FragColor = vec4((0.5 - gl_FragCoord.z) * uAway); }', /* m toward the sun from the middle */ side: DoubleSide, polygonOffset: true, polygonOffsetFactor: 2.5, polygonOffsetUnits: 4,
    }));
    mesh.frustumCulled = false;
    const scene = new Scene();
    scene.add(mesh);
    /** What the sun sees of `w` × `h` m around each of these places, one above the other on the map. */
    const cast = (size, w, h, away, ...places) => {
      const n = places.length, target = new WebGLRenderTarget(size, size, { format: RedFormat, type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter }), to = [];
      target.depthTexture = new DepthTexture(size, size, UnsignedShortType); // steps of 3.5 mm near the town
      target.depthTexture.compareFunction = LessEqualCompare;
      target.depthTexture.minFilter = target.depthTexture.magFilter = LinearFilter;
      mesh.material.uniforms.uAway.value = 2 * away - 1;
      places.forEach((at, i) => {
        const camera = new OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, 2 * away);
        camera.position.set(...S.SUN).multiplyScalar(away).add(at);
        camera.lookAt(at);
        camera.updateMatrixWorld();
        camera.updateProjectionMatrix();
        target.viewport.set(0, (i * size) / n, size, size / n); target.scissor.copy(target.viewport); target.scissorTest = true;
        renderer.setRenderTarget(target);
        renderer.clear();
        renderer.render(scene, camera);
        to.push(new Matrix4().makeTranslation(0.5, 0.5, 0.5).scale(new Vector3(0.5, 0.5, 0.5)).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse));
      });
      return { map: target.depthTexture, high: target, to };
    };
    const size = small ? 2048 : 4096, near = cast(size, 112, 56, 115, new Vector3(0, 4, -14), new Vector3(-22, 4, 104)), far = cast(2048, 470, 300, 330, new Vector3(0, 4, -14)); // the town, and the field with the barn; and the country
    [day.uShadow.value, day.uShadow2.value, day.uToSun.value, day.uToSun2.value, day.uTexels.value] = [near.map, far.map, near.to[0], far.to[0], size];
    day.uField.value.setFromMatrixPosition(near.to[1]).sub(new Vector3().setFromMatrixPosition(near.to[0]));
    day.uFloor.value = sunOnFloor(renderer, this.solid.geometry, near, far);
    for (const { high } of [near, far]) { high.depthTexture = null; high.dispose(); } // only the depth is needed any more

    renderer.setRenderTarget(null);
    renderer.xr.enabled = xr;
    inParts(this.solid, this.parts); // from now on
  }

  /** Made for a headset: what its shaders look up by a direction of the world. None of it depends on the time. */
  warm(renderer) {
    if (maps.uClouds.value) return;
    const xr = renderer.xr.enabled, was = renderer.getRenderTarget(), fine = day.uFine.value, scene = new Scene(), box = new Mesh(new BoxGeometry(2, 2, 2)), flat = new Mesh(this.dome.geometry); box.frustumCulled = flat.frustumCulled = false;
    renderer.xr.enabled = false; day.uFine.value = 1;
    const SIDE = { side: BackSide, depthTest: false, depthWrite: false }, at = 'varying vec3 vD; void main() { vD = position; vR = position; vOwn = 1.0; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
    for (const [k, what] of [['uMirror', 'vec4(reflection(d), 1.0)'], ['uAir', 'air(d)']]) {
      const to = new WebGLCubeRenderTarget(128, { type: HalfFloatType }), m = make(at, `varying vec3 vD; void main() { vec3 d = normalize(vD); gl_FragColor = ${what}; }`, SIDE);
      box.material = m; scene.add(box); new CubeCamera(0.1, 10, to).update(renderer, scene); scene.remove(box); maps[k].value = to.texture; m.dispose();
    }
    const to = new WebGLRenderTarget(2048, 2048, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, anisotropy: 2 }), m = flat.material = make('varying vec2 vU; void main() { vU = position.xy * 0.5 + 0.5; vR = position; vOwn = 1.0; gl_Position = vec4(position.xy, 0.0, 1.0); }', 'varying vec2 vU; void main() { gl_FragColor = clouds(upward(vU)); }', { depthTest: false, depthWrite: false });
    scene.add(flat); renderer.setRenderTarget(to); renderer.render(scene, new Camera()); maps.uClouds.value = to.texture; m.dispose(); box.geometry.dispose();
    renderer.setRenderTarget(was); renderer.xr.enabled = xr; day.uFine.value = fine; this.distant(); this.far = this.group.children.at(-1); this.far.visible = false;
  }
  /** Whether it is seen in a headset from now on. */
  wear(on) { if (on === !!this.worn) return; this.worn = sight.worn = this.far.visible = on; this.group.traverse((m) => { if (m.material?.twin) m.material = m.material.twin; });
    for (const [t, n] of [[day.uGrain.value, 2], [day.uSlope.value, 1]]) { t.anisotropy = on ? n : 4; t.needsUpdate = true; } // looks at the texture along a slanted ground: they are a quarter of the work
  }

  /** Move on by dt seconds of the world. */
  update(dt, c, own = dt) {
    this.time += dt; this.sparks?.update(this.time, c);
    if (this.train?.group.visible) this.train.update(dt, c, this.time, rel.uBeta.value.x, own);
    this.ladder?.update(dt, c, this.time);
    this.lines?.forEach((l, i) => {
      const b = l.w / Math.sqrt(c * c + l.w * l.w); // the same push, whatever light does
      this.way[i] = ((this.way[i] + b * c * dt + l.L / 2) % l.L) - l.L / 2;
      paths.uPathFade.value[i] = Math.min(1, (l.L / 2 - Math.abs(this.way[i])) / 12);
      paths.uPathAt.value[i].copy(l.x).addScaledVector(l.d, this.way[i]);
      paths.uPathB.value[i].copy(l.d).multiplyScalar(Math.max(b, 1e-6));
    });
    if (this.lines) relight(tram, paths.uPathB.value[0]);
  }

  take(i) {
    this.orbs[i].left = false;
    this.show(i, 0); if (this.time > 0) this.sparks.fly(this.orbs[i].x, this.time);
  }
  show(i, size) {
    for (const m of [this.orbMesh, this.haloMesh]) { const a = m.geometry.attributes.iOrb; a.setW(i, size); a.needsUpdate = true; }
  }
  /** One of them, somewhere else. */
  move(i, x, size) { this.orbs[i].x.copy(x); for (const m of [this.orbMesh, this.haloMesh]) m.geometry.attributes.iOrb.setXYZ(i, x.x, x.y, x.z); this.show(i, size); }
  reset() { this.orbs.forEach((o, i) => { o.left = true; this.show(i, 0.15); }); }
  /** For a while only these orbs, at [x, z]; or all of them again where they were. */
  lay(places) {
    this.homes ??= this.orbs.map((o) => o.x.clone());
    this.orbs.forEach((o, i) => {
      const p = places?.[i]; if (p) o.x.set(p[0], this.ground(...p) + 1.25, p[1]); else o.x.copy(this.homes[i]);
      o.left = !places || !!p; for (const m of [this.orbMesh, this.haloMesh]) m.geometry.attributes.iOrb.setXYZ(i, ...o.x.toArray()); this.show(i, o.left ? 0.15 : 0);
    });
  }

  flash(x, t) {
    const v = day.uFlash.value;
    v.unshift(v.pop());
    v[0].set(x.x, x.y, x.z, t);
  }
  /** Flashes long gone cost nothing. */
  tidy(t, c) { for (const v of day.uFlash.value) if (v.w > -1e8 && t - v.w > 4 + 240 / c) v.w = -1e9; }

  setScreen(w, h) { DUST.uniforms.uScreen.value.set(w, h); this.sparks?.view.value.set(w, h); }
}
