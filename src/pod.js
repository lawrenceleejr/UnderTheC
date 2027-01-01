// The rest of the ship: a small pod around the seat, open in front. Its walls also save work, as in a headset
// no ray is traced that they or the dashboard would hide. Its light is worked out once (lamps.js).
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Mesh, ShaderMaterial, TubeGeometry, Vector3 } from 'three';
import { COLOUR } from './glsl.js';
import { assemble, bake, BOXES, chart, COLORS, FRONT, HALF, LAMP, LIT, METAL, MID, POD, SHINE, SILL, SOFT, WALL } from './lamps.js';
export { POD };

const { PALE, DARK, STEEL, ORANGE } = COLORS;
/** A rounded box with enough points for its shape and for soft light; sharp light is in its charts, of 1.2 cm cells. */
function box({ at, b, r, small }, side = 1) {
  const line = (h) => { const n = Math.max(1, Math.round((h - r) / 0.06)), L = []; for (const q of [1, 0.45]) L.push(-h + r * (1 - q)); for (let i = 0; i <= n; i++) L.push((-1 + (2 * i) / n) * (h - r)); return [...L, ...[0.45, 1].map((q) => h - r * (1 - q))]; };
  const lines = b.map(line), out = [];
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
    const [u, v] = [(k + 1) % 3, (k + 2) % 3], w = lines[u].length, [p, nn, idx, uv, at01] = [[], [], [], [], []];
    for (const y of lines[v]) for (const x of lines[u]) {
      const q = []; q[k] = s * b[k]; q[u] = x; q[v] = y; const inner = q.map((t, i) => Math.max(r - b[i], Math.min(b[i] - r, t))), d = q.map((t, i) => t - inner[i]), l = Math.hypot(...d) || 1, n = d.map((t) => t / l);
      n.forEach((t, i) => { nn.push(i ? t : t * side); p.push(i ? at[i] + inner[i] + t * r : side * (at[0] + inner[0] + t * r)); });
      uv.push(...(u === 1 ? [y, x, b[v], b[u]] : [x, y, b[u], b[v]])); at01.push([(x / b[u] + 1) / 2, (y / b[v] + 1) / 2]); // the second of the two goes up, if any does
    }
    for (let j = 0; j + 1 < lines[v].length; j++) for (let i = 0; i + 1 < w; i++) { const a = j * w + i; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
    const g = shape(p, nn, idx); g.setAttribute('aUv', new BufferAttribute(new Float32Array(uv), 4));
    out.push(small ? g : chart(g, w, b[u] / 0.006, b[v] / 0.006, (i) => at01[i]));
  }
  return out;
}
function shape(p, n, idx) { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); if (n) g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); g.setIndex(idx); if (!n) g.computeVertexNormals(); return g; }
/** Color and matter. aUv: m along and across a piece, and half of its sides, which are 9 where it has no edges to wear. */
function inked(g, c, of) {
  const n = g.attributes.position.count, uv = g.attributes.uv; g.deleteAttribute('uv'); g.setAttribute('aCol', new BufferAttribute(Float32Array.from({ length: 4 * n }, (_, i) => [...c, of][i % 4]), 4));
  if (!g.attributes.aUv) g.setAttribute('aUv', new BufferAttribute(Float32Array.from({ length: 4 * n }, (_, i) => (i % 4 > 1 || !uv ? 9 : i % 4 ? uv.getY(i >> 2) * 0.1 : uv.getX(i >> 2) * 2)), 4));
  return g;
}

