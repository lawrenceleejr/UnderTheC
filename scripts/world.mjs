// The piazza, built from formulas. Every part is subdivided to edges of about half a
// metre or less: a Lorentz transform bends straight lines, and light is kept at the corners.
import { BARN } from '../src/barn.js';

let seed = 20;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const span = (a, b) => a + (b - a) * rnd();
const pick = (l) => l[Math.floor(rnd() * l.length)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const { sin, cos, PI, hypot, abs, max, min, sqrt, atan2 } = Math;
const unit = (v) => { const l = hypot(...v) || 1; return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const hash = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, y = 0, z = 0) { // value noise, −1..1
  const [i, j, k] = [x, y, z].map(Math.floor);
  const [u, v, w] = [x - i, y - j, z - k].map((t) => t * t * (3 - 2 * t));
  const c = (a, b, d) => hash(i + a, j + b, k + d);
  return 2 * lerp(lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v), lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v), w) - 1;
}
const fbm = (x, y, z, n = 4) => { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * noise(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; } return s; };

export const MAT = { field: 0, stone: 1, rock: 2, leaf: 3, bronze: 4, cloth: 5, lamp: 6, fruit: 7, wood: 8 };
export const TRACK = 6; // z of the tram line, which runs along x
const TRAV = [0.60, 0.52, 0.41];
const BRONZE = [0.58, 0.35, 0.14];

/* ---------- the mesh ---------- */
const tally = {};
const P = [], N = [], C = [], M = [], I = [];
/** Add a part. `place` moves points; `normals` are worked out from the faces if not given. */
function part(pos, idx, { mat, color, ir = 0.8, place, open = false, erode = 0, normals }) {
  const from = P.length / 3;
  if (process.env.COUNT) { const w = new Error().stack.split('\n').slice(2, 5).map((l) => l.match(/world\.mjs:(\d+)/)?.[1]).join('<'); tally[w] = (tally[w] ?? 0) + idx.length / 3; }
  pos = pos.map((p) => (place ? place(p) : p));
  if (erode) pos = pos.map((p, i) => {
    const e = erode * (fbm(p[0] * 1.7, p[1] * 1.7, p[2] * 1.7) + 0.35 * noise(p[0] * 7, p[1] * 7, p[2] * 7));
    return p.map((v, k) => v + e * noise(p[0] * 0.9 + 31 * k, p[1] * 0.9, p[2] * 0.9 + 17 * k) * 1.4);
  });
  // Outwards is where the volume says so, or up for open sheets.
  let vol = 0, tall = 0;
  const mid = pos.reduce((s, p) => s.map((v, k) => v + p[k] / pos.length), [0, 0, 0]);
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [pos[idx[i]], pos[idx[i + 1]], pos[idx[i + 2]]].map((p) => p.map((v, k) => v - mid[k]));
    const n = cross(b.map((v, k) => v - a[k]), c.map((v, k) => v - a[k]));
    vol += n[0] * a[0] + n[1] * a[1] + n[2] * a[2];
    tall += n[1];
  }
  if ((open ? tall : vol) < 0) { idx = [...idx]; for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; }
  const nor = pos.map(() => [0, 0, 0]);
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [pos[idx[i]], pos[idx[i + 1]], pos[idx[i + 2]]];
    const n = cross(b.map((v, k) => v - a[k]), c.map((v, k) => v - a[k]));
    for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) nor[idx[i + j]][k] += n[k];
  }
  pos.forEach((p, i) => {
    P.push(...p); N.push(...unit(nor[i])); M.push(mat);
    const c = typeof color === 'function' ? color(p, unit(nor[i])) : color;
    C.push(...c.map((v) => clamp(v)), ir);
  });
  for (const i of idx) I.push(i + from);
}
/** A sheet of nu × nv faces over f(u, v), closed in u if asked. */
function sheet(nu, nv, f, closed = false) {
  const pos = [], idx = [], w = closed ? nu : nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i < w; i++) pos.push(f(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const [a, b, c, d] = [j * w + i, j * w + ((i + 1) % w), (j + 1) * w + i, (j + 1) * w + ((i + 1) % w)];
    if (closed || i + 1 <= nu) idx.push(a, b, c, b, d, c);
  }
  return [pos, idx];
}
const turn = (a, s = 1, at = [0, 0, 0]) => (p) => [at[0] + s * (p[0] * cos(a) + p[2] * sin(a)), at[1] + s * p[1], at[2] + s * (-p[0] * sin(a) + p[2] * cos(a))];
const tilt = (ax, az) => (p) => { const y = p[1] * cos(ax) - p[2] * sin(ax), z = p[1] * sin(ax) + p[2] * cos(ax); return [p[0] * cos(az) - y * sin(az), p[0] * sin(az) + y * cos(az), z]; };
const then = (...fs) => (p) => fs.reduce((q, f) => (f ? f(q) : q), p);

