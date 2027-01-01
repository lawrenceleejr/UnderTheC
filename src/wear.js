// What the things in the ship are made of, and what years of use did to them. This runs once for each cell of a sheet (lamps.js);
// when the ship is drawn, all of it is only looked up.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three';

// PAINT: on cast covers, the third number is how far the nearest edge is; BOXED: the same, and the last two are half of its sides;
// SHELL: large painted panels with gaps and bolts; CLOTH: over foam; HULL: padded walls, the floor and the back; BEAM: of the window;
// HATCH; SWITCHES, KEYS, OVERHEAD: whole panels, drawn by their own m; LAMP; DRIVE: a lamp that shows the thrust; PULSE: one that swells slowly; FLICK: the one over the hatch, which is not quite well.
export const [PAINT, LEATHER, METAL, RUBBER, LAMP, DRIVE, PULSE, FLICK, SHELL, BOXED, CLOTH, HULL, BEAM, HATCH, SWITCHES, KEYS, OVERHEAD, BLANK] = Array.from({ length: 18 }, (_, i) => i);
/** How sharp a surface mirrors, for what has no map: 0 … 1. As gloss() in the shader below. */
export const gloss = (of) => { const r = { [METAL]: 0.30, [RUBBER]: 0.58, [LEATHER]: 0.46 }[of] ?? 0.36; return Math.log2(Math.max(0.72 / r ** 4 - 0.72, 1)) / 10; };

