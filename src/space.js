// Curved spacetime, drawn by following light. Every pixel is a ray that starts at the eye, in the
// ship's frame, goes over to the frame of someone at rest there, and is then traced back through
// the metric of relativity.js until it meets something. Lensing, rings behind the hole, second
// images, redshift: nothing is put in, all of it comes out of the metric.
//
// It is drawn once per frame into a texture, for both eyes of a headset together: the nearest
// thing is so far off, beside the distance of the eyes, that they see the same.
import {
  AlwaysDepth, BufferAttribute, BufferGeometry, Camera, DataTexture, EqualDepth, FloatType, GLSL3, HalfFloatType, LinearMipmapLinearFilter, NearestFilter, Matrix3, Matrix4, Mesh, PlaneGeometry, Quaternion, RGBAFormat, RGBAIntegerFormat, RepeatWrapping, Scene, ShaderMaterial,
  TextureLoader, UnsignedIntType, Vector2, Vector3, Vector4, WebGLRenderTarget,
} from 'three';
import { rel, day, COLOUR, FACE } from './glsl.js';
import { SPAN } from './spectrum.js';
import { file } from './files.js';
import * as R from './relativity.js';
import { Probe, SIZE } from './probe.js';
import { Shuttle } from './shuttle.js';
import { POD } from './pod.js';
import { STOPS, EACH, YOU, BUCHDAHL, FROM, SUNWARD, SOFT, equator, orbAt } from './stops.js';

const MAN = { tall: 0.42, from: 7, at: 4.6 }; // half as long as the ship looks at this distance from a hole, in its rs: far too large, like the clock
const HOLD = 1.6; // L/s²: what the engines can do against gravity. Within a tenth of rs of a horizon it is not enough.
const N = 3, FAR = 3; // bodies: up to N whose field each ray is traced through, which are the nearest, the next one if it is near too, and you if you are heavy; and those further off

