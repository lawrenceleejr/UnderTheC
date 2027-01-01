// The rest of the ship: a small pod around the seat, open in front. Its walls also save work, as in a headset
// no ray is traced that they or the dashboard would hide.
import { BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, TubeGeometry, Vector3 } from 'three';
import { assemble, BOXES, chart, COLORS, FRONT, HALF, MID, model, paint, POD, polar } from './lamps.js';
import { BOXED, CLOTH, HATCH, HULL, LAMP, PAINT } from './wear.js';
export { POD };

const { PALE, DARK, STEEL, ORANGE } = COLORS;
function shape(p, n, idx) { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); g.setIndex(idx); return g; }
const inside = (p) => p.reduce((s, x, k) => s + ((x - MID[k]) / HALF[k]) ** 4, 0) < 1;
const leans = (p) => { const q = HALF.map((h, k) => -(((p[k] - MID[k]) / h) ** 3) / h), l = Math.hypot(...q); return q.map((x) => x / l); };
/** A grid of corners. `f(i, j)`: [where, which way it leans]. */
function grid(cols, rows, f) { const [p, n, idx] = [[], [], []]; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const [a, b] = f(i, j); p.push(...a); n.push(...b); if (i && j) { const k = j * cols + i; idx.push(k - cols - 1, k - cols, k - 1, k - cols, k, k - 1); } } return shape(p, n, idx); }

/** A rounded box: six grids, without those that are in the wall. */
function box({ at, b, r = 0.004, soft, flat }, side) {
  const line = (h) => { const n = Math.max(1, Math.round((h - r) / 0.085)), L = []; for (const q of soft ? [1, 0.45] : flat ? [] : [1]) L.push(-h + r * (1 - q)); for (let i = 0; i <= n; i++) L.push((-1 + (2 * i) / n) * (h - (flat ? 0 : r))); return [...L, ...(soft ? [0.45, 1] : flat ? [] : [1]).map((q) => h - r * (1 - q))]; };
  const lines = b.map(line), out = [], cell = soft ? 0.0026 : 0.0032;
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
    const mid = [side * at[0], at[1], at[2]]; mid[k] += s * (k ? 1 : side) * b[k]; if (!inside(mid)) continue;
    const [u, v] = [(k + 1) % 3, (k + 2) % 3], [X, Y] = [lines[u], lines[v]], spot = (i, j) => { const q = []; q[k] = s * b[k]; q[u] = X[i]; q[v] = Y[j]; return q; };
    const g = grid(X.length, Y.length, (i, j) => { const q = spot(i, j), inner = q.map((t, i) => Math.max(r - b[i], Math.min(b[i] - r, t))), d = q.map((t, i) => t - inner[i]), l = Math.hypot(...d) || 1, n = flat ? [0, 0, 0].map((_, i) => (i === k ? s : 0)) : d.map((t) => t / l), p = flat ? q : inner.map((t, i) => t + n[i] * r); return [[side * (at[0] + p[0]), at[1] + p[1], at[2] + p[2]], [side * n[0], n[1], n[2]]]; });
    out.push([chart(g, X.length, (2 * b[u]) / cell, (2 * b[v]) / cell, (i) => [(X[i % X.length] / b[u] + 1) / 2, (Y[Math.floor(i / X.length)] / b[v] + 1) / 2]), (i) => { const [x, y] = [X[i % X.length], Y[Math.floor(i / X.length)]]; return u === 1 ? [y, x, b[v], b[u]] : [x, y, b[u], b[v]]; }]); // the second of the two goes up, if any does
  }
  return out;
}

