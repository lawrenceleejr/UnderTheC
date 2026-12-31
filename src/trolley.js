// The trolley, as a model: a wooden car of about 1905 with a clerestory roof, two trucks and people aboard.
// Its outline is a path with rounded ends. Walls, windows and mouldings are made flat, in metres along that path (s),
// up (y) and out (d), and are then wrapped around it. x is forwards, y = 0 is the top of the rails; 10 m long.
import { BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, CatmullRomCurve3, CylinderGeometry, LatheGeometry, Quaternion, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const [HALF, NOSE, WIDE, SQUARE] = [4, 1, 1.06, 2.5]; // m: half of the straight part, a rounded end, half the width; how square the ends are
/** What the shader does with a surface. */
const [PAINT, METAL, GLASS, HEAD, GLOW, INSIDE] = [0, 0.3, 1, -1, -0.65, -0.35];
const [RED, CREAM, ROOF, BRASS, IRON, STEEL, WOOD, DARK, GOLD, SASH] = [[0.30, 0.018, 0.015], [0.74, 0.62, 0.41], [0.13, 0.028, 0.024], [0.72, 0.46, 0.16], [0.035, 0.035, 0.04], [0.42, 0.41, 0.40], [0.30, 0.135, 0.05], [0.02, 0.02, 0.022], [0.78, 0.50, 0.14], [0.20, 0.075, 0.028]];

/* ---------- the outline ---------- */
const nose = [[0, 1e-9, WIDE]];
for (let i = 1; i <= 400; i++) {
  const a = (Math.PI * i) / 400, [c, s] = [Math.cos(a), Math.sin(a)], p = 2 / SQUARE;
  const [x, z] = [NOSE * Math.abs(s) ** p, WIDE * Math.sign(c) * Math.abs(c) ** p], l = nose[i - 1];
  nose.push([l[0] + Math.hypot(x - l[1], z - l[2]), x, z]);
}
const END = nose.at(-1)[0], ROUND = 4 * HALF + 2 * END; // m along the way round one end, and round the car
/** The outline s metres on, from the middle of the side at +z: x, z, and which way is out. */
function at(s) {
  s = ((s % ROUND) + ROUND) % ROUND;
  const back = s >= ROUND / 2 - HALF && s < ROUND - HALF ? 0 : 1;
  if (s < HALF || s >= ROUND - HALF) return [s < HALF ? s : s - ROUND, WIDE, 0, 1];
  let turn = 1;
  if (!back) { s -= ROUND / 2; turn = -1; if (s < HALF) return [-s, -WIDE, 0, -1]; }
  s -= HALF;
  let [lo, hi] = [0, 400]; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (nose[m][0] <= s) lo = m; else hi = m; }
  const [a, b] = [nose[lo], nose[hi]], k = (s - a[0]) / (b[0] - a[0]), p = nose[Math.max(lo - 3, 0)], q = nose[Math.min(hi + 3, 400)], n = Math.hypot(q[1] - p[1], q[2] - p[2]);
  return [turn * (HALF + a[1] + k * (b[1] - a[1])), turn * (a[2] + k * (b[2] - a[2])), (turn * -(q[2] - p[2])) / n, (turn * (q[1] - p[1])) / n];
}
/** Steps along it: fine around the ends. */
function steps(a, b) {
  const out = [a];
  while (out.at(-1) < b - 1e-6) { const s = out.at(-1), m = ((s % (ROUND / 2)) + ROUND / 2) % (ROUND / 2), flat = m < HALF - 0.01 || m > ROUND / 2 - HALF - 0.01; out.push(Math.min(b, flat ? Math.min(s + 0.22, m < HALF - 0.01 ? s + HALF - m : Infinity) : s + 0.07)); }
  return out;
}