/** A block with rounded edges, `cell` m between points. Edges have to round, or they never shine. */
function block(w, h, d, o, { bevel = 0.04, cell = 0.6, bottom = true } = {}) {
  const half = [w / 2, h / 2, d / 2];
  const lines = half.map((s) => {
    const n = max(1, Math.ceil((2 * (s - bevel)) / cell));
    return [-s, ...Array.from({ length: n + 1 }, (_, i) => -s + bevel + (2 * (s - bevel) * i) / n), s];
  });
  const pos = [], idx = [], seen = new Map();
  const point = (q) => {
    const key = q.map((v) => v.toFixed(4)).join();
    if (!seen.has(key)) {
      const inner = q.map((v, k) => clamp(v, -half[k] + bevel, half[k] - bevel));
      const n = unit(q.map((v, k) => v - inner[k]));
      seen.set(key, pos.length);
      pos.push(inner.map((v, k) => v + n[k] * bevel).map((v, k) => (k === 1 ? v + half[1] : v)));
    }
    return seen.get(key);
  };
  for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
    if (ax === 1 && s < 0 && !bottom) continue;
    const [u, v] = [(ax + 1) % 3, (ax + 2) % 3];
    for (let i = 0; i + 1 < lines[u].length; i++) for (let j = 0; j + 1 < lines[v].length; j++) {
      const q = (a, b) => { const r = [0, 0, 0]; r[ax] = s * half[ax]; r[u] = lines[u][a]; r[v] = lines[v][b]; return point(r); };
      const [a, b, c, e] = [q(i, j), q(i + 1, j), q(i, j + 1), q(i + 1, j + 1)];
      if (s > 0) idx.push(a, b, c, b, e, c); else idx.push(a, c, b, b, c, e);
    }
  }
  part(pos, idx, o);
}
/** Turned on a lathe: profile [[r, y], …] from the bottom up, `flutes` cut into it. */
function lathe(profile, n, o, flutes = null) {
  const m = profile.length - 1;
  part(...sheet(n, m, (u, v) => {
    const [r, y] = profile[Math.round(v * m)];
    const a = u * 2 * PI;
    const k = flutes && y > flutes.from && y < flutes.to ? 1 - 0.055 * abs(sin(a * flutes.n / 2)) ** 0.7 : 1;
    return [r * k * cos(a), y, r * k * sin(a)];
  }, true), o);
}
/** A tube along points with radii. */
function tube(pts, rad, n, o) {
  const m = pts.length - 1;
  const frames = pts.map((p, i) => {
    const t = unit(pts[min(m, i + 1)].map((v, k) => v - pts[max(0, i - 1)][k]));
    const a = unit(cross(t, abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    return [a, cross(t, a)];
  });
  part(...sheet(n, m, (u, v) => {
    const i = Math.round(v * m), [a, b] = frames[i], c = cos(u * 2 * PI) * rad[i], s = sin(u * 2 * PI) * rad[i];
    return pts[i].map((x, k) => x + a[k] * c + b[k] * s);
  }, true), o);
}
const shaded = (c, amount = 0.12, f = 0.8) => { const t = 1 + amount * (2 * rnd() - 1); return (p) => c.map((v) => v * t * (1 + 0.10 * noise(p[0] * f, p[1] * f, p[2] * f))); };

/* ---------- the ground ---------- */
export const PLAZA = [0, -42], PLAZA_R = 15, AVENUE = { x: 5, from: 34, to: -28 };
const paved = (x, z) => min(max(abs(x) - AVENUE.x, z - AVENUE.from, AVENUE.to - z), hypot(x - PLAZA[0], z - PLAZA[1]) - PLAZA_R); // distance to the paving
const arcadeAt = (x, z) => abs(hypot(x - PLAZA[0], z - PLAZA[1]) - 20.4) - 2.6;
const lane = (x, z) => step(BARN.z - 24, BARN.z - 9, z) * (1 - step(BARN.z + 30, BARN.z + 50, z)) * (1 - step(62, 88, abs(x))); // level ground for the ladder
export function ground(x, z) {
  const l = lane(x, z);
  return l > 0 ? wild(x, z) * (1 - l) + (BARN.y - 0.04) * l : wild(x, z);
}
function wild(x, z) {
  const d = paved(x, z);
  const line = abs(x) > 82 ? 99 : abs(z - TRACK) + 60 * step(76, 82, abs(x)); // the valley of the tram ends behind its sheds
  const far = step(2, 26, min(d, arcadeAt(x, z) + 6)) * step(2.2, 9, line);
  const r = hypot(x, z + 10);
  const hills = 1.5 * fbm(x * 0.035, 3, z * 0.035) + 0.3 * fbm(x * 0.11, 9, z * 0.13);
  return 0.10 + 0.10 * fbm(x * 0.28, 5, z * 0.28) * step(1.2, 3, abs(z - TRACK)) + far * (hills + 0.4)
    + 2.6 * (fbm(x * 0.017, 21, z * 0.017) + 0.3) * step(50, 95, r) * step(5, 40, line) // open country
    + 10 * Math.exp(-(((abs(x) - 93) / 15) ** 2) - ((z - TRACK) / 19) ** 2) * step(73, 83, abs(x)) // a hill behind each shed
    + 17 * step(155, 240, r); // and hills all round
}
{
  const [nx, nz] = [200, 210];
  const s = (t) => { const u = 2 * t - 1; return u * (36 + 206 * u * u); };
  part(...sheet(nx, nz, (u, v) => { const x = s(u), z = s(v) - 12; return [x, ground(x, z), z]; }), { mat: MAT.field, color: [0.30, 0.27, 0.09], ir: 0.9, open: true });
}
// The avenue: slabs, each a little out of level.
for (let i = 0; i < 5; i++) for (let j = 0; j < 31; j++) {
  if (hash(i, j, 3) < 0.045) continue; // some are gone
  const [x, z] = [(i - 2) * 2, AVENUE.from - 1 - j * 2];
  const [a, b] = [span(-0.012, 0.012), span(-0.012, 0.012)];
  block(1.96, 0.3, 1.96, { mat: MAT.stone, color: shaded(TRAV, 0.16), ir: 0.75, erode: 0.018, place: then(tilt(a, b), turn(span(-0.006, 0.006), 1, [x, -0.05 + span(-0.02, 0.02), z])) }, { bevel: 0.035, cell: 0.95, bottom: false });
}
// The plaza: rings of slabs around a disc.
const around = (R, a0) => (p) => { const a = a0 + p[0] / R; const r = R + p[2]; return [PLAZA[0] + r * sin(a), p[1], PLAZA[1] + r * cos(a)]; };
for (let k = 0; k < 7; k++) {
  const R = 2 + k * 2, n = Math.round((2 * PI * R) / 2.1);
  for (let j = 0; j < n; j++) {
    if (hash(k, j, 8) < 0.03) continue;
    const w = (2 * PI * R) / n;
    block(w - 0.05, 0.34, 1.95, { mat: MAT.stone, color: shaded(k % 3 === 1 ? [0.44, 0.33, 0.27] : TRAV, 0.14), ir: 0.75, erode: 0.016, place: then(tilt(span(-0.01, 0.01), span(-0.01, 0.01)), (p) => [p[0], p[1] + span(-0.001, 0.001), p[2]], around(R, ((j + (k % 2) / 2) * 2 * PI) / n)) }, { bevel: 0.035, cell: 0.9, bottom: false });
  }
}

/* ---------- columns ---------- */
const COL_H = 5.6;
function column(x, z, h, o = {}) {
  const stone = shaded(TRAV, 0.10);
  const base = o.base ?? 0.18;
  const place = then(o.lean, turn(rnd() * 6, 1, [x, base, z]));
  block(1.35, 0.26, 1.35, { mat: MAT.stone, color: stone, ir: 0.75, erode: 0.02, place: turn(0, 1, [x, base - 0.04, z]) }, { bevel: 0.05, cell: 0.7, bottom: false });
  const whole = h >= COL_H;
  const top = whole ? COL_H - 0.6 : h;
  const p = [[0.60, 0.18], [0.63, 0.26], [0.60, 0.34], [0.51, 0.38], [0.49, 0.46]];
  const n = max(2, Math.ceil(top / 0.62));
  for (let i = 1; i <= n; i++) { const y = lerp(0.46, top, i / n); p.push([0.48 - 0.085 * (y / COL_H) ** 1.6, y]); }
  if (whole) p.push([0.45, top + 0.03], [0.45, top + 0.08], [0.56, top + 0.22], [0.64, top + 0.28], [0.0, top + 0.28]);
  else p.push([0.30, top + 0.02 + rnd() * 0.2], [0, top - 0.06]);
  lathe(p, 48, { mat: MAT.stone, color: stone, ir: 0.75, erode: whole ? 0.022 : 0.05, place }, { n: 16, from: 0.5, to: top - 0.05 });
  if (whole) block(1.36, 0.24, 1.36, { mat: MAT.stone, color: stone, ir: 0.75, erode: 0.02, place: turn(0, 1, [x, base + top + 0.26, z]) }, { bevel: 0.04, cell: 0.7 });
}
const ROW = Array.from({ length: 16 }, (_, i) => 32 - i * 4);
const broken = { '-1,3': 2.1, '-1,7': 3.4, '1,1': 1.2, '1,5': 2.8, '1,6': 0.9, '1,10': 3.9, '-1,12': 1.6 };
for (const s of [-1, 1]) ROW.forEach((z, i) => {
  const h = broken[`${s},${i}`];
  column(s * 6.3, z, h ?? COL_H);
});
for (const s of [-1, 1]) for (let i = 0; i + 1 < ROW.length; i++) {
  if (broken[`${s},${i}`] || broken[`${s},${i + 1}`] || (s > 0 && i === 13)) continue;
  const z = ROW[i] - 2, y = 0.18 + COL_H - 0.12;
  block(1.0, 0.62, 3.97, { mat: MAT.stone, color: shaded(TRAV, 0.12), ir: 0.75, erode: 0.03, place: turn(0, 1, [s * 6.3, y, z]) }, { cell: 0.65 });
  block(1.3, 0.24, 3.99, { mat: MAT.stone, color: shaded(TRAV, 0.12), ir: 0.75, erode: 0.03, place: turn(0, 1, [s * 6.3, y + 0.62, z]) }, { cell: 0.65 });
}
// Drums and beams where they fell.
const drum = (x, z, a, l) => {
  const p = [[0, 0], [0.44, 0]];
  for (let i = 1; i <= 3; i++) p.push([0.45, (l * i) / 3]);
  p.push([0, l]);
  lathe(p, 32, { mat: MAT.stone, color: shaded(TRAV, 0.14), ir: 0.75, erode: 0.03, place: then(tilt(PI / 2 + span(-0.1, 0.1), 0), turn(a, 1, [x, ground(x, z) + 0.32, z])) }, { n: 16, from: -1, to: 9 });
};
for (const [x, z, a, l] of [[-8.6, 21, 0.6, 1.4], [-9.8, 18.4, 1.9, 1.1], [8.8, 27, 2.6, 1.5], [9.9, 11.4, 0.3, 1.3], [9.4, 0.6, 1.2, 1.6], [11.2, 1.8, 2.2, 0.9], [-8.9, -15, 1.4, 1.4], [3.4, 15.5, 1.1, 1.2]]) drum(x, z, a, l);
block(1.0, 0.62, 3.6, { mat: MAT.stone, color: shaded(TRAV), ir: 0.75, erode: 0.04, place: then(tilt(0.13, 0.22), turn(0.5, 1, [9.2, 0.2, 17.5])) }, { cell: 0.6 });
block(1.0, 0.62, 2.6, { mat: MAT.stone, color: shaded(TRAV), ir: 0.75, erode: 0.04, place: then(tilt(-0.2, -0.1), turn(-0.7, 1, [-10.2, 0.15, 10.6])) }, { cell: 0.6 });
// Rails for the tram.
for (const e of [-0.72, 0.72]) part(...sheet(170, 3, (u, v) => { const x = (u - 0.5) * 170, [dz, y] = [[-0.05, 0.16], [-0.035, 0.275], [0.035, 0.275], [0.05, 0.16]][Math.round(v * 3)]; return [x, y, TRACK + e + dz]; }), { mat: MAT.bronze, color: [0.42, 0.40, 0.38], ir: 0.6, open: true });
// The tram goes into a shed at either end, out of sight.
for (const s of [-1, 1]) {
  const at = (x) => (p) => [s * (x + p[0]), p[1], TRACK + p[2]];
  const o = { mat: MAT.stone, color: shaded([0.56, 0.44, 0.32], 0.08), ir: 0.75, erode: 0.03 };
  for (const e of [-1, 1]) block(16, 5.2, 0.8, { ...o, place: then((p) => [p[0], p[1], p[2] + e * 2.6], at(68)) }, { cell: 1 });
  block(16.6, 0.5, 6.8, { ...o, place: then((p) => [p[0], p[1] + 5.2, p[2]], at(68)) }, { cell: 1 });
  block(0.7, 5.2, 5, { ...o, place: at(76) }, { cell: 1 });
  block(0.9, 1.1, 4.6, { ...o, place: then((p) => [p[0], p[1] + 4.15, p[2]], at(60.4)) }, { cell: 0.8 });
}
// Banners between the columns: strong colours, to see what a shift does to them.
export const DYES = [[0.62, 0.02, 0.03], [0.02, 0.07, 0.48], [0.85, 0.42, 0.02], [0.01, 0.24, 0.10], [0.34, 0.03, 0.30]];
[[-1, 0], [1, 2], [-1, 1], [1, 3], [-1, 5], [1, 8], [-1, 9], [1, 11], [-1, 10], [-1, 14], [1, 14], [1, 7]].forEach(([s, i], n) => {
  const z = ROW[i] - 2, k = rnd() * 6;
  block(1.25, 2.9, 0.03, { mat: MAT.cloth, color: DYES[n % 5], ir: 0.8, place: then((p) => [p[0] * (1 - 0.03 * sin(p[1] * 2 + k)), p[1], p[2] + (2.9 - p[1]) * (0.045 * sin(p[0] * 4.6 + k) + 0.03 * sin(p[1] * 2.3 + k))], turn(PI / 2, 1, [s * 6.3, 2.72, z])) }, { bevel: 0.012, cell: 0.24 });
});

/* ---------- arcades ---------- */
/** One bay of an arcade: a wall of width b and height h with an arched opening a wide. */
function bay(b, h, a, spring, d, place, stone) {
  const r = a / 2;
  const path = [];
  const nj = Math.ceil(spring / 0.75);
  for (let i = 0; i < nj; i++) { const y = (spring * i) / nj; path.push([[-r, y], [-b / 2, y]]); }
  const corner = atan2(h - spring, b / 2);
  const angles = [...new Set([...Array.from({ length: 13 }, (_, i) => PI - (PI * i) / 12), PI - corner, corner])].sort((x, y) => y - x);
  for (const t of angles) {
    const [c, s] = [cos(t), sin(t)];
    const k = min(b / 2 / max(abs(c), 1e-6), (h - spring) / max(s, 1e-6));
    path.push([[r * c, spring + r * s], [k * c, spring + k * s]]);
  }
  for (let i = nj - 1; i >= 0; i--) { const y = (spring * i) / nj; path.push([[r, y], [b / 2, y]]); }
  const n = path.length - 1;
  const o = { mat: MAT.stone, color: stone, ir: 0.75, place, erode: 0.03 };
  const face = (z, [r0, r1], nv) => {
    const [p, i] = sheet(n, nv, (u, v) => { const [q, w] = path[Math.round(u * n)]; const t = lerp(r0, r1, v); return [lerp(q[0], w[0], t), lerp(q[1], w[1], t), z]; });
    return [p, i];
  };
  // A sheet has no volume, so say which way it faces by comparing with where it should.
  const facing = ([p, i], dir) => { const [a1, b1, c1] = [p[i[0]], p[i[1]], p[i[2]]].map((q) => q); const nn = cross(b1.map((v, k) => v - a1[k]), c1.map((v, k) => v - a1[k])); if (nn.reduce((s, v, k) => s + v * dir(a1)[k], 0) < 0) for (let j = 0; j < i.length; j += 3) [i[j + 1], i[j + 2]] = [i[j + 2], i[j + 1]]; return [p, i]; };
  raw(facing(face(d / 2, [0, 1], 2), () => [0, 0, 1]), o);
  raw(facing(face(-d / 2, [0, 1], 2), () => [0, 0, -1]), o);
  raw(facing(sheet(n, 2, (u, v) => { const [q] = path[Math.round(u * n)]; return [q[0], q[1], lerp(-d / 2, d / 2, v)]; }), (q) => [-q[0], q[1] > spring ? spring - q[1] : 0, 0]), o);
  // A moulding around the arch, to catch the light.
  const lip = (f, g, dir) => raw(facing(sheet(n, 1, (u, v) => {
    const [q, w] = path[Math.round(u * n)];
    const l = hypot(w[0] - q[0], w[1] - q[1]) || 1; const e = 0.24 / l;
    const t = v < 0.5 ? f : g;
    return [lerp(q[0], w[0], e * t[0]), lerp(q[1], w[1], e * t[0]), d / 2 + t[1]];
  }), dir), { ...o, erode: 0.03 });
  lip([0, 0.09], [1, 0.09], () => [0, 0, 1]);
  lip([1, 0.09], [1, 0], (q) => [Math.sign(q[0]) || 1, 0, 0]);
  lip([0, 0], [0, 0.09], (q) => [-Math.sign(q[0]) || 1, 0, 0]);
}
/** A part whose faces are the right way round already. */
function raw([pos, idx], o) {
  const at = I.length;
  part(pos, idx, o);
  // `part` may have turned it: undo that by comparing the first face.
  if (I[at + 1] - (P.length / 3 - pos.length) !== idx[1]) {
    for (let i = at; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]];
    for (let i = (P.length / 3 - pos.length) * 3; i < N.length; i++) N[i] = -N[i];
  }
}
export const LAMPS = [];
const RA = 19, BAYS = 19, BW = (RA * 1.36 * PI) / BAYS; // an arc of 245° behind the plaza
for (let i = 0; i < BAYS; i++) {
  if (i === 9) continue; // the tower stands here
  const mid = PI + ((i - (BAYS - 1) / 2) * BW) / RA;
  const bend = (y0) => (p) => { const a = mid - p[0] / RA, r = RA - p[2]; return [PLAZA[0] + r * sin(a), p[1] + y0, PLAZA[1] + r * cos(a)]; };
  const stone = shaded(TRAV, 0.09);
  bay(BW, 5.4, 2.3, 2.9, 1.1, bend(0.05), stone);
  block(BW + 0.01, 0.34, 1.5, { mat: MAT.stone, color: stone, ir: 0.75, erode: 0.03, place: bend(5.42) }, { cell: 0.7 });
  // The wall behind makes a dark walk of it.
  block(BW + 0.02, 5.4, 0.5, { mat: MAT.stone, color: shaded([0.50, 0.41, 0.32], 0.08), ir: 0.75, erode: 0.03, place: then((p) => [p[0] * 1.17, p[1], p[2] - 3.4], bend(0.0)) }, { cell: 0.9 });
  LAMPS.push(bend(0.05)([0, 3.75, -1.75]));
  if (i > 3 && i < 17) block(BW + 0.02, 0.3, 4.1, { mat: MAT.stone, color: stone, ir: 0.75, erode: 0.02, place: then((p) => [p[0] * (1 - p[2] * 0.045), p[1], p[2] - 1.65], bend(5.36)) }, { cell: 0.85 });
  if ([5, 6, 7, 8, 10, 11, 14].includes(i)) {
    bay(BW, 4.0, 1.9, 2.0, 0.95, bend(5.75), stone);
    block(BW + 0.01, 0.3, 1.35, { mat: MAT.stone, color: stone, ir: 0.75, erode: 0.03, place: bend(9.74) }, { cell: 0.7 });
  }
}

/* ---------- the clock tower ---------- */
export const TOWER = [0, PLAZA[1] - 20.5];
{
  const at = (y, a = 0) => turn(a, 1, [TOWER[0], y, TOWER[1]]);
  const stone = shaded([0.63, 0.54, 0.42], 0.03);
  const o = { mat: MAT.stone, color: stone, ir: 0.75, erode: 0.02 };
  for (let k = 0; k < 4; k++) bay(5.2, 6.2, 2.7, 3.2, 1.0, then((p) => [p[0], p[1], p[2] + 2.1], at(0.05, (k * PI) / 2)), stone);
  for (const [w, h, y, c] of [[5.9, 0.4, 6.2, 0.7], [4.7, 5.0, 6.6, 0.6], [5.3, 0.3, 11.5, 0.7], [4.9, 4.2, 11.8, 0.45], [5.7, 0.4, 16.0, 0.6]]) block(w, h, w, { ...o, place: at(y) }, { bevel: 0.06, cell: c });
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) block(0.6, 4.9, 0.6, { ...o, place: then((p) => [p[0] + x * 2.35, p[1], p[2] + z * 2.35], at(6.65)) }, { bevel: 0.05, cell: 0.6 });
  // The roof: four sides, then a ball that catches the sun.
  part(...sheet(32, 8, (u, v) => {
    const a = u * 2 * PI + PI / 4, k = 1 / max(abs(cos(a)), abs(sin(a))), r = 2.6 * (1 - v) * k;
    return [r * cos(a), 16.4 + 3.2 * v ** 0.9, r * sin(a)];
  }, true), { mat: MAT.bronze, color: BRONZE, ir: 0.7, place: at(0) });
  part(...sheet(20, 12, (u, v) => { const [a, b] = [u * 2 * PI, (v - 0.5) * PI]; return [0.42 * cos(b) * cos(a), 19.75 + 0.42 * sin(b), 0.42 * cos(b) * sin(a)]; }, true), { mat: MAT.bronze, color: BRONZE, ir: 0.7, place: at(0) });
}
/** A ring of bronze. */
const ring = (R, r, place, n = 56, m = 8) => {
  const [pos, idx] = sheet(n, m, (u, v) => { const [a, b] = [u * 2 * PI, v * 2 * PI]; return [(R + r * cos(b)) * cos(a), (R + r * cos(b)) * sin(a), r * sin(b)]; }, true);
  part(pos, idx, { mat: MAT.bronze, color: BRONZE, ir: 0.7, place });
};
/** Clocks: centre, turn about y, radius. Their dials are drawn as the page runs. */
export const CLOCKS = [];
for (let k = 0; k < 4; k++) {
  const a = (k * PI) / 2;
  ring(1.62, 0.11, then((p) => [p[0], p[1] + 13.9, p[2] + 2.48], turn(a, 1, [TOWER[0], 0, TOWER[1]])));
  CLOCKS.push({ x: [TOWER[0] + 2.47 * sin(a), 13.9, TOWER[1] + 2.47 * cos(a)], a, r: 1.56 });
}
for (const [x, z] of [[-3.9, 26], [3.9, 18], [-3.9, 10], [3.9, 2], [-3.9, -6], [3.9, -14], [-3.9, -22]]) {
  lathe([[0.24, 0], [0.24, 0.12], [0.13, 0.2], [0.06, 0.5], [0.05, 1.1], [0.05, 1.7], [0.075, 1.78], [0.05, 1.86], [0.05, 2.02]], 12, { mat: MAT.bronze, color: BRONZE, ir: 0.7, place: turn(0, 1, [x, 0.22, z]) });
  for (const f of [0, PI]) {
    ring(0.46, 0.05, then((p) => [p[0], p[1] + 2.7, p[2] + 0.07], turn(f, 1, [x, 0, z])), 32, 6);
    CLOCKS.push({ x: [x + 0.06 * sin(f), 2.7, z + 0.06 * cos(f)], a: f, r: 0.44 });
  }
  part(...sheet(24, 2, (u, v) => { const t = u * 2 * PI; return [0.47 * cos(t), 2.7 + 0.47 * sin(t), (v - 0.5) * 0.12]; }, true), { mat: MAT.bronze, color: BRONZE, ir: 0.7, place: turn(0, 1, [x, 0, z]) });
}
// And one above either end of the tram line, over the mouth of the shed: 120 m apart, and set alike.
for (const s of [-1, 1]) {
  const [x, y] = [60.4, 7.3], o = { mat: MAT.stone, color: shaded([0.60, 0.50, 0.38], 0.05), ir: 0.75, erode: 0.015 };
  block(0.7, 3.0, 3.5, { ...o, place: turn(0, 1, [s * x, 5.68, TRACK]) }, { bevel: 0.05, cell: 0.5 });
  block(1.0, 0.24, 3.9, { ...o, place: turn(0, 1, [s * x, 8.66, TRACK]) }, { bevel: 0.05, cell: 0.5 });
  for (const f of [-1, 1]) {
    const a = (f * s * PI) / 2; // f = −1 looks at the town
    ring(1.30, 0.09, then((p) => [p[0], p[1] + y, p[2] + 0.38], turn(a, 1, [s * x, 0, TRACK])), 48, 7);
    CLOCKS.push({ x: [s * x + f * s * 0.37, y, TRACK], a, r: 1.26 });
  }
}
// An armillary sphere, the old model of the heavens, in the middle of the plaza.
lathe([[2.3, 0.2], [2.3, 0.62], [2.2, 0.68], [1.75, 0.68], [1.7, 1.05], [1.6, 1.1], [0.6, 1.1], [0.5, 1.25], [0.34, 1.6], [0.3, 1.95], [0.45, 2.05], [0, 2.1]], 48, { mat: MAT.stone, color: shaded(TRAV, 0.05), ir: 0.75, erode: 0.015, place: turn(0, 1, [PLAZA[0], 0, PLAZA[1]]) });
for (const [R, ax, az, r] of [[2.3, 0, 0, 0.085], [2.2, PI / 2 - 0.41, 0, 0.075], [2.22, 0.2, 1.1, 0.06], [2.1, PI / 2, 0.41, 0.06], [1.2, 1.1, 0.7, 0.045]]) ring(R, r, then(tilt(ax, az), turn(0.5, 1, [PLAZA[0], 4.4, PLAZA[1]])), 72, 8);
part(...sheet(24, 14, (u, v) => { const [a, b] = [u * 2 * PI, (v - 0.5) * PI]; return [0.38 * cos(b) * cos(a), 0.38 * sin(b), 0.38 * cos(b) * sin(a)]; }, true), { mat: MAT.bronze, color: BRONZE, ir: 0.7, place: turn(0, 1, [PLAZA[0], 4.4, PLAZA[1]]) });
// Jars.
for (const [x, z, s, lie] of [[-4.6, 14.2, 1, 0], [-4.2, 13.5, 0.8, 1], [4.7, -9.4, 1.1, 0], [4.9, 28.6, 0.9, 1], [-6, -34, 1.2, 0], [7.4, -35.5, 1.1, 0], [8.3, -36, 0.9, 1]])
  lathe([[0.10, 0], [0.13, 0.04], [0.24, 0.26], [0.33, 0.52], [0.32, 0.74], [0.18, 0.92], [0.10, 1.0], [0.10, 1.14], [0.16, 1.2], [0.12, 1.2], [0.07, 1.1], [0, 1.0]], 24, { mat: MAT.stone, color: shaded([0.55, 0.24, 0.12], 0.1), ir: 0.8, erode: 0.006, place: then(lie ? tilt(1.45, 0.1) : tilt(0.05, 0.04), turn(rnd() * 6, s, [x, 0.24 + lie * 0.28, z])) });