const RAYS = 330; // across the picture of a headset; what is between them is worked out from them
const WALL = 0xffff; // what CELLS says where the ship hides all
/** How much finer than elsewhere the middle of the picture is in a headset: as fine as the screens show, or a little finer, and no more. */
const SCREEN = 950, fovea = (perRad) => Math.min(0.9, Math.max(0.6, perRad / SCREEN)); // pixels to a radian there
const f4 = (x) => x.toFixed(7);
/** Where a place in the picture looks: in a headset it is finest in the middle, and even in angles. */
const WAY = /* glsl */ `
uniform vec4 uView; // tangents: left, right, bottom, top; or angles
uniform float uWarp, uPix, uFovea;
float pix; // rad to a pixel, here
vec3 way(vec2 uv) {
  pix = uPix;
  if (uWarp < 0.5) return normalize(vec3(mix(uView.xz, uView.yw, uv), -1.0));
  vec2 v = uv * 2.0 - 1.0, a = 0.5 * (uView.xz + uView.yw) + 0.5 * (uView.yw - uView.xz) * v * (uFovea + (1.0 - uFovea) * v * v);
  pix *= uFovea + 3.0 * (1.0 - uFovea) * max(v.x * v.x, v.y * v.y);
  return normalize(vec3(tan(a), -1.0));
}`;
/** As the eye sees it, or as light, for the lens. */
const FILM = 'uniform float uFilm; vec3 film(vec3 c) { return uFilm > 0.5 ? tone(c * uExposure) : min(c, vec3(6000.0)); }';
/** What is worked out from the few rays around a pixel: see MAP. */
const BETWEEN = /* glsl */ `
uniform highp sampler2D uMap0, uMap1, uMap2, uMap3; uniform highp usampler2D uCell0, uCell1, uCell2;
#define FOUR(m) mix(mix(texelFetch(m, i, 0), texelFetch(m, i + ivec2(1, 0), 0), f.x), mix(texelFetch(m, i + ivec2(0, 1), 0), texelFetch(m, i + 1, 0), f.x), f.y)
#define CELL ivec2 n = textureSize(uMap0, 0); vec2 p = vUv * vec2(n) - 0.5; ivec2 i = clamp(ivec2(floor(p)), ivec2(1), n - 3); vec2 f = p - vec2(i), bend = 0.5 * f * (f - 1.0)
/** Between four rays; and how it changes from pixel to pixel, to the side and up. */
vec4 four(highp sampler2D map, ivec2 i, vec2 f, out vec4 x, out vec4 y) {
  vec4 a = texelFetch(map, i, 0), b = texelFetch(map, i + ivec2(1, 0), 0), c = texelFetch(map, i + ivec2(0, 1), 0), e = texelFetch(map, i + 1, 0), up = mix(a, b, f.x), to = mix(c, e, f.x);
  x = mix(b - a, e - c, f.y) / uCell; y = (to - up) / uCell; return mix(up, to, f.y);
}
/** Where gravity makes the sky small, a pixel holds more of it: stars are as wide there, and as much fainter, or they would twinkle. */
float widest(vec3 x, vec3 y) { return clamp(sqrt(max(dot(x, x), dot(y, y))), pix, 0.05); }
/** How much of the sheet half a pixel covers: else lines that are closer together than pixels break into dots. */
vec2 spread(vec4 m, vec4 x, vec4 y) { vec2 q = m.xy / m.z, a = x.xy - q * x.z, b = y.xy - q * y.z; return 0.5 * sqrt(a * a + b * b) / abs(m.z); }
vec4 bent(uvec4 m, vec2 by) { return vec4(unpackHalf2x16(m.x), unpackHalf2x16(m.y)) * by.x + vec4(unpackHalf2x16(m.z), unpackHalf2x16(m.w)) * by.y; }
vec3 curve(uvec4 m, vec2 by) { vec2 q = unpackHalf2x16(m.z); return vec3(unpackHalf2x16(m.y), q.x) * by.x + vec3(q.y, unpackHalf2x16(m.w)) * by.y; }
float skyPix; vec2 wide1 = vec2(0.0), wide2 = vec2(0.0);
void between(out uint code, out vec4 m0, out vec4 m1, out vec4 m2, out vec4 m3) {
  vec4 x, y; skyPix = pix;
  CELL; uvec4 cell = texelFetch(uCell0, i, 0); code = cell.x; uint end = code & 15u;
  m0 = m1 = m2 = m3 = vec4(0.0);
  if (uOrb[0].w > 0.0 || code >= 128u) { m2 = four(uMap2, i, f, x, y); if (code >> 7 == 3u) wide2 = spread(m2, x, y); }
  if (end != 1u && end != 2u || code >= 128u) m1 = FOUR(uMap1); // where it is matters little for the sky
  if (end != 2u) { m0 = four(uMap0, i, f, x, y); skyPix = widest(x.xyz, y.xyz); vec3 more = curve(cell, bend); if (end >= 10u) m1.xyz += more; else m0.xyz += more; }
  if (code >= 16u) { m3 = four(uMap3, i, f, x, y); if (((code >> 4) & 7u) == 3u) wide1 = spread(m3, x, y); m3 += bent(texelFetch(uCell1, i, 0), bend); }
  if (code >= 128u) { vec4 more = bent(texelFetch(uCell2, i, 0), bend); m2.xyz += more.xyz; m1.w += more.w; }
}`;
/** What shift() does to the light of the Milky Way, for one D: then every pixel has less to do. */
const HUE = /* glsl */ `
mat3 hueOf(float D) {
  float s = log2(max(D, 1e-4)) / ${f4(2 * SPAN)} + 0.5;
  mat3 a = mat3(spectrum(s, 0.0) + 1.1 * spectrum(s, 3.0), spectrum(s, 1.0), spectrum(s, 2.0) + 0.5 * spectrum(s, 4.0)); a *= D > ${f4(2 ** SPAN)} ? D / ${f4(2 ** SPAN)} : 1.0;
  float D3 = D * D * D; return (mat3(D3 * (1.0 - uColor)) + a * uColor) * mix(1.0 / D3, 1.0, uBeam);
}`;
/** The sky: stars, the Milky Way, the sun. `hue` shifts the color of the Milky Way, and the light of the sun is `sun`. */
const SKY = /* glsl */ `
uniform sampler2D uWay, uStars, uFaint; uniform mat3 uSky; uniform float uGlow; uniform vec3 uSun; uniform vec4 uLamp; // to the galaxy's own axes; and a star behind a dark thing
/** The real stars, brightest first, one to a cell of a cube (Gaia, Tycho and Hipparcos, from
 *  NASA's Deep Star Maps). They are black bodies, so a shift by D shows them at D·T. */
vec3 stars(vec3 d, float D) {
  vec3 a = abs(d), c = vec3(0.0);
  int face = a.x > a.y && a.x > a.z ? (d.x > 0.0 ? 0 : 1) : a.y > a.z ? (d.y > 0.0 ? 2 : 3) : (d.z > 0.0 ? 4 : 5);
  vec2 q = face < 2 ? d.zy / a.x : face < 4 ? d.xz / a.y : d.xy / a.z;
  // In a headset a star is no finer than its screens: there it would twinkle whenever the head turns.
  // Where a pixel holds many of them they are gone, one after the other, and only the Milky Way is left. Their mean light would be
  // a blue haze far brighter than the points look, as a screen cannot show how bright those are.
  float one = smoothstep(0.014, 0.004, pix), many = smoothstep(0.0045, 0.0015, pix), w = min(pix, 0.004), s = uFilm > 0.5 ? max(w * 0.70, 0.0007) : max(w * 0.60, 0.0005), by = 1.0 / ((1.0 + dot(q, q)) * s * s);
  vec2 g = (q * 0.5 + 0.5) * 64.0;
  ivec2 i = ivec2(clamp(floor(g), 0.0, 63.0));
  vec4 st = texelFetch(uStars, ivec2(i.x + 64 * face, i.y), 0);
  vec2 e = (g - vec2(i) - st.rg) / 32.0;
  float r2 = dot(e, e) * by;
  if (one > 0.0 && st.b > 0.0 && r2 < (st.b > 0.5 ? 250.0 : 14.0)) {
    float F = exp2(13.0 * st.b - 13.0) * smoothstep(0.05, 0.6, st.b);
    // Bright ones are wider, as on film.
    c += thermal(exp2(11.0 + 4.0 * st.a), D) * F * (exp(-r2) + 0.02 * F * exp(-r2 * 0.05) * smoothstep(0.5, 0.3, max(abs(g.x - float(i.x) - 0.5), abs(g.y - float(i.y) - 0.5)))) * one * 0.75e-4 / (s * s);
  }
  // Beyond the catalog: many more, too faint for it. See load().
  vec2 h = q * 90.0, j = floor(h);
  st = texelFetch(uFaint, ivec2(j) + ivec2(90 + 180 * face, 90), 0);
  e = (h - j - st.rg) / 90.0; r2 = dot(e, e) * by;
  if (many > 0.0 && st.a > 0.5 && r2 < 12.0) { float m3 = st.b * st.b * st.b; c += thermal(2700.0 + 26000.0 * m3, D) * (0.15 + 0.85 * m3) * exp(-r2) * many * 1.1e-8 / (s * s); }
  return c;
}
/** The Milky Way, as Gaia measured it. */
vec3 galaxy(vec3 d, float lod) {
  vec3 q = uSky * d, c = textureLod(uWay, vec2(atan(-q.z, -q.x) / (2.0 * PI) + 0.5, asin(clamp(q.y, -1.0, 1.0)) / PI + 0.5), lod).rgb;
  return c * c * uGlow + vec3(0.0006, 0.0007, 0.0010);
}
vec3 galaxy(vec3 d, float D, float lod) { vec3 c = galaxy(d, lod); return shift(c, vec2(1.1 * c.r, 0.5 * c.b), D); }
vec3 sky(vec3 d, float D, mat3 hue, vec3 sun) {
  vec3 c = stars(uSky * d, D) + max(hue * galaxy(d, max(log2(pix * float(textureSize(uWay, 0).x) / (2.0 * PI)), 0.0)), 0.0);
  float a = acos(clamp(dot(d, uSun), -1.0, 1.0));
  if (uLamp.w > 0.0) { float q = acos(clamp(dot(d, uLamp.xyz), -1.0, 1.0)); c += thermal(3000.0, D) * uLamp.w * (smoothstep(0.014, 0.008, q) * 7.0 + 0.12 * exp(-q * 45.0)); }
  return c + sun * (900.0 * smoothstep(0.0125, 0.0105, a) + 0.0016 / (a * a + 0.0009) + 0.012 * exp(-a * 5.0));
}`;
const TRACE = /* glsl */ `
precision highp float;
${COLOUR} ${FILM} ${WAY} ${HUE}
const float PI = 3.14159265;
${SKY}
uniform sampler2D uGrain, uEarth, uNight, uMoon, uCloud;
uniform vec4 uBody[${N + FAR}]; // place, isotropic radius of the surface. The nearest is the origin.
uniform int uRing; // which one has rings
uniform float uMass[${N + FAR}], uDense[${N + FAR}]; // GM/2c²; 2GM/Rc²
uniform int uKind[${N + FAR}];
uniform vec4 uOrb[2];
uniform vec4 uDial; uniform vec3 uDialV; uniform float uDialRate; uniform vec3 uDialHand; // a clock that was thrown
uniform vec3 uEye, uVel;
uniform mat3 uTurn; // from the picture to the frame at rest
uniform vec4 uPod; uniform mat3 uAboard; // the eyes in the ship, and rad to be on the safe side; from the eyes' axes to the ship's
uniform float uCell, uAll; // pixels to one of the few rays; whether all are followed
uniform float uClock, uGrid, uStride, uAura;
uniform float uTurned[${N + FAR}]; // how far each has turned
uniform float uCatch; // no light comes back from that close to it
uniform float uSpin[${N + FAR}]; // how fast each turns: v/c at its equator, to the east, as found by those who stand still there
uniform vec3 uTwist, uDrag; // 2GJ/c³ of the nearest; and how fast it drags space along here, times n
uniform float uSoft; // of an invisible mass, that is spread out
uniform int uSteps, uNear, uMany; // the bodies that a ray may meet on its way come first, and of the others the heavy ones
uniform float uLong, uHere; // steps may be longer where little bends; and S where the eye is
uniform vec4 uIn; // beside a hole, or in it: which way is out, and how far from the middle, in rs; 0 elsewhere
varying vec2 vUv;

const vec3 LUM = vec3(0.30, 0.45, 0.25);

/** S and its gradient; and how far the nearest body is. */
vec4 field(vec3 x, out float near) {
  vec3 g = vec3(0.0); float S = 0.0;
  near = 1e9;
  for (int i = 0; i < uMany; i++) {
    if (i >= uNear && uMass[i] <= 1e-7) break;
    vec3 d = x - uBody[i].xyz;
    float r2 = dot(d, d) + (i == 0 ? uSoft : 0.0), q = inversesqrt(r2), s = uMass[i] * q;
    S += s; g -= d * (s * q * q);
    near = min(near, 1.0 / q - 0.93 * uMass[i]);
  }
  return vec4(g, S);
}
float index(float S) { S = min(S, 0.985); return (1.0 + S) * (1.0 + S) * (1.0 + S) / (1.0 - S); }
vec3 pull(vec4 f) { float n = index(f.w); f.w = min(f.w, 0.985); return f.xyz * (n * n * (3.0 / (1.0 + f.w) + 1.0 / (1.0 - f.w))); }

/** A spin drags light along: swirl() and twist() of relativity.js. */
vec3 swirl(vec3 x) {
  vec3 o = x - uBody[0].xyz; float r = length(o), s = min(uMass[0] / r, 0.97), n = index(s), at = r * (1.0 + s) * (1.0 + s);
  return cross(uTwist, o) * (n * n / (at * at * at));
}
vec3 twist(vec3 v, vec3 x) {
  vec3 o = x - uBody[0].xyz; float r = length(o), s = min(uMass[0] / r, 0.97), n = index(s), at = r * (1.0 + s) * (1.0 + s);
  float g = n * n / (at * at * at), fall = -3.0 * (1.0 - s) / (1.0 + s), slope = 2.0 * s * (3.0 / (1.0 + s) + 1.0 / (1.0 - s));
  vec3 K = v + cross(uTwist, o) * g, e = cross(K, uTwist); o /= r;
  return (e + (fall * dot(o, e)) * (o - K * (dot(o, K) / dot(K, K))) + cross(v, uTwist) + cross(uTwist, o) * ((slope - fall) * dot(o, v))) * g;
}

vec4 grain3(vec3 p, vec3 n) {
  vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z;
  return w.x * textureLod(uGrain, p.zy, 0.0) + w.y * textureLod(uGrain, p.xz, 0.0) + w.z * textureLod(uGrain, p.xy, 0.0);
}
/** Saturn's rings by their distance from its center, in Saturn's radii: C, B, Cassini, A, and
 *  beyond them the E ring, much brighter here than it is; wide: how much of them a pixel holds. */
vec2 ringAt(float r, float wide) {
  float lod = log2(max(wide * float(textureSize(uGrain, 0).x), 1e-3)), fine = textureLod(uGrain, vec2(r * 1.7, 0.37), max(lod + 0.77, 0.0)).r * 0.6 + textureLod(uGrain, vec2(r * 7.3, 0.71), max(lod + 2.87, 0.0)).g * 0.4;
  float C = smoothstep(1.24, 1.28, r) * smoothstep(1.53, 1.51, r) * (0.16 + 0.25 * fine);
  float B = smoothstep(1.52, 1.55, r) * smoothstep(1.955, 1.94, r) * (0.70 + 0.5 * fine);
  float A = smoothstep(2.02, 2.04, r) * smoothstep(2.275, 2.265, r) * (0.42 + 0.35 * fine) * (1.0 - 0.9 * smoothstep(0.006, 0.003, abs(r - 2.214)));
  float E = smoothstep(2.5, 3.0, r) * smoothstep(5.2, 3.4, r) * (0.02 + 0.30 * fine * fine);
  return vec2(clamp(C + B + A + E, 0.0, 0.97), 0.55 + 0.75 * fine);
}

/** What the rings of body i add at z, and how much they hide. v: along the ray. */
vec4 rings(vec3 z, vec3 v, int i, float D) {
  float r = length(z.xz), m = uMass[i], R_ = r * (1.0 + m / r) * (1.0 + m / r), rs = 4.0 * m;
  if (R_ > 6.0 || R_ < 1.0) return vec4(0.0);
  vec2 ring = ringAt(R_, pix * length(z - uEye + uBody[i].xyz) * (1.0 + abs(dot(z.xz, v.xz)) / (r * max(length(v.xz) * abs(v.y), 0.02))));
  ring.x *= smoothstep(2.85 * rs, 3.15 * rs, R_); // closer in there are no stable orbits
  if (ring.x < 0.002) return vec4(0.0);
  float b = sqrt(min(0.5 * rs / max(R_ - rs, 1e-4), 0.98));
  vec3 w = vec3(z.z, 0.0, -z.x) / r * b;
  // The sun's light is shifted when it meets the moving ice, and again when it leaves. For the ice the sun's disk is smaller by met².
  float met = (1.0 + dot(w, uSun)) / sqrt(1.0 - b * b), shiftBy = (1.0 + dot(w, uSun)) / (1.0 + dot(w, v));
  float back = dot(z, uSun), miss = length(z - uSun * back);
  float dark = back < 0.0 ? smoothstep(0.985, 1.015, miss * mix(1.0, 1.25, uDense[i])) : 1.0;
  float same = (v.y < 0.0) == (uSun.y > 0.0) ? 1.0 : 0.38 * (1.2 - ring.x);
  float o = ring.x < 0.25 ? 1.0 - pow(1.0 - ring.x, min(1.0 / max(abs(v.y), 0.12), 5.0)) : ring.x;
  vec3 L = mix(vec3(0.62, 0.50, 0.38), vec3(0.96, 0.86, 0.72), ring.y - 0.45) * (0.03 + 1.55 * dark * same * (0.75 + 0.6 * pow(max(dot(v, uSun), 0.0), 4.0)));
  return vec4(o * shift(L, vec2(0.7, 0.3) * dot(L, LUM), D * shiftBy) * mix(1.0, 1.0 / (met * met), uBeam), o);
}

/** Sunlight on a surface: light bends round a compact body, so more than half of it is in the
 *  sun (Beloborodov's formula). Seen again from far away the redshift undoes the blueshift. */
float sunlit(float mu, float u) { return max(u + (1.0 - u) * mu, 0.0) * (1.0 - u); }

/** The light a surface sends along the ray, as it would be far away; D is the shift from there. */
vec3 surface(int i, vec3 n, vec3 k, float D) {
  float u = uDense[i];
  int kind = uKind[i];
  // It turns: one side comes toward you and the other goes, and so it is with the sun. Sunlight is shifted by met on the way
  // in, which makes it met⁴ times as bright for the ground there, out of a disk that is met² smaller and stands met times lower.
  vec3 w = vec3(n.z, 0.0, -n.x) * uSpin[i]; float g = inversesqrt(1.0 - dot(w, w)), met = g * (1.0 + dot(w, uSun)), lamps = D / (g * (1.0 + dot(w, k)));
  D *= met / (g * (1.0 + dot(w, k)));
  float mu = dot(n, uSun), a_e = sqrt(max(1.0 - u, 0.0));
  float s = sin(uTurned[i]), c0 = cos(uTurned[i]);
  vec3 q = vec3(n.x * c0 + n.z * s, n.y, n.z * c0 - n.x * s);
  vec2 uv = vec2(atan(q.z, -q.x) / (2.0 * PI) + 0.5, asin(clamp(q.y, -1.0, 1.0)) / PI + 0.5);
  vec3 c = vec3(0.5), glow = vec3(0.0), m = n;
  float ir = 0.7, gloss = 0.0;
  if (kind == 0) {
    float y = q.y + 0.010 * (textureLod(uGrain, vec2(uv.x * 2.0, q.y * 1.5), 0.0).r - 0.5) * (1.0 - q.y * q.y);
    float b = textureLod(uGrain, vec2(0.13, y * 0.42), 0.0).r, f = textureLod(uGrain, vec2(0.61, y * 1.3), 0.0).g;
    float e = textureLod(uGrain, vec2(uv.x * 3.0 + 2.0 * b, y * 4.0), 0.0).g;
    c = mix(vec3(0.62, 0.44, 0.26), vec3(0.93, 0.80, 0.56), smoothstep(0.25, 0.75, b * 0.7 + f * 0.3)) * (0.93 + 0.14 * e);
    c = mix(c, vec3(0.40, 0.46, 0.50), 0.55 * smoothstep(0.72, 0.98, abs(q.y)));
    // The rings throw their shadow on it.
    float t = -n.y / (abs(uSun.y) < 1e-3 ? 1e-3 : uSun.y);
    if (t > 0.0) c *= 1.0 - 0.85 * ringAt(length((n + uSun * t).xz), pix * length(uEye - uBody[i].xyz)).x;
  } else if (kind == 1) {
    c = texture(uEarth, uv, -1.0).rgb; c *= c;
    float ocean = smoothstep(0.02, 0.09, c.b - c.r) * smoothstep(0.30, 0.1, c.g);
    float cloud = texture(uCloud, uv + vec2(0.0003 * uClock, 0.0), -1.0).r;
    // They stand above the ground, and shade it.
    vec3 east = normalize(vec3(-q.z, 0.0, q.x) + 1e-5), up = cross(q, east), l3 = vec3(uSun.x * c0 + uSun.z * s, uSun.y, uSun.z * c0 - uSun.x * s);
    float under = texture(uCloud, uv + vec2(0.0003 * uClock + 0.0016 * dot(l3, east), 0.0032 * dot(l3, up)), -1.0).r;
    c *= 1.0 - 0.55 * under;
    cloud *= 0.92;
    c = mix(c * 1.45 + vec3(0.004, 0.010, 0.022), vec3(0.86 - 0.25 * under * (1.0 - cloud)), cloud);
    gloss = 0.5 * ocean * (1.0 - cloud);
    vec3 night = texture(uNight, uv, -1.0).rgb;
    glow = vec3(night.r * night.r * night.r) * 1.6 * smoothstep(0.10, -0.12, u + (1.0 - u) * mu) * (1.0 - cloud);
  } else if (kind == 2) {
    c = texture(uMoon, uv, -1.0).rgb; c *= c * 1.1;
    float h = textureLod(uMoon, uv + vec2(0.0012, 0.0), 0.0).g - textureLod(uMoon, uv - vec2(0.0012, 0.0), 0.0).g;
    m = normalize(n + 0.55 * h * normalize(vec3(n.z, 0.0, -n.x)));
  } else if (kind == 3) {
    vec4 g = grain3(q * 0.7, q), v = grain3(q * 2.6, q);
    c = vec3(0.115, 0.108, 0.105) * (0.55 + 0.9 * v.g + 0.4 * g.r) + 0.10 * smoothstep(0.72, 0.8, v.g * g.g * 1.6);
    m = normalize(n + 0.55 * vec3(v.g - 0.5, 0.0, grain3(q * 2.6 + 0.02, q).g - 0.5) + 0.35 * vec3(g.r - 0.5, 0.0, g.a - 0.6));
  } else if (kind == 4) {
    vec4 g = grain3(q * 0.33, q), v = grain3(q * 0.9 + 0.4 * g.r, q);
    c = mix(vec3(0.012, 0.035, 0.16), vec3(0.10, 0.34, 0.62), smoothstep(0.42, 0.75, v.a * 0.6 + g.r * 0.4));
    c = mix(c, vec3(0.75, 0.62, 0.36), smoothstep(0.80, 0.93, v.a) * 0.6);
    float o = 9.0;
    for (int j = 0; j < 3; j++) { vec3 h = normalize(vec3(j == 0 ? -0.16 : j == 1 ? 0.16 : 0.0, j == 2 ? 0.02 : 0.42, 1.0)); o = min(o, acos(clamp(dot(q, h), -1.0, 1.0)) - (j == 2 ? 0.125 : 0.11)); }
    c *= smoothstep(-0.004, 0.012, o);
    gloss = 1.0 * smoothstep(0.0, 0.01, o);
  } else {
    return vec3(0.0); // you: 37 °C glows in no color that your eyes have, and nobody has a lamp on you
  }
  float lit = sunlit(dot(m, uSun), u);
  if (kind == 1) lit = mix(lit, smoothstep(-0.12, 1.0, u + (1.0 - u) * mu) * (1.0 - u), 0.35);
  vec3 L = c * lit * vec3(3.1) + c * 0.012 * (1.0 - u);
  if (kind == 1) { float rim = pow(1.0 - max(dot(-k, n), 0.0), 3.0); L += vec3(0.10, 0.26, 0.62) * rim * lit * 2.6; }
  L *= mix(1.0, 1.0 / (met * met * met), uBeam);
  vec3 out_ = shift(L, vec2(ir, 0.4) * dot(L, LUM), D);
  if (gloss > 0.0) {
    vec3 r = reflect(k, m);
    float f = 0.04 + 0.96 * pow(1.0 - max(dot(-k, m), 0.0), 5.0), h = max(dot(r, uSun), 0.0);
    out_ += thermal(5800.0, D) * gloss * f * (1.0 - u) * (kind == 4 ? 260.0 * smoothstep(0.9991, 0.9998, h) + 30.0 * pow(h, 300.0) + 0.25 : 60.0 * pow(h, 90.0));
    if (kind == 4) out_ += galaxy(r, D, 2.0) * f * 5.0;
  }
  if (glow.r > 0.0) out_ += thermal(2700.0, lamps * a_e) * glow; // lamps down there do lose energy on the way up
  return out_;
}
/** The thrown clock: the face of those in town, lit from behind, in a case of steel, and turned to you. v: along the ray; e: half a pixel. */
${FACE}
vec3 dial(vec3 n, vec3 v, float D, float e) {
  vec3 r = normalize(cross(v, uTurn[1])), up = cross(r, v);
  vec2 q = vec2(dot(n, r), dot(n, up));
  float l = length(q);
  float d = D * uDialRate / (1.0 + dot(uDialV, v));
  // The case: a round rim, a groove, and a bevel down to the glass.
  float t = l > 0.88 ? (l - 0.94) / 0.062 : (l - 0.88) / 0.05 * 0.9;
  vec3 m = normalize((r * q.x + up * q.y) / max(l, 1e-4) * clamp(t, -0.97, 0.97) - v * sqrt(1.0 - min(t * t, 0.94))), to = reflect(v, m);
  float sun = max(dot(m, uSun), 0.0), shine = pow(max(dot(to, uSun), 0.0), 60.0);
  vec3 steel = vec3(0.62, 0.64, 0.67) * (0.06 + 1.7 * sun + 26.0 * shine + 0.35 * max(dot(to, -v), 0.0) + 0.22 * smoothstep(-0.2, 0.9, dot(to, up))) + galaxy(to, 1.0, 3.0) * 3.0;
  steel *= mix(1.0, 0.15, smoothstep(0.02 + e, 0.0, abs(l - 0.88)));
  vec2 ink = face(q / 0.83, vec3(uDialHand.y, uDialHand.x, uDialHand.z), e / 0.83);
  vec3 c = vec3(1.0, 0.985, 0.95) * (0.95 - 0.22 * l * l + 0.5 * sun);
  c = mix(mix(c, vec3(0.012), ink.x), vec3(1.1, 0.03, 0.025), ink.y);
  c += 0.16 * smoothstep(0.02, -0.02, dot(q - vec2(-0.25, 0.42), vec2(-0.35, -0.94)) ) * smoothstep(0.83, 0.70, l) * smoothstep(-0.4, 0.8, q.y); // the glass
  c = mix(c, steel, smoothstep(0.83 - e, 0.83 + e, l));
  // Lit by a white lamp: orange and then red when it flees. Most of its light is infrared by then, so the lamp turns
  // itself up until the face can be read. Only at the edge of a hole does it fade.
  vec3 lamp = thermal(6500.0, max(d, 0.16));
  float y = dot(lamp, LUM) / dot(thermal(6500.0, 1.0), LUM), least = (0.45 + 0.4 * min(d, 1.0)) * smoothstep(0.0, 0.02, d);
  if (y < least || d < 0.16) lamp *= least / max(y, 1e-6);
  return c * lamp * 1.3;
}
/** Bennu is a spinning top made of boulders. */
float bumpy(vec3 n, int i) {
  float s = sin(uTurned[i]), c = cos(uTurned[i]);
  vec3 q = vec3(n.x * c + n.z * s, n.y, n.z * c - n.x * s);
  float top = 0.86 + 0.14 * pow(1.0 - abs(q.y), 1.4);
  vec4 g = grain3(q * 0.35, q), v = grain3(q * 1.5, q);
  return top * (0.93 + 0.10 * g.r + 0.035 * smoothstep(0.45, 0.75, v.g));
}

/** The sheet: Flamm's paraboloid, which shows how space is stretched in the plane of the equator. It is drawn over the
 *  coordinates in which the rays run, so that it is seen where it is. Then a distance outward along it is what rulers find, to 3%
 *  at the horizon and better elsewhere, and its circles are narrower than they are for rulers, by ψ²: 4 times at the horizon. */
float well(float r, int i) {
  float m = uMass[i];
  if (m <= 0.0) return 0.0;
  float rs = 4.0 * m, edge = 14.0;
  float R_ = min(r > m ? r * (1.0 + m / r) * (1.0 + m / r) : rs, edge);
  float at = max(rs / uDense[i], rs); // its surface
  float z;
  if (R_ >= at || uDense[i] >= 0.99) z = 2.0 * sqrt(max(rs * (R_ - rs), 0.0));
  else { float k = at * at * at / rs, a = at; z = 2.0 * sqrt(max(rs * (at - rs), 0.0)) - sqrt(k) * (sqrt(max(1.0 - R_ * R_ / k, 0.0)) - sqrt(max(1.0 - a * a / k, 0.0))); }
  return -(2.0 * sqrt(rs * max(edge - rs, 0.0)) - z);
}
float sheetAt(vec2 p) { float h = -1.55; for (int i = 0; i < uNear; i++) h += well(length(p - uBody[i].xz), i); return h; }

/** The lines of the sheet at p, seen from far away and this steeply. least: half a pixel there at least, where gravity makes the picture small. */
void inked(vec2 p, float far, float steep, vec2 least, inout vec3 c, inout float T) {
  float h0 = sheetAt(p);
  vec2 sl = vec2(sheetAt(p + vec2(0.02, 0.0)) - h0, sheetAt(p + vec2(0.0, 0.02)) - h0) / 0.02;
  float w = far * pix / max(steep, 0.06) * 0.5;
  vec2 e2 = abs(fract(p * 2.0 - 0.5) - 0.5) / 2.0, w2 = max(vec2(w) * sqrt(1.0 / (1.0 + sl * sl)), least) + 1e-5;
  vec2 on = (1.0 - smoothstep(vec2(0.6), vec2(1.9), e2 / w2)) * min(vec2(1.0), 0.10 / w2);
  float S = 0.0; for (int j = 0; j < uNear; j++) S += uMass[j] / max(length(p - uBody[j].xz), uMass[j]);
  float rate = clamp((1.0 - S) / (1.0 + S), 0.0, 1.0); // how fast clocks run there
  vec3 ink = mix(vec3(2.6, 0.30, 0.04), mix(vec3(2.0, 1.15, 0.35), vec3(0.16, 0.62, 0.66), smoothstep(0.55, 0.95, rate)), smoothstep(0.0, 0.55, rate));
  float o = uGrid * smoothstep(13.5, 8.0, length(p)) * max(max(on.x, on.y) * 0.75, 0.05);
  c += T * ink * o * 0.8; T *= 1.0 - 0.6 * o;
}

// See MAP: what a ray went through on its way, up to two of them: 1 rings from above, 2 rings from below, 3 the sheet, 4 air; and where, or how high. Over 4 nothing is to be seen: rings where there is no ice, air too thin, and the far end of the sheet.
int over = 0; bool bad = false; vec4 mark = vec4(0.0), mark2 = vec4(0.0);
int ice(float down, float r, float m) { return (down < 0.0 ? 1 : 2) + (r > 5.21 || r < max(1.23, 11.4 * m) ? 4 : 0); }
void note(int what, vec4 m) { if (over == 0) { over = what; mark = m; } else if (over < 8) { over += 8 * what; mark2 = m; } else bad = true; }

/** Where the eye stands over the rings. A place in their plane is known by the way to it from there, which changes evenly even where they are seen from the edge. */
vec3 stand() { return uEye - uBody[uRing].xyz; }
bool flatly(float down) { return abs(down) < 0.01 || abs(stand().y) < 0.02; }
vec2 toward(vec3 z) { return normalize(z - stand()).xz; }
vec3 place(vec2 m) { vec3 e = stand(); return vec3(e.xz + m * abs(e.y) / sqrt(max(1.0 - dot(m, m), 1e-9)), 0.0).xzy; }

/** Where a straight piece of a ray meets the sheet. The sheet is only a drawing, without any weight: no ray may depend on it. */
void sheet(vec3 x, vec3 v, float l, float hit, float path, inout float above, inout vec3 c, inout float T) {
  float from = 0.0;
  for (int i = 0; i < 16 && from < 1.0; i++) {
    float to = i == 15 ? 1.0 : min(1.0, from + max(0.22, 0.55 * abs(above)) / l); vec3 y = x + v * l * to;
    float now = y.y - sheetAt(y.xz);
    if ((now > 0.0) != (above > 0.0) && length(y.xz) < 14.6) { // a ray that goes out ends at just 14.5; the ink has faded before
      float lo = from, hi = to, t = 0.5 * (lo + hi);
      for (int w = 0; w < 6; w++) { t = 0.5 * (lo + hi); vec3 z = x + v * l * t; if ((z.y - sheetAt(z.xz) > 0.0) == (above > 0.0)) lo = t; else hi = t; }
      if (t < hit) {
        vec3 z = x + v * l * t;
        vec2 sl = vec2(sheetAt(z.xz + vec2(0.02, 0.0)) - z.y, sheetAt(z.xz + vec2(0.0, 0.02)) - z.y) / 0.02;
        float steep = abs(dot(v, normalize(vec3(-sl.x, 1.0, -sl.y))));
#ifdef MAP
        float far = path + t * l; note(length(z.xz) > 13.3 ? 7 : 3, vec4((z.xz - uEye.xz) / far, 1.0 / far, steep)); // as in perspective: this changes evenly
#else
        inked(z.xz, path + t * l, steep, vec2(0.0), c, T);
#endif
      }
    }
    above = now; from = to;
  }
}

/* Most rays are not followed one by one. MAP follows one in 16 or more and writes down where each ends:
   its way out and its place there, the glow of orbs, and where it crossed rings or the sheet. CELLS looks at the 16
   around each gap. Where all of them met the same and change evenly, a curve between them is as good as a ray, and
   in EASY only the sky, the surface, the rings or the sheet are worked out for the pixel itself. HARD follows the rest. */
#ifdef MAP
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; layout(location = 2) out vec4 o2; layout(location = 3) out vec4 o3;
#endif
#ifdef EASY
${BETWEEN}
#endif

/** How much a ray at o from a body, in the direction d, will still be bent by it, all in one go: to second order in m/r, by the
 *  closed orbit of light where n² = 1 + 8S + 30S². From straight out to far past it that is within a thousandth of a radian at 30 m. */
vec3 bending(vec3 o, vec3 d, float m) {
  float r = length(o), q = m / r, c = dot(o, d) / r; vec3 e = o / r - d * c;
  float s2 = max(dot(e, e), 1e-9), s = sqrt(s2), t = s / max(1.0 + c, 1e-3), one = 4.0 * q * t, h = one + clamp(q * q * (15.0 * (s2 > 2e-3 ? (atan(s, c) - c * s) / s2 : 0.667 * s) - 16.0 * t), 0.0, one);
  return e * (-h * (1.0 + 0.333 * h * h) / s);
}
vec3 rest(vec3 x, vec3 d) { vec3 turn = vec3(0.0); for (int j = 0; j < uNear; j++) turn += bending(x - uBody[j].xyz, d, uMass[j]); return turn; }

/** The view of someone who falls in: plunge() of relativity.js, with the rings on the way. */
void plunge(inout vec3 d, float D, inout float T, inout vec3 c) {
  float v = inversesqrt(uIn.w), away = dot(d, uIn.xyz), E = 1.0 + v * away;
  vec3 t = d - uIn.xyz * away; float s = length(t), b = uIn.w * s / max(E, 1e-6);
  if (away <= -min(v, 1.0 / v) || b >= 2.59807) { T = 0.0; return; }
  t /= max(s, 1e-6);
  float phi = 0.0, m4 = 4.0 * uMass[0], ya = uIn.y; // height over the plane of the rings
  for (int k = 0; k < 2; k++) for (int i = 0; i < 24; i++) {
    float to = k == 0 ? 1.0 / uIn.w : 0.0, j = k == 0 ? float(23 - i) : float(i), q = (j + 0.5) / 24.0, u = 2.0 / 3.0 + (to - 2.0 / 3.0) * q * q;
    float P = sqrt(max(1.0 - b * b * u * u * (1.0 - u), 1e-6));
    phi += abs(to - 2.0 / 3.0) * 2.0 * q * b / P / 24.0;
    vec3 er = uIn.xyz * cos(phi) + t * sin(phi);
    if (uRing == 0 && k == 1 && ya * er.y < 0.0) {
      float R_ = m4 / u;
      if (R_ < 6.0) {
        vec3 z = er * 0.5 * (R_ - 0.5 * m4 + sqrt(R_ * max(R_ - m4, 0.0))), v = normalize(er * P + (t * cos(phi) - uIn.xyz * sin(phi)) * b * u);
#ifdef MAP
        if (flatly(v.y)) bad = true; note(ice(v.y, R_, uMass[0]), vec4(toward(z), v.xz));
#else
        vec4 ring = rings(z, v, 0, D); c += T * ring.rgb; T *= 1.0 - ring.a;
#endif
      }
    }
    ya = er.y;
  }
  d = uIn.xyz * cos(phi) + t * sin(phi);
}

${POD}
/** Whether the ship itself hides what is there. */
bool hidden(vec3 q) {
  if (uPod.w <= 0.0) return false;
  vec3 d = uAboard * q, mid = vec3(0.0, 0.1, -0.995); float off = acos(clamp(dot(d, mid), -1.0, 1.0)), by = uPod.w + 1.5 * uCell * pix;
  if (off <= by) return false;
  return !clearOf(uPod.xyz, (mid * sin(by) + d * sin(off - by)) / max(sin(off), 1e-4));
}
/** Blue air, this high over the ground and this much toward the sun. */
vec3 air(float low, float sun, float D) {
  float lit = smoothstep(-0.25, 0.5, uDense[0] + (1.0 - uDense[0]) * sun);
  vec3 L = vec3(0.16, 0.42, 1.0) * uAura * exp(-max(low, 0.0) / (0.013 * uBody[0].w)) * lit * 1.5 * (1.0 - uDense[0]);
  return shift(L, vec2(0.0, 0.4) * L.b, D);
}
#ifdef EASY
/** What lies at a mark: see note(). */
void passed(uint what, vec4 m, vec2 wide, float D, inout vec3 c, inout float T) {
  if (what == 1u || what == 2u) { vec4 ring = rings(place(m.xy), vec3(m.z, (what == 1u ? -1.0 : 1.0) * sqrt(max(1.0 - dot(m.zw, m.zw), 0.0)), m.w), uRing, D); c += T * ring.rgb; T *= 1.0 - ring.a; }
  else if (what == 3u) inked(uEye.xz + m.xy / m.z, 1.0 / m.z, m.w, wide, c, T);
  else if (what == 4u) c += T * air(m.x, m.y, D);
}
#endif
void trace(vec3 q) {
  // From the ship's frame to that of someone at rest here.
  vec3 e = uTurn * q;
  float g = 1.0 / sqrt(1.0 - dot(uVel, uVel)), p = dot(e, uVel);
  vec3 d = normalize(e + uVel * (g * g / (g + 1.0) * p - g));
  float near;
  vec3 x = uEye;
  vec4 f = field(x, near);
  float alpha = (1.0 - uHere) / (1.0 + uHere);
  float D = g * (1.0 + dot(uVel, d)) / (alpha * (1.0 - dot(uDrag, d))); // all I see from far away is shifted by this, as my clock is slow
  bool spun = uTwist.y != 0.0 && uIn.w <= 0.0;
  vec3 k = d * index(f.w) - (spun ? swirl(x) : vec3(0.0)), c = vec3(0.0);
  float T = 1.0, path = 0.0, low = 1e9;
  vec3 lowN = vec3(0.0, 1.0, 0.0);
  vec3 a = pull(f); if (spun) a += twist(k, x);
  float above = uGrid > 0.0 ? x.y - sheetAt(x.xz) : 1.0;
  bool done = false;
  bool deep = uIn.w > 0.0;
  if (deep) { D = g * (1.0 + dot(uVel, d)); float E = 1.0 + inversesqrt(uIn.w) * dot(d, uIn.xyz); D /= max(E, 1e-6);
#ifndef EASY
    plunge(d, D, T, c);
#endif
  }
  bool easy = false, beside = !deep; // whether one of those further off may be there
#ifdef EASY
  uint code; vec4 m0, m1, m2, m3; between(code, m0, m1, m2, m3);
  easy = true; k = m0.xyz; x = m1.xyz; if (m2.w > 0.0) c = thermal(3000.0, D) * m2.w; f.w = 0.0;
  uint end = code & 15u; if (end == 0u) { discard; return; } // it is not for this one
  passed((code >> 4) & 7u, m3, wide1, D, c, T); passed(code >> 7, vec4(m2.xyz, m1.w), wide2, D, c, T);
  if (end >= 10u) c += T * surface(int(end) - 10, normalize(m1.xyz), normalize(k), D);
  if (end != 1u && end != 3u) { T = 0.0; done = true; } else pix = skyPix;
  beside = end == 3u;
#endif
#ifdef MAP
  int code = 1; float wide = uCell * pix, glow = 0.0;
#endif
#ifndef EASY
  // Steps after Nyström, of the fourth order, each in two pieces: to its middle, and on from there. So it takes a fifth of the
  // steps that the plain way would take to be as exact, and the field only once for each piece.
  float h = 0.0; vec3 x0 = x, a0 = a, am = a;
  for (int i = 0; i < (deep ? 0 : uSteps); i++) {
    bool on = (i & 1) == 1; vec3 y; // on: the second piece
    if (on) y = x0 + k * h + (a0 + 2.0 * am) * (h * h / 6.0);
    else { h = uStride * uLong * near * (1.0 - 0.6 * f.w) / index(f.w); x0 = x; a0 = a; y = x + (k + a * (0.25 * h)) * (0.5 * h); }
    f = field(y, near);
    vec3 s = y - x;
    float l = length(s);
    vec3 v = s / l, sag = (on ? am : a0) * (-0.125 * h * h); // between its ends it lies this much, times t(1 - t), beside a straight line
    // What does this piece of the ray meet first?
    float hit = 2.0; int who = -1; vec3 hn = vec3(0.0);
    for (int j = 0; j < uNear; j++) {
      float r = uBody[j].w;
      if (r <= 0.0) continue;
      vec3 o = x - uBody[j].xyz;
      float b = clamp(-dot(o, v) / l, 0.0, 1.0); o += sag * (b * (1.0 - b)); b = dot(o, v); float cc = dot(o, o) - r * r;
      if (j == 0 && uAura > 0.0) { vec3 at = o + v * clamp(-b, 0.0, l); float z = length(at); if (z - r < low) { low = z - r; lowN = at / z; } }
      float disc = b * b - cc;
      if (disc < 0.0) continue;
      float t = -b - sqrt(disc);
      if (uKind[j] == 3 && uDense[j] < 0.99) {
        // Feel along the ray for the surface inside the sphere around it.
        if (t > l || -b + sqrt(disc) < 0.0) continue;
        t = max(t, 0.0);
        bool found = false;
        for (int w = 0; w < 9; w++) { vec3 z = o + v * t; float zl = length(z), gap = zl - r * bumpy(z / zl, j); if (gap < 0.004 * r) { found = true; break; } t += gap * 0.75; if (t > l) break; }
        if (!found) continue;
      }
      if (t > -0.002 * r && t <= l && t / l < hit) { hit = max(t, 0.0) / l; who = j; hn = normalize(o + v * max(t, 0.0)); }
    }
    if (uDial.w > 0.0) {
      vec3 o = x - uDial.xyz;
#ifdef MAP
      { vec3 at = o + v * clamp(-dot(o, v), 0.0, l); if (length(at) < uDial.w + 2.0 * wide * (path + l)) bad = true; }
#endif
      float b = dot(o, v), disc = b * b - dot(o, o) + uDial.w * uDial.w, t = -b - sqrt(max(disc, 0.0));
      if (disc > 0.0 && t > 0.0 && t <= l && t / l < hit) { hit = t / l; who = ${N}; hn = (o + v * t) / uDial.w; }
    }
    // Rings, in the plane of their planet's equator.
    if (uRing >= 0) {
      float ya = x.y - uBody[uRing].y, yb = y.y - uBody[uRing].y;
      if ((ya > 0.0) != (yb > 0.0)) {
        float t = ya / (ya - yb); t = clamp(t + sag.y * t * (1.0 - t) / (ya - yb), 0.0, 1.0);
        vec3 z = x + s * t + sag * (t * (1.0 - t)) - uBody[uRing].xyz, v = normalize(s + sag * (1.0 - 2.0 * t)); z.y = 0.0;
#ifdef MAP
        float m = uMass[uRing], r = length(z.xz), R_ = r * (1.0 + m / r) * (1.0 + m / r);
        if (t < hit && R_ < 6.0 && R_ > 1.0) { if (flatly(v.y)) bad = true; note(ice(v.y, R_, m), vec4(toward(z), v.xz)); }
#else
        if (t < hit) { vec4 ring = rings(z, v, uRing, D); c += T * ring.rgb; T *= 1.0 - ring.a; }
#endif
      }
#ifdef MAP
      else if (abs(v.y) < 0.06 && abs(yb) < 1.5 * wide * (path + l) && length(y.xz - uBody[uRing].xz) < 6.5) bad = true; // thin, seen from the edge
#endif
    }
    if (uGrid > 0.0) sheet(x, v, l, hit, path, above, c, T);
    // Orbs: small glowing clouds, summed exactly along each piece.
    for (int j = 0; j < 2; j++) {
      if (uOrb[j].w <= 0.0) continue;
      vec3 o = uOrb[j].xyz - x;
      float b = dot(o, v), h2 = max(dot(o, o) - b * b, 0.0) + 0.0016;
      if (h2 > 2.6) continue;
#ifdef MAP
      if (h2 < 0.0016 + 0.02 && b < 0.0 && -b < l) bad = true;
#endif
      float s0 = -b, s1 = min(hit, 1.0) * l - b, hh = sqrt(h2);
      float I = (s1 / (s1 * s1 + h2) - s0 / (s0 * s0 + h2) + (atan(s1 / hh) - atan(s0 / hh)) / hh) / (2.0 * h2);
#ifdef MAP
      glow += I * 0.0022 * uOrb[j].w;
#else
      c += T * thermal(3000.0, D) * I * 0.0022 * uOrb[j].w;
#endif
    }
#ifdef MAP
    if (who >= 0) {
      code = 10 + who; if (who == ${N} || uKind[who] == 3) bad = true;
      if (who < ${N} && (uDense[who] >= 0.99 || uKind[who] == 5)) { code = 2; bad = false; }
      k = normalize(s + sag * (1.0 - 2.0 * hit)); x = hn; path += hit * l; done = true;
      break;
    }
#endif
    if (who >= 0) {
      if (who == ${N}) c += T * dial(hn, v, D, pix * (path + hit * l) / uDial.w);
      else if (uDense[who] < 0.99) c += T * surface(who, hn, normalize(s + sag * (1.0 - 2.0 * hit)), D); // which way it goes where it hits
      T = 0.0; done = true;
      break;
    }
    if (f.w > 0.985 || (spun && dot(y - uBody[0].xyz, v) < 0.0 && distance(y, uBody[0].xyz) < uCatch && uDense[0] >= 0.99)) {
      T = 0.0; done = true;
#ifdef MAP
      code = 2;
#endif
      break;
    }
    path += l;
    x = y;
    a = pull(f); if (spun) a += twist(k + (on ? am * h : a0 * (0.5 * h)), x);
    if (T < 0.01) break;
    if (!on) { am = a; continue; }
    k += (a0 + 4.0 * am + a) * (h / 6.0);
    if (spun) { vec3 w = swirl(x); k = normalize(k + w) * index(f.w) - w; } else k *= index(f.w) / length(k); // light stays light
    // Out in the open: the rest of the bending in one go.
    bool out_ = length(x) > 8.0;
    for (int j = 0; j < uNear; j++) {
      vec3 o = x - uBody[j].xyz; float to = dot(o, k) / length(k), l2 = dot(o, o);
      if ((to < 0.0 && l2 - to * to < 60.0) || l2 < 196.0 * uMass[j] * uMass[j]) out_ = false;
    }
    if (out_) {
      if (uGrid > 0.0 && length(x.xz) < 14.5) { // the sheet goes on a little farther
        vec3 w = normalize(k); float A = max(dot(w.xz, w.xz), 1e-3), B = dot(x.xz, w.xz);
        sheet(x, w, min((sqrt(B * B + A * (210.25 - dot(x.xz, x.xz))) - B) / A, 40.0), 2.0, path, above, c, T);
      }
      break;
    }
  }
#endif
#ifdef MAP
  if (deep) { k = d; if (T <= 0.0) code = 2; } else if (!done && f.w > 0.55) code = 2;
  if (!done && uAura > 0.0 && low < 0.2 * uBody[0].w) note(low < 0.12 * uBody[0].w ? 4 : 7, vec4(low, dot(lowN, uSun), 0.0, 0.0));
  k = normalize(k);
  if (code == 1 && !deep) {
    k = normalize(k + rest(x, k)); vec3 turn = vec3(0.0);
    for (int j = uNear; j < uMany; j++) { // those further off: only right beside one is there more to do for each pixel than this
      vec3 o = x - uBody[j].xyz; float b = dot(o, k), l2 = dot(o, o), p = sqrt(max(l2 - b * b, 0.0));
      if (b < 0.0 && p < (uKind[j] == 0 ? 6.3 : uBody[j].w) + 1.0 + 4.0 * uMass[j]) code = 3;
      turn += bending(o, k, uMass[j]);
    }
    if (code == 1) k = normalize(k + turn);
  }
  o0 = vec4(k, bad ? 0.0 : float(code + 16 * over)); o1 = vec4(x, mark2.w); o2 = vec4(mark2.xyz, glow); o3 = mark;
#else
  if (!deep && !easy && !done && f.w > 0.55) T = 0.0; // still circling: it will not come out
  if (T > 0.0) {
    if (!deep || easy) d = normalize(k);
    vec3 turn = vec3(0.0);
    if (!deep && !easy) turn = rest(x, d);
    d = normalize(d + turn);
    // Those further off: as large as they look from afar, and with their bending all at once.
    int who = -1; float ft = 1e9; turn = vec3(0.0);
    for (int j = uNear; j < uMany && beside; j++) {
      vec3 o = x - uBody[j].xyz;
      float b = dot(o, d), l2 = dot(o, o), p2 = l2 - b * b, r = uBody[j].w, t = -b - sqrt(max(r * r - p2, 0.0));
      if (p2 < r * r && t > 0.0 && t < ft) { ft = t; who = j; }
      if (uKind[j] == 0) { float z = -o.y / d.y; if (z > 0.0 && z < ft) { vec4 ring = rings(o + d * z, d, j, D); c += T * ring.rgb; T *= 1.0 - ring.a; } }
      if (p2 > r * r) turn += bending(o, d, uMass[j]);
    }
    if (who >= 0) {
      if (uDense[who] < 0.99) c += T * surface(who, normalize(x + d * ft - uBody[who].xyz), d, D);
      T = 0.0;
    }
    d = normalize(d + turn);
#ifndef EASY
    vec3 right = dFdx(d), up = dFdy(d); pix = clamp(sqrt(max(dot(right, right), dot(up, up))), pix, 0.05); // see widest()
#endif
    if (T > 0.0) c += T * sky(d, D, hueOf(D), thermal(5800.0, D));
    if (uAura > 0.0 && !easy) c += T * air(low, dot(lowN, uSun), D);
  }
  gl_FragColor = vec4(film(c), 1.0);
#endif
}
void main() {
  vec3 q = way(vUv);
#ifdef MAP
  if (hidden(q)) { o0 = vec4(0.0, 0.0, 0.0, -1.0); o1 = o2 = o3 = vec4(0.0); } else
#elif !defined(EASY)
  if (uAll > 0.5 && hidden(q)) gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); else
#endif
  trace(q);
}`;
/** Most of EASY is only sky. Its colors change so little from place to place that the corners of a mesh are enough for them. */
const OPEN = [/* glsl */ `
precision highp float;
${COLOUR.split('float dither')[0]} ${WAY} ${HUE}
uniform vec3 uVel, uDrag; uniform mat3 uTurn; uniform float uHere; uniform vec4 uIn;
varying vec2 vUv; varying vec4 vSun; varying mat3 vHue;
void main() {
  vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, -0.5, 1.0);
  // As in trace().
  vec3 e = uTurn * way(vUv); float g = 1.0 / sqrt(1.0 - dot(uVel, uVel)), p = dot(e, uVel);
  vec3 d = normalize(e + uVel * (g * g / (g + 1.0) * p - g));
  float D = g * (1.0 + dot(uVel, d)); if (uIn.w > 0.0) D /= max(1.0 + inversesqrt(uIn.w) * dot(d, uIn.xyz), 1e-6); else D *= (1.0 + uHere) / ((1.0 - uHere) * (1.0 - dot(uDrag, d)));
  vHue = hueOf(D); vSun = vec4(thermal(5800.0, D), D);
}`, /* glsl */ `
precision highp float;
${COLOUR} ${FILM} ${WAY}
const float PI = 3.14159265;
uniform vec4 uOrb[2]; uniform float uCell;
varying vec2 vUv; varying vec4 vSun; varying mat3 vHue;
${SKY} ${BETWEEN}
void main() {
  way(vUv); CELL; vec4 x, y, o = four(uMap0, i, f, x, y); pix = widest(x.xyz, y.xyz);
  vec3 c = sky(normalize(o.xyz + curve(texelFetch(uCell0, i, 0), bend)), vSun.w, vHue, vSun.rgb);
  if (uOrb[0].w > 0.0) c += thermal(3000.0, vSun.w) * FOUR(uMap2).w;
  gl_FragColor = vec4(film(c), 1.0);
}`];
/** Which program draws a pixel: this only writes a depth, and the others draw where it is theirs. What is black is done with that. */
const PICK = /* glsl */ `
precision highp float; uniform highp sampler2D uMap0; uniform highp usampler2D uCell0; uniform ivec2 uPart; uniform float uAll; varying vec2 vUv;
void main() {
  ivec2 tile = ivec2(gl_FragCoord.xy) >> 4; gl_FragDepth = 0.75; gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
  if ((tile.x + 2 * tile.y) % uPart.y != uPart.x) discard; // in another frame
  if (uAll > 0.5) return;
  ivec2 n = textureSize(uMap0, 0); uint code = texelFetch(uCell0, clamp(ivec2(floor(vUv * vec2(n) - 0.5)), ivec2(1), n - 3), 0).x;
  gl_FragDepth = code == 1u ? 0.25 : code == 0u ? 0.75 : code == ${WALL}u || code == 2u ? 0.0 : 0.5;
}`;

