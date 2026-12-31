// What every shader shares: where things seem to be, what colour they seem to have, and the sea.
import { Vector3, Vector4, Matrix4, DataTexture, FloatType, HalfFloatType, LinearFilter, RGBAFormat, DataUtils, RepeatWrapping, LinearMipmapLinearFilter } from 'three';
import * as S from './sealight.js';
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
  const layer = (n) => {
    const g = Float32Array.from({ length: n * n }, rnd);
    return (x, y) => {
      const u = (x * n) / N, v = (y * n) / N, i = Math.floor(u), j = Math.floor(v);
      const a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b);
      const at = (k, l) => g[((j + l) % n) * n + ((i + k) % n)];
      return (at(0, 0) * (1 - p) + at(1, 0) * p) * (1 - q) + (at(0, 1) * (1 - p) + at(1, 1) * p) * q;
    };
  };
  const sum = (from, count, ridge) => {
    const l = Array.from({ length: count }, (_, i) => layer(from << i));
    return (x, y) => { let t = 0, a = 0.5, w = 0; for (const h of l) { const n = h(x, y); t += a * (ridge ? 1 - Math.abs(2 * n - 1) : n); w += a; a *= 0.55; } return t / w; };
  };
  const cells = Array.from({ length: 700 }, () => [rnd() * N, rnd() * N]);
  const bucket = Array.from({ length: 1024 }, () => []);
  for (const c of cells) bucket[Math.floor(c[1] / 8) * 32 + Math.floor(c[0] / 8)].push(c);
  const pit = (x, y) => {
    let best = 1e9;
    const [i, j] = [Math.floor(x / 8), Math.floor(y / 8)];
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const c of bucket[((j + b + 32) % 32) * 32 + ((i + a + 32) % 32)]) {
      const dx = ((x - c[0] + 1.5 * N) % N) - N / 2, dy = ((y - c[1] + 1.5 * N) % N) - N / 2;
      best = Math.min(best, dx * dx + dy * dy);
    }
    return Math.min(1, Math.sqrt(best) / 9);
  };
  const [broad, fine, vein] = [sum(4, 5), sum(32, 3), sum(5, 4, true)];
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) data.set([broad(x, y) * 255, fine(x, y) * 255, pit(x, y) * 255, vein(x, y) * 255], (y * N + x) * 4);
  const t = new DataTexture(data, N, N);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

export const FLASHES = 4;
/** Shared by reference: set once, and every material sees it. */
export const rel = {
  uHead: { value: new Vector3() }, // where I am, in the world's frame …
  uNow: { value: 0 }, // … and when, by the world's clocks
  uBeta: { value: new Vector3() }, // my velocity over c
  uGamma: { value: 1 },
  uC: { value: S.HALF * 1e6 }, // m/s
  uSee: { value: 1 }, // 1: what light brings; 0: what rulers find at one instant of mine
  uColour: { value: 1 }, // the Doppler shift of colours …
  uBeam: { value: 1 }, // … and of brightness; either can be switched off, to compare
  uSpec: { value: spectra() },
  uExposure: { value: 1 },
  uPost: { value: 0 }, // 1 when a lens pass develops the picture
  uMesh: { value: 0 }, // lines of the metric on everything
};
export const sea = {
  ...rel,
  uShadow: { value: null },
  uToSun: { value: new Matrix4() },
  uCaustic: { value: null },
  uGrain: { value: grain() },
  uFlash: { value: Array.from({ length: FLASHES }, () => new Vector4(0, 0, 0, -1e9)) },
  uShafts: { value: 8 }, // samples of the light in the water
  uFine: { value: 1 }, // 0 sheds the costly half of the surfaces
};

