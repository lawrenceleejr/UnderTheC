// The cockpit around you: the window frame, the dashboard with its switches, a stick and a lever. It is at rest with
// you; only the light that falls into it has gone through your motion and through gravity. Here are the shapes;
// what they are made of is in wear.js, and the light in lamps.js.
import { BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, CatmullRomCurve3, CylinderGeometry, Euler, LatheGeometry, Matrix4, PlaneGeometry, Quaternion, SphereGeometry, TubeGeometry, Vector2, Vector3 } from 'three';
import { HELM } from './helm.js';
import { assemble, chart, DASH, HALF, MID, model, OVER, paint, rise, SPOTS } from './lamps.js';
import { BEAM, DRIVE, KEYS, LAMP, LEATHER, METAL, OVERHEAD, PAINT, PULSE, RUBBER, SHELL, SWITCHES } from './wear.js';

const [LIGHT, BLACK, DARK, STEEL, BRASS, TAN] = [[0.075, 0.078, 0.080], [0.012, 0.012, 0.013], [0.038, 0.039, 0.042], [0.34, 0.345, 0.35], [0.36, 0.25, 0.14], [0.050, 0.024, 0.015]];
const WARM = [0.42, 0.17, 0.045], TEAL = [0.03, 0.30, 0.26], RED = [0.9, 0.06, 0.02], GREY = [0.06, 0.056, 0.05];