const sheet = (data, n) => { const t = new DataTexture(data, n, n); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
const N = 256;
/** What a surface is like close by: r, g: how the grain of leather leans; b: brushed metal; a: blotches. It repeats. */
export function surfaces() {
  let s = 11; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const C = 26, points = Array.from({ length: C * C }, (_, i) => [((i % C) + 0.15 + 0.7 * rnd()) / C, (Math.floor(i / C) + 0.15 + 0.7 * rnd()) / C]), high = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, i = Math.floor(u * C), j = Math.floor(v * C); let a = 9, b = 9;
    for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const k = points[((j + q + C) % C) * C + ((i + p + C) % C)]; let dx = Math.abs(k[0] - u), dy = Math.abs(k[1] - v); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); const d = Math.sqrt(dx * dx + dy * dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    high[y * N + x] = Math.min(1, ((b - a) * C) / 0.45) ** 0.6; // pebbles, with creases between them
  }
  const lattice = (n) => { const g = Float32Array.from({ length: n * n }, rnd); return (x, y) => { const u = (x * n) / N, v = (y * n) / N, i = Math.floor(u), j = Math.floor(v), f = (t) => t * t * (3 - 2 * t), p = f(u - i), q = f(v - j), at = (a, b) => g[((j + b) % n) * n + ((i + a) % n)]; return (at(0, 0) * (1 - p) + at(1, 0) * p) * (1 - q) + (at(0, 1) * (1 - p) + at(1, 1) * p) * q; }; };
  const blot = [4, 9, 21, 64].map(lattice), rows = Array.from({ length: N }, rnd), slow = lattice(8), data = new Uint8Array(4 * N * N), at = (x, y) => high[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = 4 * (y * N + x); data[k] = 128 + 90 * (at(x + 1, y) - at(x - 1, y)); data[k + 1] = 128 + 90 * (at(x, y + 1) - at(x, y - 1)); data[k + 2] = 255 * (0.65 * rows[y] + 0.35 * slow(x, (y * 7) % N)); data[k + 3] = 255 * (0.4 * blot[0](x, y) + 0.3 * blot[1](x, y) + 0.2 * blot[2](x, y) + 0.1 * blot[3](x, y)); }
  return sheet(data, N);
}
/** How long hands have been at it. r: fine scratches; g: where it is polished, and finger marks; b: blotches, from which paint chips at edges. It repeats. */
export function worn() {
  const M = 512, data = new Uint8Array(4 * M * M), high = new Float32Array(3 * M * M); let s = 5; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const dot = (k, x, y, v) => { high[3 * ((((y | 0) + 4 * M) % M) * M + (((x | 0) + 4 * M) % M)) + k] += v; };
  for (let i = 0; i < 420; i++) { let [x, y, a] = [rnd() * M, rnd() * M, (rnd() < 0.6 ? 0.25 : 1.57) + (rnd() - 0.5) * (rnd() < 0.5 ? 0.5 : 3)]; const n = 20 + 220 * rnd() ** 3, v = 0.25 + 0.75 * rnd() ** 2, bend = (rnd() - 0.5) * 0.006; for (let k = 0; k < n; k++) { dot(0, x, y, v * Math.min(1, k / 9, (n - k) / 9)); x += Math.cos(a); y += Math.sin(a); a += bend; } }
  for (let i = 0; i < 46; i++) { const [x, y, a] = [rnd() * M, rnd() * M, rnd() * 3.14], [C, S] = [Math.cos(a), Math.sin(a)], [w, h] = i < 30 ? [8, 11] : [16 + 20 * rnd(), 60 + 60 * rnd()], v = i < 30 ? 0.5 + 0.5 * rnd() : 0.35; for (let q = -h; q <= h; q++) for (let p = -w; p <= w; p++) { const d = Math.hypot(p / w, q / h); if (d < 1) dot(1, x + p * C - q * S, y + p * S + q * C, v * (1 - d * d) * (i < 30 ? 0.65 + 0.35 * Math.sin(d * w * 2.4) : 0.8 + 0.2 * Math.sin(p * 0.9))); } }
  let sum = 1; const smooth = (t) => t * t * (3 - 2 * t), I = new Int32Array(M), J = new Int32Array(M), P = new Float32Array(M);
  for (const n of [5, 11, 23, 47, 96, 190]) { const g = Float32Array.from({ length: n * n }, rnd), k = n / M; for (let x = 0; x < M; x++) { I[x] = Math.floor(x * k); J[x] = (I[x] + 1) % n; P[x] = smooth(x * k - I[x]); } for (let y = 0; y < M; y++) { const a = I[y] * n, b = J[y] * n, q = P[y]; for (let x = 0; x < M; x++) { const l = I[x], r = J[x], p = P[x]; high[3 * (y * M + x) + 2] += sum * ((g[a + l] * (1 - p) + g[a + r] * p) * (1 - q) + (g[b + l] * (1 - p) + g[b + r] * p) * q); } } sum *= 0.62; }
  for (let i = 0; i < M * M; i++) { const b = high[3 * i + 2] / 2.48; data[4 * i] = 255 * Math.min(1, high[3 * i]); data[4 * i + 1] = 255 * Math.min(1, high[3 * i + 1]); data[4 * i + 2] = 255 * Math.max(0, Math.min(1, 0.5 + (b - 0.5) * 2.2)); data[4 * i + 3] = 255; }
  return sheet(data, M);
}