export const REL = /* glsl */ `
precision highp sampler3D;
precision highp sampler2DShadow;
uniform vec3 uHead, uBeta;
uniform float uNow, uGamma, uC, uSee, uMesh;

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
uniform float uColour, uBeam, uExposure, uPost;
vec3 spectrum(float x, float row) { return texture(uSpec, vec2((clamp(x, 0.0, 1.0) * ${f(WIDTH - 1)} + 0.5) / ${f(WIDTH)}, (row + 0.5) / ${f(ROWS)})).rgb; }

/** The colour c, with x.x of infrared and x.y of ultraviolet beside it, shifted by D. */
vec3 shift(vec3 c, vec2 x, float D) {
  float s = log2(max(D, 1e-4)) / ${f(2 * SPAN)} + 0.5;
  vec3 a = c.r * spectrum(s, 0.0) + c.g * spectrum(s, 1.0) + c.b * spectrum(s, 2.0) + x.x * spectrum(s, 3.0) + x.y * spectrum(s, 4.0);
  float D3 = D * D * D;
  // Past the ends of the table a hot body goes as D, and a cold one is dark.
  a *= D > ${f(2 ** SPAN)} ? D / ${f(2 ** SPAN)} : 1.0;
  return max(mix(c * D3, a, uColour), 0.0) * mix(1.0 / D3, 1.0, uBeam);
}
/** A black body of T kelvin, as bright beside the sun as it is. */
vec3 blackbody(float T) { return max(spectrum((log2(max(T, 256.0)) - ${f(TEMP[0])}) / ${f(TEMP[1] - TEMP[0])}, 6.0), 0.0); }
vec3 thermal(float T, float D) {
  float D3 = D * D * D;
  return mix(blackbody(T) * D3, blackbody(T * D), uColour) * mix(1.0 / D3, 1.0, uBeam);
}
/** Light of a single wavelength, in nm: a lamp of one gas. It slides along the rainbow and off its end. */
vec3 line(float nm, float D) {
  float D4 = D * D * D * D;
  return max(spectrum((nm / mix(1.0, D, uColour) - ${f(LINE[0])}) / ${f(LINE[1] - LINE[0])}, 5.0), 0.0) * mix(1.0, D4, uBeam);
}

float dither() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }

/** Film: AgX (Troy Sobotka's, in Benjamin Wrensch's fit), which lets bright colours pale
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

export const SEA = /* glsl */ `
uniform sampler2DShadow uShadow;
uniform highp sampler3D uCaustic;
uniform sampler2D uGrain;
uniform mat4 uToSun;
uniform vec4 uFlash[${FLASHES}];
uniform int uShafts;
uniform float uFine;
const vec3 SUN = ${v3(S.SUN)};
const vec3 KEY = ${v3(S.KEY)};
const vec3 SIGMA = ${v3(S.SIGMA)};
const float TOP = ${f(S.SURFACE)};

/** What the open water sends from direction d. The bake uses the same (sealight.js). */
vec3 water(vec3 d) {
  vec3 c = mix(${v3(S.DEEP)}, ${v3(S.LEVEL)}, smoothstep(-0.7, 0.2, d.y));
  c = mix(c, ${v3(S.ABOVE)}, smoothstep(0.1, 0.95, d.y));
  float s = max(dot(d, SUN), 0.0);
  return c + (0.16 * pow(s, 5.0) + 0.10 * pow(s, 24.0)) * vec3(0.55, 0.95, 0.9);
}

/** Sunlight through the waves. t is when the light was there: far away one sees older waves. */
float caustic(vec3 p, float t, float lod) {
  vec2 q = p.xz - SUN.xz / SUN.y * p.y;
  float a = textureLod(uCaustic, vec3(q / 9.0, t / 11.0), lod).r;
  if (uFine < 0.5) return a;
  float b = textureLod(uCaustic, vec3(vec2(q.y, -q.x) / 14.3 + 0.37, t / 14.0), lod).r;
  return 0.5 * (a + b) + 0.35 * (a * b - 1.0);
}
float shade1(vec3 p) { vec3 s = (uToSun * vec4(p, 1.0)).xyz; return max(abs(s.x - 0.5), abs(s.y - 0.5)) > 0.499 ? 1.0 : texture(uShadow, s); }
float shadow(vec3 p) {
  vec3 s = (uToSun * vec4(p, 1.0)).xyz;
  if (max(abs(s.x - 0.5), abs(s.y - 0.5)) > 0.495) return 1.0;
  if (uFine < 0.5) return texture(uShadow, s);
  vec4 o = vec4(0.38, 0.92, -0.92, 0.38) * 0.00042;
  return 0.25 * (texture(uShadow, vec3(s.xy + o.xy, s.z)) + texture(uShadow, vec3(s.xy + o.zw, s.z)) + texture(uShadow, vec3(s.xy - o.xy, s.z)) + texture(uShadow, vec3(s.xy - o.zw, s.z)));
}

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
    sum += vec3(1.0, 0.70, 0.34) * smoothstep(0.0, 0.05, a) * exp(-a * 2.6) * (0.4 + 0.6 * max(dot(n, d / l), 0.0)) * 30.0 / (2.0 + 0.35 * l * l) * exp(-0.035 * l);
  }
  return sum;
}