/* ---------- trees and stones ---------- */
export const POSTS = []; // what stands in the way: x, z, radius
function rock(x, z, r, tall = 1, sink = 0.35) {
  POSTS.push([x, z, r * 1.05]);
  const s = rnd() * 99, n = 22, g = ground(x, z);
  part(...sheet(n, n / 2, (u, v) => {
    const [a, b] = [u * 2 * PI, (v - 0.5) * PI];
    const d = [cos(b) * cos(a), sin(b), cos(b) * sin(a)];
    const k = 1 + 0.55 * fbm(d[0] * 1.3 + s, d[1] * 1.3, d[2] * 1.3) + 0.22 * abs(noise(d[0] * 3.7 + s, d[1] * 6, d[2] * 3.7));
    return [x + r * k * d[0], g + r * tall * (k * d[1] + 1 - 2 * sink), z + r * k * d[2]];
  }, true), { mat: MAT.rock, color: shaded([0.40, 0.35, 0.28], 0.2), ir: 0.5 });
}
const free = (x, z, m) => paved(x, z) > m && abs(z - TRACK) > 1.6 + m && (abs(x) > 8.2 + m || z < -28 || z > 35) && arcadeAt(x, z) > m && hypot(x - TOWER[0], z - TOWER[1]) > 6 + m;
function cypress(x, z, h, [n, m] = [20, 24]) {
  POSTS.push([x, z, 0.24]);
  const k = rnd() * 90, g = ground(x, z), w = h * span(0.085, 0.115), [bx, bz] = [span(-0.02, 0.02), span(-0.02, 0.02)];
  part(...sheet(n, m, (u, v) => {
    const a = u * 2 * PI, y = 0.45 + (h - 0.45) * v;
    const r = w * (1 - (1 - min(1, v * 5)) ** 2 * 0.75) * (1 - v ** 2.3) ** 0.85 * (1 + 0.42 * fbm(cos(a) * 1.7 + k, y * 0.9, sin(a) * 1.7) + 0.20 * noise(cos(a) * 5 + k, y * 2.4, sin(a) * 5)) + 0.01;
    return [x + r * cos(a) + bx * y, g + y, z + r * sin(a) + bz * y];
  }, true), { mat: MAT.leaf, color: shaded([0.060, 0.095, 0.035], 0.2), ir: 0.95 });
  tube([[x, g - 0.2, z], [x, g + 0.4, z], [x, g + 0.9, z]], [0.22, 0.16, 0.14], 8, { mat: MAT.rock, color: [0.20, 0.13, 0.08], ir: 0.6 });
}
for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const z = 37 - i * 7.4; if (abs(z - TRACK) > 3) cypress(s * (12.2 + 0.4 * sin(i * 3)), z, span(8.5, 12.5)); }
for (let i = 0; i < 17; i++) { const a = PI + (i - 8) * 0.262, r = 27.5 + 1.2 * sin(i * 2.7); const [x, z] = [PLAZA[0] + r * sin(a), PLAZA[1] + r * cos(a)]; if (free(x, z, 0.6)) cypress(x, z, span(10, 15)); }
for (let i = 0, n = 0; n < 16 && i < 400; i++) { const [x, z] = [span(-52, 52), span(-70, 50)]; if (abs(x) > 19 && free(x, z, 3)) { cypress(x, z, span(7, 14)); n++; } }
/** An orange tree in a pot. */
function orange(x, z, y, s) {
  const place = turn(rnd() * 6, s, [x, y, z]), k = rnd() * 50;
  lathe([[0.26, 0], [0.30, 0.04], [0.40, 0.50], [0.42, 0.56], [0.47, 0.58], [0.47, 0.68], [0.41, 0.68], [0.39, 0.60], [0, 0.59]], 28, { mat: MAT.stone, color: shaded([0.55, 0.23, 0.11], 0.08), ir: 0.8, erode: 0.004, place });
  tube([[0, 0.5, 0], [0.03, 0.95, 0.02], [0, 1.4, 0]], [0.05, 0.04, 0.05], 7, { mat: MAT.rock, color: [0.22, 0.15, 0.09], ir: 0.6, place });
  const R = (d) => 0.62 * (1 + 0.32 * fbm(d[0] * 2.4 + k, d[1] * 2.4, d[2] * 2.4) + 0.13 * noise(d[0] * 7 + k, d[1] * 7, d[2] * 7));
  part(...sheet(22, 13, (u, v) => { const [a, b] = [u * 2 * PI, (v - 0.5) * PI], d = [cos(b) * cos(a), sin(b), cos(b) * sin(a)], r = R(d); return [r * d[0], 1.78 + r * 0.95 * d[1], r * d[2]]; }, true), { mat: MAT.leaf, color: shaded([0.055, 0.13, 0.025], 0.15), ir: 0.95, place });
  for (let i = 0; i < 15; i++) {
    const d = unit([span(-1, 1), span(-0.75, 0.6), span(-1, 1)]), r = R(d) + 0.01, c = [r * d[0], 1.76 + r * 0.95 * d[1], r * d[2]];
    part(...sheet(8, 5, (u, v) => { const [a, b] = [u * 2 * PI, (v - 0.5) * PI]; return [c[0] + 0.062 * cos(b) * cos(a), c[1] + 0.06 * sin(b), c[2] + 0.062 * cos(b) * sin(a)]; }, true), { mat: MAT.fruit, color: [0.95, 0.30, 0.012], ir: 0.95, place });
  }
}
for (const [x, z] of [[-3.7, 30.5], [3.7, 30.5], [3.8, 22.5], [-3.8, 14.8], [3.8, 9.6], [-3.8, 1.6], [3.8, -6], [-3.8, -10], [-3.8, -18], [3.8, -20]]) orange(x, z, 0.24, span(0.92, 1.08));
for (let i = 0; i < 10; i++) { const a = (i / 10) * 2 * PI + 0.16; orange(PLAZA[0] + 11.6 * sin(a), PLAZA[1] + 11.6 * cos(a), 0.28, 1.1); }
for (let i = 0, n = 0; n < 16 && i < 900; i++) { const [x, z] = [span(-44, 44), span(-76, 46)]; if (free(x, z, 2.0) && hypot(x, z + 10) > 14) { rock(x, z, span(0.3, 0.9), span(0.6, 1)); n++; } }
for (const [x, y, z] of LAMPS) {
  part(...sheet(14, 9, (u, v) => { const [a, b] = [u * 2 * PI, (v - 0.5) * PI]; return [x + 0.13 * cos(b) * cos(a), y + 0.17 * sin(b), z + 0.13 * cos(b) * sin(a)]; }, true), { mat: MAT.lamp, color: [1, 0.6, 0.25], ir: 1 });
  tube([[x, y + 0.16, z], [x, y + 0.9, z], [x, y + 1.62, z]], [0.012, 0.012, 0.012], 5, { mat: MAT.bronze, color: BRONZE, ir: 0.7 });
}