function build() {
  const parts = [], [nu, nv] = [112, 64], [p, idx] = [[], []];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const [a, b] = [(i / nu) * 2 * Math.PI, (j / nv) * Math.PI], d = [Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a), Math.cos(b)], l = d.reduce((s, x, k) => s + (x / HALF[k]) ** 4, 0) ** -0.25;
    p.push(...d.map((x, k) => MID[k] + x * l));
  }
  const open = (k) => p[3 * k + 2] < FRONT - 0.06 && p[3 * k + 1] > SILL + 0.06; // the window: no need to draw what is thrown away
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, L = [a, a + 1, a + nu + 1, a + nu + 2]; if (!L.every(open)) idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); }
  const n = []; for (let i = 0; i < p.length; i += 3) { const q = HALF.map((h, k) => -(((p[i + k] - MID[k]) / h) ** 3) / h), l = Math.hypot(...q); n.push(...q.map((x) => x / l)); }
  parts.push(inked(chart(shape(p, n, idx), nu + 1, 720, 400), [0, 0, 0], WALL)); // the first: lamps.js looks up in it what the walls send back
  // Flat arches, padded, and a thicker one round the opening.
  const arch = (z, wide, deep, c, of, from = -Math.PI / 2, to = 1.5 * Math.PI) => {
    const [N, M] = [72, 8], q = [], at = [], m = [], uv = [];
    for (let i = 0; i <= N; i++) for (let k = 0; k <= M; k++) {
      const a = from + ((to - from) * i) / N, t = (k / M) * Math.PI, e = (x) => Math.sign(x) * Math.abs(x) ** 0.45, dz = -Math.cos(t), zz = z + wide * e(dz), up = deep * e(Math.sin(t));
      const w = (1 - ((zz - MID[2]) / HALF[2]) ** 4) ** 0.25, [C, S] = [Math.cos(a), Math.sin(a)], l = (C ** 4 + S ** 4) ** -0.25 * w; q.push(MID[0] + (HALF[0] + 0.012) * C * l - up * C * l, MID[1] + (HALF[1] + 0.012) * S * l - up * S * l, zz);
      const r = [-(C ** 3) / HALF[0], -(S ** 3) / HALF[1]], h = Math.hypot(...r), o = [r[0] / h * Math.sin(t) * 1.6, r[1] / h * Math.sin(t) * 1.6, dz], L = Math.hypot(...o); m.push(...o.map((x) => x / L)); // inwards, and rounded
      uv.push((a - from) * 1.15, zz - z, 9, wide);
    }
    for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) { const a = i * (M + 1) + k; at.push(a, a + M + 1, a + 1, a + 1, a + M + 1, a + M + 2); }
    const g = shape(q, m, at); g.setAttribute('aUv', new BufferAttribute(new Float32Array(uv), 4)); parts.push(inked(chart(g, M + 1, 12, 420), c, of));
  };
  arch(FRONT + 0.035, 0.045, 0.045, DARK, METAL, -0.42, Math.PI + 0.42); for (const z of [0.16, 0.52, 0.88, 1.24]) arch(z, 0.018, 0.030, STEEL, METAL);
  for (const one of BOXES) for (const s of one.two ? [1, -1] : [1]) parts.push(...box(one, s).map((g) => inked(g, one.c, one.of ?? METAL)));
  const tube = (points, r, c, closed = false, n = 48, wide = 0) => { const g = new TubeGeometry(new CatmullRomCurve3(points.map((q) => new Vector3(...q)), closed, 'catmullrom', 0.3), n, r, 10, closed); parts.push(inked(wide ? chart(g, 11, 14, wide) : g, c, METAL)); };
  for (const s of [1, -1]) tube([[1.02, 0.34, 0.16], [0.93, 0.325, 0.20], [0.925, 0.32, 0.70], [0.93, 0.325, 1.20], [1.02, 0.34, 1.24]].map(([x, y, z]) => [s * x, y, z]), 0.011, ORANGE); // rails to hold
  // The hatch: a raised frame, and a bar that locks it.
  const back = (x, y, off) => [x, y, MID[2] + HALF[2] * (1 - ((x - MID[0]) / HALF[0]) ** 4 - ((y - MID[1]) / HALF[1]) ** 4) ** 0.25 - off];
  const ring = Array.from({ length: 72 }, (_, i) => { const a = (i / 72) * 2 * Math.PI, [C, S] = [Math.cos(a), Math.sin(a)], e = (x) => Math.sign(x) * Math.abs(x) ** 0.42; return back(0.43 * e(C), -0.20 + 0.72 * e(S), 0.008); }); tube(ring, 0.026, PALE, true, 220, 340);
  tube([back(-0.17, -0.16, 0.0), back(-0.165, -0.16, 0.05), back(0, -0.16, 0.062), back(0.165, -0.16, 0.05), back(0.17, -0.16, 0.0)], 0.014, ORANGE);
  return assemble(parts);
}