/** One ray a pixel leaves stairs at the edges of things. This finds the edges and smooths along them.
 *  (After FXAA, by T. Lottes.) It works on what the eye makes of the light, so that suns stay small. */
const SMOOTH = /* glsl */ `
precision highp float; precision highp int;
uniform sampler2D uMap; uniform highp usampler2D uCell0; uniform vec2 uPx; uniform float uExposure, uAll; varying vec2 vUv;
const vec3 LUM = vec3(0.2126, 0.7152, 0.0722); uniform float uFilm; // film: what is there has been developed already
float eye(vec3 c) { float l = dot(c, LUM); if (uFilm > 0.5) return l * l; l *= uExposure; return l / (1.0 + l); }
vec3 pull(vec2 p) { vec3 c = texture2D(uMap, p).rgb; return uFilm > 0.5 ? c : c / (1.0 + dot(c, LUM) * uExposure); }
void main() {
  vec4 m = texture2D(uMap, vUv); gl_FragColor = m;
  if (uAll < 0.5) { ivec2 n = textureSize(uCell0, 0); uint code = texelFetch(uCell0, clamp(ivec2(floor(vUv * vec2(n) - 0.5)), ivec2(1), n - 3), 0).x; if (code == 1u || code == ${WALL}u) return; } // only sky: there is no edge
  float a = eye(texture2D(uMap, vUv + uPx * vec2(-1.0, -1.0)).rgb), b = eye(texture2D(uMap, vUv + uPx * vec2(1.0, -1.0)).rgb);
  float c = eye(texture2D(uMap, vUv + uPx * vec2(-1.0, 1.0)).rgb), d = eye(texture2D(uMap, vUv + uPx * vec2(1.0, 1.0)).rgb), e = eye(m.rgb);
  float lo = min(e, min(min(a, b), min(c, d))), hi = max(e, max(max(a, b), max(c, d)));
  if (hi - lo < max(0.02, hi * 0.10) || e > max(max(a, b), max(c, d)) * 1.6) return; // no edge, or a star
  vec2 g = vec2(c + d - a - b, a + c - b - d);
  g = clamp(g / (min(abs(g.x), abs(g.y)) + max((a + b + c + d) * 0.03, 0.004)), -8.0, 8.0) * uPx;
  vec3 p = 0.5 * (pull(vUv - g / 6.0) + pull(vUv + g / 6.0)), q = 0.5 * p + 0.25 * (pull(vUv - g * 0.5) + pull(vUv + g * 0.5));
  float l = dot(q, LUM) * uExposure, of = uFilm > 0.5 ? eye(q) : l;
  if (of < lo || of > hi) { q = p; l = dot(p, LUM) * uExposure; }
  gl_FragColor.rgb = uFilm > 0.5 ? q : q / max(1.0 - l, 1e-3);
}`;
/** See MAP: what is between four rays, from the 16 around it. How they bend along x and y, and what they met, or 0. */
const CELLS = /* glsl */ `
precision highp float; precision highp int;
uniform highp sampler2D uMap0, uMap1, uMap2, uMap3;
layout(location = 0) out highp uvec4 o0; layout(location = 1) out highp uvec4 o1; layout(location = 2) out highp uvec4 o2;
int met[16];
/** most: a surface bends away at its edge, where it is seen so flatly that no more harm is done. */
bool even(vec4 p[16], float most, out vec4 x, out vec4 y) {
  float bent = 0.0, on = 0.0; vec2 n = vec2(0.0); x = y = vec4(0.0);
  for (int j = 1; j < 3; j++) for (int i = 1; i < 3; i++) {
    int k = 4 * j + i, l = i == 1 ? k - 1 : k + 1, m = j == 1 ? k - 4 : k + 4; // the one further out may have met something else
    vec4 u = p[k] - p[2 * k - l], v = p[k] - p[2 * k - m];
    on = max(on, max(dot(u.xyz, u.xyz), dot(v.xyz, v.xyz)));
    if (met[l] == met[5]) { vec4 a = p[l] - p[k] + p[2 * k - l] - p[k]; x += a; n.x += 1.0; bent = max(bent, dot(a.xyz, a.xyz)); }
    if (met[m] == met[5]) { vec4 a = p[m] - p[k] + p[2 * k - m] - p[k]; y += a; n.y += 1.0; bent = max(bent, dot(a.xyz, a.xyz)); }
  }
  x /= max(n.x, 1.0); y /= max(n.y, 1.0);
  return min(n.x, n.y) > 0.0 && bent < most * on;
}
uvec4 pack(vec4 x, vec4 y) { return uvec4(packHalf2x16(x.xy), packHalf2x16(x.zw), packHalf2x16(y.xy), packHalf2x16(y.zw)); }
/** Without what cannot be seen. */
int bare(int c) { if (c <= 0) return c; int a = (c >> 4) & 7, b = c >> 7; if (b > 4) b = 0; if (a > 4) { a = b; b = 0; } return (c & 15) + 16 * a + 128 * b; }
/** Whether only the second can be seen. */
bool late(int c) { int b = c >> 7; return c > 0 && (c >> 4 & 7) > 4 && b > 0 && b < 5; }
void main() {
  ivec2 n = textureSize(uMap0, 0), i = clamp(ivec2(gl_FragCoord.xy), ivec2(1), n - 3); vec4 a[16], x, y;
#define SIXTEEN(m) for (int k = 0; k < 16; k++) a[k] = texelFetch(m, i + ivec2((k & 3) - 1, (k >> 2) - 1), 0)
  SIXTEEN(uMap0); o0 = o1 = o2 = uvec4(0u);
  for (int k = 0; k < 16; k++) met[k] = int(a[k].w + 2.5) - 2;
  if (min(min(met[5], met[6]), min(met[9], met[10])) < 0) { o0.x = ${WALL}u; return; }
  int code = met[5], end = code & 15;
  if (!(late(code) && met[6] == code && met[9] == code && met[10] == code)) { // what cannot be seen does not count
    for (int k = 0; k < 16; k++) met[k] = late(met[k]) ? -9 : bare(met[k]);
    code = met[5]; if (code <= 0 || met[6] != code || met[9] != code || met[10] != code) return;
  }
  if (end >= 10) SIXTEEN(uMap1); // on a surface: the way it faces there
  if (end != 2) { if (!even(a, end >= 10 ? 2.0 : 0.3, x, y)) return; o0.yzw = uvec3(packHalf2x16(x.xy), packHalf2x16(vec2(x.z, y.x)), packHalf2x16(y.yz)); }
  if (code >= 16) { SIXTEEN(uMap3); if (!even(a, 0.3, x, y)) { o0 = uvec4(0u); return; } o1 = pack(x, y); }
  if (code >= 128) { for (int k = 0; k < 16; k++) { ivec2 at = i + ivec2((k & 3) - 1, (k >> 2) - 1); a[k] = vec4(texelFetch(uMap2, at, 0).xyz, texelFetch(uMap1, at, 0).w); } if (!even(a, 0.3, x, y)) { o0 = uvec4(0u); return; } o2 = pack(x, y); }
  o0.x = uint(code);
}`;

