// What every shader shares: where things seem to be, what color they seem to have, and the light of the day.
import { Vector2, Vector3, Vector4, Matrix4, DataTexture, FloatType, HalfFloatType, LinearFilter, RGBAFormat, DataUtils, RepeatWrapping, LinearMipmapLinearFilter } from 'three';
import * as S from './daylight.js';
import { table, WIDTH, ROWS, SPAN, LINE, TEMP } from './spectrum.js';

const f = (x) => { const s = String(+x.toFixed(6)); return /[.e]/.test(s) ? s : `${s}.0`; };
export const v3 = (v) => `vec3(${[...v].map(f).join(', ')})`;

function spectra() {
  const { data } = table();
  const t = new DataTexture(Uint16Array.from(data, (x) => DataUtils.toHalfFloat(Math.max(-60000, Math.min(60000, x)))), WIDTH, ROWS, RGBAFormat, HalfFloatType);
  t.minFilter = t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Tileable noise: broad stains, fine grain, pits, veins. */
function grain() {
  const N = 256;
  let s = 5;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  // Each layer is a field of n × n random numbers; `steps` says between which two of them every texel lies, and how far.
  const layer = (n) => {
    const g = Float32Array.from({ length: n * n }, rnd), from = new Int32Array(N), to = new Int32Array(N), part = new Float64Array(N);
    for (let x = 0; x < N; x++) { const u = (x * n) / N, i = Math.floor(u), a = u - i; from[x] = i % n; to[x] = (i + 1) % n; part[x] = a * a * (3 - 2 * a); }
    return (x, y) => { const p = part[x], q = part[y], r = from[y] * n, s = to[y] * n, a = from[x], b = to[x]; return (g[r + a] * (1 - p) + g[r + b] * p) * (1 - q) + (g[s + a] * (1 - p) + g[s + b] * p) * q; };
  };
  const sum = (from, count, ridge) => {
    const l = Array.from({ length: count }, (_, i) => layer(from << i));
    return (x, y) => { let t = 0, a = 0.5, w = 0; for (let i = 0; i < count; i++) { const n = l[i](x, y); t += a * (ridge ? 1 - Math.abs(2 * n - 1) : n); w += a; a *= 0.55; } return t / w; };
  };
  // How far it is to the nearest pit, up to 9 texels.
  const pits = new Float64Array(N * N).fill(1e9);
  for (let k = 0; k < 700; k++) {
    const [u, v] = [rnd() * N, rnd() * N];
    for (let b = Math.floor(v) - 9; b <= v + 10; b++) for (let a = Math.floor(u) - 9; a <= u + 10; a++) { const x = (a + N) % N, y = (b + N) % N, dx = ((x - u + 1.5 * N) % N) - N / 2, dy = ((y - v + 1.5 * N) % N) - N / 2, i = y * N + x; pits[i] = Math.min(pits[i], dx * dx + dy * dy); }
  }
  const pit = (x, y) => Math.min(1, Math.sqrt(pits[y * N + x]) / 9);
  const [broad, fine, vein] = [sum(4, 5), sum(32, 3), sum(5, 4, true)];
  const data = new Uint8Array(N * N * 4), slope = new Uint8Array(N * N * 4);
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++) { data[i++] = broad(x, y) * 255; data[i++] = fine(x, y) * 255; data[i++] = pit(x, y) * 255; data[i++] = vein(x, y) * 255; }
  // How steep the fine grain and the pits are, per texel: for relief without steps.
  const at = (x, y, k) => data[(((y + N) % N) * N + ((x + N) % N)) * 4 + k] / 255, put = (d) => Math.max(0, Math.min(255, 128 + d * 255));
  for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++) for (let k = 1; k < 3; k++) { slope[i++] = put(at(x + 1, y, k) - at(x - 1, y, k)); slope[i++] = put(at(x, y + 1, k) - at(x, y - 1, k)); }
  return [data, slope].map((d) => tile(d, N));
}
function tile(data, N) {
  const t = new DataTexture(data, N, N);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

const [GRAIN, SLOPE] = grain();
export const FLASHES = 4;
/** Shared by reference: set once, and every material sees it. */
export const rel = {
  uHead: { value: new Vector3() }, // where I am, in the world's frame …
  uNow: { value: 0 }, // … and when, by the world's clocks
  uDay: { value: 0 }, // s, from uNow to the time of day
  uZero: { value: new Vector2() }, // when all clocks were last set, and by how much they were ahead before that
  uBeta: { value: new Vector3() }, // my velocity over c
  uGamma: { value: 1 },
  uC: { value: S.HALF * 1e6 }, // m/s
  uSee: { value: 1 }, // 1: what light brings; 0: what rulers find at one instant of mine
  uColor: { value: 1 }, // the Doppler shift of colors …
  uBeam: { value: 1 }, // … and of brightness; either can be switched off, to compare
  uSpec: { value: spectra() },
  uExposure: { value: 1 },
  uPost: { value: 0 }, // 1 when a lens pass develops the picture
  uMesh: { value: 0 }, // lines of the metric on everything
};
export const day = {
  ...rel,
  uShadow: { value: null }, // what the sun sees: in its lower half the town, in its upper half the field with the barn
  uToSun: { value: new Matrix4() }, uField: { value: new Vector3() }, uTexels: { value: 4096 },
  uShadow2: { value: null }, uToSun2: { value: new Matrix4() },
  uFloor: { value: null }, // how much of the sun the ground sees
  uGrain: { value: GRAIN },
  uSlope: { value: SLOPE },
  uFlash: { value: Array.from({ length: FLASHES }, () => new Vector4(0, 0, 0, -1e9)) },
  uShafts: { value: 8 }, // samples of the light in the air
  uFine: { value: 1 }, // 0 sheds the costly half of the surfaces
};

export const REL = /* glsl */ `
precision highp sampler3D;
precision highp sampler2DShadow;
uniform vec3 uHead, uBeta;
uniform vec2 uZero; uniform float uDay, uNow, uGamma, uC, uSee, uMesh;

/** The eye is a little beside the head, at rest with it; so in the world it is
 *  elsewhere, and at another time. Each eye of a headset has its own light cone. */
vec3 eyeAt() { vec3 e = cameraPosition - uHead; return cameraPosition + uBeta * (dot(e, uBeta) * uGamma * uGamma / (uGamma + 1.0)); }
float eyeTime() { return uNow + uGamma * dot(cameraPosition - uHead, uBeta) / uC; }

/** Light left r (world frame, from the eye), |r|/c ago. The Lorentz transform of that event
 *  is where I see it. With uSee = 0 it is where it is at this instant of mine. */
vec3 boost(vec3 r) {
  float p = dot(r, uBeta), k = uGamma / (uGamma + 1.0);
  return r + uBeta * mix(-k * p, uGamma * k * p + uGamma * length(r), uSee);
}
/** The time, by the world's clocks, at which I find a thing at r: when its light left, or at this instant of mine. */
float when(vec3 r) { return eyeTime() + mix(dot(r, uBeta), -length(r), uSee) / uC; }
/** From what I see back to the world. */
vec3 unboost(vec3 q) {
  float p = dot(q, uBeta), k = uGamma * uGamma / (uGamma + 1.0);
  return q + uBeta * mix(k * p, k * p - uGamma * length(q), uSee);
}
/** Frequency seen over frequency sent, for light from the direction d of the world. */
float dopplerOf(vec3 d) { return uGamma * (1.0 + dot(uBeta, d)); }
`;

export const COLOUR = /* glsl */ `
uniform highp sampler2D uSpec;
uniform float uColor, uBeam, uExposure;
#ifdef WORN
const float uPost = 0.0; // a headset has no lens
#else
uniform float uPost;
#endif
vec3 spectrum(float x, float row) { return texture(uSpec, vec2((clamp(x, 0.0, 1.0) * ${f(WIDTH - 1)} + 0.5) / ${f(WIDTH)}, (row + 0.5) / ${f(ROWS)})).rgb; }

/** The color c, with x.x of infrared and x.y of ultraviolet beside it, shifted by D. */
vec3 shift(vec3 c, vec2 x, float D) {
  float s = log2(max(D, 1e-4)) / ${f(2 * SPAN)} + 0.5;
#ifdef WORN
  // Between two rows the graphics chip mixes them by itself, so two of them take one look.
  vec2 k = vec2(c.r + c.g, c.b + x.x) + 1e-6;
  vec3 a = k.x * spectrum(s, c.g / k.x) + k.y * spectrum(s, 2.0 + x.x / k.y) + x.y * spectrum(s, 4.0);
#else
  vec3 a = c.r * spectrum(s, 0.0) + c.g * spectrum(s, 1.0) + c.b * spectrum(s, 2.0) + x.x * spectrum(s, 3.0) + x.y * spectrum(s, 4.0);
#endif
  float D3 = D * D * D;
  // Past the ends of the table a hot body goes as D, and a cold one is dark.
  a *= D > ${f(2 ** SPAN)} ? D / ${f(2 ** SPAN)} : 1.0;
  return max(mix(c * D3, a, uColor), 0.0) * mix(1.0 / D3, 1.0, uBeam);
}
/** A black body of T kelvin, as bright beside the sun as it is. */
vec3 blackbody(float T) { return max(spectrum((log2(max(T, 256.0)) - ${f(TEMP[0])}) / ${f(TEMP[1] - TEMP[0])}, 6.0), 0.0); }
vec3 thermal(float T, float D) {
  float D3 = D * D * D;
  return mix(blackbody(T) * D3, blackbody(T * D), uColor) * mix(1.0 / D3, 1.0, uBeam);
}
/** Light of a single wavelength, in nm: a lamp of one gas. It slides along the rainbow and off its end. */
vec3 line(float nm, float D) {
  float D4 = D * D * D * D;
  return max(spectrum((nm / mix(1.0, D, uColor) - ${f(LINE[0])}) / ${f(LINE[1] - LINE[0])}, 5.0), 0.0) * mix(1.0, D4, uBeam);
}

float dither() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }

/** Film: AgX (Troy Sobotka's, in Benjamin Wrensch's fit), which lets bright colors pale
 *  instead of turning to neon. The display's encoding is in it. */
vec3 tone(vec3 v) {
  v = mat3(0.842479, 0.0423282, 0.0423757, 0.0784336, 0.878469, 0.0784336, 0.0792237, 0.0791661, 0.879143) * v;
  v = clamp((log2(max(v, 1e-6)) + 12.47393) / 16.5, 0.0, 1.0);
  vec3 a = v * v, b = a * a;
  v = 15.5 * b * a - 40.14 * b * v + 31.96 * b - 6.868 * a * v + 0.4298 * a + 0.1191 * v - 0.00232;
  v = pow(max(v, 0.0), vec3(1.24));
  v = max(mix(vec3(dot(v, vec3(0.2126, 0.7152, 0.0722))), v, 1.28), 0.0);
  return clamp(mat3(1.196879, -0.0528969, -0.0529716, -0.0980209, 1.151903, -0.0980435, -0.0990297, -0.0989612, 1.151074) * v, 0.0, 1.0);
}
/** For the screen, or as light for the lens pass to develop. */
vec4 develop(vec3 c) {
  c = min(c, vec3(4000.0));
  return uPost > 0.5 ? vec4(c, 1.0) : vec4(tone(c * uExposure) + (dither() - 0.5) / 255.0, 1.0);
}
`;

/** Shared with the one who draws the ground's share of the sun (floor.js). onMap: where p is on the near map of shadows, or false. */
export const ON_MAP = /* glsl */ `
const float FIELD = 66.0; // m: from this z on the field has the other half of the map
bool onMap(vec3 p, out vec3 s) {
  float up = step(FIELD, p.z); s = (uToSun * vec4(p, 1.0)).xyz + up * uField;
  bool on = max(abs(s.x - 0.5), abs(s.y - 0.5)) < 0.495; s.y = 0.5 * (s.y + up); return on;
}`;
/** Where a point x, z of the ground is on its own map: fine along the avenue and around the plaza, less so at the barn, coarse far out. */
export const ON_FLOOR = /* glsl */ `
vec2 onFloor(vec2 p) { return vec2(0.5 + 0.554 * p.x / (26.0 + abs(p.x)), (1.95 * (p.y + 242.0) + dot(max(p.y - vec4(-66.0, 38.0, 82.0, 124.0), 0.0), vec4(24.05, -22.0, 12.0, -14.2))) / 4096.0); }`;

export const DAY = /* glsl */ `
uniform sampler2DShadow uShadow, uShadow2;
uniform sampler2D uGrain, uSlope, uFloor;
uniform mat4 uToSun, uToSun2;
uniform vec3 uField; uniform float uTexels;
uniform vec4 uFlash[${FLASHES}];
#ifdef WORN
const int uShafts = 0; const float uFine = 0.0;
uniform samplerCube uMirror, uAir; uniform sampler2D uClouds; // what only depends on a direction of the world (piazza.js, warm)
#else
uniform int uShafts; uniform float uFine;
#endif
const vec3 SUN = ${v3(S.SUN)};
const vec3 KEY = ${v3(S.KEY)};
const vec3 SIGMA = ${v3(S.SIGMA)};
const vec3 LUM = vec3(0.30, 0.45, 0.25);

/** The clear sky. The bake uses the same (daylight.js). */
vec3 heaven(vec3 d) {
  float s = max(dot(d, SUN), 0.0), low = exp(-7.0 * max(d.y, 0.0));
  vec3 c = mix(${v3(S.HORIZON)}, ${v3(S.ZENITH)}, pow(max(d.y, 0.0), 0.55));
  c += (0.34 * s * s * s * s * low + 0.22 * pow(s, 14.0) + 0.10 * low) * vec3(1.9, 1.05, 0.42);
  return mix(c, ${v3(S.EARTH)}, smoothstep(0.02, -0.10, d.y));
}
/** Two layers of clouds: how much ice there is far up, and how much of a torn cloud after the rain; how much light gets to that, and how deep it is. */
vec4 clouds(vec3 d) {
  // How thick a cloud is a little nearer to the sun says how much light gets to it.
  vec2 q = d.xz / (d.y + 0.15), to = normalize(SUN.xz) * 0.16;
  vec4 a = texture2D(uGrain, q * 0.057 + vec2(0.18, 0.43)), b = texture2D(uGrain, q * 0.21 + 0.10 * a.rg);
  float n = a.r * 0.60 + b.r * 0.26, fine = texture2D(uGrain, q * 0.90 + 0.25 * b.rg).r;
  float thick = n + 0.15 * fine + 0.05 * b.b, toSun = texture2D(uGrain, (q + to) * 0.057 + vec2(0.18, 0.43)).r * 0.60 + (uFine > 0.5 ? texture2D(uGrain, (q + to) * 0.21 + 0.10 * a.rg).r : b.r) * 0.26 + 0.10;
  float low = smoothstep(0.03, 0.17, d.y), w = smoothstep(0.545, 0.66, thick) * low, deep = smoothstep(0.58, 0.80, thick);
  float ice = smoothstep(0.50, 0.95, texture2D(uGrain, vec2(q.x * 0.55 + 0.9 * q.y, q.y * 0.16 - 0.1 * q.x) * 0.42 + 0.1 * a.ra).r * 0.7 + 0.45 * a.a) * low;
  return vec4(ice, w, clamp(0.62 + 5.0 * (thick - toSun) - 0.45 * deep, 0.0, 1.0), deep);
}
/** The upper half of all directions on a square, and back. */
vec2 flatten(vec3 d) { vec2 q = d.xz / (abs(d.x) + abs(d.y) + abs(d.z)); return vec2(q.x + q.y, q.x - q.y) * 0.5 + 0.5; }
vec3 upward(vec2 u) { u = u * 2.0 - 1.0; vec2 q = vec2(u.x + u.y, u.x - u.y) * 0.5; return normalize(vec3(q.x, 1.0 - abs(q.x) - abs(q.y), q.y)); }
/** With the sun itself, clouds, and hills too far away to be anywhere in particular. */
vec3 firmament(vec3 d) {
  float s = max(dot(d, SUN), 0.0);
  vec3 c = heaven(vec3(d.x, max(d.y, 0.0), d.z));
  if (d.y > 0.0) {
#ifdef WORN
    vec4 k = texture2D(uClouds, flatten(d)); // they stand still, so they are drawn once
#else
    vec4 k = clouds(d);
#endif
    float w = k.y, rim = (0.25 * s * s * s + pow(s, 10.0)) * (1.0 - 0.8 * k.w);
    vec3 cloud = mix(vec3(0.36, 0.38, 0.47), vec3(1.95, 1.42, 0.98), k.z) + rim * vec3(3.4, 2.1, 1.1);
    c = mix(c, vec3(1.15, 1.02, 0.92) + 1.2 * rim * vec3(1.0, 0.7, 0.45), k.x * 0.40);
    c = mix(c, cloud, w * 0.94);
    c += vec3(1.0, 0.80, 0.52) * ((smoothstep(0.99995, 0.99998, s) * 900.0 + 7.0 * pow(s, 2200.0)) * (1.0 - 0.9 * w) + 0.9 * pow(s, 160.0));
  }
  float az = atan(d.z, d.x), e = max(fwidth(d.y), 1e-4);
  for (int i = 0; i < 2 && d.y < 0.13; i++) { // no hill is higher
    float k = float(i), h = 0.030 - 0.012 * k + (0.085 - 0.035 * k) * texture2D(uGrain, vec2(az * (0.32 + 0.3 * k) + 0.3 * k, 0.17 + 0.4 * k)).r * (0.7 + 0.3 * sin(az * 3.0 + k)) + 0.006 * texture2D(uGrain, vec2(az * 2.4, 0.5)).g;
    c = mix(c, mix(vec3(0.27, 0.33, 0.45), vec3(0.20, 0.215, 0.20), k) + 0.30 * pow(s, 3.0) * vec3(1.0, 0.62, 0.30), smoothstep(h + e, h - e, d.y));
  }
  return mix(c, vec3(0.30, 0.27, 0.19), smoothstep(0.012, -0.02, d.y));
}

/** Further out, on the coarser map. */
float shadow2(vec3 p) { vec3 s = (uToSun2 * vec4(p, 1.0)).xyz; return max(abs(s.x - 0.5), abs(s.y - 0.5)) > 0.499 ? 1.0 : texture(uShadow2, s - vec3(0.0, 0.0, 0.0009)); }
${ON_MAP}
float shade1(vec3 p) { vec3 s; return onMap(p, s) ? texture(uShadow, s) : shadow2(p); }
/** With an edge three texels wide and without steps: four reads stand for nine. Far away one will do where time is short. */
float shadow(vec3 p) {
  vec3 s; if (!onMap(p, s)) return shadow2(p);
  vec3 off = p - uHead; if (uFine < 0.5 && dot(off, off) > 250.0) return texture(uShadow, s);
  vec2 q = s.xy * uTexels + 0.5, a = floor(q), w = q - a, g = 3.0 - 2.0 * w, h = 1.0 + 2.0 * w; a -= 0.5;
  vec2 u = (a + (2.0 - w) / g - 1.0) / uTexels, v = (a + w / h + 1.0) / uTexels;
  return (g.x * g.y * texture(uShadow, vec3(u, s.z)) + h.x * g.y * texture(uShadow, vec3(v.x, u.y, s.z)) + g.x * h.y * texture(uShadow, vec3(u.x, v.y, s.z)) + h.x * h.y * texture(uShadow, vec3(v, s.z))) / 16.0;
}
${ON_FLOOR}
/** The sun on the ground at p, worked out once with soft edges (floor.js): a single read, and smooth at any distance. */
float floorSun(vec3 p) { return texture2D(uFloor, onFloor(p.xz)).r; }

/** A flash goes out at the speed of light. A surface shows it once the light has got there,
 *  and I see that once it has come back: an echo that spreads at half of c. */
vec3 echo(vec3 p, vec3 n, float t) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ${FLASHES}; i++) {
    if (uFlash[i].w < -1e8) continue;
    vec3 d = uFlash[i].xyz - p;
    float l = length(d) + 0.05;
    float a = t - uFlash[i].w - l / uC;
    if (a < 0.0) continue;
    sum += vec3(1.0, 0.66, 0.30) * smoothstep(0.0, 0.05, a) * exp(-a * 2.6) * (0.4 + 0.6 * max(dot(n, d / l), 0.0)) * 60.0 / (2.0 + 0.30 * l * l);
  }
  return sum;
}

/** What the air in a direction adds: its own light, and how much of that of the sun. */
vec4 air(vec3 d) {
  float s = max(dot(d, SUN), 0.0);
  return vec4(mix(heaven(vec3(d.x, 0.04, d.z)), heaven(vec3(d.x, 0.35, d.z)), 0.4), 0.10 + 0.9 * s * s * s * s + 1.6 * pow(s, 24.0));
}
/** The air between p and me: haze, with the sun in it wherever nothing stands before it. */
void through(inout vec3 c, inout vec2 x, vec3 eye, vec3 d, float len) {
  vec3 T = exp(-SIGMA * len);
#ifdef WORN
  vec4 v = textureCube(uAir, d);
#else
  vec4 v = air(d);
#endif
  vec3 w = v.rgb;
  float sum = 0.0;
#ifndef WORN
  if (uShafts > 0) {
    float reach = min(len, 60.0), dt = reach / float(uShafts), at = dt * dither();
    float up = step(FIELD, eye.z); vec3 a = (uToSun * vec4(eye, 1.0)).xyz + up * uField, da = mat3(uToSun) * d, b = (uToSun2 * vec4(eye, 1.0)).xyz, db = mat3(uToSun2) * d; // a straight line is one on the maps of shadows, too
    for (int i = 0; i < uShafts; i++) {
      vec3 s = a + da * at; bool out_ = max(abs(s.x - 0.5), abs(s.y - 0.5)) > 0.499; if (out_) s = b + db * at; else s.y = 0.5 * (s.y + up);
      sum += !out_ ? texture(uShadow, s) : max(abs(s.x - 0.5), abs(s.y - 0.5)) > 0.499 ? 1.0 : texture(uShadow2, s - vec3(0.0, 0.0, 0.0009)); at += dt;
    }
    sum *= dt;
  } else
#endif
  sum = min(len, 60.0) * 0.7;
  vec3 rays = KEY * v.a * 0.0030 * sum;
  c = c * T + w * (1.0 - T) + rays;
  x = x * T.r + vec2(0.7, 0.4) * (dot(w, LUM) * (1.0 - T.g) + dot(rays, LUM));
}

/** Lines of the metric on whatever is there: blue-green ones, two meters apart by the world's
 *  rulers, and gold ones, each a second further in my past. They are ink, not light, and are not shifted. */
vec4 metric(vec3 p, vec3 n, float back) {
  if (uMesh <= 0.0) return vec4(0.0);
  vec3 q = p / 2.0, w = fwidth(q) + 1e-5;
  vec3 on = (1.0 - smoothstep(0.7, 1.7, abs(fract(q - 0.5) - 0.5) / w)) * (1.0 - smoothstep(0.35, 0.75, abs(n))) * min(vec3(1.0), 0.12 / w);
  float a = max(on.x, max(on.y, on.z)) * 0.8, v = fwidth(back) + 1e-6;
  float b = back < 0.5 ? 0.0 : (1.0 - smoothstep(0.8, 2.0, abs(fract(back - 0.5) - 0.5) / v)) * min(1.0, 0.12 / v);
  return vec4(mix(vec3(0.10, 1.05, 0.98), vec3(1.7, 0.95, 0.25), b), max(a, b) * uMesh);
}
#ifdef WORN
float beside = 1.0; // 0: so far away that a headset has too few pixels for any relief
#endif
/** The gradient of a relief: h.x meters of fine grain and h.y of pits, in tiles of 1/s meters. */
vec3 relief(vec3 p, vec3 n, float s, vec2 h) {
#ifdef WORN
  h *= beside; if (h.x + h.y <= 0.0) return vec3(0.0);
  h *= 128.0 * s; vec3 k = n * n; k *= k; vec4 e; // only on the side it faces most
  if (k.y > k.x + k.z) { e = texture2D(uSlope, p.xz * s) - 0.502; return vec3(e.x, 0.0, e.y) * h.x + vec3(e.z, 0.0, e.w) * h.y; }
  if (k.x > k.z) { e = texture2D(uSlope, p.zy * s) - 0.502; return vec3(0.0, e.y, e.x) * h.x + vec3(0.0, e.w, e.z) * h.y; }
  e = texture2D(uSlope, p.xy * s) - 0.502; return vec3(e.xy, 0.0) * h.x + vec3(e.zw, 0.0) * h.y;
#else
  if (h.x + h.y <= 0.0) return vec3(0.0); // too far away to see any
  vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z;
  h *= 128.0 * s;
  vec4 a = vec4(0.0), b = a, c = a;
  if (w.x > 0.1) a = (texture2D(uSlope, p.zy * s) - 0.502) * w.x;
  if (w.y > 0.1) b = (texture2D(uSlope, p.xz * s) - 0.502) * w.y;
  if (w.z > 0.1) c = (texture2D(uSlope, p.xy * s) - 0.502) * w.z;
  vec3 f = vec3(b.x + c.x, a.y + c.y, a.x + b.y), t = vec3(b.z + c.z, a.w + c.w, a.z + b.w);
  return f * h.x + t * h.y;
#endif
}
vec3 bump(vec3 n, vec3 g) { return normalize(n - g + n * dot(g, n)); }
`;

/** Vertex: put a point of the world on the screen. `b` is its own velocity over c. */
export const PLACE = /* glsl */ `
varying vec3 vR; // from my eye to where the light left, in the world's frame
varying float vOwn; // the shift by the source's own motion
void put(vec3 r) { vR = r; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * boost(r), 1.0); }
void place(vec3 X) { vOwn = 1.0; put(X - eyeAt()); }
/** X: where it is now, at uNow. An eye beside the head is at another instant of the world, and the thing has gone on
 *  until then. What I see is where it was. */
void placeMoving(vec3 X, vec3 b) {
  vec3 p = X - eyeAt() + b * (uGamma * dot(cameraPosition - uHead, uBeta));
  float pb = dot(p, b), a = 1.0 - dot(b, b);
  float l = (-pb + sqrt(pb * pb + a * dot(p, p))) / a;
  vec3 r = p - b * l;
  vOwn = sqrt(a) / (1.0 + dot(r, b) / l);
  r = p + b * mix(dot(p, uBeta) / (1.0 - dot(b, uBeta)), -l, uSee); // or where it is at this instant of mine
  put(r);
}
`;

/** The face of the Swiss railway clock (Hans Hilfiker, 1944), for Einstein, who worked in Bern. q: within 1; turns: of the
 *  hour, minute and second hand, in rounds; e: half a pixel. Returns how much is black, and how much red. */
export const FACE = /* glsl */ `
float bar(vec2 q, float turn, float a, float b, float wa, float wb, float e) { // from a to b along the hand, and this wide there
  float s = sin(turn * 6.2831853), c = cos(turn * 6.2831853);
  vec2 r = vec2(q.x * c - q.y * s, q.x * s + q.y * c);
  return smoothstep(e, -e, max(abs(r.x) - mix(wa, wb, clamp((r.y - a) / (b - a), 0.0, 1.0)), max(a - r.y, r.y - b)));
}
vec2 face(vec2 q, vec3 turns, float e) {
  float r = length(q), a = atan(q.x, q.y) / 6.2831853;
  float h = floor(a * 12.0 + 0.5) / 12.0, m = floor(a * 60.0 + 0.5) / 60.0;
  float ink = max(bar(q, h, 0.72, 0.96, 0.035, 0.035, e), bar(q, m, 0.89, 0.96, 0.014, 0.014, e));
  ink = max(ink, max(bar(q, turns.x, -0.24, 0.64, 0.064, 0.052, e), bar(q, turns.y, -0.24, 0.92, 0.052, 0.036, e)));
  if (turns.z < 0.0) return vec2(ink, 0.0);
  float s = turns.z * 6.2831853;
  float red = max(bar(q, turns.z, -0.33, 0.60, 0.014, 0.014, e), max(smoothstep(e, -e, length(q - 0.62 * vec2(sin(s), cos(s))) - 0.105), smoothstep(e, -e, r - 0.03)));
  return vec2(ink, red);
}
/** The hands at a time of day, in s. The red one goes round in 58.5 s and waits at the top; then the minute hand jumps. */
vec3 handsAt(float now) { float m = floor(now / 60.0); return vec3(fract(m / 720.0), fract(m / 60.0), min((now - 60.0 * m) / 58.5, 1.0)); }
`;