function build() {
  const parts = [], far = polar(FRONT);
  const wall = (a, z) => { const c = (z - MID[2]) / HALF[2], w = (1 - Math.min(1, c ** 4)) ** 0.25, [C, S] = [Math.cos(a), Math.sin(a)], l = (C ** 4 + S ** 4) ** -0.25 * w; return [MID[0] + HALF[0] * C * l, MID[1] + HALF[1] * S * l, z]; };
  const [nu, nv] = [72, 20]; // round it, and from the middle of the back to the front
  parts.push(paint(chart(grid(nu + 1, nv + 1, (i, j) => { const t = (j / nv) * far, c = Math.cos(t) * (Math.cos(t) ** 4 + Math.sin(t) ** 4) ** -0.25, p = wall((i / nu) * 2 * Math.PI, MID[2] + HALF[2] * Math.min(c, 0.99999)); return [p, leans(p)]; }), nu + 1, 1340, 440), [0, 0, 0], HULL)); // the first: lamps.js looks up in it what the walls send back
  // Before that only the floor, under the dashboard, and the foot of the walls.
  const sill = (z) => -0.28 - 0.62 * Math.min(1, Math.max(0, (-0.41 - z) / 0.25)) ** 2, N = 32, M = 6;
  parts.push(paint(chart(grid(N + 1, M + 1, (i, j) => { const z = FRONT + 0.03 - 0.62 * (j / M), w4 = 1 - ((z - MID[2]) / HALF[2]) ** 4, y = Math.max(-(w4 ** 0.25) * 0.9999, (sill(z) - MID[1]) / HALF[1]), a = Math.atan2(y, Math.max(0, w4 - y ** 4) ** 0.25), p = wall(a - ((Math.PI + 2 * a) * i) / N, z).map((x, k) => (k < 2 ? MID[k] + (x - MID[k]) * 1.004 : x)); return [p, leans(p)]; }), N + 1, 560, 100), [0, 0, 0], HULL));
  // Flat arches, padded, and a thicker one round the opening.
  const arch = (z, wide, deep, c, from = -Math.PI / 2, to = 1.5 * Math.PI) => {
    const [n, m] = [64, 6], e = (x, q) => Math.sign(x) * Math.abs(x) ** q;
    parts.push(paint(chart(grid(m + 1, n + 1, (k, i) => {
      const a = from + ((to - from) * i) / n, t = (k / m) * Math.PI, dz = -Math.cos(t), zz = z + wide * e(dz, 0.45), up = deep * Math.sin(t) ** 0.45, w = (1 - ((zz - MID[2]) / HALF[2]) ** 4) ** 0.25, [C, S] = [Math.cos(a), Math.sin(a)], l = (C ** 4 + S ** 4) ** -0.25 * w;
      const r = [-(C ** 3) / HALF[0], -(S ** 3) / HALF[1]], h = Math.hypot(...r), o = [(r[0] / h) * Math.sin(t) * 1.6, (r[1] / h) * Math.sin(t) * 1.6, dz], L = Math.hypot(...o); // inwards, and rounded
      return [[MID[0] + (HALF[0] + 0.012) * C * l - up * C * l, MID[1] + (HALF[1] + 0.012) * S * l - up * S * l, zz], o.map((x) => x / L)];
    }), m + 1, (2 * wide + 1.5 * deep) / 0.004, 1400), c, PAINT, (i) => [(Math.floor(i / (m + 1)) / n) * (to - from) * 1.15, ((i % (m + 1)) / m) * 0.1, 9, 0]));
  };
  arch(FRONT + 0.035, 0.045, 0.045, DARK, -0.42, Math.PI + 0.42); for (const z of [0.16, 0.52, 0.88, 1.24]) arch(z, 0.018, 0.030, STEEL);
  for (const one of BOXES) for (const s of one.two ? [1, -1] : [1]) {
    if (one.small) parts.push(paint(new BoxGeometry(...one.b.map((x) => 2 * x)).translate(s * one.at[0], one.at[1], one.at[2]), one.c, one.lamp ? (one.lamp > 1 ? one.lamp : LAMP) : PAINT));
    else for (const [g, uv] of box(one, s)) parts.push(paint(g, one.c, one.soft ? CLOTH : BOXED, uv));
  }
  const tube = (points, r, c, closed = false, n = 20) => parts.push(paint(new TubeGeometry(new CatmullRomCurve3(points.map((q) => new Vector3(...q)), closed, 'catmullrom', 0.3), n, r, 8, closed), c, PAINT));
  for (const s of [1, -1]) tube([[1.02, 0.34, 0.16], [0.93, 0.325, 0.20], [0.925, 0.32, 0.70], [0.93, 0.325, 1.20], [1.02, 0.34, 1.24]].map(([x, y, z]) => [s * x, y, z]), 0.011, ORANGE); // rails to hold
  // The hatch: the door, which is a map of its own, a raised frame, and a bar that locks it.
  const back = (x, y, off) => [x, y, MID[2] + HALF[2] * (1 - ((x - MID[0]) / HALF[0]) ** 4 - ((y - MID[1]) / HALF[1]) ** 4) ** 0.25 - off], [w, h, mid] = [0.86, 1.42, -0.20];
  parts.push(paint(chart(grid(7, 9, (i, j) => { const p = back(w * (i / 6 - 0.5), mid + h * (j / 8 - 0.5), 0.006); return [p, leans(p)]; }), 7, w / 0.0026, h / 0.0026), PALE, HATCH, (i) => [w * ((i % 7) / 6 - 0.5), h * (Math.floor(i / 7) / 8 - 0.5)]));
  const ring = Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * 2 * Math.PI, [C, S] = [Math.cos(a), Math.sin(a)], e = (x) => Math.sign(x) * Math.abs(x) ** 0.42; return back(0.43 * e(C), mid + 0.72 * e(S), 0.008); }); tube(ring, 0.026, PALE, true, 72);
  tube([back(-0.17, -0.16, 0.0), back(-0.165, -0.16, 0.05), back(0, -0.16, 0.062), back(0.165, -0.16, 0.05), back(0.17, -0.16, 0.0)], 0.014, ORANGE);
  return assemble(parts);
}
/** The pod, empty until it is first needed, by a headset. */
export const pod = () => model(build);