/** Light on a surface at p, facing n; gi is what the bake found. */
vec3 light(vec3 p, vec3 n, float t, vec3 gi, float dist) {
  float k = max(dot(n, SUN), 0.0);
  vec3 c = gi + echo(p, n, t);
  if (k > 0.0) c += KEY * k * shadow(p + n * 0.03) * mix(1.0, caustic(p, t, clamp(log2(dist * 0.12), 0.0, 5.0)), 0.80);
  return c;
}

/** The water between p and me: it takes away, and adds its own, with shafts of sun in it. */
void through(inout vec3 c, inout vec2 x, vec3 eye, vec3 d, float len, float t) {
  vec3 T = exp(-SIGMA * len);
  vec3 w = water(d);
  vec3 rays = vec3(0.0);
  if (uShafts > 0) {
    float reach = min(len, 46.0), s = max(dot(d, SUN), 0.0), sum = 0.0;
    float dt = reach / float(uShafts), at = dt * (0.15 + 0.7 * dither());
    for (int i = 0; i < uShafts; i++) {
      vec3 p = eye + d * at;
      float b = textureLod(uCaustic, vec3((p.xz - SUN.xz / SUN.y * p.y) / 19.0, (t - at / uC) / 26.0), 1.6).r;
      sum += b * b * b * shade1(p) * exp(-0.045 * at) * dt * smoothstep(-2.0, 10.0, p.y);
      at += dt;
    }
    rays = vec3(0.55, 0.95, 0.90) * sum * (0.0035 + 0.024 * pow(s, 4.0));
  }
  c = c * T + w * (1.0 - T) + rays;
  x = x * T.r + vec2(0.55, 0.7) * w.g * (1.0 - T.r);
}

/** Lines of the metric on whatever is there: blue-green ones a metre apart … four of them, by
 *  the world's rulers, and gold ones, each a second further in my past. */
vec3 metric(vec3 c, vec3 p, vec3 n, float back) {
  if (uMesh <= 0.0) return c;
  vec3 q = p / 2.0, w = fwidth(q) + 1e-5;
  vec3 g = abs(fract(q - 0.5) - 0.5) / w;
  vec3 on = (1.0 - smoothstep(0.7, 1.9, g)) * step(abs(n), vec3(0.75)) * min(vec3(1.0), 0.25 / w);
  float a = max(on.x, max(on.y, on.z));
  float s = back, v = fwidth(s) + 1e-6;
  float b = s < 0.5 ? 0.0 : (1.0 - smoothstep(1.0, 2.4, abs(fract(s - 0.5) - 0.5) / v)) * min(1.0, 0.3 / v);
  return mix(mix(c, vec3(0.18, 0.95, 0.85), 0.55 * a * uMesh), vec3(3.2, 1.7, 0.45), b * uMesh);
}
vec3 rough(vec3 n, vec3 p, float h) {
  vec3 a = dFdx(p), b = dFdy(p), r1 = cross(b, n), r2 = cross(n, a);
  float k = dot(a, r1);
  return normalize(abs(k) * n - sign(k) * (dFdx(h) * r1 + dFdy(h) * r2) + 1e-9 * n);
}
`;

/** Vertex: put a point of the world on the screen. `b` is its own velocity over c. */
export const PLACE = /* glsl */ `
varying vec3 vR; // from my eye to where the light left, in the world's frame
varying float vOwn; // the shift by the source's own motion
void put(vec3 r) { vR = r; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * boost(r), 1.0); }
void place(vec3 X) { vOwn = 1.0; put(X - eyeAt()); }
/** X: where it is at the time of my eye. What I see is where it was. */
void placeMoving(vec3 X, vec3 b) {
  vec3 p = X - eyeAt();
  float pb = dot(p, b), a = 1.0 - dot(b, b);
  float l = (-pb + sqrt(pb * pb + a * dot(p, p))) / a;
  vec3 r = p - b * l;
  vOwn = sqrt(a) / (1.0 + dot(r, b) / l);
  put(r);
}
`;