/* ---------- putting it together ---------- */
class Kit {
  parts = []; panes = [];
  add(g, c, e = METAL) {
    g.deleteAttribute('uv'); if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    const n = g.attributes.position.count, q = new Float32Array(n * 4); for (let i = 0; i < n; i++) q.set([...c, e], i * 4);
    if (!g.attributes.aCol) g.setAttribute('aCol', new BufferAttribute(q, 4));
    (e === GLASS ? this.panes : this.parts).push(short(g)); return this;
  }
  /** A box with soft edges, somewhere in the car. */
  box(w, h, d, x, y, z, c, e = METAL, r = 0.008, turn = 0) { return this.add((r && w < 0.5 ? new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.1, h / 2.1, d / 2.1)) : new BoxGeometry(w, h, d, Math.ceil(w / 0.25))).rotateZ(turn).translate(x, y, z), c, e); }
  /** A rod from p to q. */
  rod(p, q, r, c, e = METAL, n = 10) {
    const a = new Vector3(...p), b = new Vector3(...q), l = a.distanceTo(b), g = new CylinderGeometry(r, r, l, n, Math.max(1, Math.round(l / 0.25)));
    g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize())).translate(...a.add(b).multiplyScalar(0.5).toArray());
    return this.add(g, c, e);
  }
  tube(points, r, c, e = METAL, n = 24, m = 8) { return this.add(new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), n, r, m), c, e); }
  /** Flat work, wrapped round the car: s metres along, y up, its z outwards. */
  wrap(g, s, c, e) {
    const [p, n] = [g.attributes.position, g.attributes.normal];
    for (let i = 0; i < p.count; i++) {
      const [x, z, u, v] = at(s + p.getX(i)), d = p.getZ(i), [a, b, o] = [n.getX(i), n.getY(i), n.getZ(i)];
      p.setXYZ(i, x + u * d, p.getY(i), z + v * d); n.setXYZ(i, v * a + u * o, b, -u * a + v * o);
    }
    return this.add(g, c, e);
  }
  /** A profile of [y, d], from below to above, drawn along the car. What looks inwards is wood, seen from within. */
  sweep(profile, a, b, c, e = PAINT, caps = false) {
    const S = steps(a, b).map((s) => at(s)), [pos, nor, col, idx] = [[], [], [], []];
    const put = (P, y, d, n, k, v) => { pos.push(P[0] + P[2] * d, y, P[1] + P[3] * d); nor.push(...n); col.push(...k, v); return pos.length / 3 - 1; };
    for (let i = 0; i + 1 < profile.length; i++) {
      const [[y0, d0], [y1, d1]] = [profile[i], profile[i + 1]], l = Math.hypot(y1 - y0, d1 - d0); if (l < 1e-6) continue;
      const [o, u] = [(y1 - y0) / l, (d0 - d1) / l], inner = caps && o < -0.9, [k, v] = inner ? [WOOD, INSIDE] : [c, e];
      S.forEach((P, j) => {
        const n = [P[2] * o, u, P[3] * o], q = put(P, y0, d0, n, k, v); put(P, y1, d1, n, k, v);
        if (j) idx.push(q - 2, q, q + 1, q - 2, q + 1, q - 1);
      });
    }
    if (caps) for (const [P, w] of [[S[0], -1], [S.at(-1), 1]]) {
      const n = [w * P[3], 0, -w * P[2]], q = profile.slice(0, -1).map(([y, d]) => put(P, y, d, n, c, e));
      for (let i = 1; i + 1 < q.length; i++) idx.push(q[0], ...(w > 0 ? [q[i], q[i + 1]] : [q[i + 1], q[i]]));
    }
    const g = new BufferGeometry(); g.setIndex(idx);
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('aCol', new BufferAttribute(new Float32Array(col), 4));
    return this.add(g, c, e);
  }
  /** A board on the wall, with its edges taken off. */
  slab(s0, s1, y0, y1, d0, d1, c, e = PAINT, r = 0.006) { return this.sweep([[y0, d0], [y0, d1 - r], [y0 + r, d1], [y1 - r, d1], [y1, d1 - r], [y1, d0], [y0, d0]], s0, s1, c, e, true); }
  /** A surface between rings: at (f, y), the outline is as wide as f and `long(f)` as long. */
  dome(rings, long, c, e = PAINT, soft = true) {
    const S = steps(0, ROUND), [pos, nor, idx] = [[], [], []], w = S.length;
    const p = ([f, y], s) => { const [x, z] = at(s); return new Vector3(x * long(f), y, z * f); };
    const faces = rings.slice(1).map((r, i) => S.map((s) => { const a = p(rings[i], s), u = p(rings[i], s + 0.02).sub(p(rings[i], s - 0.02)); return u.cross(p(r, s).sub(a)).normalize(); }));
    for (let i = 0; i + 1 < rings.length; i++) for (const k of [0, 1]) S.forEach((s, j) => {
      const other = faces[i + (k ? 1 : -1)], n = faces[i][j].clone(); if (soft && other && other[j].dot(n) > 0.75) n.add(other[j]).normalize();
      pos.push(...p(rings[i + k], s).toArray()); nor.push(...n.toArray());
      if (j && k) { const q = pos.length / 3 - 1; idx.push(q - w - 1, q - w, q, q - w - 1, q, q - 1); }
    });
    const g = new BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
    return this.add(g, c, e);
  }
  /** Letters of strokes, h high, on the wall. */
  write(text, s, y, h, d, c, e = PAINT, w = 0.13) {
    const F = { 1: [[0.1, 0.8, 0.35, 1], [0.35, 1, 0.35, 0]], 9: [[0.6, 0.55, 0, 0.55], [0, 0.55, 0, 1], [0, 1, 0.6, 1], [0.6, 1, 0.6, 0], [0.6, 0, 0, 0]], 0: [[0, 0, 0, 1], [0, 1, 0.6, 1], [0.6, 1, 0.6, 0], [0.6, 0, 0, 0]], 5: [[0.6, 1, 0, 1], [0, 1, 0, 0.55], [0, 0.55, 0.6, 0.55], [0.6, 0.55, 0.6, 0], [0.6, 0, 0, 0]], B: [[0, 0, 0, 1], [0, 1, 0.5, 1], [0.5, 1, 0.5, 0.55], [0, 0.55, 0.6, 0.55], [0.6, 0.55, 0.6, 0], [0.6, 0, 0, 0]], E: [[0, 0, 0, 1], [0, 1, 0.6, 1], [0, 0.52, 0.5, 0.52], [0, 0, 0.6, 0]], R: [[0, 0, 0, 1], [0, 1, 0.6, 1], [0.6, 1, 0.6, 0.5], [0.6, 0.5, 0, 0.5], [0.25, 0.5, 0.6, 0]], N: [[0, 0, 0, 1], [0, 1, 0.6, 0], [0.6, 0, 0.6, 1]] };
    const step = 0.95 * h, from = s - (step * (text.length - 1) + 0.6 * h) / 2;
    [...text].forEach((t, i) => { for (const [a, b, u, v] of F[t]) this.wrap(new BoxGeometry(Math.hypot(u - a, v - b) * h + w * h, w * h, 0.006).rotateZ(Math.atan2(v - b, u - a)).translate((h * (a + u)) / 2, y + (h * (b + v)) / 2, d), from + i * step, c, e); });
  }
}