const at = (z) => `varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, ${(z ?? 0).toFixed(1)}, 1.0); }`;
const triangle = () => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); return g; };

/** The stars beyond the catalog: 180 × 180 cells to each side of a cube, and in each one or none. Where the Milky Way is bright there are more. */
function faint(image) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(image, 0, 0, 256, 128);
  const { data } = g.getImageData(0, 0, 256, 128), out = new Uint8Array(4 * 1080 * 180), part = (x) => x - Math.floor(x);
  const hash = (x, y, z) => { x = part(x * 0.1031); y = part(y * 0.1030); z = part(z * 0.0973); const k = x * (y + 33.33) + y * (x + 33.33) + z * (z + 33.33); return part((x + y + 2 * k) * (z + k)); };
  for (let side = 0, o = 0; side < 6; side++) for (let b = -90; b < 90; b++) for (let a = -90; a < 90; a++) {
    const [p, q] = [(a + 0.5) / 90, (b + 0.5) / 90], s = side % 2 ? -1 : 1, d = side < 2 ? [s, q, p] : side < 4 ? [p, s, q] : [p, q, s], x = Math.floor((Math.atan2(-d[2], -d[0]) / 2 / Math.PI + 0.5) * 255.99), y = Math.floor((0.5 - Math.asin(d[1] / Math.hypot(...d)) / Math.PI) * 127.99);
    o = 4 * ((b + 90) * 1080 + 180 * side + a + 90);
    if (hash(a, b, side) < 0.12 + 0.8 * Math.min((1.2 * data[4 * (256 * y + x) + 1]) / 255, 0.7)) out.set([255 * (0.15 + 0.7 * hash(a, b, 71)), 255 * (0.15 + 0.7 * hash(a, b, 13)), 255 * hash(b, a, side + 31), 255], o);
  }
  const t = new DataTexture(out, 1080, 180); t.needsUpdate = true; return t;
}