// Open country: a few groups of trees, and stones, with much room between them.
{
  const clear = (x, z) => [[86, 62], [-104, -64], [92, -98]].every((c) => hypot(x - c[0], z - c[1]) > 22) && (z < BARN.z - 27 || z > BARN.z + 48 || abs(x) > 88);
  const spot = (from, to) => { for (;;) { const [a, r] = [rnd() * 2 * PI, span(from, to)], [x, z] = [r * sin(a), r * cos(a) - 10]; if (clear(x, z) && (abs(z - TRACK) > 9 || abs(x) > 100)) return [x, z]; } };
  for (let i = 0; i < 30; i++) { const [x, z] = spot(66, 205), n = 1 + Math.floor(rnd() * 3.4); for (let k = 0; k < n; k++) cypress(x + k * span(2, 4), z + span(-3, 3) * k, span(7, 13), [14, 16]); }
  // Three large clocks, 100 m away and more: you see them late, and catch up with them as you go there.
  for (const [x, z] of [[86, 62], [-104, -64], [92, -98]]) {
    const g = ground(x, z), to = Math.atan2(-x, -10 - z);
    lathe([[0.24, -0.2], [0.24, 0.12], [0.13, 0.2], [0.06, 0.5], [0.05, 1.1], [0.05, 1.7], [0.075, 1.78], [0.05, 1.86], [0.05, 2.02]], 12, { mat: MAT.bronze, color: BRONZE, ir: 0.7, place: turn(to, 2.6, [x, g, z]) });
    for (const f of [to, to + PI]) {
      ring(0.60, 0.06, then((p) => [p[0], p[1] + 2.62, p[2] + 0.07], turn(f, 2.6, [x, g, z])), 40, 7);
      CLOCKS.push({ x: [x + 0.17 * sin(f), g + 6.81, z + 0.17 * cos(f)], a: f, r: 1.5 });
    }
    POSTS.push([x, z, 0.62]);
  }
  for (let i = 0; i < 34; i++) { const [x, z] = spot(62, 190); rock(x, z, span(0.4, 1.5), span(0.6, 1)); }
}