/** No edge longer than 0.25 m along x: what is straight is seen bent, and needs corners for that. */
function short(g, most = 0.25) {
  const P = g.attributes.position, idx = [...g.index.array], names = Object.keys(g.attributes), all = names.map((n) => Array.from(g.attributes[n].array)), size = names.map((n) => g.attributes[n].itemSize), mid = new Map(), out = [], X = (i) => all[names.indexOf('position')][3 * i];
  let long = false; for (let i = 0; i < idx.length && !long; i += 3) long = Math.max(P.getX(idx[i]), P.getX(idx[i + 1]), P.getX(idx[i + 2])) - Math.min(P.getX(idx[i]), P.getX(idx[i + 1]), P.getX(idx[i + 2])) > most;
  if (!long) return g;
  const half = (a, b) => { const k = a < b ? `${a},${b}` : `${b},${a}`; if (!mid.has(k)) { mid.set(k, all[0].length / size[0]); all.forEach((v, j) => { for (let c = 0; c < size[j]; c++) v.push((v[a * size[j] + c] + v[b * size[j] + c]) / 2); }); } return mid.get(k); };
  while (idx.length) {
    const t = idx.splice(-3), l = [0, 1, 2].map((i) => Math.abs(X(t[i]) - X(t[(i + 1) % 3]))), m = l.indexOf(Math.max(...l));
    if (l[m] <= most) { out.push(...t); continue; }
    const [a, b, c] = [t[m], t[(m + 1) % 3], t[(m + 2) % 3]], h = half(a, b); idx.push(a, h, c, h, b, c);
  }
  const r = new BufferGeometry(); r.setIndex(out); names.forEach((n, j) => r.setAttribute(n, new BufferAttribute(new Float32Array(all[j]), size[j]))); return r;
}