export class Space {
  x = [0, 0, 5];
  u = [0, 0, 0]; // γβ, as someone at rest beside me finds it
  far = 0; // s, by clocks far away
  own = 0; // s, by mine
  fallen = Object.fromEntries([...STOPS.map((b) => [b.id, 0]), ['me', 0]]); // 0..1: how far each has fallen in
  left = STOPS.map(() => Array(EACH).fill(true)); // orbs
  order = [0, 1, 2, 3, 4]; // the nearest first
  turned = 0; // s, by clocks far away: how long everything has been turning
  dark = false; // whether the nearest thing is invisible, with a star behind it
  probe = new Probe();
  inside = null; // the hole one has fallen into
  part = 0; parts = 1; // of a picture for a headset
  grid = 0;

  constructor() {
    // For the lens it is light; for a headset it is developed at once, in half the memory. One of those is seen while the next is made.
    const light = { type: HalfFloatType, format: RGBAFormat }, film = { type: 'UNSIGNED_INT_2_10_10_10_REV', format: RGBAFormat, internalFormat: 'RGB10_A2' }, plain = { depthBuffer: false };
    [this.light, this.smooth, this.wide, this.ready, this.spare] = [[light], [light, plain], [film], [film, plain], [film, plain]].map((o) => new WebGLRenderTarget(8, 8, Object.assign({}, ...o))); this.target = this.light;
    const vec4s = (n) => ({ value: Array.from({ length: n }, () => new Vector4()) });
    this.uniforms = {
      uSpin: { value: new Float32Array(N + FAR) }, uSpec: rel.uSpec, uColor: rel.uColor, uBeam: rel.uBeam, uExposure: { value: 1 }, uPost: { value: 1 }, uGrain: day.uGrain,
      uSky: { value: new Matrix3() }, uGlow: { value: 0.34 }, uWay: { value: null }, uStars: { value: null }, uEarth: { value: null }, uNight: { value: null }, uMoon: { value: null }, uCloud: { value: null },
      uBody: vec4s(N + FAR), uMass: { value: new Float32Array(N + FAR) }, uDense: { value: new Float32Array(N + FAR) }, uKind: { value: new Int32Array(N + FAR) }, uRing: { value: -1 }, uOrb: vec4s(2), uDial: { value: new Vector4() }, uDialV: { value: new Vector3() }, uDialRate: { value: 1 }, uDialHand: { value: new Vector3() },
      uEye: { value: new Vector3() }, uVel: { value: new Vector3() }, uSun: { value: new Vector3(0, 1, 0) }, uTurn: { value: new Matrix3() }, uView: { value: new Vector4(-1, 1, -1, 1) },
      uPod: { value: new Vector4() }, uAboard: { value: new Matrix3() }, uPix: { value: 0.001 }, uClock: { value: 0 }, uGrid: { value: 0 }, uStride: { value: 0.16 }, uAura: { value: 0 }, uTurned: { value: new Float32Array(N + FAR) }, uTwist: { value: new Vector3() }, uCatch: { value: 0 }, uDrag: { value: new Vector3() }, uSoft: { value: 0 }, uLamp: { value: new Vector4() }, uSteps: { value: 90 }, uNear: { value: 1 }, uMany: { value: 5 }, uLong: { value: 2 }, uHere: { value: 0 }, uWarp: { value: 0 }, uFovea: { value: 0.65 }, uCell: { value: 4 }, uPart: { value: new Vector2(0, 1) }, uIn: { value: new Vector4() }, uMap0: { value: null }, uMap1: { value: null }, uMap2: { value: null }, uMap3: { value: null }, uCell0: { value: null }, uCell1: { value: null }, uCell2: { value: null }, uFaint: { value: null }, uFilm: { value: 0 }, uAll: { value: 0 },
    };
    // A few rays first, and then the pixels between them: what is only sky, what is more, and the few that have to be followed, each by a program of its own.
    const make = (fragmentShader, z, { vertexShader = at(z), ...more } = {}) => new ShaderMaterial({ uniforms: this.uniforms, vertexShader, fragmentShader, depthTest: z !== null, depthWrite: false, depthFunc: EqualDepth, ...more });
    this.few = make(TRACE, null, { defines: { MAP: 1 }, glslVersion: GLSL3 }); this.sort = make(CELLS, null, { glslVersion: GLSL3 });
    this.pick = make(PICK, 0, { depthWrite: true, depthFunc: AlwaysDepth }); this.open = make(OPEN[1], -0.5, { vertexShader: OPEN[0] }); this.easy = make(TRACE, 0, { defines: { EASY: 1 } }); this.hard = make(TRACE, 0.5);
    const show = (m, g = triangle(), order = 0) => { const q = new Mesh(g, m); q.frustumCulled = false; q.renderOrder = order; return q; };
    this.scene = new Scene(); this.scene.add(...[this.pick, this.open, this.easy, this.hard].map((m, i) => show(m, m === this.open ? new PlaneGeometry(2, 2, 40, 36) : triangle(), i)));
    this.first = [this.few, this.sort].map((m) => new Scene().add(show(m)));
    const ints = { type: UnsignedIntType, format: RGBAIntegerFormat }, floats = { type: FloatType, format: RGBAFormat };
    [this.map, this.cells] = ['uMap', 'uCell'].map((name, k) => {
      const t = new WebGLRenderTarget(8, 8, { count: k ? 3 : 4, ...(k ? ints : floats), minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false });
      t.textures.forEach((x, i) => { this.uniforms[name + i].value = x; }); return t;
    });
    this.camera = new Camera();
    this.edges = show(new ShaderMaterial({ uniforms: { uMap: { value: null }, uPx: { value: new Vector2() }, uExposure: rel.uExposure, uFilm: this.uniforms.uFilm, uAll: this.uniforms.uAll, uCell0: this.uniforms.uCell0 }, vertexShader: at(0), fragmentShader: SMOOTH, depthTest: false, depthWrite: false }));

    // How the picture is put behind the cockpit, by direction, so that it also fits an eye that has turned a little since.
    // In a headset this fills all of both screens in every frame. So the corners of a mesh find the place, and a pixel has hardly anything to do.
    this.back = {
      uMap: { value: this.smooth.texture }, uFrom: { value: new Matrix3() }, uView: { value: new Vector4(-1, 1, -1, 1) }, uWarp: { value: 0 }, uFovea: { value: 0.65 }, uExposure: rel.uExposure, uPost: rel.uPost, uSpec: rel.uSpec, uColor: rel.uColor, uBeam: rel.uBeam, uDim: { value: 1 },
    };
    this.dome = show(new ShaderMaterial({
      uniforms: this.back, depthWrite: false, depthFunc: 3,
      vertexShader: `uniform mat3 uFrom; uniform vec4 uView; uniform float uWarp, uFovea; varying vec2 vAt; void main() { vec2 p = position.xy;
  vec3 q = uFrom * (transpose(mat3(viewMatrix)) * vec3((p.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (p.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.0));
  if (uWarp > 0.5) { // from angles back to where the picture has them: the root of a cubic
    vec2 a = clamp((atan(q.xy, vec2(-q.z)) - 0.5 * (uView.xz + uView.yw)) / (0.5 * (uView.yw - uView.xz)), -1.0, 1.0);
    float k = sqrt(uFovea / (3.0 - 3.0 * uFovea)); vAt = 0.5 + k * sinh(asinh(a * 0.5 / ((1.0 - uFovea) * k * k * k)) / 3.0);
  } else vAt = (q.xy / -q.z - uView.xz) / (uView.yw - uView.xz);
  gl_Position = vec4(p, 0.99999, 1.0); }`,
      fragmentShader: `${COLOUR} uniform sampler2D uMap; uniform float uDim, uWarp; varying vec2 vAt;
void main() { vec3 c = texture2D(uMap, vAt).rgb; gl_FragColor = uWarp > 0.5 ? vec4(c * uDim + (dither() - 0.5) / 255.0, 1.0) : develop(c); }`,
    }), new PlaneGeometry(2, 2, 64, 64), 5);
    this.shuttle = new Shuttle(this.uniforms, MAN);
  }