/* ---------- the barn: open towards the sun, so that one sees what happens inside ---------- */
{
  const { x: X, z: Z, y: Y, long: L, wide: B, eave: E, ridge: T, door: D, tall: H } = BARN;
  const at = (x, y, z) => (p) => [X + x + p[0], Y + y + p[1], Z + z + p[2]];
  const RED = { mat: MAT.wood, color: shaded([0.37, 0.040, 0.028], 0.10), ir: 0.75 }, WHITE = { mat: MAT.wood, color: shaded([0.70, 0.67, 0.61], 0.05), ir: 0.75 }, OAK = { mat: MAT.wood, color: shaded([0.33, 0.21, 0.115], 0.12), ir: 0.75 };
  const top = (z) => E + (T - E) * (1 - abs(z) / (B / 2));
  block(L + 0.3, 0.10, B + 0.3, { ...OAK, place: at(0, -0.10, 0) }, { bevel: 0.02, cell: 0.7 });
  block(L, E, 0.12, { ...RED, place: at(0, 0, -B / 2) }, { bevel: 0.015, cell: 0.5 });
  for (const s of [-1, 1]) {
    // Either end: boards up to the roof, and a doorway.
    const wall = (from, to, low) => block(0.12, 1, to - from, { ...RED, place: (p) => { const z = p[2] + (from + to) / 2; return [X + s * L / 2 + p[0], Y + low + (top(z) - low) * clamp(p[1]), Z + z]; } }, { bevel: 0.012, cell: 0.3 });
    wall(-B / 2, -D, 0); wall(D, B / 2, 0); wall(-D, 0, H); wall(0, D, H);
    for (const e of [-1, 1]) block(0.20, H, 0.13, { ...WHITE, place: at(s * L / 2, 0, e * (D + 0.065)) }, { bevel: 0.015, cell: 0.6 });
    block(0.20, 0.14, 2 * D + 0.40, { ...WHITE, place: at(s * L / 2, H, 0) }, { bevel: 0.015, cell: 0.4 });
    // Its clock, on the corner towards you.
    const c = [X + s * (L / 2 - 0.05), Y + E + 0.62, Z + B / 2 + 0.58];
    block(0.12, 1.1, 0.12, { ...OAK, place: at(s * (L / 2 - 0.05), E - 0.45, B / 2 + 0.48) }, { bevel: 0.02, cell: 0.5 });
    block(0.10, 0.10, 0.62, { ...OAK, place: at(s * (L / 2 - 0.05), E - 0.42, B / 2 + 0.24) }, { bevel: 0.02, cell: 0.5 });
    ring(0.52, 0.055, (p) => [c[0] + p[0], c[1] + p[1], c[2] + p[2]], 40, 7);
    CLOCKS.push({ x: [c[0], c[1], c[2] - 0.01], a: 0, r: 0.5 });
  }
  for (const x of [-L / 2 + 0.05, -2, 2, L / 2 - 0.05]) block(0.18, E, 0.18, { ...OAK, place: at(x, 0, B / 2) }, { bevel: 0.02, cell: 0.5 });
  for (const z of [-B / 2 + 0.12, B / 2]) block(L + 0.2, 0.20, 0.16, { ...OAK, place: at(0, E - 0.1, z) }, { bevel: 0.02, cell: 0.6 });
  // The roof: boards on rafters, cedar shingles on the boards, and white trim. It stands out all round.
  const rise = Math.atan2(T - E, B / 2), len = hypot(T - E, B / 2) + 0.42, wide = L + 1.0, SHAKE = [0.235, 0.190, 0.150];
  const on = (s, x, t, up) => [X + x, Y + T + 0.05 - t * sin(rise) + up * cos(rise), Z + s * (t * cos(rise) + up * sin(rise))]; // t down the slope from the ridge
  const roof = (s, from, to, w, h, o, x, cell, up = 0) => block(w, h, to - from, { ...o, place: (p) => on(s, x + p[0], p[2] + (from + to) / 2, p[1] + up) }, { bevel: 0.012, cell });
  for (const s of [-1, 1]) {
    roof(s, 0, len, wide, 0.05, OAK, 0, 0.6);
    for (let i = 0; i <= 10; i++) roof(s, 0.05, len - 0.35, 0.09, 0.15, OAK, (i / 10 - 0.5) * (L - 0.1), 0.6, -0.15);
    const rows = 14, each = (len + 0.04) / rows;
    for (let r = 0; r < rows; r++) for (let x = -wide / 2 - 0.2 * rnd(); x < wide / 2;) {
      const w = span(0.17, 0.34), [a, b] = [max(x, -wide / 2) + 0.006, min(x + w, wide / 2) - 0.006], tone = span(0.68, 1.25), warm = span(-0.05, 0.05), low = (r + 1) * each + span(-0.018, 0.018), high = r * each - 0.10;
      x += w;
      if (b - a < 0.05) continue;
      const lift = span(0.085, 0.105), q = (u, t, up) => on(s, s > 0 ? u : -u, max(t, 0), up), [l, m] = s > 0 ? [a, b] : [-b, -a];
      const pos = [q(l, high, 0.055), q(m, high, 0.055), q(l, low, lift), q(m, low, lift), q(l, low, lift), q(m, low, lift), q(l, low, 0.04), q(m, low, 0.04)];
      part(pos, [0, 2, 1, 1, 2, 3, 4, 6, 5, 5, 6, 7], { mat: MAT.wood, color: SHAKE.map((c, k) => c * tone * (1 + warm * (1 - k))), ir: 0.75, open: true });
    }
    for (const e of [-1, 1]) roof(s, 0, len + 0.03, 0.05, 0.20, WHITE, e * (wide / 2 + 0.02), 0.5, -0.06);
    roof(s, len - 0.01, len + 0.03, wide, 0.14, WHITE, 0, 0.6, -0.07);
    roof(s, 0, 0.17, wide + 0.05, 0.035, { ...WHITE, color: shaded([0.20, 0.17, 0.14], 0.05) }, 0, 0.6, 0.105);
  }
  // A cupola, for the hay to breathe.
  block(1.0, 0.95, 1.0, { ...WHITE, place: at(0, T - 0.42, 0) }, { bevel: 0.02, cell: 0.35 });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { block(0.62, 0.035, 0.05, { ...RED, place: at(0, T + 0.02 + i * 0.12, s * 0.51) }, { bevel: 0.01, cell: 0.3 }); block(0.05, 0.035, 0.62, { ...RED, place: at(s * 0.51, T + 0.02 + i * 0.12, 0) }, { bevel: 0.01, cell: 0.3 }); }
  block(1.22, 0.07, 1.22, { ...WHITE, place: at(0, T + 0.53, 0) }, { bevel: 0.02, cell: 0.4 });
  for (let k = 0; k < 4; k++) { // four sides that meet in a point
    const go = (u, h) => { const r = 0.60 * (1 - h), [c, d] = [[0, 1], [1, 0], [0, -1], [-1, 0]][k], [e, f] = [d, -c]; return [X + c * r + e * u * r, Y + T + 0.60 + 0.52 * h, Z + d * r + f * u * r]; };
    part(...sheet(4, 4, (u, v) => go(2 * u - 1, v)), { mat: MAT.wood, color: shaded(SHAKE, 0.2), ir: 0.75, open: true });
  }
  // Hay.
  for (const [x, y, z, a] of [[-4.6, 0, -1.8, 0.05], [-3.4, 0, -1.85, -0.04], [-4.1, 0.5, -1.82, 0.1], [4.4, 0, -1.8, 0.0], [2.2, 0, -1.86, 0.03]])
    block(1.1, 0.5, 0.55, { mat: MAT.rock, color: shaded([0.60, 0.42, 0.13], 0.15), ir: 0.8, erode: 0.03, place: turn(a, 1, [X + x, Y + y, Z + z]) }, { bevel: 0.05, cell: 0.2 });
  for (let x = -L / 2; x <= L / 2 + 0.01; x += 0.5) POSTS.push([X + x, Z - B / 2, 0.25]);
  for (const s of [-1, 1]) { for (let z = D + 0.25; z < B / 2 + 0.2; z += 0.4) for (const e of [-1, 1]) POSTS.push([X + s * L / 2, Z + e * z, 0.2]); }
  for (const x of [-2, 2]) POSTS.push([X + x, Z + B / 2, 0.1]);
}

export function mesh() {
  if (process.env.COUNT) console.table(Object.entries(tally).sort((a, b) => b[1] - a[1]).slice(0, 24));
  return { position: new Float32Array(P), normal: new Float32Array(N), color: new Float32Array(C), material: new Uint8Array(M), index: new Uint32Array(I) };
}
// Nothing may lie on the rails, from one shed to the other, up to the height of the tram.
for (let i = 0; i < P.length; i += 3) if (abs(P[i]) < 59 && abs(P[i + 2] - TRACK) < 1.25 && P[i + 1] > 0.36 && P[i + 1] < 4.1) throw new Error(`something is on the rails at ${P.slice(i, i + 3).map((v) => v.toFixed(1))}`);