/* ---------- the car ---------- */
function walls(k) {
  const doors = [-3.55, 3.55], windows = [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((i) => i * 1.02), mid = ROUND / 4; // mid: the very front
  const holes = [...windows.map((s) => [s, 0.84, 0]), ...doors.map((s) => [s, 0.72, 1]), ...[-1.0, 0, 1.0].map((s) => [mid + s, s ? 0.66 : 0.76, 2])].flatMap(([s, w, t]) => [[s, w, t], [s + ROUND / 2, w, t]]).map(([s, w, t]) => [((s + HALF) % ROUND + ROUND) % ROUND - HALF, w, t]).sort((a, b) => a[0] - b[0]);
  const gaps = holes.map(([s, w, t], i) => { const n = holes[(i + 1) % holes.length]; return [s + w / 2, n[0] - n[1] / 2 + (i === holes.length - 1 ? ROUND : 0)]; });
  for (const [a, b] of gaps) k.slab(a, b, 1.5, 2.50, -0.05, 0, CREAM);
  // Between the doors the wall goes down; across them there is only what is above.
  for (const h of [0, ROUND / 2]) for (const [a, b] of [[h - 3.19, h + 3.19], [h + 3.91, h + ROUND / 2 - 3.91]]) {
    k.slab(a, b, 0.64, 1.50, -0.05, 0, RED);
    k.sweep([[1.475, 0], [1.475, 0.018], [1.49, 0.03], [1.55, 0.03], [1.565, 0.014], [1.575, 0]], a, b, CREAM);
    k.sweep([[0.62, 0], [0.62, 0.022], [0.635, 0.03], [0.665, 0.03], [0.68, 0.012], [0.68, 0]], a, b, IRON, METAL);
    for (let s = a + 0.05; s < b - 0.03; s += 0.13) for (const y of [0.70, 1.44]) k.wrap(new SphereGeometry(0.0085, 6, 2, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(0, y, 0), s, RED, PAINT);
  }
  k.slab(0, ROUND, 2.46, 2.60, -0.05, 0.002, CREAM); // above the windows, all round
  k.sweep([[2.465, 0], [2.465, 0.014], [2.475, 0.022], [2.49, 0.014], [2.495, 0]], 0, ROUND, RED);
  k.sweep([[2.565, 0], [2.58, 0.012], [2.585, 0.034], [2.60, 0.034]], 0, ROUND, CREAM);

  const pane = (s0, s1, y0, y1, d) => k.sweep([[y0, d], [y1, d]], s0, s1, [0.012, 0.014, 0.016], GLASS);
  const frame = (s0, s1, y0, y1, w, d0, d1, c) => { k.slab(s0, s1, y0, y0 + w, d0, d1, c); k.slab(s0, s1, y1 - w, y1, d0, d1, c); k.slab(s0, s0 + w, y0 + w, y1 - w, d0, d1, c); k.slab(s1 - w, s1, y0 + w, y1 - w, d0, d1, c); };
  /** Round upper corners, for a hole from s0 to s1 with its top at y. */
  const corners = (s0, s1, y, r, d, c) => { for (const [s, m] of [[s0, 1], [s1, -1]]) for (let i = 0; i < 6; i++) {
    const [a, b] = [i, i + 1].map((j) => (Math.PI / 2) * (j / 6)), q = [[0, 0], [r - r * Math.cos(a), -(r - r * Math.sin(a))], [r - r * Math.cos(b), -(r - r * Math.sin(b))]], g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(q.flatMap(([u, v]) => [m * u, y + v, d])), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 3)); g.setIndex(m > 0 ? [0, 1, 2] : [0, 2, 1]); k.wrap(g, s, c, PAINT);
  } };
  for (const [s, w, type] of holes) {
    const [a, b] = [s - w / 2, s + w / 2];
    if (type !== 1) {
      const rail = type === 0 ? 2.12 : 2.20;
      k.slab(a - 0.03, b + 0.03, 1.555, 1.585, -0.05, 0.036, SASH); // the sill
      frame(a, b, 1.58, rail + 0.02, 0.036, -0.045, -0.02, SASH); frame(a, b, rail - 0.02, 2.47, 0.036, -0.035, -0.010, SASH);
      if (type === 0) k.slab(s - 0.011, s + 0.011, rail + 0.016, 2.44, -0.032, -0.014, SASH);
      pane(a + 0.03, b - 0.03, 1.61, rail - 0.01, -0.034); pane(a + 0.03, b - 0.03, rail + 0.01, 2.44, -0.024);
      corners(a, b, 2.465, 0.09, -0.004, CREAM);
      if (type === 0) for (const y of [1.68, 1.75]) k.wrap(new CylinderGeometry(0.007, 0.007, w - 0.02, 6, 5).rotateZ(Math.PI / 2).translate(0, y, -0.012), s, BRASS, METAL); // rods across the open sash
      continue;
    }
    k.slab(a - 0.02, a + 0.012, 0.62, 2.48, -0.06, 0.012, CREAM); k.slab(b - 0.012, b + 0.02, 0.62, 2.48, -0.06, 0.012, CREAM);
    for (const [u, v] of [[a + 0.014, s - 0.004], [s + 0.004, b - 0.014]]) { // two leaves
      frame(u, v, 0.66, 2.455, 0.052, -0.05, -0.022, RED); k.slab(u + 0.05, v - 0.05, 1.30, 1.37, -0.05, -0.024, RED);
      k.slab(u + 0.05, v - 0.05, 0.71, 1.31, -0.046, -0.036, RED); k.slab(u + 0.085, v - 0.085, 0.78, 1.24, -0.04, -0.026, RED, PAINT, 0.010);
      pane(u + 0.05, v - 0.05, 1.37, 2.41, -0.036);
    }
    for (const [u, y0, y1] of [[a - 0.065, 0.95, 1.95], [b + 0.065, 0.95, 1.95]]) { // to hold on to
      k.wrap(new CylinderGeometry(0.0125, 0.0125, y1 - y0, 10, 4).translate(0, (y0 + y1) / 2, 0.055), u, BRASS, METAL);
      for (const y of [y0, y1]) { k.wrap(new CylinderGeometry(0.009, 0.009, 0.055, 8).rotateX(Math.PI / 2).translate(0, y, 0.028), u, BRASS, METAL); k.wrap(new SphereGeometry(0.018, 10, 8).translate(0, y, 0.055), u, BRASS, METAL); }
    }
    k.slab(a + 0.02, b - 0.02, 0.35, 0.385, -0.24, 0.035, SASH); k.slab(a + 0.02, b - 0.02, 0.345, 0.39, 0.035, 0.045, BRASS, METAL); // the step
    for (const u of [a + 0.05, b - 0.05]) k.slab(u - 0.012, u + 0.012, 0.38, 0.64, -0.10, -0.075, IRON, METAL);
  }
  // Its number on both sides, and where it goes on both ends.
  for (const s of [0, ROUND / 2]) k.write('1905', s, 1.10, 0.17, 0.003, GOLD, METAL);
  for (const s of [mid, 3 * mid]) {
    k.slab(s - 0.40, s + 0.40, 2.485, 2.665, -0.02, 0.045, SASH); k.slab(s - 0.37, s + 0.37, 2.508, 2.642, 0.03, 0.047, DARK); k.write('BERN', s, 2.535, 0.08, 0.050, [1.0, 0.80, 0.45], GLOW, 0.15);
    k.wrap(new BoxGeometry(0.012, 0.34, 0.01).rotateZ(0.35).translate(0.06, 1.80, 0.004), s, DARK, METAL); k.wrap(new CylinderGeometry(0.016, 0.016, 0.03, 10).rotateX(Math.PI / 2).translate(0.12, 1.62, 0.02), s, BRASS, METAL); // a wiper
  }
}