  async load() {
    const loader = new TextureLoader();
    const get = async (url) => { const t = await loader.loadAsync(url); t.wrapS = RepeatWrapping; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 4; return t; };
    const [a, b, c, way, cloud, bytes] = await Promise.all([...['earth', 'earth-night', 'moon', 'milkyway', 'clouds'].map((n) => get(file(`sky/${n}.jpg`))), fetch(file('sky/stars.bin')).then((r) => { if (!r.ok) throw new Error('stars.bin'); return r.arrayBuffer(); })]);
    const stars = new DataTexture(new Uint8Array(bytes), 384, 64);
    stars.needsUpdate = true; this.pictures = [a, b, c, way, cloud, stars];
    this.uniforms.uFaint.value = faint(way.image); this.uniforms.uWay.value = way; this.uniforms.uCloud.value = cloud; this.uniforms.uStars.value = stars;
    this.uniforms.uEarth.value = a; this.uniforms.uNight.value = b; this.uniforms.uMoon.value = c;
  }

  /** The nearest thing. */
  get place() { return STOPS[this.order[0]]; }
  /** Orbs taken so far. */
  get got() { return this.left.flat().filter((x) => !x).length; }

  /** To the place before thing i, all at once. c is set by the caller. */
  arrive(i, c) {
    const s = STOPS[i];
    this.x = R.add(s.at, s.from);
    this.u = [0, 0, 0];
    this.probe.clear(); this.inside = this.watch = null;
    // Face it.
    const to = new Vector3(...s.from).negate().normalize();
    this.turn = new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(new Vector3(), to, new Vector3(0, 1, 0)));
    this.measure(c);
    for (const b of this.all) this.fallen[b.id] = b.u > BUCHDAHL && b !== this.you ? 1 : 0;
    this.measure(c);
    if (this.placed) return;
    this.placed = true;
    // The heart of the galaxy stands a little beside the first of them, its band across the view.
    const core = to.clone().applyAxisAngle(new Vector3(0, 1, 0), -0.42).applyAxisAngle(new Vector3(1, 0, 0), 0.20);
    const pole = new Vector3(0, 1, 0).applyAxisAngle(to, 0.75);
    pole.addScaledVector(core, -pole.dot(core)).normalize();
    const side = new Vector3().crossVectors(core, pole); // the map's center is −x, its north +y
    this.uniforms.uSky.value.set(-core.x, -core.y, -core.z, pole.x, pole.y, pole.z, -side.x, -side.y, -side.z);
  }

  /** Masses and radii on the map, for a speed of light in m/s. */
  measure(c) {
    this.c = c;
    const of = (b, id, x) => {
      const u = (2 * R.G * b.M) / (b.R * c * c), f = this.fallen[id], size = b.size ?? 1;
      const rs = size * Math.min(u, 1), unit = (b.R * Math.max(u, 1)) / size; // on the map; and m, what one of its units is there
      const surface = size * (1 - f) + rs * 1.0001 * f, m = rs / 4; // areal
      return { ...b, id, x, m, rs, u, unit, spin: b.J && [0, (2 * R.G * b.J) / c ** 3 / unit ** 2, 0], dense: Math.min(rs / surface, 0.9999), r: R.isotropic(surface, m), gone: f >= 1 || u >= 1 };
    };
    const away = STOPS.map((s) => R.len(R.add(this.x, s.at, -1)));
    this.order = STOPS.map((_, i) => i).sort((a, b) => away[a] - away[b]);
    this.near = away[this.order[0]];
    this.bodies = this.order.map((i) => of(STOPS[i].body, STOPS[i].id, STOPS[i].at));
    // You are where you are: your eyes at the surface of 68 kg that lie behind and below them.
    const you = of({ ...YOU, name: 'you', kind: 5 }, 'me', null);
    const back = this.turn ? new Vector3(0, -0.42, 0.91).normalize().applyQuaternion(this.turn).toArray() : [0, 0, 1];
    you.x = R.add(this.x, back, you.r);
    this.you = you;
    this.heavy = you.u > 1e-4; // whether your own field counts
    if (this.dark) Object.assign(this.bodies[0], { soft: SOFT, spin: undefined }); // the spin is that of a small thing
    this.all = [...this.bodies, you];
    // What pulls: only what one is near. Between things the map is not to scale, and each has its own time.
    this.felt = this.bodies.map((b, k) => { const t = Math.min(1, Math.max(0, (13 - away[this.order[k]]) / 4)); const part = t * t * (3 - 2 * t); return { ...b, m: b.m * part, spin: b.spin && R.mul(b.spin, part) }; });
    this.feltAll = [...this.felt, you];
    // Time runs so that light crosses a thing that is about to fall in within a second of yours.
    // From one thing to the next this goes over smoothly, and so does the unit of length.
    let [w, speed, unit] = [0, 0, 0];
    for (const b of this.bodies) { const d = R.len(R.add(this.x, b.x, -1)) ** -4; w += d; speed += d * Math.max(0, -0.5 * Math.log(b.u)); unit += d * Math.log(b.unit); }
    this.speed = Math.min(Math.exp(speed / w), Math.max(1, you.u ** -0.5)); // of light, on the map, in a second of the player
    this.speed *= 1 + 0.4 * Math.max(0, this.near - 7); // and out where nothing is, time may fly
    this.unit = Math.exp(unit / w);
    this.scale = (this.speed * this.unit) / c; // how much time is sped up
  }

  /** The same, on the way. The engines keep your speed over the map, though time runs faster out there;
   *  and momentum stays when light changes. Without engines nobody does the first. */
  pace(c, engines) {
    const was = this.speed, changed = c !== this.c;
    this.measure(c);
    const k = was / this.speed;
    if (engines || changed) this.u = R.mul(this.u, k);
    if (changed && this.probe.now) this.probe.now.u = R.mul(this.probe.now.u, k);
  }

  /** Make the nearest thing invisible: only its gravity is left, and a star almost behind it; `tall`: its pictures one above the other, for a narrow screen. */
  hide(on, half = 1, tall = false) {
    this.dark = on; if (!on) return;
    Object.assign(this.bodies[0], { soft: SOFT, spin: undefined });
    // Both pictures of the star have to fit on a narrow screen, which shows `half` rad to each side, and above the words.
    if (half < 0.7) {
      const b = this.bodies[0], d = R.add(this.x, b.x, -1), r = Math.max(R.len(d), (8 * b.m) / (0.72 * half * (0.72 * half - 0.1)));
      this.x = R.add(b.x, R.unit(d), r); this.turn.multiply(_q.setFromAxisAngle(_v.set(1, 0, 0), -0.24));
    }
    const to = R.unit(R.add(this.bodies[0].x, this.x, -1)), side = new Vector3(tall ? 0.06 : 1, tall ? 1 : 0.06, 0).applyQuaternion(this.turn).normalize().toArray();
    this.lamp = R.unit(R.add(to, side, 0.10));
  }
  /** Clock rate, stretch and so on where I am. My own field is counted for what I see and read,
   *  and left out of what moves me: nobody lifts themselves by their own bootstraps. */
  here() {
    const f = R.field(this.x, this.feltAll);
    const g = Math.sqrt(1 + R.dot(this.u, this.u));
    return { ...f, g, beta: R.len(this.u) / g, main: this.bodies[0], drag: R.drag(this.x, this.feltAll) };
  }

  /** dt seconds of the player: the same for the ship, which is their frame. `push`, in L/s², in the frame at rest. */
  step(dt, push, assist) {
    if (this.inside) { this.sink(dt); return null; }
    const c = this.speed;
    const a = R.mul(push, 1 / c);
    if (assist) { // dampers: they hold the ship against gravity and stop what you do not ask for
      const f = R.field(this.x, this.felt);
      const k = 2 / ((1 + f.S) ** 2 * Math.max(f.alpha, 1e-3)) / (1 + f.S) ** 2;
      const need = R.len(f.grad) * k * c, hold = R.mul(f.grad, -k * c * Math.min(1, HOLD / c / Math.max(need, 1e-9)));
      for (let i = 0; i < 3; i++) a[i] += -this.u[i] * 1.7 + hold[i];
    }
    for (const b of this.bodies) if (b.gone) { // over the horizon within this step?
      const d = R.add(this.x, b.x, -1), r = R.len(d), v = (c * R.dot(this.u, d)) / r / (1 + b.m / r) ** 2;
      if (r + 1.5 * Math.min(0, v) * dt < 1.06 * b.m) { this.x = R.add(b.x, d, Math.min(1, (1.06 * b.m) / r)); this.cross(b); return 'horizon'; }
    }
    const s = R.fly({ x: this.x, u: this.u, t: 0 }, this.felt, c, dt, a);
    if (s.x.every(Number.isFinite)) { this.x = s.x; this.u = s.u; }
    // My own field does not move me, but my clock is as deep in it as in any other.
    const far = Math.min(this.heavy ? (dt * Math.sqrt(1 + R.dot(this.u, this.u))) / Math.max(R.field(this.x, this.feltAll).alpha, 1e-4) : s.t, dt * 1e4);
    this.probe.step(far, dt, this.heavy ? this.feltAll : this.felt, c, this.x);
    this.far += far * this.scale;
    this.own += dt * this.scale;
    this.turned += Math.min(far, dt * 20) * this.scale;
    // Ground.
    let event = null;
    for (const b of this.bodies) {
      const d = R.add(this.x, b.x, -1), r = R.len(d);
      if (b.gone) { if (r < 1.06 * b.m) { event = 'horizon'; this.cross(b); } continue; }
      const floor = b.r * 1.10;
      if (r < floor) {
        const n = R.mul(d, 1 / r), v = R.dot(this.u, n);
        this.x = R.add(b.x, n, floor);
        if (v < 0) this.u = R.add(this.u, n, -v * 1.2);
        event = 'ground';
      }
    }
    // The map ends where nothing more is.
    const main = this.bodies[0], d = R.add(this.x, main.x, -1), out = R.len(d);
    if (out > 45) { const n = R.mul(d, 1 / out), v = R.dot(this.u, n); this.x = R.add(main.x, n, 45); if (v > 0) this.u = R.add(this.u, n, -v); }
    return event;
  }

  /** Beside a hole: which way is out, how far one is, in rs, and how one moves past someone who falls in freely. */
  beside(b) {
    const d = R.add(this.x, b.x, -1), r = R.len(d), n = R.mul(d, 1 / r), at = (r * (1 + b.m / r) ** 2) / (4 * b.m), v = Math.sqrt(1 / at);
    return { b, n, R: at, w: R.compose(R.mul(n, v / Math.sqrt(Math.max(1 - v * v, 1e-6))), this.u) };
  }
  /** Over the horizon. From here on x stays where it was: that map ends there, and inside goes on. */
  cross(b) { this.inside = { ...this.beside(b), t: 0, all: ((2 / 3) * b.rs * b.unit) / this.c, since: [this.own, this.far] };
    this.u = [0, 0, 0]; this.probe.clear(); }
  /** Out of oneself, to see from a distance how one falls in. */
  leave() {
    const { b, n, since } = this.inside, a = new Vector3(...n), side = new Vector3(0, 1, 0).cross(a); if (side.lengthSq() < 0.05) side.set(1, 0, 0).cross(a);
    [this.own, this.far] = since; // outside it is not that late yet
    this.inside = null; this.u = [0, 0, 0]; this.watch = { b, n, since, t: 0, lab: 0, gap: 0, side: side.normalize() }; this.outside(0);
  }
  /** What clocks in the flat lab frame show, far away. By them it takes forever to come to the edge. */
  get lab() { const i = this.inside; return i ? (i.t < 1.6 ? i.since[1] + (this.scale * (Math.exp(14 * i.t) - 1)) / 14 : Infinity) : this.far; }
  get lost() { return this.inside || this.watch; }
  /** The two clocks of a fall, from FROM on, in units of rs/c, which is `tick` seconds; and how much slower yours is. */
  get fall() {
    const f = this.lost; if (!f) return null; const { b, t } = f, tick = (b.rs * b.unit) / this.c, edge = R.ownFall(FROM) - R.ownFall(1);
    if (f === this.watch) return { tick, edge, own: R.ownFall(FROM) - R.ownFall((1 + f.gap) ** 2), lab: f.lab, slower: 1 / (1 - (1 + f.gap) ** -2 || 1e-300) };
    return { tick, edge, inside: true, own: edge + R.ownFall(1) - R.ownFall(Math.min(1, f.R)), lab: t < 1.6 ? R.labFall(FROM) - R.labFall(1.05) + (Math.exp(14 * t) - 1) / 14 : Infinity };
  }
  /** The nose falls freely, and by the clocks far away never comes to the edge; those are shown ever faster. The tail hangs
   *  back: loose dust would only become twice as long out here; this is drawn out far more, to be seen. `still`: the eye stays in one place. */
  outside(dt, still) {
    const w = this.watch, { b, n, side } = w, tick = (b.rs * b.unit) / this.c;
    w.t += dt; w.lab += 1.25 * dt * Math.exp(Math.min(500, Math.max(0, w.t - 9) / 3)); w.gap = R.fallen(FROM, w.lab); w.q = Math.max(1.002, (1 + w.gap) ** 3);
    w.tail = Math.max(w.q + 2.9, 5.4 + 5.9 * Math.exp(-0.16 * w.t)); w.thin = 0.75 + 0.25 * Math.exp(-w.t / 5); w.more = 0.7 * (1 - Math.exp(-w.t / 3)); // the front gives way first
    this.far = w.since[1] + w.lab * tick; this.own = w.since[0] + this.fall.own * tick;
    w.front = side.clone().addScaledVector(_v.set(...n), -side.dot(_v)).normalize();
    if (w.free) return;
    const z = still ? 1 : Math.min(1, w.t / 9), s = z * z * (3 - 2 * z), far = (1.4 + 1.5 * s) * b.rs, up = new Vector3(...n), mid = R.isotropic((w.q ** (2 / 3) + (0.5 + 0.2 * s) * (w.tail ** (2 / 3) - w.q ** (2 / 3))) * b.rs, b.m);
    const to = up.clone().multiplyScalar(mid), eye = side.clone().addScaledVector(up, 0.22).normalize().multiplyScalar(far).add(to), over = up.clone().applyAxisAngle(side, -0.5);
    const v = this.uniforms.uView.value;
    if (!still) if (v.y > v.w) to.addScaledVector(over.clone().cross(side), 0.16 * far); else to.addScaledVector(over, 0.22 * far); // to the left of the clocks, or below them
    this.x = R.add(b.x, eye.toArray()); this.turn.setFromRotationMatrix(_m.lookAt(eye, to, over));
  }
  /** From there on one may fly around it. The eye goes where it is steered, stands still wherever it is, and keeps what
   *  falls where it was in view. Not into the hole, nor to where the ship is right in front of or behind it. */
  roam(dt, move, fast) {
    const w = this.watch, { b, n } = w, out = new Vector3(...n), at = new Vector3(...R.add(this.x, b.x, -1)), mid = out.clone().multiplyScalar(1.6 * b.rs), was = at.clone().sub(mid).normalize();
    (w.v ??= new Vector3()).lerp(_v.set(move.x, move.y, move.z).applyQuaternion(this.turn).multiplyScalar((fast ? 1.1 : 0.5) * at.length()), 1 - Math.exp(-dt * 5)); at.addScaledVector(w.v, dt);
    const r = Math.min(R.isotropic(9 * b.rs, b.m), Math.max(R.isotropic(1.35 * b.rs, b.m), at.length())), side = at.clone().addScaledVector(out, -at.dot(out)).normalize(), a = Math.min(2.85, Math.max(0.25, at.angleTo(out)));
    if (side.lengthSq() < 0.5) side.copy(w.front);
    at.copy(out).multiplyScalar(Math.cos(a) * r).addScaledVector(side, Math.sin(a) * r);
    this.x = R.add(b.x, at.toArray()); this.turn.premultiply(_q.setFromUnitVectors(was, at.sub(mid).normalize())).normalize();
  }
  /** On the way in. By one's own clock it goes ever faster; so it is shown ever slower, and never gets to the end. */
  sink(dt) {
    const i = this.inside, was = i.R;
    i.t += dt; i.R = Math.max(0.002, i.R / (1 + (i.R * dt) / 5)); i.w = R.mul(i.w, Math.exp(-dt * 1.5)); // what falls, falls together
    const own = i.all * (was ** 1.5 - i.R ** 1.5);
    this.own += own;
    this.turned += own;
  }

  /** What is too compact to stand falls in. Nothing in physics brings it back, so if light is made faster it is there again at once, as it was. Returns those that begin to fall. */
  collapse(dt) {
    const began = [];
    for (const b of this.all) {
      const f = this.fallen[b.id];
      if (b.u > BUCHDAHL) { if (f === 0) began.push(b); this.fallen[b.id] = Math.min(1, f + dt / (b === this.you ? 16 : 2.8)); } else if (f > 0) this.fallen[b.id] = b === this.you ? Math.max(0, f - dt / 1.2) : 0;
    }
    return began;
  }
  /** A hole that grows under someone does not swallow them for having picked up an orb. */
  clear() {
    for (const b of this.bodies) {
      const least = Math.max(1.12 * b.r, b.gone || b.u > 0.5 ? 3.2 * b.m : 0), d = R.add(this.x, b.x, -1), r = R.len(d);
      if (r < least) this.x = R.add(b.x, d, least / r);
    }
  }

  /** The one star behind the dark thing, as it is seen on both sides of it. */
  images() {
    if (!this.dark) return [];
    const s = this.seenTwice ??= {};
    if (s.lamp !== this.lamp || s.m !== this.bodies[0].m || R.len(R.add(s.x, this.x, -1)) > 1e-4) { [s.at, s.angles] = R.twice(this.x, this.lamp, this.bodies[0], [this.bodies[0]], s.lamp === this.lamp ? s.angles : []); Object.assign(s, { lamp: this.lamp, x: this.x, m: this.bodies[0].m }); }
    return s.at;
  }

  /** The orbs that are left around the nearest thing, the nearest first: { i, k, x }. */
  orbs() {
    if (this.bare || this.inside) return []; // in a level nobody collects
    const i = this.order[0];
    return this.left[i].flatMap((on, k) => (on ? [{ i, k, x: R.add(STOPS[i].at, orbAt(STOPS[i], k)) }] : [])).sort((a, b) => R.len(R.add(a.x, this.x, -1)) - R.len(R.add(b.x, this.x, -1)));
  }

  /** Throw a clock along `look`, a direction in the ship. */
  launch(look) { this.probe.launch(this.x, this.u, look.applyQuaternion(this.turn).toArray(), this.speed); this.probe.scale = this.scale; }

  /** Draw what is seen with tangents `view` from an eye turned by `look` in the ship. */
  /** All that a ray has to know, as it is now. */
  tell(dt) {
    const U = this.uniforms;
    const zero = this.bodies[0].x, from = (x) => R.add(x, zero, -1); // small numbers, near the nearest
    U.uEye.value.set(...from(this.x));
    const g = Math.sqrt(1 + R.dot(this.u, this.u));
    U.uVel.value.set(...R.mul(this.u, 1 / g));
    U.uRing.value = -1;
    const deep = this.inside ?? (this.bodies[0].gone && this.bodies[0].rs > 0.99 ? this.beside(this.bodies[0]) : null);
    if (deep && deep.R < 1.12) { U.uIn.value.set(...deep.n, deep.R); U.uVel.value.set(...R.mul(deep.w, 1 / Math.sqrt(1 + R.dot(deep.w, deep.w)))); } else U.uIn.value.w = 0;
    // Rays are traced through the field of few things: the nearest, the next while one is between them, and you, when you weigh enough.
    const second = R.len(R.add(this.bodies[1].x, this.x, -1)) < 18, near = [this.bodies[0], ...(second ? [this.bodies[1]] : []), ...(this.heavy ? [this.you] : [])], all = [...near, ...this.bodies.slice(second ? 2 : 1).sort((a, b) => b.m - a.m)], n = near.length;
    U.uNear.value = n; U.uMany.value = all.length; let most = 0;
    all.forEach((b, k) => {
      // From afar a compact thing looks larger, as light from beside it is bent toward you.
      const size = k >= n ? (b.rs < 2 / 3 ? (b.gone ? 0 : 1) / Math.sqrt(1 - b.rs) : 2.598 * b.rs) : b === this.you ? b.r * 0.985 : b.r * (b.gone ? 1.02 : 1);
      U.uBody.value[k].set(...from(b.x), size); if (k < n) most = Math.max(most, this.dark && !k ? 1 : b.m / size);
      U.uMass.value[k] = b.m; U.uDense.value[k] = b.gone ? 0.9999 : b.dense; U.uKind.value[k] = b.kind;
      U.uTurned.value[k] = b.day ? (-this.turned / b.day) % 1 * 2 * Math.PI : 0; // to the east
      U.uSpin.value[k] = b.day ? equator(b, this.c) : 0;
      if (this.dark && !k) U.uBody.value[k].w = 0; else if (b.kind === 0 && k < n) U.uRing.value = k;
    });
    U.uLong.value = Math.min(0.9, 0.38 * Math.max(most, 1e-6) ** -0.16) / 0.19; // the stronger the field that a ray can come to, the shorter its steps
    const orbs = this.dark || this.watch ? [] : this.orbs();
    [0, 1].forEach((k) => { const o = orbs[k]; if (o) U.uOrb.value[k].set(...from(o.x), 1 + 0.25 * Math.sin(U.uClock.value * 3 + k)); else U.uOrb.value[k].w = 0; });
    const p = this.probe.seen;
    U.uDial.value.w = 0;
    if (p) {
      const G = Math.sqrt(1 + R.dot(p.u, p.u)), turn = ((p.tau * this.probe.scale) / 3600) * 2 * Math.PI;
      U.uDial.value.set(...from(p.x), SIZE); U.uDialV.value.set(...R.mul(p.u, 1 / G)); U.uDialRate.value = Math.max(p.alpha, 1e-3) / G;
      U.uDialHand.value.set((turn / 2 / Math.PI) % 1, (turn / 24 / Math.PI) % 1, this.probe.scale > 15 ? -1 : (turn * 30 / Math.PI) % 1); // rounds: once in an hour, in twelve, and in a minute, unless that is a blur
    }
    U.uSun.value.set(...SUNWARD).normalize();
    U.uAura.value = this.bodies[0].kind === 1 && !this.bodies[0].gone ? 1 - this.fallen.earth : 0;
    U.uClock.value += dt; const { x, bodies: [b] } = this, S0 = R.field(x, this.feltAll).S, S = Math.min(S0, 0.95); U.uHere.value = Math.min(S0, 0.9995);
    U.uCatch.value = b.spin && b.m > 0 ? R.noReturn(b) : 0; U.uTwist.value.set(...(b.spin ?? [0, 0, 0])); U.uDrag.value.set(...R.mul(R.drag(x, [b]), (1 + S) ** 3 / (1 - S))).clampLength(0, 0.9);
    U.uSoft.value = this.dark ? SOFT : 0; U.uLamp.value.set(...(this.lamp ?? [0, 0, 0]), this.dark ? 1 : 0);
    // The sheet belongs to the nearest thing, and fades on the way to the next.
    const grid = deep && deep.R < 1.5 ? 0 : this.grid * Math.min(1, Math.max(0, (12 - this.near) / 3));
    U.uGrid.value += (grid - U.uGrid.value) * Math.min(1, dt * 5);
    if (U.uGrid.value < 0.01 && !grid) U.uGrid.value = 0;
  }
  /** What is drawn next: for the lens, or for a headset. The other keeps no memory. */
  size(w, h, wide = false) {
    this.target = wide ? this.wide : this.light;
    for (const t of [this.light, this.smooth]) if (wide) t.setSize(8, 8); else t.setSize(w, h);
    for (const t of [this.wide, this.ready]) if (wide) t.setSize(w, h); else t.setSize(8, 8);
    this.edges.material.uniforms.uPx.value.set(1 / w, 1 / h); this.uniforms.uFilm.value = wide ? 1 : 0;
  }
  draw(renderer, scene, target) {
    const [xr, to, clear] = [renderer.xr.enabled, renderer.getRenderTarget(), renderer.autoClear];
    renderer.xr.enabled = renderer.autoClear = false;
    renderer.setRenderTarget(target); if (scene === this.scene) renderer.clear(false, true, false); renderer.render(scene, this.camera);
    renderer.setRenderTarget(to); renderer.xr.enabled = xr; renderer.autoClear = clear;
  }
  /** The pixels of this frame. */
  fill(renderer) { const [, open, easy] = this.scene.children; open.visible = easy.visible = this.mapped; this.draw(renderer, this.scene, this.target); }
  /** Smooth edges. */
  polish(renderer) { this.edges.material.uniforms.uMap.value = this.target.texture; this.draw(renderer, this.edges, this.target === this.wide ? this.ready : this.smooth); }
  /** All programs, built side by side while the game loads. */
  async build(renderer) {
    const to = renderer.getRenderTarget(), all = [];
    for (const [q, t] of [[this.scene, this.light], [this.first[0], this.map], [this.first[1], this.cells], [this.edges, this.smooth]]) { renderer.setRenderTarget(t); all.push(renderer.compileAsync(q, this.camera)); }
    renderer.setRenderTarget(to); await Promise.all(all);
  }
  /** Builds all that a headset needs before it is needed: later it would be felt. */
  warm(renderer) {
    this.size(8, 8, true); this.uniforms.uIn.value.w = 0; if (!this.bodies) return;
    this.mapped = true; this.sketch(renderer); this.fill(renderer); this.polish(renderer);
  }
  /** Your ship as it falls in, over the picture that was just traced. */
  ship(renderer) { const w = this.watch; if (w) { this.shuttle.build(renderer); this.shuttle.show(renderer, { hole: w.b, eye: _v.set(...R.add(this.x, w.b.x, -1)), n: w.n, front: w.front, nose: w.q, tail: w.tail, thin: w.thin, more: w.more, turn: this.turn, tau: this.own / this.scale }); } else this.shuttle.visible = false; }
  render(renderer, look, view, w, h, dt) {
    const U = this.uniforms, B = this.back;
    this.size(w, h); this.tell(dt); U.uPod.value.w = 0;
    U.uTurn.value.setFromMatrix4(_m.makeRotationFromQuaternion(_q.copy(this.turn).multiply(look)));
    U.uView.value.copy(view); B.uView.value.copy(view); U.uWarp.value = B.uWarp.value = 0; this.part = 0; this.shown = null;
    U.uPix.value = (view.w - view.z) / h; U.uPart.value.set(0, 1);
    B.uFrom.value.setFromMatrix4(_m.makeRotationFromQuaternion(look)).transpose(); B.uMap.value = this.smooth.texture;
    this.sketch(renderer); this.fill(renderer); this.polish(renderer);
  }
  /** The first few rays, and where the picture between them is plain. */
  sketch(renderer) {
    const U = this.uniforms, { width: w, height: h } = this.target; this.mapped = this.quick !== false && renderer.extensions.has('EXT_color_buffer_float');
    U.uAll.value = this.mapped ? 0 : 1; U.uCell.value = 0; if (!this.mapped) return;
    const cell = U.uCell.value = Math.max(4, Math.max(w, h) / RAYS); for (const t of [this.map, this.cells]) t.setSize(Math.ceil(w / cell), Math.ceil(h / cell));
    this.draw(renderer, this.first[0], this.map); this.draw(renderer, this.first[1], this.cells);
  }
  /** For a headset: one picture, `size` pixels long, in `parts` frames, each of which draws some of its tiles. It is of
   *  one moment and holds a little more than the eyes see; in every frame it is turned with the head and the ship. */
  renderWide(renderer, look, view, size, parts, dt, { head = null, spin = 0, dim = 1 } = {}) {
    const U = this.uniforms, B = this.back;
    this.waits = (this.waits ?? 0) + dt;
    if (!this.part) {
      const a = [view.x, view.y, view.z, view.w].map((t, i) => Math.max(-1.35, Math.min(1.35, Math.atan(t) + (i % 2 ? 0.1 : -0.1)))), [w, h] = [a[1] - a[0], a[3] - a[2]], k = size / Math.max(w, h);
      this.size(Math.round(w * k), Math.round(h * k), true); this.tell(this.waits); this.waits = 0; this.parts = parts; if (dim > 0.05 || !this.shown) U.uExposure.value = rel.uExposure.value / Math.max(dim, 0.05) ** 2;
      // Where the eyes will look when this is seen, if they go on turning as they did.
      const now = new Quaternion().copy(this.turn).multiply(look), by = (this.last ?? now).clone().invert().premultiply(now), way = 2 * Math.acos(Math.min(1, Math.abs(by.w)));
      this.next = now.clone(); this.last = now;
      if (way > 1e-4 && way < 0.5) this.next.premultiply(new Quaternion().slerp(by, Math.min(1.2, 0.12 / way)));
      U.uTurn.value.setFromMatrix4(_m.makeRotationFromQuaternion(this.next)); U.uView.value.set(...a); U.uWarp.value = 1; U.uPix.value = 1 / k; U.uFovea.value = fovea(k);
      // Behind the walls of the ship nothing needs to be traced, with room for two eyes, and for how all moves until the next picture.
      U.uAboard.value.setFromMatrix4(_m.makeRotationFromQuaternion(_q.copy(this.turn).invert().multiply(this.next)));
      if (head && head.length() < 0.35 && head.z > -0.22) U.uPod.value.set(head.x, head.y, head.z, 0.10 + 0.25 * spin); else U.uPod.value.w = 0;
    }
    // First the few rays, then the tiles, and at the end the edges: about the same work in each frame.
    if (!this.part) {
      this.part = 1; this.sketch(renderer);
      this.soon = this.parts < 3; // when what one sees changes fast: no frame for the first rays alone
    }
    if (this.soon || this.begun) {
      if (this.part <= this.parts) {
        U.uPart.value.set(this.part - 1, this.parts); this.fill(renderer);
      }
      if (this.part++ >= this.parts + (this.parts > 2 ? 1 : 0)) {
        this.polish(renderer); this.part = 0; this.developed = U.uExposure.value;
        [this.ready, this.spare] = [this.spare, this.ready]; this.shown = this.next; B.uMap.value = this.spare.texture; B.uView.value.copy(U.uView.value); B.uFovea.value = U.uFovea.value; B.uWarp.value = 1;
      }
    }
    this.soon = false; this.begun = this.part > 0;
    B.uDim.value = dim * Math.min(2, (rel.uExposure.value / Math.max(dim, 0.05) ** 2 / (this.developed || 1)) ** 0.45); // it fades, and the light meter goes on
    if (this.shown) B.uFrom.value.setFromMatrix4(_m.makeRotationFromQuaternion(_q.copy(this.shown).invert().multiply(this.turn)));
  }
}
const _q = new Quaternion(), _v = new Vector3();
const _m = new Matrix4();
