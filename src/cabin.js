// The cockpit around you: the window frame, the dashboard with its switches, a stick and a lever. It is at rest with
// you; only the light that falls into it has gone through your motion and through gravity. What the lamps of the
// ship give is worked out once (lamps.js); the rest at each point of the picture.
import { BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, CatmullRomCurve3, CylinderGeometry, DataTexture, Euler, LatheGeometry, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, Quaternion, RepeatWrapping, ShaderMaterial, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3 } from 'three';
import { rel, COLOUR } from './glsl.js';
import { assemble, chart, FRONT, HALF, LIT, MID, POD, SHINE } from './lamps.js';

/* ---------- materials ---------- */
const [PAINT, LEATHER, METAL, RUBBER, LAMP, DRIVE, SHELL] = [0, 1, 2, 3, 4, 5, 6]; // DRIVE: a lamp that shows the thrust; SHELL: large painted panels with gaps and bolts
const N = 256;
/** What a surface is like close by: r, g: how the grain of leather leans; b: brushed metal; a: blotches. It repeats. */
function surfaces() {
  let s = 11; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const C = 26, points = Array.from({ length: C * C }, (_, i) => [((i % C) + 0.15 + 0.7 * rnd()) / C, (Math.floor(i / C) + 0.15 + 0.7 * rnd()) / C]), high = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const [u, v] = [x / N, y / N], [i, j] = [Math.floor(u * C), Math.floor(v * C)]; let [a, b] = [9, 9];
    for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const k = points[((j + q + C) % C) * C + ((i + p + C) % C)]; let dx = Math.abs(k[0] - u), dy = Math.abs(k[1] - v); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); const d = Math.hypot(dx, dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    high[y * N + x] = Math.min(1, ((b - a) * C) / 0.45) ** 0.6; // pebbles, with creases between them
  }
  const lattice = (n) => { const g = Float32Array.from({ length: n * n }, rnd); return (x, y) => { const [u, v] = [(x * n) / N, (y * n) / N], [i, j] = [Math.floor(u), Math.floor(v)], f = (t) => t * t * (3 - 2 * t), [p, q] = [f(u - i), f(v - j)], at = (a, b) => g[((j + b) % n) * n + ((i + a) % n)]; return (at(0, 0) * (1 - p) + at(1, 0) * p) * (1 - q) + (at(0, 1) * (1 - p) + at(1, 1) * p) * q; }; };
  const blot = [4, 9, 21, 64].map(lattice), rows = Array.from({ length: N }, rnd), slow = lattice(8), data = new Uint8Array(4 * N * N), at = (x, y) => high[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) data.set([128 + 90 * (at(x + 1, y) - at(x - 1, y)), 128 + 90 * (at(x, y + 1) - at(x, y - 1)), 255 * (0.65 * rows[y] + 0.35 * slow(x, (y * 7) % N)), 255 * (0.4 * blot[0](x, y) + 0.3 * blot[1](x, y) + 0.2 * blot[2](x, y) + 0.1 * blot[3](x, y))], 4 * (y * N + x));
  const t = new DataTexture(data, N, N); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