function roof(k) {
  const low = (f) => 1 - 0.45 * (1 - f), up = (f) => 0.80 + 0.12 * (f - 0.56);
  k.dome([[0.97, 2.595], [1.026, 2.60], [1.034, 2.612], [1.026, 2.628], [0.985, 2.648], [0.92, 2.668], [0.82, 2.690], [0.70, 2.708], [0.54, 2.722]], low, ROOF);
  k.dome([[0.575, 2.70], [0.575, 2.812]], up, CREAM, PAINT, false); // the clerestory
  k.dome([[0.575, 2.808], [0.622, 2.810], [0.630, 2.819], [0.622, 2.830], [0.56, 2.846], [0.42, 2.864], [0.24, 2.876], [0.0, 2.880]], up, ROOF);
  const z = 0.575 * WIDE;
  for (const m of [-1, 1]) for (let i = -6; i <= 6; i++) {
    const x = i * 0.46; k.box(0.36, 0.070, 0.012, x, 2.766, m * (z + 0.003), DARK, METAL, 0.004);
    for (const [w, h, u, v] of [[0.38, 0.010, 0, 0.037], [0.38, 0.010, 0, -0.037], [0.010, 0.08, 0.187, 0], [0.010, 0.08, -0.187, 0], [0.008, 0.07, 0, 0]]) k.box(w, h, 0.016, x + u, 2.766 + v, m * (z + 0.006), SASH, PAINT, 0);
  }
  k.dome([[1.030, 2.596], [1.046, 2.600], [1.048, 2.612], [1.036, 2.616]], low, IRON, METAL); // the gutter
  for (const x of [-2.9, -1.9, 1.9, 2.9]) k.add(new LatheGeometry([[0.0, 0.10], [0.045, 0.098], [0.085, 0.082], [0.10, 0.06], [0.092, 0.052], [0.055, 0.050], [0.052, 0.0]].reverse().map((p) => new Vector2(...p)), 20).translate(x, 2.872, 0), ROOF, PAINT); // ventilators
  // The trolley pole, on its springs, and the rope that pulls it down.
  const [b, e] = [[-0.85, 2.99, 0], [-3.86, 3.86, 0]];
  k.box(0.62, 0.035, 0.34, -0.85, 2.895, 0, SASH, PAINT); k.add(new CylinderGeometry(0.10, 0.13, 0.05, 20).translate(-0.85, 2.935, 0), IRON); k.box(0.16, 0.08, 0.13, ...b, IRON);
  for (const m of [-1, 1]) { coil(k, [-0.52, 2.985, m * 0.045], [-0.80, 3.055, m * 0.045], 0.020, 12); k.rod([-0.80, 3.055, m * 0.045], [-1.15, 3.09, m * 0.02], 0.007, STEEL); k.rod([-0.52, 2.985, m * 0.045], [-0.62, 2.91, m * 0.09], 0.010, IRON); }
  k.rod(b, [-2.3, 3.41, 0], 0.024, IRON, METAL, 12); k.rod([-2.3, 3.41, 0], e, 0.017, IRON, METAL, 12);
  for (const m of [-1, 1]) k.box(0.13, 0.07, 0.008, -3.88, 3.875, m * 0.022, BRASS);
  k.add(new TorusGeometry(0.036, 0.013, 8, 22).translate(-3.90, 3.90, 0), BRASS);
  k.tube([[-3.80, 3.83, 0], [-4.25, 3.2, 0.01], [-4.78, 2.66, 0.02], [-5.02, 2.2, 0.03], [-5.03, 1.7, 0.03]], 0.006, WOOD, PAINT, 30, 5);
}
function coil(k, a, b, r, turns, wire = 0.0055) {
  const [p, q] = [new Vector3(...a), new Vector3(...b)], t = q.clone().sub(p), u = new Vector3(0, 0, 1).cross(t).normalize(), v = t.clone().normalize().cross(u), pts = [];
  for (let i = 0; i <= turns * 8; i++) { const w = (i / 8) * Math.PI * 2; pts.push(p.clone().addScaledVector(t, i / (turns * 8)).addScaledVector(u, r * Math.cos(w)).addScaledVector(v, r * Math.sin(w)).toArray()); }
  k.tube(pts, wire, STEEL, METAL, turns * 9, 5);
}