/** Three maps at once: the light of the lamps and how open a place is to the window; the color, and the light of the lamp that flickers; how it leans, how sharp it mirrors, and whether it is bare metal. */
export const WEAR = /* glsl */ `
precision highp float; precision highp int; in vec3 vP, vN; in vec4 vU, vL, vD; in vec2 vM; flat in vec4 vC; uniform sampler2D uFine, uWorn, uStraight, uBlink;
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; layout(location = 2) out vec4 o2;
vec3 n, n0, c; float metal, rough, nook, px, lit, power; vec2 lean; // what is known of the point so far; px: m from one cell to the next; lit, power: whether a lamp is there, and its light
float on(float d) { return clamp(0.5 - d / px, 0.0, 1.0); }
float slab(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void steel(float k, float r) { c = mix(c, vec3(0.44, 0.43, 0.41), k); metal = mix(metal, 1.0, k); rough = mix(rough, r, k); }
void dark(float k) { c = mix(c, vec3(0.012), k); metal *= 1.0 - k; rough = mix(rough, 0.6, k); }
void lamp(float k, vec3 of, float bright) { c = mix(c, of, k); metal *= 1.0 - k; lit = mix(lit, 1.0, k); power = mix(power, bright, k); }
/** A bolt: a ring of shade, a round head, a slot. */
void bolt(vec2 p, float r) { float d = length(p); nook *= 1.0 - 0.65 * smoothstep(r * 1.9, r, d); float k = on(d - r); steel(k, 0.32); nook = mix(nook, 1.0, k); lean += k * p / r * 0.55; dark(on(slab(p, vec2(r * 0.62, r * 0.13), 0.0)) * 0.9); }
/** A lamp in a ring. */
void led(vec2 p, vec3 of, float bright) { float d = length(p); nook *= 1.0 - 0.5 * smoothstep(0.0052, 0.0034, d); steel(on(abs(d - 0.0031) - 0.0008), 0.25); lamp(on(d - 0.0023), of, bright * (0.6 + 0.4 * smoothstep(0.0023, 0.0, d))); }
/** A switch: what the lever comes out of, and its lamp. */
void toggle(vec2 p, bool up) { float d = length(p), hex = max(abs(p.x), 0.5 * abs(p.x) + 0.866 * abs(p.y)); nook *= 1.0 - 0.7 * smoothstep(0.0135, 0.0075, d); steel(on(hex - 0.0078), 0.34); lean += on(hex - 0.0078) * on(0.0064 - hex) * p / max(d, 1e-4) * 0.7; steel(on(d - 0.0054), 0.22); dark(on(d - 0.0030)); led(p + vec2(0.0155, 0.0), up ? vec3(0.05, 0.85, 0.72) : vec3(1.0, 0.10, 0.03), up ? 0.9 : 0.7); }
/** What stands round a knob: marks for where it points. */
void marks(vec2 p, float r) { float d = length(p), a = atan(p.x, p.y), k = round(a / 0.46); nook *= 1.0 - 0.75 * smoothstep(r * 1.9, r * 1.1, d); dark(on(d - r * 1.5)); if (abs(k) < 5.5) { float t = on(max(abs(d - r * 1.78) - 0.0016, abs(a - k * 0.46) * d - 0.0005)); lamp(t, k == 0.0 ? vec3(1.0, 0.5, 0.16) : vec3(0.85, 0.78, 0.68), k == 0.0 ? 0.16 : 0.04); } }
/** A key of a keyboard, half b, lit by a line in it. */
void key(vec2 p, vec2 b, vec3 of, float bright) {
  float d = slab(p, b, 0.0026); nook *= 1.0 - 0.8 * smoothstep(0.0030, 0.0, d); dark(on(d - 0.0012)); float k = on(d); c = mix(c, vec3(0.055, 0.057, 0.060), k); rough = mix(rough, 0.40, k); nook = mix(nook, 1.0, k);
  lean += k * vec2(smoothstep(b.x - 0.0026, b.x, abs(p.x)) * sign(p.x), smoothstep(b.y - 0.0026, b.y, abs(p.y)) * sign(p.y)) * 0.9; lamp(on(slab(p, vec2(b.x * 0.55, 0.0007), 0.0)), of, bright); c += k * of * 0.05 * bright * exp(-abs(p.y) * 500.0);
}
vec3 hue(float k) { return k < 0.5 ? vec3(0.05, 0.85, 0.72) : k < 1.5 ? vec3(1.0, 0.48, 0.14) : vec3(0.85, 0.76, 0.64); }
/** Paint comes off at edges first. \`edge\`: m to the nearest. */
void chipped(float edge, vec4 w) { float e = exp(-max(edge, 0.0) * 260.0), k = smoothstep(0.60, 0.66, 0.42 * w.b + 0.52 * e) ; c = mix(c, vec3(0.26, 0.25, 0.235), k); metal = mix(metal, 1.0, k); rough = mix(rough, 0.42, k); c *= 1.0 + 0.5 * e * (1.0 - k) * w.b; }
/** What has run down a wall for years: how much of it is \`down\` m below where it came from. */
float ran(float across, float down) { return smoothstep(0.50, 0.74, textureLod(uWorn, vec2(across * 5.0, down * 0.10 + 0.37), 1.0).b); }
void stain(float k) { c = mix(c, vec3(0.020, 0.013, 0.008), clamp(k, 0.0, 0.85)); rough = mix(rough, 0.62, clamp(k, 0.0, 1.0)); }
/** Scratches down to the primer, in patches. */
void scraped(vec4 w, float much) { float k = smoothstep(0.30, 0.75, w.r) * smoothstep(0.35, 0.65, w.b) * much; c = mix(c, vec3(0.21, 0.205, 0.195), k); rough = mix(rough, 0.36, k); }
void main() {
  int of = int(vC.a + 0.5); vec3 p1 = dFdx(vP), p2 = dFdy(vP);
  n0 = normalize(vN); c = vC.rgb; lit = 0.0; metal = 0.0; rough = 0.36; nook = 1.0; power = 0.0; lean = vec2(0.0); px = max(0.5 * (length(p1) + length(p2)), 1e-5);
  vec2 at = vU.xy; if (of == ${HULL}) at = abs(n0.z) > 0.6 ? vP.xy : n0.y > 0.75 ? vP.xz : vec2(vP.z, abs(n0.y) > 0.75 ? vP.x : vP.y);
  vec2 u1 = dFdx(at), u2 = dFdy(at); float det = u1.x * u2.y - u1.y * u2.x, sg = det < 0.0 ? -1.0 : 1.0, warm = 0.0; vec3 T = (p1 * u2.y - p2 * u1.y) * sg, B = (p2 * u1.x - p1 * u2.x) * sg; T /= max(length(T), 1e-9); B /= max(length(B), 1e-9); // along and across
  vec4 g = textureGrad(uFine, at * 9.0, vec2(px * 9.0, 0.0), vec2(0.0, px * 9.0)), w = textureGrad(uWorn, at * 2.0, vec2(px * 2.0, 0.0), vec2(0.0, px * 2.0));
  if (of == ${BLANK}) { o0 = o1 = vec4(0.0); o2 = vec4(0.5, 0.5, 0.5, 0.25); return; }
  if (of == ${LEATHER}) {
    warm = vU.w; lean = (g.rg - 0.5) * 1.25 + vec2(0.0, (w.b - 0.5) * 0.14); nook = 1.0 - 0.45 * dot(lean, lean); // darker where it was touched, and glossier
    c *= (0.60 + 0.80 * w.b) * (1.0 - 0.35 * w.g); rough = 0.46 + 0.10 * g.a - 0.15 * w.g; if (vC.r < 0.019) { rough = 0.66; lean *= 0.6; } // the hood is matte, so that it mirrors nothing in the window
    float z = vU.z, s = abs(z);
    if (s < 0.05) { // a seam, and a row of stitches on both sides of it
      lean.y -= sign(z) * 0.75 * exp(-s / 0.005); nook *= 1.0 - 0.8 * exp(-s * s / (3e-6 + px * px));
      float d = abs(fract(vU.x / 0.0090) - 0.5) * 0.0090, k = on(max(abs(s - 0.0064) - 0.0009, d - 0.0030)); nook *= 1.0 - 0.45 * on(abs(s - 0.0064) - 0.0022) * (1.0 - k);
      c = mix(c, vec3(0.20, 0.13, 0.07), k); rough = mix(rough, 0.55, k); nook = mix(nook, 1.0, k); lean = mix(lean, vec2(0.0), k);
    }
  } else if (of == ${METAL}) {
    warm = vU.w; vec4 b = textureGrad(uFine, vU.xy * vec2(1.3, 7.0), vec2(px * 7.0, 0.0), vec2(0.0, px * 7.0)); metal = 1.0; lean.y = (b.b - 0.5) * -0.22; c *= 0.75 + 0.45 * w.b; rough = 0.33 + 0.16 * (b.b - 0.5) + 0.05 * w.g + 0.07 * w.r; nook = 1.0 - 0.3 * w.r;
  } else if (of == ${RUBBER}) { rough = 0.60 - 0.14 * w.g; c *= 0.7 + 0.6 * w.b; }
  else if (of == ${SHELL}) { // panels, each screwed on: louvers and pressed covers in turn
    warm = vU.w; c *= 0.80 + 0.40 * w.b; rough = 0.36 + 0.10 * g.a + 0.12 * w.g; lean = (g.rg - 0.5) * 0.10;
    float k = floor((vU.x + 0.21) / 0.42), edge; vec2 q = vec2(vU.x - k * 0.42, vU.y - 0.285), h = vec2(0.21, 0.255), o = abs(q); float gap = min(h.x - o.x, h.y - o.y);
    nook *= 1.0 - 0.9 * on(abs(gap) - 0.0022); lean -= (h.x - o.x < h.y - o.y ? vec2(sign(q.x), 0.0) : vec2(0.0, sign(q.y))) * 0.8 * smoothstep(0.009, 0.002, abs(gap)); edge = abs(gap);
    if (mod(k, 2.0) < 0.5) { // louvers: each leans out over the next, and is dark below
      float in_ = slab(q, vec2(0.150, 0.190), 0.020), inner = on(in_), f = fract(q.y / 0.0238 + 0.5);
      nook *= 1.0 - inner * 0.94 * smoothstep(0.50, 0.66, f) * smoothstep(1.0, 0.94, f); lean.y += inner * (f < 0.55 ? 0.55 - 1.3 * smoothstep(0.38, 0.55, f) : 0.0); edge = min(edge, mix(9.0, abs(f - 0.5) * 0.024, inner)); nook *= 1.0 - 0.5 * exp(-abs(in_) * 260.0);
    } else { // a cover with two pressed beads, and a strip of tape where it opens
      vec2 b = vec2(o.x - 0.066, q.y); b.y -= clamp(b.y, -0.125, 0.125); float d = length(b); lean += b / max(d, 1e-4) * vec2(sign(q.x), 1.0) * 0.85 * smoothstep(0.046, 0.034, d) * smoothstep(0.016, 0.028, d); nook *= 1.0 - 0.25 * smoothstep(0.030, 0.012, d);
      c = mix(c, mix(vec3(0.17, 0.085, 0.010), vec3(0.02), step(0.5, fract((q.x + q.y) / 0.026))) * (0.5 + 0.6 * w.b), on(slab(q - vec2(0.0, -0.213), vec2(0.052, 0.009), 0.0)) * smoothstep(0.28, 0.36, w.b + 0.06));
    }
    chipped(edge, w); bolt(o - vec2(0.190, 0.234), 0.0062);
  } else if (of == ${CLOTH}) { // over foam, sewn in ribs, with a welt along its edges
    float edge = min(vU.z - abs(at.x), vU.w - abs(at.y)), rib = fract(at.y / 0.075 + 0.5) * 2.0 - 1.0, in_ = smoothstep(0.045, 0.060, edge); lean = (g.rg - 0.5) * 1.0 + vec2(0.0, pow(abs(rib), 3.0) * sign(rib) * 0.55 * in_);
    float gap = 1.0 - abs(rib), welt = abs(edge - 0.045); nook = (1.0 - 0.65 * in_ * exp(-gap * 16.0)) * (1.0 - 0.6 * exp(-welt * welt * 2e5)); lean += (vU.z - abs(at.x) < vU.w - abs(at.y) ? vec2(sign(at.x), 0.0) : vec2(0.0, sign(at.y))) * clamp((edge - 0.045) * 220.0, -1.0, 1.0) * exp(-welt * welt * 2.5e4) * -0.5;
    c *= (0.70 + 0.55 * w.b) * (1.0 - 0.3 * w.g); c = mix(c, c * 1.7 + 0.015, smoothstep(0.016, 0.0, edge) * w.b); rough = 0.54 - 0.10 * w.g;
  } else if (of == ${BEAM}) { // vU: along, across, half as wide, from one bolt to the next
    float s = abs(vU.y), W = vU.z; c *= 0.75 + 0.5 * w.b; rough = 0.34 + 0.10 * g.a + 0.14 * w.g + 0.1 * w.r; lean = (g.rg - 0.5) * 0.10; chipped(min(abs(s - W + 0.006), abs(s - 0.0062)), w);
    dark(on(s - 0.0052)); nook *= 1.0 - 0.75 * on(s - 0.0052); lean.y += sign(vU.y) * -0.8 * on(abs(s - 0.0057) - 0.0011); // a groove in its middle
    dark(on(W - 0.0002 - s)); bolt(vec2((fract(vU.x / vU.w) - 0.5) * vU.w, s - (W + 0.0005) * 0.5), 0.0034);
  } else if (of == ${HATCH}) { // x and y from its middle
    float in_ = slab(at, vec2(0.33, 0.62), 0.11), bead = slab(vec2(abs(at.x) - 0.155, abs(at.y) - 0.33), vec2(0.075, 0.17), 0.06); c = vec3(0.090, 0.098, 0.098) * (0.88 + 0.24 * w.b); rough = 0.38 + 0.1 * g.a - 0.08 * w.g; lean = (g.rg - 0.5) * 0.12; scraped(w, 0.9); stain(0.7 * ran(at.x, 0.62 - at.y) * exp(-2.5 * (0.62 - at.y)));
    nook = (1.0 - 0.9 * on(abs(in_) - 0.003)) * (1.0 - 0.35 * exp(-abs(in_) * 60.0)); vec2 e = vec2(abs(at.x) - 0.155, abs(at.y) - 0.33), to = max(abs(e) - vec2(0.015, 0.11), 0.0) * sign(e) * sign(at);
    lean += normalize(at + 1e-5) * 0.6 * smoothstep(0.018, 0.0, abs(in_ + 0.012)) + step(in_, 0.0) * normalize(to + 1e-5) * 0.7 * smoothstep(0.014, 0.0, abs(bead)); nook *= 1.0 - 0.3 * step(in_, 0.0) * smoothstep(0.012, 0.0, abs(bead + 0.008));
    chipped(abs(in_ + 0.005), w); for (float s = -1.0; s < 2.0; s += 2.0) { vec2 q = at - vec2(0.0, 0.50 * s); c = mix(c, mix(vec3(0.17, 0.085, 0.010), vec3(0.02), step(0.5, fract((q.x + q.y) / 0.05))) * (0.5 + 0.6 * w.b), on(slab(q, vec2(0.14, 0.014), 0.002)) * smoothstep(0.26, 0.36, w.b + 0.08)); }
    float l = slab(at - vec2(0.0, 0.525 + 0.04), vec2(0.060, 0.007), 0.006); lamp(on(l), vec3(0.05, 0.85, 0.72), 0.10);
  } else if (of == ${HULL}) {
    c = vec3(0.095, 0.10, 0.096); rough = 0.52;
    if (n0.y > 0.75) { // the floor: rubber, with ridges, and where feet go it shines
      float f = abs(fract(vP.x * 16.0) - 0.5), walked = smoothstep(0.55, 0.0, abs(vP.x)); c = vec3(0.030, 0.031, 0.032) * (0.7 + 0.6 * w.b); rough = 0.50 - 0.16 * walked * (0.4 + 0.6 * w.b);
      nook = 1.0 - 0.6 * smoothstep(0.30, 0.42, f); lean.x = -0.45 * sign(fract(vP.x * 16.0) - 0.5) * smoothstep(0.16, 0.30, f) * (1.0 - smoothstep(0.34, 0.42, f));
    } else if (abs(n0.z) > 0.6) { // the back, behind the hatch
      vec2 h = vP.xy - vec2(0.0, -0.20); float d = slab(h, vec2(0.43, 0.72), 0.17); nook = 1.0 - 0.6 * exp(-abs(d) * 28.0); c *= 0.70 + 0.60 * w.b; rough = 0.42 + 0.1 * g.a - 0.06 * w.g; vec2 f = vec2(abs(h.x) - 0.505, mod(h.y + 0.09, 0.18) - 0.09); float id = floor((h.y + 0.09) / 0.18) + 7.0 * step(0.0, h.x), long_ = 0.03 + 0.12 * hash(vec2(id, 3.0)); scraped(w, 0.8);
      for (float i = 0.0; i < 2.0; i++) { float y = i * 0.18 - f.y; id += i; long_ = 0.03 + 0.12 * hash(vec2(id, 3.0)); stain(0.9 * exp(-f.x * f.x / 1.6e-5) * step(0.0, y) * smoothstep(long_, 0.0, y) * step(abs(h.y), 0.80)); } // rust below the screws
      stain(0.8 * ran(h.x, 0.95 - h.y) * exp(-1.3 * max(0.95 - h.y, 0.0))); stain(0.7 * exp(-9.0 * max(h.y + 0.75, 0.0)) * (0.3 + w.b)); bolt(vec2(abs(h.x) - 0.505, mod(h.y + 0.09, 0.18) - 0.09) + (abs(h.y) < 0.68 ? 0.0 : 9.0), 0.008);
    } else { // padding, a cushion between every two arches and every two seams
      vec2 q = vec2(fract((vP.z - 0.16) / 0.36) - 0.5, fract((vP.y - 0.14) / 0.30) - 0.5) * 2.0, e = pow(abs(q), vec2(5.0)) * sign(q); float up = max(smoothstep(0.76, 0.80, abs(vP.y)), smoothstep(0.25, 0.50, abs(n0.z))); // not at the ceiling, nor round the corner at the back
      n0 = normalize(n0 - vec3(0.0, e.y, e.x) * 0.62 * (1.0 - up)); vec2 k = pow(abs(q), vec2(22.0)); nook = 1.0 - 0.75 * (1.0 - up) * max(k.y, k.x * 0.6); lean = (g.rg - 0.5) * 0.5 * (1.0 - up);
      c = mix(c * (0.70 + 0.60 * w.b), vec3(0.085, 0.09, 0.09) * (0.70 + 0.60 * w.b), up) * (1.0 - 0.45 * smoothstep(-0.758, -0.762, vP.y));
      float under = (0.5 - 0.5 * q.y) * 0.30; scraped(w, 1.0 - 0.6 * up); stain((1.0 - up) * (0.85 * ran(vP.z, under + 0.3 * floor((vP.y - 0.14) / 0.30)) * exp(-6.0 * under) + 0.8 * k.y)); stain(0.6 * exp(-7.0 * max(vP.y + 0.95, 0.0)) * (0.3 + w.b));
    }
  } else if (of >= ${SWITCHES}) { // whole panels of switches, in their own m from the middle
    vec2 b = of == ${SWITCHES} ? vec2(0.031, 0.098) : of == ${KEYS} ? vec2(0.075, 0.098) : vec2(0.190, 0.090); c *= 0.8 + 0.4 * w.b; rough = 0.34 + 0.12 * g.a + 0.12 * w.g; lean = (g.rg - 0.5) * 0.10; warm = of == ${OVERHEAD} ? 0.0 : 0.0030 / (0.016 + b.y - at.y);
    bolt(abs(at) - b + 0.0065, 0.0027);
    if (of == ${SWITCHES}) { float i = clamp(round((0.072 - at.y) / 0.030), 0.0, 3.0); toggle(at - vec2(0.006, 0.072 - i * 0.030), mod(i + vU.z, 3.0) > 0.5); marks(at - vec2(0.0, -0.066), 0.0105); nook *= 1.0 - 0.6 * on(slab(at - vec2(0.0, -0.0345), vec2(0.024, 0.0005), 0.0)); }
    else if (of == ${KEYS}) {
      vec2 k = vec2(clamp(round((at.x + 0.049) / 0.0327), 0.0, 3.0), clamp(round((0.074 - at.y) / 0.0225), 0.0, 2.0)); float t = mod(k.y * 4.0 + k.x * 3.0 + vU.z, 5.0) < 0.5 ? 0.0 : mod(k.x + k.y, 4.0) == 1.0 ? 1.0 : 2.0; if (at.y > 0.014) key(at - vec2(-0.049 + k.x * 0.0327, 0.074 - k.y * 0.0225), vec2(0.0125, 0.0075), hue(t), t < 1.5 ? 0.5 : 0.03);
      float j = clamp(round((0.005 - at.y) / 0.0062), 0.0, 5.0); vec2 q = at - vec2(0.0, 0.005 - j * 0.0062); float d = slab(q, vec2(0.055, 0.0017), 0.0016); dark(on(d)); nook *= 1.0 - 0.7 * smoothstep(0.0016, 0.0, d); marks(vec2(abs(at.x) - 0.036, at.y + 0.066), 0.0135);
    } else {
      float i = clamp(round(at.x / 0.13), -1.0, 1.0); vec2 q = vec2(at.x - i * 0.13, at.y); nook *= 1.0 - 0.6 * on(abs(abs(at.x) - 0.065) - 0.0006);
      if (q.y > 0.035) { float k = clamp(round((q.x + 0.039) / 0.030), 0.0, 3.0); toggle(q - vec2(-0.039 + k * 0.030, 0.056), mod(k + i * 2.0 + 3.0, 3.0) > 0.5); }
      else if (q.y > -0.020) { vec2 k = vec2(clamp(round((q.x + 0.042) / 0.028), 0.0, 3.0), q.y > 0.0035 ? 0.0 : 1.0); float t = mod(k.y + 2.0 * k.x + i + 1.0, 5.0) < 0.5 ? 0.0 : mod(k.y * 3.0 + k.x, 4.0) < 0.5 ? 1.0 : 2.0; key(q - vec2(-0.042 + k.x * 0.028, 0.014 - k.y * 0.021), vec2(0.011, 0.007), hue(t), t < 1.5 ? 0.5 : 0.03); }
      float x = at.x < -0.0875 ? -0.13 : at.x < 0.0 ? -0.045 : at.x < 0.0875 ? 0.045 : 0.13; marks(at - vec2(x, -0.052), 0.0115);
    }
    chipped(min(b.x - abs(at.x), b.y - abs(at.y)), w);
  } else { // paint, with what hands and boots did to it
    float edge = of == ${BOXED} ? min(vU.z - abs(at.x), vU.w - abs(at.y)) : vU.z; lean = (g.rg - 0.5) * 0.12; c *= 0.80 + 0.40 * w.b; rough = 0.34 + 0.12 * g.a - 0.08 * w.g + 0.10 * w.r; scraped(w, 0.7); chipped(edge, w);
  }
  n = normalize(n0 - T * lean.x - B * lean.y);
  // The light: straight from the lamps, turned with the relief, and what comes back from all around.
  vec2 h = 0.5 / vec2(textureSize(uStraight, 0)); vec4 m = 0.25 * (texture(uStraight, vM + h) + texture(uStraight, vM - h) + texture(uStraight, vM + vec2(h.x, -h.y)) + texture(uStraight, vM + vec2(-h.x, h.y))); float k = clamp(length(vD.xyz), 0.0, 1.0); vec3 d = vD.xyz / max(k, 1e-4); float was = max(dot(normalize(vN), d), 0.10), now = max(dot(n, d), 0.0);
  float turned = mix(1.0, min(now / was, 2.5), k) * (0.4 + 0.6 * nook), blink = 0.25 * (texture(uBlink, vM + h).r + texture(uBlink, vM - h).r + texture(uBlink, vM + vec2(h.x, -h.y)).r + texture(uBlink, vM + vec2(-h.x, h.y)).r) * turned + vD.w * nook * m.a;
  vec3 E = m.rgb * turned + vL.rgb * nook * m.a + vec3(1.0, 0.45, 0.15) * 0.8 * warm * (0.35 + 1.1 * max(dot(n, vec3(0.0, 0.8, 0.6)), 0.0)) * nook;
  E = E * (1.0 - lit) + power; blink *= 1.0 - lit;
  float fine = (hash(gl_FragCoord.xy) - 0.5) / 255.0; // so that no steps are seen where it is dark
  o0 = vec4(sqrt(sqrt(clamp(E / 2.0, 0.0, 1.0))) + fine, sqrt(clamp(vL.a * nook * min(m.a, 1.0), 0.0, 1.0)) + fine); o1 = vec4(sqrt(clamp(c, 0.0, 1.0)) + fine, sqrt(sqrt(clamp(blink / 2.0, 0.0, 1.0))) + fine); float r4 = rough * rough * rough * rough; o2 = vec4(n * 0.5 + 0.5, 0.5 + (metal - 0.5) * (0.5 + 0.05 * clamp(log2(max(0.72 / r4 - 0.72, 1.0)), 0.0, 10.0))); // dull in the middle, paint below and metal above, so that nothing glitters where they meet
}`;