/* ---------- shapes ---------- */
function shape(p, idx, n = null) { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(idx); if (n) g.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3)); else g.computeVertexNormals(); return g; }
function surface(nu, nv, f) {
  const [p, idx] = [[], []];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(...f(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); }
  return shape(p, idx);
}
/** The same, leaning toward the eye. */
function facing(g) { const P = g.attributes.position, N = g.attributes.normal; let t = 0; for (let i = 0; i < P.count; i++) t -= P.getX(i) * N.getX(i) + P.getY(i) * N.getY(i) + P.getZ(i) * N.getZ(i); if (t < 0) for (let i = 0; i < 3 * P.count; i++) N.array[i] *= -1; return g; }
const V = (p) => new Vector3(...p), curve = (points) => new CatmullRomCurve3(points.map(V)), lathe = (points, n) => new LatheGeometry(points.map((q) => new Vector2(...q)), n);
const tube = (points, r, c, of, n = 40, m = 6) => paint(new TubeGeometry(curve(points), n, r, m), c, of);
/** A bar of the window along a curve, half W wide: rubber, a beveled face with a groove in it (that is only drawn), rubber. A row of bolts on both sides, about 11 cm apart. */
function beam(points, W, n) {
  const line = curve(points), long = line.getLength(), pitch = long / Math.max(1, Math.round(long / 0.11)), [p, nn, idx, uv, at01] = [[], [], [], [], []];
  const side = [[-W - 0.005, -0.018], [-W - 0.005, -0.003], null, [-W, 0.002], [-W + 0.006, 0.010], null, [-W + 0.006, 0.010], [W - 0.006, 0.010], null, [W - 0.006, 0.010], [W, 0.002], null, [W + 0.005, -0.003], [W + 0.005, -0.018]];
  const rows = []; let far = 0; for (let k = 0, s = 0; k < side.length; k++) { if (!side[k]) continue; if (side[k - 1]) { const [a, b] = [side[k - 1], side[k]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; rows.push([...a, ...m, far], [...b, ...m, far + l]); far += l; s++; } }
  for (let i = 0; i <= n; i++) {
    const o = line.getPointAt(i / n), t = line.getTangentAt(i / n), e = o.clone().negate(); e.addScaledVector(t, -e.dot(t)).normalize(); const s = new Vector3().crossVectors(t, e);
    for (const [a, b, x, y, v] of rows) { const q = o.clone().addScaledVector(s, a).addScaledVector(e, b), d = s.clone().multiplyScalar(x).addScaledVector(e, y); p.push(q.x, q.y, q.z); nn.push(d.x, d.y, d.z); uv.push([(long * i) / n, a, W, pitch]); at01.push([v / far, i / n]); }
  }
  const R = rows.length; for (let i = 0; i < n; i++) for (let k = 0; k + 1 < R; k += 2) { const a = i * R + k; idx.push(a, a + 1, a + R, a + 1, a + R + 1, a + R); }
  return paint(chart(shape(p, idx, nn), R, far / 0.0012, long / 0.0014, (i) => at01[i]), LIGHT, BEAM, (i) => uv[i]);
}
/** The frame of the window: a pillar on both sides and a bar across. In a headset the pillars stand far out and the bar is high up. */
function frame(way, top, W) {
  const parts = [], line = (s) => way.map(([x, y, z]) => [s * x, y, z]), corner = top[0];
  for (const s of [-1, 1]) parts.push(beam(line(s), W, 26));
  parts.push(beam([...top.map(([x, y, z]) => [-x, y, z]), ...top.slice(0, -1).reverse()], W * 0.8, 14));
  for (const s of [-1, 1]) { // where they meet
    const p = V([s * corner[0], corner[1], corner[2]]), e = p.clone().negate().normalize(), q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), e), o = p.addScaledVector(e, 0.003), on = (g, c, of, up) => parts.push(paint(g.applyQuaternion(q).translate(...o.clone().addScaledVector(e, up).toArray()), c, of));
    on(lathe([[W * 1.62, -0.006], [W * 1.6, 0.002], [W * 1.45, 0.010], [W * 1.05, 0.0125], [W * 0.95, 0.013], [0.0001, 0.013]], 24), DARK, PAINT, 0); on(lathe([[W * 0.62, 0], [W * 0.62, 0.005], [W * 0.5, 0.007], [0.0001, 0.007]], 6), STEEL, METAL, 0.013);
  }
  return parts;
}
const NEAR = [[[1.05, -0.60, -0.66], [0.90, 0.05, -0.86], [0.60, 0.50, -0.84], [0.45, 0.80, -0.25], [0.40, 0.90, 0.5]], [[0.60, 0.50, -0.84], [0.32, 0.545, -0.90], [0, 0.565, -0.92]], 0.026];
const WIDE = [[[1.10, -0.52, -0.58], [1.10, -0.20, -0.69], [1.06, 0.20, -0.72], [0.90, 0.58, -0.66], [0.70, 0.80, -0.50], [0.655, 0.875, -0.395]], [[0.70, 0.80, -0.50], [0.38, 0.855, -0.66], [0, 0.875, -0.72]], 0.022];

/** On a screen one sees the frame, and of the dashboard only the top, at the lower edge of the picture. */
export const ledge = () => model(() => {
  const squared = (a, n) => [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** n, Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** n], [nu, nv] = [40, 18];
  const hood = facing(surface(nu, nv, (s, t) => { const u = s * 2 - 1, [a, b] = squared(t * Math.PI - 0.15, 0.45); return [1.30 * u, -0.575 + 0.075 * u * u + 0.085 * b, -0.98 + 0.50 * u * u + 0.16 * a]; }));
  const line = (lift, out) => [[-0.92, -0.462, -0.66], [-0.5, -0.468, -0.93], [0, -0.470, -1.02], [0.5, -0.468, -0.93], [0.92, -0.462, -0.66]].map(([x, y, z]) => [x, y - 0.012 + lift, z + 0.04 + out]);
  const parts = [
    ...frame(...NEAR),
    paint(chart(hood, nu + 1, 1900, 340), [0.018, 0.0185, 0.020], LEATHER, (i) => { const u = (i % (nu + 1)) / nu, v = Math.floor(i / (nu + 1)) / nv, z = hood.attributes.position.getZ(i) - (-0.98 + 0.50 * (2 * u - 1) ** 2); return [2.9 * u, 0.5 * v, z - 0.085]; }),
    (() => { const g = facing(surface(40, 8, (s, t) => { const u = s * 2 - 1; return [1.30 * u, -0.60 + 0.075 * u * u - 1.1 * t, -0.98 + 0.50 * u * u + 0.10 - 0.05 * t]; })); return paint(chart(g, 41, 1200, 440), LIGHT, SHELL, (i) => [2.9 * ((i % 41) / 40) - 1.45, 1.1 * (Math.floor(i / 41) / 8) - 0.06, 9, 0]); })(), // down to the floor: one sees it on a telephone held upright
    tube(line(0, 0), 0.0024, WARM, DRIVE, 40),
  ];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) parts.push(tube([[s * (0.18 + i * 0.09), -0.489, -0.93 + 0.03 * i], [s * (0.22 + i * 0.09), -0.489, -0.92 + 0.03 * i]], 0.0022, i === 1 ? TEAL : WARM, LAMP, 4));
  return assemble(parts);
});