function below(k) {
  k.box(8.6, 0.09, 1.86, 0, 0.605, 0, IRON, METAL);
  for (const z of [-0.62, 0.62]) k.box(6.0, 0.10, 0.07, 0, 0.53, z, IRON);
  const wheel = new LatheGeometry([[0.045, -0.085], [0.085, -0.085], [0.095, -0.045], [0.12, -0.012], [0.25, 0.012], [0.285, -0.03], [0.30, -0.055], [0.350, -0.055], [0.360, -0.045], [0.363, 0.045], [0.392, 0.058], [0.392, 0.078], [0.375, 0.085], [0.29, 0.085], [0.27, 0.04], [0.12, 0.02], [0.085, 0.06], [0.045, 0.06]].reverse().map((p) => new Vector2(...p)), 40).toNonIndexed();
  wheel.computeVertexNormals(); wheel.rotateX(-Math.PI / 2);
  for (const c of [-2.5, 2.5]) {
    for (const w of [-0.62, 0.62]) {
      const x = c + w; k.rod([x, 0.36, -0.95], [x, 0.36, 0.95], 0.045, STEEL, METAL, 14);
      for (const m of [-1, 1]) {
        const g = wheel.clone(); if (m < 0) g.rotateY(Math.PI); k.add(g.translate(x, 0.36, m * 0.745), IRON);
        k.box(0.19, 0.20, 0.13, x, 0.37, m * 0.93, IRON, METAL, 0.02); k.box(0.13, 0.12, 0.02, x, 0.365, m * 1.0, STEEL, METAL, 0.008); // the bearings
        k.add(new TorusGeometry(0.375, 0.030, 6, 10, 0.9).rotateZ(w < 0 ? -0.45 : Math.PI - 0.45).translate(x, 0.36, m * 0.735), IRON); // brakes
        k.rod([x + (w < 0 ? 0.40 : -0.40), 0.36, m * 0.735], [x + (w < 0 ? 0.36 : -0.36), 0.58, m * 0.735], 0.012, STEEL);
      }
      k.add(new CylinderGeometry(0.19, 0.19, 0.62, 20).rotateX(Math.PI / 2).translate(c + w * 0.48, 0.38, 0), IRON); // the motors
    }
    for (const m of [-1, 1]) {
      const z = m * 0.93;
      k.box(1.62, 0.055, 0.06, c, 0.515, z, IRON); k.box(0.62, 0.05, 0.06, c, 0.235, z, IRON);
      for (const w of [-1, 1]) { k.box(0.40, 0.045, 0.055, c + w * 0.44, 0.268, z, IRON, METAL, 0.006, w * 0.28); coil(k, [c + w * 0.13, 0.27, z], [c + w * 0.13, 0.42, z], 0.042, 4, 0.011); coil(k, [c + w * 0.62, 0.465, z], [c + w * 0.62, 0.50, z], 0.05, 2, 0.011); }
      k.box(0.42, 0.075, 0.09, c, 0.455, z, IRON, METAL, 0.012); for (const w of [-0.24, 0.24]) k.box(0.05, 0.25, 0.05, c + w, 0.375, z, STEEL);
      for (const w of [-0.75, -0.3, 0.3, 0.75]) k.add(new CylinderGeometry(0.018, 0.018, 0.10, 6).translate(c + w, 0.52, z), STEEL);
    }
    k.box(0.22, 0.10, 1.8, c, 0.50, 0, IRON);
  }
  // Air for the brakes, the resistors, and what hangs beside them.
  for (const [x, z] of [[-0.55, 0.62], [0.65, -0.62]]) { k.add(new CapsuleGeometry(0.125, 0.75, 6, 20, 4).rotateZ(Math.PI / 2).translate(x, 0.41, z), IRON, METAL); for (const u of [-0.28, 0.28]) k.add(new TorusGeometry(0.129, 0.009, 6, 24).rotateY(Math.PI / 2).translate(x + u, 0.41, z), STEEL); }
  for (const m of [-1, 1]) { const x = m * 0.62; k.box(0.78, 0.025, 0.36, x, 0.535, m * 0.66, IRON); for (let i = 0; i < 15; i++) k.box(0.014, 0.21, 0.32, x - 0.35 + i * 0.05, 0.42, m * 0.66, IRON, METAL, 0); k.box(0.78, 0.02, 0.36, x, 0.31, m * 0.66, IRON); }
  k.box(0.42, 0.24, 0.30, -0.95, 0.42, -0.70, IRON, METAL, 0.02); k.tube([[-1.4, 0.5, 0.2], [-0.6, 0.47, 0.25], [0.6, 0.47, 0.25], [1.4, 0.5, 0.2]], 0.018, STEEL, METAL, 30, 6);
}