/** The pod, empty until it is first needed, by a headset. `light(renderer, others)` builds it, and lights other things in it too. */
export function pod(uniforms) {
  const own = { ...uniforms, uLight: { value: null }, uWay: { value: null }, uMap: { value: null } }, m = new Mesh(new BufferGeometry(), new ShaderMaterial({
    uniforms: own, side: 2,
    vertexShader: `${COLOUR.split('float dither')[0]} ${LIT} attribute vec4 aCol, aUv; varying vec3 vN, vP; varying vec4 vC, vU; flat varying vec3 vSun; uniform float uSunD, uSunOn; void main() { vSun = thermal(5800.0, uSunD) * uSunOn; vN = normal; vP = position; vC = aCol; vU = aUv; lit(); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `${COLOUR}
uniform vec3 uSun, uPlanet, uGlow; uniform sampler2D uFine, uWorn; varying vec3 vN, vP; varying vec4 vC, vU; flat varying vec3 vSun;
${POD}
${SHINE}
float seam(float d, float w) { float px = max(fwidth(d), 1e-5); return clamp((w - abs(d)) / px + 0.5, 0.0, 1.0) * min(1.0, 2.0 * w / px); }
float slab(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
void main() {
  if (vC.a > 1.5 && vC.a < 2.5) { gl_FragColor = develop(vC.rgb * vE); return; } // a lamp
  bool wall = vC.a > 2.5, soft = vC.a > 0.5 && !wall;
  if (wall && vP.z < ${FRONT.toFixed(3)} && vP.y > ${SILL.toFixed(3)}) discard;
  vec3 n0 = normalize(vN), v = normalize(cameraPosition - vP), c = vC.rgb, glow = vec3(0.0), F = vec3(0.04); float rough = 0.42, nook = 1.0;
  if (!wall && dot(n0, v) < 0.0) n0 = -n0;
  vec3 n = n0, T = vec3(0.0), B = vec3(0.0, 1.0, 0.0); vec2 at = vU.xy, lean = vec2(0.0); // along, and up, on the surface; and how a relief leans there
  if (wall) at = abs(n0.z) > 0.6 ? vP.xy : n0.y > 0.75 ? vP.xz : vec2(vP.z, abs(n0.y) > 0.75 ? vP.x : vP.y);
  B = normalize(B - n0 * n0.y + vec3(0.0, 0.0, abs(n0.y) > 0.95 ? 1.0 : 0.0)); T = cross(B, n0);
  vec4 g = texture(uFine, at * (soft ? 9.0 : 5.0)), worn = texture(uWorn, at * 1.9);
  if (wall) {
    c = vec3(0.36, 0.355, 0.34); rough = 0.60;
    if (n0.y > 0.75) { // the floor: rubber, with ridges, and where feet go it shines
      float f = abs(fract(vP.x * 16.0) - 0.5), px = max(fwidth(vP.x * 16.0), 1e-4), far = clamp(1.2 - px * 1.6, 0.0, 1.0), walked = smoothstep(0.55, 0.0, abs(vP.x)); c = vec3(0.060, 0.061, 0.064) * (0.7 + 0.6 * worn.b); rough = 0.52 - 0.14 * walked * worn.g;
      nook = 1.0 - 0.55 * far * smoothstep(0.30, 0.42, f); n = normalize(n0 + vec3(0.45 * far * sign(fract(vP.x * 16.0) - 0.5) * smoothstep(0.16, 0.30, f) * (1.0 - smoothstep(0.34, 0.42, f)), 0.0, 0.0));
    } else if (abs(n0.z) > 0.6) { // the back, with the hatch
      vec2 h = vP.xy - vec2(0.0, -0.20); float d = slab(h, vec2(0.43, 0.72), 0.17), in_ = slab(h, vec2(0.33, 0.62), 0.11), bead = slab(vec2(abs(h.x) - 0.155, abs(h.y) - 0.33), vec2(0.075, 0.17), 0.06);
      if (d < 0.0) { c = vec3(0.30, 0.31, 0.315); rough = 0.36; }
      nook = (1.0 - 0.55 * exp(-abs(d) * 28.0)) * (1.0 - 0.75 * seam(in_, 0.0025)) * (1.0 - 0.18 * smoothstep(0.02, 0.0, in_) * step(0.0, in_));
      vec2 e = vec2(abs(h.x) - 0.155, abs(h.y) - 0.33), to = max(abs(e) - vec2(0.015, 0.11), 0.0) * sign(e) * sign(h);
      n = normalize(n0 + vec3(normalize(h + 1e-5) * 0.5 * smoothstep(0.018, 0.0, abs(in_ + 0.010)) + (in_ < 0.0 ? normalize(to + 1e-5) * 0.55 * smoothstep(0.014, 0.0, abs(bead)) : vec2(0.0)), 0.0));
      float lamp = slab(h - vec2(0.0, 0.80), vec2(0.060, 0.007), 0.006); glow += vec3(0.05, 0.80, 0.70) * clamp(0.5 - lamp / max(fwidth(lamp), 1e-5), 0.0, 1.0) + vec3(0.003, 0.05, 0.045) * exp(-max(lamp, 0.0) * 30.0);
      float bolt = length(vec2(abs(h.x) - 0.505, mod(h.y + 0.09, 0.18) - 0.09)) - 0.008; if (abs(h.y) < 0.68) { float on = clamp(0.5 - bolt / max(fwidth(bolt), 1e-5), 0.0, 1.0); c = mix(c, vec3(0.05), on); F = mix(F, vec3(0.45), on); nook *= 1.0 - 0.5 * exp(-max(bolt, 0.0) * 160.0); }
      float chip = smoothstep(0.60, 0.72, worn.b + 0.30 * exp(-abs(in_) * 90.0)); c = mix(c, vec3(0.11), chip * 0.8);
    } else { // padding, a cushion between every two arches and every two seams
      vec2 q = vec2(fract((vP.z - 0.16) / 0.36) - 0.5, fract((vP.y - 0.14) / 0.30) - 0.5) * 2.0, e = pow(abs(q), vec2(5.0)) * sign(q);
      float up = max(smoothstep(0.76, 0.80, abs(vP.y)), smoothstep(0.25, 0.50, abs(n0.z))); // not at the ceiling, nor round the corner at the back
      n = normalize(n0 - vec3(0.0, e.y, e.x) * 0.62 * (1.0 - up));
      vec2 w = pow(abs(q), vec2(22.0)); nook = 1.0 - 0.72 * (1.0 - up) * max(w.y, w.x * 0.6); lean = (g.rg - 0.5) * 0.5 * (1.0 - up);
      c = mix(c * (0.85 + 0.3 * worn.b), vec3(0.34, 0.345, 0.35), up); c *= 1.0 - 0.45 * smoothstep(-0.758, -0.762, vP.y);
    }
  } else if (soft) { // cloth over foam, sewn in ribs, with a welt along its edges
    float edge = min(vU.z - abs(at.x), vU.w - abs(at.y)), rib = fract(at.y / 0.075 + 0.5) * 2.0 - 1.0, in_ = smoothstep(0.045, 0.060, edge); lean = (g.rg - 0.5) * 0.9 + vec2(0.0, pow(abs(rib), 3.0) * sign(rib) * 0.5 * in_);
    float gap = 1.0 - abs(rib), welt = abs(edge - 0.045); nook = (1.0 - 0.60 * in_ * exp(-gap * 16.0)) * (1.0 - 0.55 * exp(-welt * welt * 3e5)); c *= 0.75 + 0.5 * worn.b; c = mix(c, c * 1.5 + 0.02, smoothstep(0.016, 0.0, edge) * worn.b); rough = 0.56 - 0.10 * worn.g;
  } else { // paint, with what hands and boots did to it
    float edge = min(vU.z - abs(at.x), vU.w - abs(at.y)), chip = smoothstep(0.60, 0.68, worn.b + 0.34 * exp(-max(edge, 0.0) * 150.0)); lean = (g.rg - 0.5) * 0.12;
    c = mix(c * (0.86 + 0.28 * g.a), vec3(0.10), chip); F = mix(F, vec3(0.38, 0.37, 0.35), chip); rough = 0.34 + 0.16 * g.a - 0.10 * worn.g + 0.10 * worn.r;
  }
  n = normalize(n - T * lean.x - B * lean.y);
  vec4 m = texture(uMap, vM); float way = 1.0 - max(dot(n, v), 0.0); F += (max(vec3(1.0 - rough), F) - F) * pow5(way) * 0.8;
  vec3 L = lamplit(m, c, F, n, n0, v, rough, nook);
  // What falls in through the front: the sun as a patch, the light of what is near, and the stars.
  float open = vL.a * nook * min(m.a, 1.0);
  if (open > 0.0) {
    float facing = dot(n, uSun), patch_ = vSun.r + vSun.b > 1e-3 && uSun.z < 0.0 && facing > 0.0 ? smoothstep(0.0, 0.06, opening(vP, uSun)) * (dashed(vP, uSun) ? 0.0 : 1.0) : 0.0;
    L += c * vSun * (0.62 * facing * patch_ * min(1.0, 4.0 * vL.a) + 0.09 * open * max(-uSun.z, 0.0)) + c * uGlow * 2.4 * open * (0.4 + 0.6 * max(-uPlanet.z, 0.0)) + c * vec3(0.012, 0.015, 0.022) * open;
    L += F * (uGlow * 1.2 + vec3(0.010, 0.013, 0.020)) * smoothstep(0.1, 0.9, -reflect(-v, n).z) * smoothstep(0.0, 0.1, open);
  }
  gl_FragColor = develop(L + glow * vE);
}`,
  }));
  m.frustumCulled = false; m.visible = false;
  m.light = (renderer, others = []) => { if (!own.uLight.value) m.geometry = build(); m.glow(renderer, m, ...others); };
  m.glow = (renderer, ...all) => bake(renderer, all.filter((o) => !o.material.uniforms.uLight.value), own.uLight.value || all.includes(m) ? m : null);
  return m;
}