/** How long hands have been at it. r: fine scratches; g: where it is polished, and finger marks; b: blotches, from which paint chips at edges. It repeats. */
function worn() {
  const M = 512, data = new Uint8Array(4 * M * M), high = new Float32Array(3 * M * M); let s = 5; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const dot = (k, x, y, v) => { high[3 * ((((y | 0) + 4 * M) % M) * M + (((x | 0) + 4 * M) % M)) + k] += v; };
  for (let i = 0; i < 420; i++) { let [x, y, a] = [rnd() * M, rnd() * M, (rnd() < 0.6 ? 0.25 : 1.57) + (rnd() - 0.5) * (rnd() < 0.5 ? 0.5 : 3)]; const n = 20 + 220 * rnd() ** 3, v = 0.25 + 0.75 * rnd() ** 2, bend = (rnd() - 0.5) * 0.006; for (let k = 0; k < n; k++) { dot(0, x, y, v * Math.min(1, k / 9, (n - k) / 9)); x += Math.cos(a); y += Math.sin(a); a += bend; } }
  for (let i = 0; i < 46; i++) { const [x, y, a] = [rnd() * M, rnd() * M, rnd() * 3.14], [C, S] = [Math.cos(a), Math.sin(a)], [w, h] = i < 30 ? [8, 11] : [16 + 20 * rnd(), 60 + 60 * rnd()], v = i < 30 ? 0.5 + 0.5 * rnd() : 0.35; for (let q = -h; q <= h; q++) for (let p = -w; p <= w; p++) { const d = Math.hypot(p / w, q / h); if (d < 1) dot(1, x + p * C - q * S, y + p * S + q * C, v * (1 - d * d) * (i < 30 ? 0.65 + 0.35 * Math.sin(d * w * 2.4) : 0.8 + 0.2 * Math.sin(p * 0.9))); } }
  let sum = 1; for (const n of [5, 11, 23, 47, 96, 190]) { const g = Float32Array.from({ length: n * n }, rnd), k = n / M, f = (t) => t * t * (3 - 2 * t); for (let y = 0; y < M; y++) { const j = Math.floor(y * k), q = f(y * k - j), a = (j % n) * n, b = ((j + 1) % n) * n; for (let x = 0; x < M; x++) { const i = Math.floor(x * k), p = f(x * k - i), l = i % n, r = (i + 1) % n; high[3 * (y * M + x) + 2] += sum * ((g[a + l] * (1 - p) + g[a + r] * p) * (1 - q) + (g[b + l] * (1 - p) + g[b + r] * p) * q); } } sum *= 0.62; }
  for (let i = 0; i < M * M; i++) { const b = high[3 * i + 2] / 2.48; data[4 * i] = 255 * Math.min(1, high[3 * i]); data[4 * i + 1] = 255 * Math.min(1, high[3 * i + 1]); data[4 * i + 2] = 255 * Math.max(0, Math.min(1, 0.5 + (b - 0.5) * 2.2)); data[4 * i + 3] = 255; }
  const t = new DataTexture(data, M, M); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
/** Shared by everything in the ship. */
export const shine = { ...rel, uSun: { value: new Vector3() }, uSunD: { value: 1 }, uSunOn: { value: 1 }, uPlanet: { value: new Vector3() }, uGlow: { value: new Vector3() }, uThrust: { value: 0 }, uFine: { value: null }, uWorn: { value: null } };
/** Before the first flight. */
export function prepare() { shine.uFine.value ??= surfaces(); shine.uWorn.value ??= worn(); }

const look = () => new ShaderMaterial({
  side: 2, uniforms: { ...shine, uLight: { value: null }, uWay: { value: null }, uMap: { value: null } },
  vertexShader: `${COLOUR.split('float dither')[0]} ${LIT} attribute vec4 aCol, aUv; varying vec3 vN, vP; varying vec4 vC, vU; flat varying vec3 vSun; uniform float uSunD, uSunOn;
void main() { vSun = thermal(5800.0, uSunD) * uSunOn; vN = normal; vP = position; vC = aCol; vU = aUv; lit(); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `${COLOUR}
uniform vec3 uSun, uPlanet, uGlow; uniform float uThrust; uniform sampler2D uFine, uWorn; varying vec3 vN, vP; varying vec4 vC, vU; flat varying vec3 vSun;
${POD}
${SHINE}
float near(vec3 p, vec3 l, vec3 a, vec3 b) { vec3 e = b - a, r = p - a; float el = dot(e, l), ee = dot(e, e), er = dot(e, r), lr = dot(l, r), s = clamp((er - el * lr) / max(ee - el * el, 1e-5), 0.0, 1.0), t = max(s * el - lr, 0.02); return length(r + l * t - e * s); }
/** Whether the frame of the window is between p and the sun. */
float framed(vec3 p, vec3 l) {
  float d = 9.0;
  for (int i = 0; i < 2; i++) { vec3 s = vec3(i == 0 ? 1.0 : -1.0, 1.0, 1.0);
    d = min(d, near(p, l, vec3(1.0, -0.45, -0.73) * s, vec3(0.90, 0.05, -0.86) * s)); d = min(d, near(p, l, vec3(0.90, 0.05, -0.86) * s, vec3(0.60, 0.50, -0.84) * s)); d = min(d, near(p, l, vec3(0.60, 0.50, -0.84) * s, vec3(0.45, 0.80, -0.25) * s)); d = min(d, near(p, l, vec3(0.60, 0.50, -0.84) * s, vec3(0.0, 0.565, -0.92))); }
  return smoothstep(0.026, 0.040, d);
}
void main() {
  int of = int(vC.a + 0.5);
  if (of == ${LAMP} || of == ${DRIVE}) { gl_FragColor = develop(vC.rgb * (of == ${DRIVE} ? 0.6 + 2.2 * uThrust : 1.0) * vE); return; }
  vec3 v = normalize(cameraPosition - vP), n = normalize(vN), c = vC.rgb; if (dot(n, v) < 0.0) n = -n;
  vec3 n0 = n, F = vec3(0.04); float rough = 0.34, nook = 1.0;
  // Along and across the piece, on its surface.
  vec3 p1 = dFdx(vP), p2 = dFdy(vP); vec2 u1 = dFdx(vU.xy), u2 = dFdy(vU.xy); float det = u1.x * u2.y - u1.y * u2.x, sg = det < 0.0 ? -1.0 : 1.0;
  vec3 T = (p1 * u2.y - p2 * u1.y) * sg, B = (p2 * u1.x - p1 * u2.x) * sg; T /= max(length(T), 1e-9); B /= max(length(B), 1e-9);
  if (of == ${LEATHER}) {
    vec4 g = texture(uFine, vU.xy * 11.0), w = texture(uWorn, vU.xy * 1.7); vec2 lean = (g.rg - 0.5) * 1.1 + vec2(0.0, (w.b - 0.5) * 0.12); n = normalize(n - T * lean.x - B * lean.y);
    c *= 0.62 + 0.76 * w.b; rough = 0.47 + 0.12 * g.a - 0.13 * w.g; nook = 1.0 - 0.5 * dot(lean, lean); // darker where it was touched, and glossier
    float z = vU.z, px = max(fwidth(z), 1e-5), s = abs(z);
    if (s < 0.05) { // a seam, and a row of stitches on both sides of it
      n = normalize(n + B * sign(z) * 0.55 * exp(-s / 0.005)); nook *= 1.0 - 0.75 * exp(-s * s / 3e-6) * min(1.0, 0.0025 / px);
      float on = clamp((0.0010 - abs(s - 0.0062)) / px + 0.5, 0.0, 1.0) * min(1.0, 0.0020 / px), d = abs(fract(vU.x / 0.0090) - 0.5) * 0.0090, pu = max(fwidth(vU.x), 1e-5);
      c = mix(c, vec3(0.72, 0.36, 0.10), on * mix(0.62, clamp((0.0029 - d) / pu + 0.5, 0.0, 1.0), clamp(0.006 / pu - 0.5, 0.0, 1.0)));
    }
  } else if (of == ${METAL}) {
    vec4 w = texture(uWorn, vU.xy * 2.6); float g = texture(uFine, vU.xy * vec2(1.3, 7.0)).b - 0.5; n = normalize(n + B * g * 0.20); F = c * (0.80 + 0.35 * w.b); c *= 0.06; rough = 0.30 + 0.16 * g + 0.16 * w.g + 0.12 * w.r;
  } else if (of == ${RUBBER}) { vec4 w = texture(uWorn, vU.xy * 2.0); rough = 0.60 - 0.14 * w.g; c *= 0.7 + 0.6 * w.b; }
  else {
    vec4 g = texture(uFine, vU.xy * 9.0), w = texture(uWorn, vU.xy * 2.3); c *= 0.80 + 0.40 * w.b; rough = 0.33 + 0.10 * g.a + 0.12 * w.g + 0.12 * w.r; vec2 lean = (g.rg - 0.5) * 0.10; // a fine texture, as on cast covers
    float edge = vU.z;
    if (of == ${SHELL}) { // panels, each screwed on: louvers and pressed covers in turn
      float k = floor((vU.x + 0.21) / 0.42); vec2 q = vec2(vU.x - k * 0.42, vU.y - 0.285), h = vec2(0.21, 0.255), o = abs(q); float gap = min(h.x - o.x, h.y - o.y), px = max(fwidth(vU.x) + fwidth(vU.y), 1e-5);
      nook *= 1.0 - 0.9 * clamp((0.0022 - abs(gap)) / px + 0.5, 0.0, 1.0) * min(1.0, 0.0044 / px); lean -= (h.x - o.x < h.y - o.y ? vec2(sign(q.x), 0.0) : vec2(0.0, sign(q.y))) * 0.8 * smoothstep(0.009, 0.002, abs(gap)); edge = abs(gap);
      if (mod(k, 2.0) < 0.5) { // louvers: each leans out over the next, and is dark below
        vec2 e = o - vec2(0.150, 0.190) + 0.020; float in_ = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - 0.020, on = smoothstep(px, -px, in_), f = fract(q.y / 0.0238 + 0.5), fine = clamp(1.3 - px * 90.0, 0.0, 1.0);
        nook *= 1.0 - on * mix(0.45, 0.94 * smoothstep(0.50, 0.66, f) * smoothstep(1.0, 0.94, f), fine); lean.y += on * fine * (f < 0.55 ? 0.55 - 1.3 * smoothstep(0.38, 0.55, f) : 0.0); edge = min(edge, mix(9.0, abs(f - 0.5) * 0.024, on * fine)); nook *= 1.0 - 0.5 * exp(-abs(in_) * 260.0);
      } else { // a cover with two pressed beads, and a strip of tape where it opens
        vec2 b = vec2(o.x - 0.066, q.y); b.y -= clamp(b.y, -0.125, 0.125); float d = length(b), to = smoothstep(0.046, 0.034, d) * smoothstep(0.016, 0.028, d); lean += b / max(d, 1e-4) * vec2(sign(q.x), 1.0) * 0.85 * to; nook *= 1.0 - 0.25 * smoothstep(0.030, 0.012, d);
        vec2 t = abs(q - vec2(0.0, -0.213)) - vec2(0.052, 0.009); float tape = smoothstep(px, -px, max(t.x, t.y)), bar = smoothstep(-px, px, (abs(fract((q.x + q.y) / 0.026) - 0.5) - 0.25) * 0.026); c = mix(c, mix(vec3(0.42, 0.22, 0.02), vec3(0.02), bar) * (0.55 + 0.6 * w.b), tape * smoothstep(0.30, 0.38, w.b + 0.06));
      }
      float bolt = length(o - vec2(0.190, 0.234)) - 0.0062; nook *= 1.0 - 0.6 * smoothstep(0.005, 0.0, abs(bolt)); if (bolt < 0.0) { F = vec3(0.45); c *= 0.25; edge = 9.0; }
    }
    float chip = smoothstep(0.60, 0.68, w.b + 0.33 * exp(-max(edge, 0.0) * 260.0)); c = mix(c, vec3(0.09), chip); F = mix(F, vec3(0.42, 0.40, 0.37), chip); // bare metal, where the paint is gone
    n = normalize(n - T * lean.x - B * lean.y);
  }
  F += (max(vec3(1.0 - rough), F) - F) * pow5(1.0 - max(dot(n, v), 0.0));
  vec4 m = texture(uMap, vM); vec3 L = lamplit(m, c, F, n, n0, v, rough, nook);
  // The strips under the hood and under the padded edge.
  L += (c + F * 0.5) * vec3(1.0, 0.56, 0.22) * 9.0 * vU.w * (0.35 + 1.1 * max(dot(n, vec3(0.0, 0.8, 0.6)), 0.0)) * nook * vE;
  // What comes in through the window.
  float open = vL.a * min(m.a, 1.0), facing = dot(n, uSun), seen_ = 0.0;
  if (facing > 0.0 && uSun.z < 0.05 && vSun.r + vSun.b > 1e-3) {
    seen_ = smoothstep(-0.02, 0.10, dot(n0, uSun)) * (vP.z > -0.42 ? smoothstep(0.0, 0.1, opening(vP, uSun)) : 1.0) * max(smoothstep(-0.30, -0.27, vP.y), smoothstep(-0.34, -0.40, vP.y) * step(0.2, n0.y)); // the hood keeps the sun off the screens
    if (seen_ > 0.0) seen_ *= framed(vP + n0 * 0.004, uSun) * (n0.y > 0.25 || vP.z < -0.6 || !dashed(vP + n0 * 0.02, uSun) ? 1.0 : 0.0);
  }
  L += c * nook * (vSun * (0.66 * max(facing, 0.0) * seen_ + 0.04 * open) + uGlow * (0.5 + 0.5 * dot(n, uPlanet)) * (0.4 + 1.6 * open) + vec3(0.010, 0.012, 0.017) * (0.3 + open));
  // And what it mirrors of it.
  vec3 r = reflect(-v, n); float wide = 0.05 + 0.6 * rough, out_ = r.z < 0.0 ? smoothstep(-wide, wide, vP.z < ${FRONT.toFixed(2)} ? -r.z : opening(vP, r)) * smoothstep(-0.55 - 0.4 * rough, -0.20, r.y) : 0.0, q = max(dot(r, uPlanet), 0.0);
  L += F * nook * out_ * min(1.0, 0.25 + 3.0 * open) * (vec3(0.012, 0.014, 0.020) + uGlow * (1.5 * q * q + mix(6.0, 1.0, rough) * pow(q, mix(26.0, 5.0, rough))));
  if (seen_ > 0.0) L += F * vSun * ggx(max(dot(n, normalize(uSun + v)), 0.0), rough) * facing * seen_ * 0.5;
  gl_FragColor = develop(L);
}`,
});

/* ---------- shapes ---------- */
/** Gives a piece its color, what it is made of, and m along and across it. */
function paint(g, c, of, at = null) {
  const n = g.attributes.position.count, p = g.attributes.position, uv = new Float32Array(4 * n);
  for (let i = 0; i < n; i++) { const [a, b, z = 9, w = 0] = at ? at(i) : [p.getX(i) + 0.3 * p.getZ(i), p.getY(i)]; uv.set([a, b, z, w], 4 * i); }
  g.deleteAttribute('uv'); g.setAttribute('aUv', new BufferAttribute(uv, 4)); g.setAttribute('aCol', new BufferAttribute(Float32Array.from({ length: 4 * n }, (_, i) => [...c, of][i % 4]), 4));
  if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
  return g;
}
function surface(nu, nv, f) {
  const [p, idx] = [[], []];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(...f(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const V = (p) => new Vector3(...p), curve = (points) => new CatmullRomCurve3(points.map(V));
const tube = (points, r, c, of, n = 40) => paint(new TubeGeometry(curve(points), n, r, 8), c, of);
/** A bar drawn along a curve. `profile`: [across, toward the eye, color, material] of its corners; each side is flat, with crisp edges. */
function beam(points, profile, n = 44) {
  const line = curve(points), long = line.getLength(), at = Array.from({ length: n + 1 }, (_, i) => { const p = line.getPointAt(i / n), t = line.getTangentAt(i / n), e = p.clone().negate(); e.addScaledVector(t, -e.dot(t)).normalize(); return [p, new Vector3().crossVectors(t, e), e]; });
  return profile.slice(1).map(([s1, e1, c, of], k) => {
    const [s0, e0] = profile[k], l = Math.hypot(s1 - s0, e1 - e0), m = [-(e1 - e0) / l, (s1 - s0) / l], [p, nn, idx, uv] = [[], [], [], []];
    at.forEach(([o, s, e], i) => { for (const [a, b, w] of [[s0, e0, 0], [(s0 + s1) / 2, (e0 + e1) / 2, l / 2], [s1, e1, l]]) { const q = o.clone().addScaledVector(s, a).addScaledVector(e, b); p.push(q.x, q.y, q.z); const d = new Vector3().addScaledVector(s, m[0]).addScaledVector(e, m[1]); nn.push(d.x, d.y, d.z); uv.push([(long * i) / n, w + 0.1 * k, Math.min(w, l - w)]); } }); // and how near an edge is
    for (let i = 0; i < 3 * n; i++) if (i % 3 < 2) idx.push(i, i + 1, i + 3, i + 1, i + 4, i + 3);
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nn), 3)); g.setIndex(idx);
    return paint(g, c, of, (i) => uv[i]);
  });
}
const [LIGHT, BLACK, DARK, STEEL, BRASS, TAN] = [[0.50, 0.505, 0.50], [0.016, 0.017, 0.019], [0.085, 0.088, 0.096], [0.55, 0.56, 0.58], [0.85, 0.58, 0.30], [0.30, 0.135, 0.060]];
const WARM = [1.6, 0.80, 0.26], TEAL = [0.10, 0.95, 0.86], RED = [1.3, 0.16, 0.06];
const mesh = (parts, material = look()) => { const m = new Mesh(assemble(parts), material); m.frustumCulled = false; return m; };

/** The frame of the window: a pillar on both sides and a bar across, in light paint, with rubber where the glass sits. */
export function frame() {
  const parts = [], W = 0.031, across = (k = 1) => [[-W * k - 0.007, -0.022], [-W * k - 0.007, -0.004, BLACK, RUBBER], [-W * k, -0.004, BLACK, RUBBER], [-W * k, 0.006, LIGHT, PAINT], [-W * k + 0.007, 0.014, LIGHT, PAINT], [-0.0085 * k, 0.014, LIGHT, PAINT], [-0.0070 * k, 0.0085, DARK, RUBBER], [0.0070 * k, 0.0085, DARK, RUBBER], [0.0085 * k, 0.014, LIGHT, PAINT], [W * k - 0.007, 0.014, LIGHT, PAINT], [W * k, 0.006, LIGHT, PAINT], [W * k, -0.004, BLACK, RUBBER], [W * k + 0.007, -0.004, BLACK, RUBBER], [W * k + 0.007, -0.022, BLACK, RUBBER]];
  const bolts = (points, k, n) => { const line = curve(points); for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const u = (i + 0.5) / n, p = line.getPointAt(u), t = line.getTangentAt(u), e = p.clone().negate(); e.addScaledVector(t, -e.dot(t)).normalize(); const side = new Vector3().crossVectors(t, e); put(parts, p.addScaledVector(side, s * 0.0165 * k).addScaledVector(e, 0.014), e, 0.0038); } };
  for (const s of [-1, 1]) { const way = [[1.05, -0.60, -0.66], [0.90, 0.05, -0.86], [0.60, 0.50, -0.84], [0.45, 0.80, -0.25], [0.40, 0.90, 0.5]].map(([x, y, z]) => [s * x, y, z]); parts.push(...beam(way, across(), 56)); bolts(way, 1, 17); }
  const top = [[-0.60, 0.50, -0.84], [-0.32, 0.545, -0.90], [0, 0.565, -0.92], [0.32, 0.545, -0.90], [0.60, 0.50, -0.84]]; parts.push(...beam(top, across(0.78), 32)); bolts(top, 0.78, 9);
  for (const s of [-1, 1]) { // where they meet
    const p = V([s * 0.60, 0.50, -0.84]), e = p.clone().negate().normalize(), q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), e), o = p.addScaledVector(e, 0.006);
    for (const [r, h, c, of, up] of [[0.056, 0.016, LIGHT, PAINT, 0.004], [0.040, 0.003, STEEL, METAL, 0.0135], [0.020, 0.006, DARK, PAINT, 0.016]]) parts.push(paint(new CylinderGeometry(r - 0.004, r, h, 40).applyQuaternion(q).translate(...o.clone().addScaledVector(e, up).toArray()), c, of));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 2 * Math.PI, d = new Vector3(Math.cos(a) * 0.030, 0, Math.sin(a) * 0.030).applyQuaternion(q); put(parts, o.clone().add(d).addScaledVector(e, 0.015), e, 0.0036); }
  }
  return mesh(parts);
}
/** A bolt at p, its head toward e. */
function put(parts, p, e, r) {
  const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), e);
  parts.push(paint(new CylinderGeometry(r * 0.82, r, r * 0.55, 14).applyQuaternion(q).translate(p.x + e.x * r * 0.27, p.y + e.y * r * 0.27, p.z + e.z * r * 0.27), STEEL, METAL), paint(new CylinderGeometry(r * 0.42, r * 0.42, r * 0.1, 6).applyQuaternion(q).translate(p.x + e.x * r * 0.56, p.y + e.y * r * 0.56, p.z + e.z * r * 0.56), BLACK, RUBBER));
}

/** On a screen one sees only the top of the dashboard, at the lower edge of the picture. */
export function ledge() {
  const squared = (a, n) => [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** n, Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** n], [nu, nv] = [72, 56];
  const hood = surface(nu, nv, (s, t) => { const u = s * 2 - 1, [a, b] = squared(t * 2 * Math.PI, 0.45); return [1.30 * u, -0.575 + 0.075 * u * u + 0.085 * b, -0.98 + 0.50 * u * u + 0.16 * a]; });
  const line = (lift, out) => [[-0.92, -0.462, -0.66], [-0.5, -0.468, -0.93], [0, -0.470, -1.02], [0.5, -0.468, -0.93], [0.92, -0.462, -0.66]].map(([x, y, z]) => [x, y - 0.012 + lift, z + 0.04 + out]);
  const parts = [
    paint(chart(hood, nu + 1, 420, 120), DARK, LEATHER, (i) => { const u = (i % (nu + 1)) / nu, v = Math.floor(i / (nu + 1)) / nv, z = hood.attributes.position.getZ(i) - (-0.98 + 0.50 * (2 * u - 1) ** 2); return [2.9 * u, 0.9 * v, v < 0.5 ? z - 0.085 : 9]; }),
    (() => { const g = surface(72, 14, (s, t) => { const u = s * 2 - 1; return [1.30 * u, -0.60 + 0.075 * u * u - 1.1 * t, -0.98 + 0.50 * u * u + 0.10 - 0.05 * t]; }); return paint(chart(g, 73, 420, 160), LIGHT, SHELL, (i) => [2.9 * ((i % 73) / 72) - 1.45, 1.1 * (Math.floor(i / 73) / 14) - 0.06, 9, 0.10 * Math.exp(-3 * (Math.floor(i / 73) / 14))]); })(), // down to the floor: one sees it on a telephone held upright
    tube(line(0, 0), 0.0024, WARM, DRIVE, 60),
  ];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) parts.push(tube([[s * (0.18 + i * 0.09), -0.489, -0.93 + 0.03 * i], [s * (0.22 + i * 0.09), -0.489, -0.92 + 0.03 * i]], 0.0022, i === 1 ? TEAL : WARM, LAMP, 4));
  return mesh(parts);
}

/** The screens of a dashboard, for a headset (xr.js draws them): m from the eyes; rad. */
export const SCREENS = {
  left: { x: -0.542, y: -0.383, z: -0.803, yaw: 0.50, tilt: -0.36, w: 0.46, h: 0.174 },
  mid: { x: 0, y: -0.383, z: -0.945, yaw: 0, tilt: -0.36, w: 0.45, h: 0.174 },
  right: { x: 0.542, y: -0.383, z: -0.803, yaw: -0.50, tilt: -0.36, w: 0.46, h: 0.174 },
};
/** A rounded rectangle, half w by h, as a ring of sides: [smaller by, height] from its outer edge inward; `full`: with a lid. */
function rim(w, h, r, steps, full = false) {
  const [p, idx, M] = [[], [], 48], ring = (by, z) => { const [a, b, q] = [w - by, h - by, Math.max(r - by, 0.0008)]; for (let i = 0; i < M; i++) { const t = ((i + 0.5) / M) * 2 * Math.PI, [C, S] = [Math.cos(t), Math.sin(t)]; p.push(Math.sign(C) * (a - q) + q * C, Math.sign(S) * (b - q) + q * S, z); } };
  for (let k = 0; k + 1 < steps.length; k++) { const o = p.length / 3; ring(...steps[k]); ring(...steps[k + 1]); for (let i = 0; i < M; i++) { const j = (i + 1) % M; idx.push(o + i, o + j, o + M + i, o + j, o + M + j, o + M + i); } }
  if (full) { const o = p.length / 3, [by, z] = steps[steps.length - 1]; ring(by, z); p.push(0, 0, z); for (let i = 0; i < M; i++) idx.push(o + i, o + ((i + 1) % M), o + M); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** What holds the screens: one console from wall to wall, bent round the seat. Its shape is a single profile, drawn along
 *  their line: a hood with a strip of light under its lip, a band of brushed metal with the screens and the switches,
 *  a padded edge for the hands, and a front of painted panels down to the floor. */
export function dashboard() {
  const parts = [], { mid, right } = SCREENS, tilt = mid.tilt, [cy, sy] = [Math.cos(tilt), Math.sin(-tilt)];
  // In plan: straight across the middle, then along the screens at the sides, with round corners.
  const k = Math.tan(right.yaw * -1), corner = right.x - (right.z - mid.z) / k, end = 1.42, far = (x) => right.z + (x - right.x) * k, A = 0.235, B = 0.332;
  const plan = (u) => { // u: m along x, right half
    if (u <= A) return [u, mid.z, 0];
    if (u >= B) return [u, far(u), -right.yaw];
    const t = (u - A) / (B - A), m = (a, b, c) => (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c;
    return [m(A, corner, B), m(mid.z, mid.z, far(B)), Math.atan2(2 * t * (far(B) - mid.z), 2 * (1 - t) * (corner - A) + 2 * t * (B - corner))];
  };
  const US = [0, 0.08, 0.16, A, ...Array.from({ length: 9 }, (_, i) => A + ((B - A) * (i + 1)) / 10), B, 0.45, 0.55, 0.65, 0.75, 0.85, 0.95, 1.05, 1.13, 1.18, 1.23, 1.28, 1.34, end], us = [...US.slice(1).reverse().map((u) => -u), ...US];
  const wall = (y, z) => HALF[0] * Math.max(0, 1 - ((y - MID[1]) / HALF[1]) ** 4 - ((z - MID[2]) / HALF[2]) ** 4) ** 0.25 + 0.004, spot3 = (u, d, h) => { const [x, z, a] = plan(u); return [x - d * Math.sin(a), mid.y + h, z + d * Math.cos(a)]; };
  const at = (u, d, h) => { let q = Math.abs(u), p = spot3(q, d, h); if (q > 0.9 && p[0] > wall(p[1], p[2])) { let lo = 0.7; for (let i = 0; i < 14; i++) { const m = (lo + q) / 2; p = spot3(m, d, h); if (p[0] > wall(p[1], p[2])) q = m; else lo = m; } } return [Math.sign(u) * p[0], p[1], p[2]]; }; // it ends at the wall of the pod
  const face = (t, out = 0) => [-t * sy + out * cy, t * cy + out * sy]; // up the band, and out of it
  // The two strips of light, in the profile, and what they give to a point there that faces m.
  const strips = [[-0.004, 0.0985, 0.0052], [0.098, -0.1865, 0.0068]], warm = (d, h, m) => strips.reduce((t, [a, b, k], i) => { const [x, y] = [a - d, b - h], l = Math.hypot(x, y) + 0.004; return t + (i === 0 ? h < 0.0995 && h > -0.15 : h < -0.175) * (k * Math.max(0.12, (x * m[0] + y * m[1]) / l)) / l; }, 0);
  const sweep = (profile, c, of, { smooth = true, seam = null, fine = 7 } = {}) => {
    const line = smooth ? new CatmullRomCurve3(profile.map(([d, h]) => new Vector3(d, h, 0))).getPoints(profile.length * fine).map((p) => [p.x, p.y]) : profile, n = us.length, far = [0], along = [0];
    for (let i = 1; i < line.length; i++) far.push(far[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    for (let i = 1; i < n; i++) { const [a, b] = [at(us[i - 1], 0, 0), at(us[i], 0, 0)]; along.push(along[i - 1] + Math.hypot(a[0] - b[0], a[2] - b[2])); }
    const g = surface(n - 1, line.length - 1, (s, t) => at(us[Math.round(s * (n - 1))], ...line[Math.round(t * (line.length - 1))])), half = along[n - 1] / 2, sewn = seam === null ? null : far[line.reduce((b, p, i) => (Math.hypot(p[0] - seam[0], p[1] - seam[1]) < Math.hypot(line[b][0] - seam[0], line[b][1] - seam[1]) ? i : b), 0)];
    const lean = line.map((_, i) => { const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    parts.push(paint(chart(g, n, (2 * half) / 0.006, far[line.length - 1] / 0.006, (i) => [along[i % n] / (2 * half), far[Math.floor(i / n)] / far[line.length - 1]]), c, of, (i) => { const [u, v] = [i % n, Math.floor(i / n)]; return [along[u] - half, far[v], sewn === null ? 9 : far[v] - sewn, warm(...line[v], lean[v])]; }));
  };
  const run = (d, h, r, c, of) => parts.push(paint(new TubeGeometry(curve(us.map((u) => at(u, d, h)).filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[2] - a[i - 1][2]) > 1e-3)), 200, r, 8), c, of, (i) => [Math.floor(i / 9) * 0.014, (i % 9) * 0.002, 9, 0]));
  sweep([[-0.30, -0.05], [-0.285, 0.075], [-0.22, 0.126], [-0.10, 0.135], [0.004, 0.129], [0.030, 0.118], [0.031, 0.106], [0.006, 0.0995], face(0.108, -0.006)], DARK, LEATHER, { seam: [-0.035, 0.132] });
  sweep([face(0.108, -0.006), ...Array.from({ length: 7 }, (_, i) => face(0.081 - 0.027 * i, -0.006)), face(-0.108, -0.006)], [0.17, 0.175, 0.19], METAL, { smooth: false });
  sweep([face(-0.108, -0.006), [0.052, -0.104], [0.100, -0.104], [0.146, -0.113], [0.164, -0.136], [0.148, -0.164], [0.100, -0.176]], TAN, LEATHER, { seam: [0.086, -0.103] });
  sweep([[0.100, -0.176], [0.088, -0.192], [0.050, -0.235], [0.02, -0.30], [-0.01, -0.45], [-0.03, -0.80]], LIGHT, SHELL);
  run(...face(0.1055, -0.003), 0.0018, STEEL, METAL); run(...face(-0.1055, -0.003), 0.0022, BRASS, METAL);
  run(-0.004, 0.0985, 0.0017, WARM, LAMP); run(0.098, -0.1865, 0.0020, WARM, LAMP);

  /** On the band at u: `y` m up it. */
  const on = (m) => (g, c, of, dx = 0, dy = 0, dz = 0) => { const q = paint(g.translate(dx, dy, dz), c, of); q.applyMatrix4(m); const p = q.attributes.position, w = q.attributes.aUv; for (let i = 0; i < p.count; i++) { const h = p.getY(i) - mid.y; if (Math.abs(h) < 0.12) w.setW(i, 0.0052 / (0.02 + 0.1 - h) * 0.7); } parts.push(q); };
  const spot = (u, out = -0.006) => { const [, , a] = plan(Math.abs(u)); return new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromEuler(new Euler(tilt, -Math.sign(u) * a, 0, 'YXZ'))).setPosition(...at(u, ...face(0, out))); };
  const screw = (on, x, y, z, r = 0.0032) => { on(new CylinderGeometry(r * 0.85, r, r * 0.5, 16).rotateX(Math.PI / 2), STEEL, METAL, x, y, z + r * 0.25); on(new BoxGeometry(r * 1.3, r * 0.28, r * 0.2).rotateZ(x * 90 + y * 50), BLACK, RUBBER, x, y, z + r * 0.5); };
  const knob = (on, r, y, x = 0) => {
    on(new CylinderGeometry(r * 1.45, r * 1.5, 0.002, 40).rotateX(Math.PI / 2), BLACK, RUBBER, x, y, 0.001);
    const P = 48, side = new LatheGeometry([[r * 1.18, 0], [r * 1.12, 0.004], [r, 0.005], [r * 0.96, 0.0155], [r * 0.88, 0.0175], [0.0001, 0.0175]].map((q) => new Vector2(...q)), P), p = side.attributes.position;
    for (let i = 0; i < p.count; i++) { const [a, b] = [p.getX(i), p.getZ(i)], t = Math.atan2(b, a), f = p.getY(i) > 0.0045 && p.getY(i) < 0.0165 ? 1 + 0.05 * Math.sign(Math.sin(t * 24 + 0.01)) : 1; p.setXYZ(i, a * f, p.getY(i), b * f); } side.computeVertexNormals();
    on(side.rotateX(Math.PI / 2), STEEL, METAL, x, y, 0.001); on(new BoxGeometry(0.0016, r * 0.62, 0.0008), WARM, LAMP, x, y + r * 0.52, 0.0188);
    for (let i = 0; i < 11; i++) { const a = ((i - 5) / 5) * 2.3; on(new BoxGeometry(0.0009, 0.0030, 0.0004).translate(0, r * 1.78, 0).rotateZ(a), i === 5 ? WARM : [0.5, 0.46, 0.40], LAMP, x, y, 0.0006); }
  };
  const toggle = (on, x, y, up) => {
    on(new CylinderGeometry(0.0074, 0.0078, 0.0026, 6).rotateX(Math.PI / 2), STEEL, METAL, x, y, 0.0013); on(new CylinderGeometry(0.0048, 0.0054, 0.005, 20).rotateX(Math.PI / 2), STEEL, METAL, x, y, 0.004);
    on(new LatheGeometry([[0.0015, 0], [0.0017, 0.006], [0.0027, 0.013], [0.0031, 0.017], [0.0026, 0.0195], [0.0001, 0.0205]].map((q) => new Vector2(...q)), 16).rotateX(up ? 1.0 : 2.15), STEEL, METAL, x, y, 0.005);
    on(new SphereGeometry(0.0021, 12, 8), up ? TEAL : RED.map((v) => v * 0.55), LAMP, x - 0.0155, y, 0.0005); on(new TorusGeometry(0.0027, 0.0006, 6, 20), STEEL, METAL, x - 0.0155, y, 0.0005);
    for (const s of [-1, 1]) on(new TorusGeometry(0.0125, 0.0011, 6, 14, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).rotateX(0), STEEL, METAL, x + s * 0.0105, y, 0.001); // guards
  };
  const button = (on, x, y, w, h, c) => { on(rim(w / 2 + 0.0016, h / 2 + 0.0016, 0.003, [[0, 0], [0, 0.0022], [0.0008, 0.003], [0.0014, 0.003], [0.0016, 0]]), BLACK, PAINT, x, y, 0); on(rim(w / 2, h / 2, 0.0024, [[0, 0], [0, 0.0036], [0.0009, 0.0046]], true), [0.10, 0.105, 0.11], PAINT, x, y, 0); on(new BoxGeometry(w * 0.55, 0.0011, 0.0004), c, LAMP, x, y, 0.0048); };
  const plate = (on, x, y, w, h, c = [0.085, 0.088, 0.095]) => { on(rim(w / 2, h / 2, 0.006, [[0, -0.001], [0, 0.0018], [0.0012, 0.0030]], true), c, PAINT, x, y, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) screw(on, x + a * (w / 2 - 0.0065), y + b * (h / 2 - 0.0065), 0.003, 0.0026); };
  const lifted = (on, z) => (g, c, of, x = 0, y = 0, dz = 0) => on(g, c, of, x, y, dz + z);

  // Around each screen a deep frame, screwed on.
  for (const s of Object.values(SCREENS)) {
    const m = new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromEuler(new Euler(s.tilt, s.yaw, 0, 'YXZ'))).setPosition(s.x, s.y, s.z), set = on(m), [w, h] = [s.w / 2 + 0.011, s.h / 2 + 0.012];
    set(rim(w, h, 0.012, [[0, -0.008], [0, 0.0040], [0.0016, 0.0062]]), [0.30, 0.305, 0.315], METAL); set(rim(w - 0.0016, h - 0.0016, 0.0105, [[0, 0.0062], [0.0078, 0.0062], [0.0125, 0.0008]]), [0.045, 0.047, 0.052], PAINT);
    for (const a of [-1, 1]) for (const b of [-1, 1]) screw(set, a * (w - 0.0062), b * (h - 0.0062), 0.0062, 0.0024);
  }
  for (const s of [-1, 1]) {
    // Between the screens: switches with their lamps, and a knob.
    const set = on(spot(s * 0.284)), high = lifted(set, 0.003); plate(set, 0, 0, 0.062, 0.196);
    for (let i = 0; i < 4; i++) toggle(high, 0.006, 0.072 - i * 0.030, (i + (s > 0 ? 1 : 0)) % 3 !== 0);
    knob(high, 0.0105, -0.066);
    // Out at the sides: keys, a grille, and two larger knobs.
    const out = on(spot(s * 0.875)), up = lifted(out, 0.003); plate(out, 0, 0, 0.150, 0.196);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) button(up, -0.049 + j * 0.0327, 0.074 - i * 0.0225, 0.025, 0.015, (i * 4 + j * 3 + (s > 0 ? 1 : 0)) % 5 === 0 ? TEAL : (i + j) % 4 === 1 ? WARM.map((v) => v * 0.8) : [0.42, 0.38, 0.32]);
    for (let i = 0; i < 6; i++) up(new CapsuleGeometry(0.0016, 0.108, 3, 8).rotateZ(Math.PI / 2), BLACK, RUBBER, 0, 0.005 - i * 0.0062, 0.0002);
    for (const x of [-0.036, 0.036]) knob(up, 0.0135, -0.066, x);
  }
  // Overhead, in front of the edge of the roof: a panel of switches one looks up to.
  const roof = new Matrix4().makeRotationX(0.98).setPosition(0, 0.735, -0.47), top = on(roof), low = lifted(top, 0.0165);
  top(rim(0.205, 0.105, 0.022, [[0.010, -0.030], [0, -0.022], [0, 0.008], [0.004, 0.0135]], true), LIGHT, PAINT); plate(lifted(top, 0.0135), 0, 0, 0.380, 0.180);
  for (const x of [-0.13, 0, 0.13]) { for (let i = 0; i < 4; i++) toggle(low, x - 0.039 + i * 0.030, 0.056, (i + Math.round(x * 20)) % 3 !== 0); for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) button(low, x - 0.042 + j * 0.028, 0.014 - i * 0.021, 0.022, 0.014, (i + 2 * j + Math.round(x * 9)) % 5 === 0 ? TEAL : (i * 3 + j) % 4 === 0 ? WARM.map((v) => v * 0.8) : [0.42, 0.38, 0.32]); }
  for (const x of [-0.13, -0.045, 0.045, 0.13]) knob(low, 0.0115, -0.052, x);
  for (const s of [-1, 1]) parts.push(paint(new TubeGeometry(curve([[s * 0.17, 0.765, -0.46], [s * 0.20, 0.845, -0.41], [s * 0.22, 0.90, -0.33]]), 12, 0.011, 10), STEEL, METAL));
  for (const [x, to] of [[-0.150, [-0.46, -0.48, -0.74]], [0.150, [0.33, -0.50, -0.80]]]) { // under it two small lamps, which light the dashboard (lamps.js)
    const o = V([x, 0.645, -0.560]), e = V(to).sub(o).normalize(), q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), e), piece = (g, c, of) => parts.push(paint(g.applyQuaternion(q).translate(o.x, o.y, o.z), c, of));
    piece(new LatheGeometry([[0.0001, -0.046], [0.013, -0.046], [0.0165, -0.040], [0.0175, 0.004], [0.0205, 0.010], [0.0205, 0.016], [0.0175, 0.016], [0.0150, 0.004], [0.0150, 0.001]].map((a) => new Vector2(...a)), 28), DARK, PAINT); piece(new CylinderGeometry(0.0150, 0.0150, 0.001, 24).translate(0, 0.002, 0), x < 0 ? [14, 8.4, 3.9] : [9, 5.4, 2.5], LAMP);
    parts.push(paint(new TubeGeometry(curve([[x, 0.668, -0.575], [x, 0.690, -0.580], [x, 0.706, -0.560]]), 8, 0.006, 8), STEEL, METAL));
  }
  // At the ends of the arms of the seat: a stick to steer, and a lever for the engines.
  const arm = (x) => (g, c, of) => parts.push(paint(g.translate(x, -0.556, -0.005), c, of)), stick = arm(0.30), lever = arm(-0.30);
  stick(new CylinderGeometry(0.030, 0.033, 0.010, 36), DARK, PAINT); stick(new LatheGeometry([[0.027, 0.005], [0.026, 0.010], [0.021, 0.013], [0.0225, 0.017], [0.017, 0.020], [0.018, 0.024], [0.012, 0.028], [0.0125, 0.032], [0.009, 0.036]].map((q) => new Vector2(...q)), 32), BLACK, RUBBER);
  stick(new LatheGeometry([[0.009, 0.034], [0.019, 0.038], [0.0200, 0.044], [0.0155, 0.052], [0.0172, 0.072], [0.0160, 0.090], [0.0176, 0.108], [0.0190, 0.124], [0.0160, 0.136], [0.0001, 0.140]].map((q) => new Vector2(...q)), 32).scale(0.92, 1, 1.15).rotateX(-0.12), DARK, LEATHER);
  stick(new CylinderGeometry(0.0062, 0.0062, 0.006, 20).rotateX(0.5).translate(0.004, 0.139, -0.008), [0.55, 0.05, 0.02], PAINT); stick(new CylinderGeometry(0.0045, 0.0052, 0.007, 16).rotateX(0.5).translate(-0.009, 0.137, -0.008), STEEL, METAL);
  lever(rim(0.031, 0.060, 0.008, [[0, -0.006], [0, 0.007], [0.003, 0.010]], true).rotateX(-Math.PI / 2), DARK, PAINT); lever(new BoxGeometry(0.008, 0.0015, 0.086).translate(0, 0.0102, 0), BLACK, RUBBER);
  lever(new BoxGeometry(0.0055, 0.082, 0.014).translate(0, 0.045, 0).rotateX(-0.42), STEEL, METAL); lever(new CapsuleGeometry(0.0125, 0.048, 8, 24).rotateZ(Math.PI / 2).translate(0, 0.088, 0).rotateX(-0.42), DARK, LEATHER);
  for (let i = 0; i < 7; i++) lever(new BoxGeometry(0.007, 0.0006, 0.0011).translate(0.0165, 0.0104, -0.036 + i * 0.012), i === 6 ? RED : [0.5, 0.46, 0.40], LAMP);
  const m = mesh(parts); m.visible = false;
  return m;
}