function ends(k) {
  for (const [m, mid] of [[1, ROUND / 4], [-1, (3 * ROUND) / 4]]) {
    const ribs = [[0.535, 0]]; for (let i = 0; i < 4; i++) { const y = 0.545 + i * 0.036; ribs.push([y, 0.045], [y + 0.004, 0.072], [y + 0.016, 0.072], [y + 0.020, 0.045]); } ribs.push([0.69, 0.04], [0.69, 0]);
    k.sweep(ribs, mid - 1.25, mid + 1.25, IRON, METAL, true);
    const x = m * 5.0, y = 1.17; // the lamp
    const cup = new LatheGeometry([[0.0, 0], [0.10, 0], [0.145, 0.02], [0.155, 0.05], [0.155, 0.085], [0.142, 0.092], [0.132, 0.085], [0.128, 0.05]].map((p) => new Vector2(...p)), 32).rotateZ(-Math.PI / 2 * m); k.add(cup.translate(x - m * 0.012, y, 0), BRASS);
    k.add(new SphereGeometry(0.129, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.28, 1).rotateZ(-Math.PI / 2 * m).translate(x + m * 0.045, y, 0), [1, 1, 1], HEAD);
    for (const z of [-0.62, 0.62]) { k.wrap(new CylinderGeometry(0.045, 0.05, 0.05, 16).rotateX(Math.PI / 2).translate(0, 1.30, 0.02), mid + z * 1.15, BRASS, METAL); k.wrap(new SphereGeometry(0.036, 14, 8).scale(1, 1, 0.5).translate(0, 1.30, 0.045), mid + z * 1.15, [1.0, 0.12, 0.05], GLOW); }
    for (const z of [-0.36, 0.36]) { k.wrap(new CylinderGeometry(0.011, 0.011, 0.42, 8, 3).rotateZ(Math.PI / 2).translate(0, 0.98, 0.045), mid + z * 1.35, BRASS, METAL); for (const u of [-0.2, 0.2]) k.wrap(new CylinderGeometry(0.008, 0.008, 0.045, 8).rotateX(Math.PI / 2).translate(u, 0.98, 0.022), mid + z * 1.35, BRASS, METAL); }
    // The coupler, and slats that would push aside who lies on the track.
    k.box(0.34, 0.07, 0.08, m * 4.86, 0.475, 0, IRON); k.add(new CylinderGeometry(0.07, 0.07, 0.10, 16).translate(m * 5.02, 0.475, 0), IRON);
    k.box(0.05, 0.05, 1.56, m * 4.72, 0.50, 0, IRON); k.box(0.04, 0.05, 1.62, m * 4.90, 0.13, 0, SASH, PAINT); k.box(0.035, 0.04, 1.6, m * 4.82, 0.30, 0, SASH, PAINT);
    for (let i = -7; i <= 7; i++) k.rod([m * 4.73, 0.49, i * 0.105], [m * 4.905, 0.12, i * 0.108], 0.010, SASH, PAINT, 6);
    k.add(new LatheGeometry([[0.0, 0.05], [0.05, 0.045], [0.10, 0.02], [0.115, -0.005], [0.11, -0.01]].reverse().map((p) => new Vector2(...p)), 24).rotateX(Math.PI).translate(m * 4.35, 0.52, 0.35), BRASS); // the gong
  }
}