/* ---------- the dashboard ---------- */
const [CT, ST] = [Math.cos(DASH.tilt), -Math.sin(DASH.tilt)], TAN_ = Math.tan(DASH.yaw), far = (x) => DASH.side + (x - DASH.x) * TAN_, CORNER = DASH.x - (DASH.side - DASH.z) / TAN_, [A, B] = [0.235, 0.332];
/** In plan: straight across the middle, then along the screens at the sides, with round corners. u: m along x, right half. [x, z, rad] */
function plan(u) {
  if (u <= A) return [u, DASH.z, 0];
  if (u >= B) return [u, far(u), DASH.yaw];
  const t = (u - A) / (B - A), m = (a, b, c) => (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c;
  return [m(A, CORNER, B), m(DASH.z, DASH.z, far(B)), Math.atan2(2 * t * (far(B) - DASH.z), 2 * (1 - t) * (CORNER - A) + 2 * t * (B - CORNER))];
}
/** How a flat thing lies on the band there, `out` m in front of it: it leans back, turns to you, and rises with the dashboard. */
function seat(u, out = -0.006) {
  const s = Math.sign(u) || 1, [x, z, a] = plan(Math.abs(u)), up = ((rise(x + 1e-3) - rise(x - 1e-3)) / 2e-3) * Math.cos(a);
  const X = new Vector3(Math.cos(a), s * up, s * Math.sin(a)).normalize(), F = new Vector3(s * ST * Math.sin(a), CT, -ST * Math.cos(a)), N = new Vector3().crossVectors(X, F).normalize(), Y = new Vector3().crossVectors(N, X);
  return new Matrix4().makeBasis(X, Y, N).setPosition(s * x + N.x * out, DASH.y + rise(x) + N.y * out, z + N.z * out);
}
/** The screens of the dashboard, for a headset (xr.js draws them): m from the eyes; rad. */
export const SCREENS = Object.fromEntries([['left', -DASH.x, 0.46], ['mid', 0, 0.45], ['right', DASH.x, 0.46]].map(([k, u, w]) => { const m = seat(u, 0), p = new Vector3().setFromMatrixPosition(m), e = new Euler().setFromRotationMatrix(m, 'YXZ'); return [k, { x: p.x, y: p.y, z: p.z, yaw: e.y, tilt: e.x, roll: e.z, w, h: 0.174 }]; }));

/** A rounded rectangle, half w by h, as a ring of sides: [smaller by, height] from its outer edge inward; each side has its own corners, so that the edges are crisp. */
function rim(w, h, r, steps, M = 16) {
  const [p, idx] = [[], []], ring = (by, z) => { const [a, b, q] = [w - by, h - by, Math.max(r - by, 0.0008)]; for (let i = 0; i < M; i++) { const t = ((i + 0.5) / M) * 2 * Math.PI, [C, S] = [Math.cos(t), Math.sin(t)]; p.push(Math.sign(C) * (a - q) + q * C, Math.sign(S) * (b - q) + q * S, z); } };
  for (let k = 0; k + 1 < steps.length; k++) { const o = p.length / 3; ring(...steps[k]); ring(...steps[k + 1]); for (let i = 0; i < M; i++) { const j = (i + 1) % M; idx.push(o + i, o + j, o + M + i, o + j, o + M + j, o + M + i); } }
  return shape(p, idx);
}
/** What holds the screens: one console from wall to wall, bent round the seat and low in the middle. Its shape is a single
 *  profile, drawn along their line: a thin hood with a strip of light under its lip, a band of brushed metal with the screens
 *  and the switches, a padded edge for the hands, and a front of painted panels down to the floor. */
export const dashboard = () => model(() => {
  const parts = frame(...WIDE), end = 1.42, { y: Y0 } = DASH;
  const US = [0, 0.12, A, ...Array.from({ length: 7 }, (_, i) => A + ((B - A) * (i + 1)) / 8), B, 0.42, 0.54, 0.66, 0.78, 0.88, 0.98, 1.06, 1.14, 1.22, 1.30, end], us = [...US.slice(1).reverse().map((u) => -u), ...US];
  const wall = (y, z) => HALF[0] * Math.max(0, 1 - ((y - MID[1]) / HALF[1]) ** 4 - ((z - MID[2]) / HALF[2]) ** 4) ** 0.25 + 0.004, spot3 = (u, d, h) => { const [x, z, b] = plan(u), w = loose(d, h), a = b + (DASH.yaw * smooth01((u - 0.046) / 0.424) - b) * w; return [x - d * Math.sin(a), Y0 + rise(x) + w * (swell(x) - rise(x)) + h, z + d * Math.cos(a)]; };
  // The band goes straight behind each screen. The hood and the padded edge round off its corners.
  const smooth01 = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); }, loose = (d, h) => Math.max(0, Math.min(1, h > 0.089 ? (h - 0.090) / 0.009 : d < -0.08 ? 1 : h < -0.094 ? (d - 0.055) / 0.05 : 0));
  const swell = (x) => { const t = (x - 0.046) / 0.37; return t <= 0 ? 0 : t >= 1 ? rise(x) : 0.0703 * t * t / 2; };
  const at = (u, d, h) => { let q = Math.abs(u), p = spot3(q, d, h); if (q > 0.9 && p[0] > wall(p[1], p[2])) { let lo = 0.7; for (let i = 0; i < 14; i++) { const m = (lo + q) / 2; p = spot3(m, d, h); if (p[0] > wall(p[1], p[2])) q = m; else lo = m; } } return [Math.sign(u) * p[0], p[1], p[2]]; }; // it ends at the wall of the pod
  const face = (t, out = 0) => [-t * ST + out * CT, t * CT + out * ST]; // up the band, and out of it
  // The strip of light, in the profile, and what it gives to a point there that faces m.
  const strips = [[-0.006, 0.0935, 0.0052]], warm = (d, h, m) => strips.reduce((t, [a, b, k]) => { const [x, y] = [a - d, b - h], l = Math.hypot(x, y) + 0.004; return t + (h < 0.0945 && h > -0.14) * (k * Math.max(0.12, (x * m[0] + y * m[1]) / l)) / l; }, 0);
  const along = us.map(() => 0); for (let i = 1; i < us.length; i++) { const [a, b] = [at(us[i - 1], 0, 0), at(us[i], 0, 0)]; along[i] = along[i - 1] + Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); } const half = along[us.length - 1] / 2;
  const cut = [0, us.indexOf(-A), us.indexOf(A), us.length - 1];
  const sweep = (profile, c, of, { smooth = true, seam = null, fine = 3, cell = 0.001 } = {}) => {
    const line = smooth ? new CatmullRomCurve3(profile.map(([d, h]) => new Vector3(d, h, 0))).getPoints(profile.length * fine).map((p) => [p.x, p.y]) : profile, M = line.length, far = [0];
    for (let i = 1; i < M; i++) far.push(far[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const sewn = seam === null ? null : far[line.reduce((b, p, i) => (Math.hypot(p[0] - seam[0], p[1] - seam[1]) < Math.hypot(line[b][0] - seam[0], line[b][1] - seam[1]) ? i : b), 0)];
    const lean = line.map((_, i) => { const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(M - 1, i + 1)]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    const all = facing(surface(us.length - 1, M - 1, (s, t) => at(us[Math.round(s * (us.length - 1))], ...line[Math.round(t * (M - 1))]))), P = all.attributes.position, N = all.attributes.normal;
    for (let k = 0; k < 3; k++) { // in three parts, that each has room on the sheet
      const [a, b] = [cut[k], cut[k + 1]], n = b - a + 1, p = [], nn = [], idx = []; for (let j = 0; j < M; j++) for (let i = a; i <= b; i++) { const q = j * us.length + i; p.push(P.getX(q), P.getY(q), P.getZ(q)); nn.push(N.getX(q), N.getY(q), N.getZ(q)); if (j && i > a) { const o = j * n + i - a; idx.push(o - n - 1, o - n, o - 1, o - n, o, o - 1); } }
      const long = along[b] - along[a];
      parts.push(paint(chart(shape(p, idx, nn), n, long / cell, far[M - 1] / cell, (i) => [(along[a + (i % n)] - along[a]) / long, far[Math.floor(i / n)] / far[M - 1]]), c, of, (i) => { const [u, v] = [a + (i % n), Math.floor(i / n)]; return [along[u] - half, far[v], sewn === null ? 9 : far[v] - sewn, warm(...line[v], lean[v])]; }));
    }
  };
  const strip = (d, h, r, c, of) => parts.push(paint(new TubeGeometry(curve(us.map((u) => at(u, d, h)).filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[2] - a[i - 1][2]) > 1e-3)), 64, r, 5), c, of));
  sweep([[-0.34, -0.30], [-0.20, -0.04], [-0.105, 0.078], [-0.050, 0.110], [-0.012, 0.117], [0.010, 0.1115], [0.011, 0.1035], [-0.004, 0.0985]], [0.014, 0.0145, 0.016], LEATHER, { seam: [-0.030, 0.1145], fine: 2, cell: 0.0016 });
  sweep([[-0.004, 0.0985], face(0.108, -0.006)], BLACK, RUBBER, { smooth: false, cell: 0.004 });
  sweep([face(0.108, -0.006), face(0.054, -0.006), face(0, -0.006), face(-0.054, -0.006), face(-0.108, -0.006)], [0.10, 0.105, 0.11], METAL, { smooth: false, cell: 0.0012 });
  sweep([face(-0.108, -0.006), [0.072, -0.096], [0.118, -0.097], [0.160, -0.106], [0.177, -0.128], [0.162, -0.156], [0.118, -0.168]], TAN, LEATHER, { seam: [0.106, -0.096], cell: 0.0009 });
  sweep([[0.118, -0.168], [0.105, -0.184], [0.066, -0.227], [0.034, -0.30], [0.006, -0.42], [-0.01, -0.62]], LIGHT, SHELL, { fine: 1, cell: 0.0024 });
  strip(...face(0.1055, -0.003), 0.0016, STEEL, METAL); strip(...face(-0.1055, -0.003), 0.0020, BRASS, METAL);
  strip(-0.006, 0.0935, 0.0017, WARM, LAMP);

  const on = (m) => (g, c, of, x = 0, y = 0, z = 0, uv = null) => { parts.push(paint(g.translate(x, y, z), c, of, uv).applyMatrix4(m)); };
  /** A panel of switches, w × h: its face is all in the map (wear.js), and only its edge is a shape. */
  const plate = (set, w, h, of, k = 0, cell = 0.0006, c = [0.040, 0.042, 0.045]) => { set(chart(new PlaneGeometry(w, h), 2, w / cell, h / cell), c, of, 0, 0, 0.003, (i) => [(i % 2 - 0.5) * w, (0.5 - (i >> 1)) * h, k, 0]); set(rim(w / 2 + 0.002, h / 2 + 0.002, 0.003, [[0, -0.002], [0.002, 0.003]], 8), c, PAINT); };
  const knob = (set, r, x, y) => { set(lathe([[r * 1.12, 0], [r * 1.10, 0.004], [r, 0.0055], [r * 0.96, 0.0155], [r * 0.86, 0.0175], [0.0001, 0.0178]], 18).rotateX(Math.PI / 2), [0.20, 0.205, 0.21], METAL, x, y, 0.003); set(new PlaneGeometry(0.0016, r * 0.62), WARM, LAMP, x, y + r * 0.5, 0.0212); };
  const toggle = (set, x, y, up) => set(lathe([[0.0016, 0], [0.0018, 0.007], [0.0031, 0.0165], [0.0026, 0.0195], [0.0001, 0.0205]], 7).rotateX(up ? 1.0 : 2.15), STEEL, METAL, x, y, 0.004);

  // Around each screen a deep frame.
  for (const [u, s] of [[-DASH.x, SCREENS.left], [0, SCREENS.mid], [DASH.x, SCREENS.right]]) {
    const set = on(seat(u, 0)), [w, h] = [s.w / 2 + 0.010, s.h / 2 + 0.011];
    set(rim(w, h, 0.011, [[0, -0.008], [0, 0.0035], [0.0020, 0.0058]], 20), [0.20, 0.205, 0.215], METAL); set(rim(w - 0.0020, h - 0.0020, 0.0095, [[0, 0.0058], [0.0060, 0.0054], [0.0110, 0.0006]], 20), [0.030, 0.031, 0.034], PAINT);
  }
  on(seat(-0.284))(new PlaneGeometry(0.0042, 0.0042), RED, PULSE, -0.0095, 0.072, 0.0042); // one that swells
  for (const s of [-1, 1]) {
    // Between the screens: switches with their lamps, and a knob.
    const set = on(seat(s * 0.284)); plate(set, 0.062, 0.196, SWITCHES, s > 0 ? 1 : 0);
    for (let i = 0; i < 4; i++) toggle(set, 0.006, 0.072 - i * 0.030, (i + (s > 0 ? 1 : 0)) % 3 !== 0);
    knob(set, 0.0105, 0, -0.066);
    // Out at the sides: keys, a grille, and two larger knobs.
    const out = on(seat(s * 0.875)); plate(out, 0.150, 0.196, KEYS, s > 0 ? 1 : 0); for (const x of [-0.036, 0.036]) knob(out, 0.0135, x, -0.066);
  }
  // Overhead, in front of the edge of the roof: a panel of switches one looks up to.
  const top = on(new Matrix4().makeRotationX(OVER.turn).setPosition(0, OVER.y, OVER.z)), low = on(new Matrix4().makeRotationX(OVER.turn).setPosition(0, OVER.y, OVER.z).multiply(new Matrix4().makeTranslation(0, 0, 0.0135)));
  top(rim(0.205, 0.105, 0.022, [[0.010, -0.030], [0, -0.022], [0, 0.008], [0.004, 0.0135], [0.030, 0.0135]]), LIGHT, PAINT); plate(low, 0.380, 0.180, OVERHEAD, 0, 0.0008);
  for (const x of [-1, 0, 1]) for (let i = 0; i < 4; i++) toggle(low, x * 0.13 - 0.039 + i * 0.030, 0.056, (i + x * 2 + 3) % 3 !== 0);
  for (const x of [-0.13, -0.045, 0.045, 0.13]) knob(low, 0.0115, x, -0.052);
  for (const [[x, y, z], to] of SPOTS) { // under it two small lamps, which are out
    const e = V(to).sub(V([x, y, z])).normalize(), q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), e), piece = (g, c, of) => parts.push(paint(g.applyQuaternion(q).translate(x, y, z), c, of));
    piece(lathe([[0.0001, -0.046], [0.013, -0.046], [0.0165, -0.040], [0.0175, 0.004], [0.0205, 0.010], [0.0205, 0.016], [0.0175, 0.016], [0.0150, 0.001]], 16), DARK, PAINT); piece(new CylinderGeometry(0.0150, 0.0150, 0.001, 12).translate(0, 0.002, 0), [0.02, 0.02, 0.02], PAINT);
    parts.push(tube([[x, y + 0.020, z - 0.012], [x, y + 0.040, z - 0.004], [x, y + 0.062, z + 0.020]], 0.006, STEEL, METAL, 5));
  }
  // At the ends of the arms of the seat: a stick to steer, and a lever for the engines.
  const arm = (x) => (g, c, of) => parts.push(paint(g.translate(x, HELM.y, HELM.z), c, of)), stick = arm(HELM.x), lever = arm(-HELM.x);
  const sewn = (g, cols, round, long) => { const { uv } = g.attributes, at = Array.from({ length: uv.count }, (_, i) => [uv.getX(i), uv.getY(i)]); return [chart(g, cols, long / 0.001, round / 0.001, (i) => [at[i][1], at[i][0]]), (i) => [at[i][1] * long, at[i][0] * round, (at[i][0] - 0.25) * round, 0]]; };
  const grip = (add, g, cols, round, long, move, c) => { const [h, uv] = sewn(g, cols, round, long); parts.push(paint(move(h).translate(add, HELM.y, HELM.z), c, LEATHER, uv)); };
  stick(lathe([[0.033, -0.005], [0.030, 0.005], [0.0001, 0.005]], 20), DARK, PAINT); stick(lathe([[0.027, 0.005], [0.026, 0.010], [0.020, 0.013], [0.0225, 0.018], [0.016, 0.022], [0.018, 0.026], [0.012, 0.030], [0.009, 0.036]], 16), BLACK, RUBBER);
  grip(HELM.x, lathe([[0.009, 0.034], [0.019, 0.038], [0.0200, 0.044], [0.0155, 0.052], [0.0172, 0.072], [0.0160, 0.090], [0.0176, 0.108], [0.0190, 0.124], [0.0160, 0.136], [0.0001, 0.140]], 18), 10, 0.11, 0.13, (g) => g.scale(0.92, 1, 1.15).rotateX(-0.12), DARK);
  stick(new CylinderGeometry(0.0062, 0.0062, 0.006, 12).rotateX(0.5).translate(0.004, 0.139, -0.008), [0.30, 0.025, 0.012], PAINT); stick(new CylinderGeometry(0.0045, 0.0052, 0.007, 10).rotateX(0.5).translate(-0.009, 0.137, -0.008), STEEL, METAL);
  lever(rim(0.031, 0.060, 0.008, [[0, -0.006], [0, 0.007], [0.003, 0.010], [0.0305, 0.010]]).rotateX(-Math.PI / 2), DARK, PAINT); lever(new BoxGeometry(0.008, 0.0015, 0.086).translate(0, 0.0102, 0), BLACK, RUBBER);
  lever(new BoxGeometry(0.0055, 0.082, 0.014).translate(0, 0.045, 0).rotateX(-0.42), STEEL, METAL); lever(new CapsuleGeometry(0.0125, 0.048, 4, 14).rotateZ(Math.PI / 2).translate(0, 0.088, 0).rotateX(-0.42), DARK, LEATHER);
  for (let i = 0; i < 7; i++) lever(new PlaneGeometry(0.007, 0.0011).rotateX(-Math.PI / 2).translate(0.0165, 0.0106, -0.036 + i * 0.012), i === 6 ? RED : GREY, LAMP);
  return assemble(parts);
});