function within(k) {
  k.box(9.0, 0.03, 1.9, 0, 0.675, 0, WOOD, INSIDE, 0); k.box(9.2, 0.02, 1.96, 0, 2.585, 0, CREAM, INSIDE, 0);
  for (let i = -4; i <= 4; i++) { k.box(0.05, 0.035, 1.9, i * 1.02, 2.56, 0, WOOD, INSIDE, 0); if (i % 2) { k.add(new SphereGeometry(0.055, 14, 10).translate(i * 1.02, 2.50, 0), [1.0, 0.72, 0.38], GLOW); k.add(new LatheGeometry([[0.02, 0.06], [0.05, 0.045], [0.10, 0.0]].reverse().map((p) => new Vector2(...p)), 16).translate(i * 1.02, 2.51, 0), BRASS, INSIDE); } }
  const row = [-2.55, -1.7, -0.85, 0.05, 0.9, 1.75, 2.6];
  for (const m of [-1, 1]) for (const x of row) { // seats of slats
    const z = m * 0.68;
    for (let i = 0; i < 5; i++) k.box(0.075, 0.02, 0.60, x + i * 0.088, 1.115 - 0.004 * i * (4 - i), z, WOOD, INSIDE, 0);
    for (let i = 0; i < 6; i++) k.box(0.02, 0.068, 0.60, x - 0.05 - 0.018 * i, 1.19 + i * 0.080, z, WOOD, INSIDE, 0);
    for (const u of [-0.25, 0.25]) { k.box(0.36, 0.03, 0.025, x + 0.17, 1.09, z + u, IRON, INSIDE, 0); k.box(0.03, 0.40, 0.025, x + 0.02, 0.88, z + u, IRON, INSIDE, 0); k.box(0.03, 0.40, 0.025, x + 0.33, 0.88, z + u, IRON, INSIDE, 0); k.box(0.025, 0.55, 0.025, x - 0.09, 1.36, z + u, IRON, INSIDE, 0, 0.21); }
    k.tube([[x - 0.15, 1.62, z - 0.29], [x - 0.17, 1.70, z - 0.24], [x - 0.17, 1.71, z], [x - 0.17, 1.70, z + 0.24], [x - 0.15, 1.62, z + 0.29]], 0.012, BRASS, INSIDE, 16, 6);
  }
  for (const m of [-1, 1]) {
    k.rod([-3.0, 2.36, m * 0.36], [3.0, 2.36, m * 0.36], 0.011, BRASS, INSIDE, 8);
    for (let i = -7; i <= 7; i++) { const x = i * 0.39 + 0.1; k.box(0.018, 0.17, 0.006, x, 2.28, m * 0.36, SASH, INSIDE, 0); k.add(new TorusGeometry(0.042, 0.008, 6, 16).rotateY(Math.PI / 2).translate(x, 2.155, m * 0.36), CREAM, INSIDE); }
    for (const x of [-3.05, 0.45, 3.05]) k.rod([x, 0.69, m * 0.36], [x, 2.57, m * 0.36], 0.014, BRASS, INSIDE, 10);
    // The driver's stand, one at each end.
    k.add(new CylinderGeometry(0.11, 0.13, 0.95, 20).translate(m * 4.35, 1.16, 0.1), IRON, INSIDE); k.add(new CylinderGeometry(0.125, 0.125, 0.03, 20).translate(m * 4.35, 1.65, 0.1), BRASS, INSIDE); k.rod([m * 4.35, 1.69, 0.1], [m * 4.22, 1.70, 0.22], 0.012, BRASS, INSIDE); k.rod([m * 4.45, 0.7, -0.28], [m * 4.45, 1.6, -0.28], 0.018, BRASS, INSIDE); k.add(new TorusGeometry(0.14, 0.012, 8, 24).rotateX(Math.PI / 2).translate(m * 4.45, 1.60, -0.28), BRASS, INSIDE);
  }
  // Those aboard, made like the ones on the platform.
  const who = (x, y, z, c, h = 0.62) => { k.add(new LatheGeometry([[0.17, 0], [0.175, 0.05], [0.12, 0.6 * h], [0.055, 0.86 * h], [0.05, h]].map((p) => new Vector2(...p)), 18).translate(x, y, z), c, INSIDE); k.add(new SphereGeometry(0.105, 18, 14).translate(x, y + h + 0.07, z), c, INSIDE); };
  who(-1.45, 1.13, 0.62, [0.10, 0.22, 0.36]); who(-1.45, 1.13, 0.86 - 0.02, [0.55, 0.36, 0.12], 0.46); who(1.15, 1.13, 0.70, [0.36, 0.30, 0.24]); who(0.30, 1.13, -0.70, [0.30, 0.07, 0.10]); who(-2.30, 1.13, -0.66, [0.16, 0.28, 0.16]); who(2.0, 1.13, -0.72, [0.52, 0.44, 0.30], 0.56);
  who(4.0, 0.69, 0.1, [0.05, 0.06, 0.12], 1.22);
}

/** The car: { body, panes }, each one geometry with position, normal and aCol (colour, and what kind of surface). */
export function trolley() {
  const k = new Kit(); walls(k); roof(k); below(k); ends(k); within(k);
  return { body: pack(mergeGeometries(k.parts)), panes: pack(mergeGeometries(k.panes)) };
}
function pack(g) {
  for (const [name, n] of [['normal', 3], ['aCol', 4]]) { const a = g.attributes[name], q = new Int16Array(a.count * 4); for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) q[4 * i + c] = Math.round(32767 * Math.max(-1, Math.min(1, a.array[i * n + c]))); g.setAttribute(name, new BufferAttribute(q, 4, true)); }
  return g;
}
