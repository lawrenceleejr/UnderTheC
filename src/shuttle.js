// Your ship from outside: a small shuttle, as a model. One sees it only as it falls into a hole, so it is built when
// somebody falls in. Its axes: x to the right, y up, z backwards; about 1.7 long.
import { Color, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CapsuleGeometry, CatmullRomCurve3, CylinderGeometry, LatheGeometry, Matrix3, Matrix4, Mesh, NearestFilter, OrthographicCamera, Quaternion, RepeatWrapping, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3, WebGLRenderTarget } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rel, COLOUR } from './glsl.js';
import * as R from './relativity.js';

/** What the shader does with a surface: the painted hull has its colours from a picture. */
const [HULL, PLAIN, GLASS, GLOW, STROBE] = [0, 1, 2, 3, 4];
const [WHITE, STEEL, DARK, BLACK, RED] = [[0.62, 0.63, 0.64], [0.44, 0.45, 0.47], [0.085, 0.09, 0.10], [0.018, 0.019, 0.022], [0.50, 0.035, 0.02]];

/* ---------- the hull: a rounded outline that changes along the ship ---------- */
const AT = [-0.80, -0.55, -0.20, 0.20, 0.40, 0.58, 0.72, 0.82, 0.875]; // forwards
const SHAPE = {
  roof: [0.212, 0.234, 0.240, 0.240, 0.232, 0.142, 0.040, -0.048, -0.092], roofW: [0.196, 0.212, 0.218, 0.218, 0.212, 0.192, 0.160, 0.118, 0.066],
  sh: [0.132, 0.150, 0.155, 0.155, 0.148, 0.066, -0.022, -0.084, -0.108], shW: [0.262, 0.284, 0.290, 0.290, 0.284, 0.262, 0.226, 0.170, 0.094],
  belt: [-0.055, -0.060, -0.060, -0.060, -0.062, -0.072, -0.088, -0.108, -0.119], beltW: [0.312, 0.342, 0.350, 0.350, 0.345, 0.324, 0.284, 0.214, 0.116],
  floor: [-0.160, -0.196, -0.205, -0.205, -0.203, -0.194, -0.180, -0.158, -0.138], floorW: [0.246, 0.278, 0.288, 0.288, 0.284, 0.264, 0.224, 0.160, 0.080],
};
const curve = (ys, f) => {
  let i = 0; while (i < AT.length - 2 && f > AT[i + 1]) i++;
  const slope = (k) => { const a = Math.max(k - 1, 0), b = Math.min(k + 1, AT.length - 1); return (ys[b] - ys[a]) / (AT[b] - AT[a]); }, w = AT[i + 1] - AT[i], t = (f - AT[i]) / w, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * w * slope(i) + (3 * t2 - 2 * t3) * ys[i + 1] + (t3 - t2) * w * slope(i + 1);
};
/** Where the corners are, going round from the middle of the floor to that of the roof, half a turn. */
const CORNER = [0, 0.09, 0.19, 0.37, 0.43, 0.5], ROUND = [0, 0.022, 0.012, 0.020, 0.016, 0];
function skin(u, f) {
  u -= Math.floor(u); const side = u > 0.5 ? -1 : 1; if (u > 0.5) u = 1 - u;
  const s = Object.fromEntries(Object.entries(SHAPE).map(([k, v]) => [k, curve(v, f)]));
  const p = [[0, s.floor], [s.floorW, s.floor], [s.beltW, s.belt], [s.shW, s.sh], [s.roofW, s.roof], [0, s.roof + 0.012 * s.roofW / 0.2]];
  let i = 0; while (i < 4 && u > CORNER[i + 1]) i++;
  const on = (k, t) => [p[k][0] + (p[k + 1][0] - p[k][0]) * t, p[k][1] + (p[k + 1][1] - p[k][1]) * t], t = (u - CORNER[i]) / (CORNER[i + 1] - CORNER[i]);
  let q = on(i, t);
  for (const k of [i, i + 1]) if (ROUND[k] && Math.abs(u - CORNER[k]) < ROUND[k]) { // round it off
    const r = ROUND[k], v = (u - CORNER[k]) / r * 0.5 + 0.5, a = on(k - 1, 1 - r / (CORNER[k] - CORNER[k - 1])), b = on(k, r / (CORNER[k + 1] - CORNER[k])), c = p[k];
    q = [0, 1].map((j) => (1 - v) ** 2 * a[j] + 2 * v * (1 - v) * c[j] + v * v * b[j]);
  }
  return new Vector3(side * q[0], q[1], -f);
}
/** Point, outward, and how far one gets for a step of u and f. */
function onSkin(u, f, off = 0) {
  const e = 0.002, p = skin(u, f), a = skin(u + e, f).sub(skin(u - e, f)), b = skin(u, Math.min(f + e, 0.874)).sub(skin(u, Math.max(f - e, -0.80)));
  const n = a.clone().cross(b).normalize(); if (n.dot(new Vector3(p.x, p.y - 0.01, 0)) < 0) n.negate();
  return { p: p.addScaledVector(n, off), n, du: a.length() / (2 * e), df: b.length() / (Math.min(f + e, 0.874) - Math.max(f - e, -0.80)) };
}

/* ---------- putting it together ---------- */
class Kit {
  parts = [];
  add(g, c, { kind = PLAIN, rough = 0.45, metal = 0 } = {}) {
    const n = g.attributes.position.count, fill = (v) => { const a = new Float32Array(n * v.length); for (let i = 0; i < n; i++) a.set(v, i * v.length); return new BufferAttribute(a, v.length); };
    if (!g.index) g.setIndex([...Array(n).keys()]);
    if (!g.attributes.uv) g.setAttribute('uv', fill([0, 0]));
    g.setAttribute('aCol', fill([...c, kind])); g.setAttribute('aMat', fill([rough, metal])); this.parts.push(g); return this;
  }
  /** Any part, and its like on the other side. */
  both(make, c, m) { for (const s of [1, -1]) this.add(make(s), c, m); return this; }
  tube(points, r, c, m, n = 40) { return this.add(new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), n, r, 12), c, m); }
  /** A sheet of nu × nv from a function of 0..1, 0..1. */
  sheet(nu, nv, f, c, m) {
    const p = [], uv = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const v = f(i / nu, j / nv); p.push(v.x, v.y, v.z); uv.push(i / nu, j / nv); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx); g.computeVertexNormals(); return this.add(g, c, m);
  }
  /** On the hull: a rounded window, w × h, tapered; the frame around it; or only a groove. */
  outline(u, f, w, h, r, skew = 0, taper = 0) {
    const { du, df } = onSkin(u, f), pts = [];
    for (let i = 0; i < 72; i++) { const a = (i / 72) * 2 * Math.PI, [c, s] = [Math.cos(a), Math.sin(a)], k = 2 / (2 + 6 * (1 - r)); pts.push([Math.sign(c) * Math.abs(c) ** k * w, Math.sign(s) * Math.abs(s) ** k * h]); }
    return (i, grow, off) => { const [a, b] = pts[((i % 72) + 72) % 72], g = [a + Math.sign(a) * grow * Math.min(1, Math.abs(a) / w + 0.15), b + Math.sign(b) * grow * Math.min(1, Math.abs(b) / h + 0.15)], y = g[1] * (1 + taper * g[0] / w); return onSkin(u + y / du, f + (g[0] + skew * g[1]) / df, off).p; };
  }
  window(u, f, w, h, { r = 0.45, skew = 0, taper = 0, frame = 0.009, colour = DARK, glass = true, kind = GLASS } = {}) {
    const at = this.outline(u, f, w, h, r, skew, taper), centre = at(0, 0, 0).add(at(36, 0, 0)).multiplyScalar(0.5);
    if (glass) this.sheet(72, 10, (s, t) => { const i = Math.round(s * 72), k = (1 - t) * 0.999, q = this.outline_(u, f, w, h, r, skew, taper, i, k); return q; }, BLACK, { kind, rough: 0.04 });
    const P = [[-0.001, 0.0006], [0.0005, 0.0052], [0.35 * frame, 0.0064], [0.75 * frame, 0.0058], [frame, 0.0002]];
    this.sheet(72, 4, (s, t) => at(Math.round(s * 72), ...P[Math.round(t * 4)]), colour, { rough: 0.35, metal: 0.6 });
    return centre;
  }
  outline_(u, f, w, h, r, skew, taper, i, k) { const { du, df } = this.memo?.key === `${u}${f}` ? this.memo : (this.memo = { key: `${u}${f}`, ...onSkin(u, f) }), a = ((i % 72) / 72) * 2 * Math.PI, e = 2 / (2 + 6 * (1 - r)), [c, s] = [Math.cos(a), Math.sin(a)], x = Math.sign(c) * Math.abs(c) ** e * w * k, y0 = Math.sign(s) * Math.abs(s) ** e * h * k, y = y0 * (1 + taper * x / w); return onSkin(u + y / du, f + (x + skew * y0) / df, 0.0012).p; }
  groove(u, f, w, h, r, wide = 0.0022) { const at = this.outline(u, f, w, h, r); return this.sheet(72, 1, (s, t) => at(Math.round(s * 72), (t - 0.5) * 2 * wide, 0.0009), BLACK, { rough: 0.8 }); }
}
const lathe = (profile, n = 72) => new LatheGeometry(profile.map(([f, r]) => new Vector2(Math.max(r, 1e-5), f)), n).rotateX(-Math.PI / 2); // profile: forwards, radius
const place = (g, x, y, z) => g.translate(x, y, z);

const steps = [
  (k) => { // the hull, from nose to stern, and its ends
    const [NU, NV] = [208, 120], p = [], n = [], uv = [], idx = [];
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const f = -0.80 + 1.675 * (j / NV), o = onSkin(i / NU, f); p.push(...o.p); n.push(...o.n); uv.push(i / NU, j / NV); }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i; idx.push(a, a + 1, a + NU + 1, a + 1, a + NU + 2, a + NU + 1); }
    const g = new BufferGeometry(); for (const [name, v, s] of [['position', p, 3], ['normal', n, 3], ['uv', uv, 2]]) g.setAttribute(name, new BufferAttribute(new Float32Array(v), s)); g.setIndex(idx); k.add(g, WHITE, { kind: HULL, rough: 0.42 });
    const cap = (f, mid, rings, c, m) => k.sheet(132, rings.length - 1, (s, t) => { const [grow, off] = rings[Math.round(t * (rings.length - 1))], q = skin(s, f); return new Vector3(q.x * grow, mid + (q.y - mid) * grow, -f - off); }, c, m);
    cap(0.875, -0.114, [[1, 0], [0.92, 0.010], [0.70, 0.018], [0.35, 0.022], [0, 0.023]], WHITE, { rough: 0.42 });
    cap(-0.80, 0.02, [[1, 0], [0.985, -0.010], [0.955, -0.014], [0.93, -0.012]], STEEL, { rough: 0.35, metal: 0.8 });
    cap(-0.80, 0.02, [[0.93, -0.012], [0.925, 0.020], [0.5, 0.022], [0, 0.022]], DARK, { rough: 0.6, metal: 0.4 });
  },
  (k) => { // windows, the door, hatches
    for (const s of [1, -1]) {
      const u = (v) => (s > 0 ? v : 1 - v);
      for (const f of [-0.56, -0.42, 0.10, 0.24]) k.window(u(0.292), f, 0.046, 0.038, { r: 0.55 });
      k.window(u(0.286), 0.415, 0.062, 0.040, { r: 0.45, skew: s * -0.35 });
      k.window(u(0.402), 0.575, 0.090, 0.026, { r: 0.35, taper: s * -0.25 });
      k.window(s > 0 ? 0.4705 : 0.5295, 0.575, 0.105, 0.072, { r: 0.28, taper: s * -0.10, frame: 0.011 });
      k.groove(u(0.245), -0.165, 0.098, 0.128, 0.30, 0.0026); k.window(u(0.300), -0.165, 0.040, 0.034, { r: 0.6 });
      k.groove(u(0.140), -0.52, 0.090, 0.030, 0.2); k.groove(u(0.140), 0.30, 0.070, 0.026, 0.2);
      // Rails by the door, and steps.
      for (const f of [-0.282, -0.048]) { const a = onSkin(u(0.225), f, 0.001).p, b = onSkin(u(0.315), f, 0.001).p, [c, d] = [onSkin(u(0.233), f, 0.017).p, onSkin(u(0.307), f, 0.017).p]; k.tube([a, c, c.clone().lerp(d, 0.5), d, b].map((q) => [...q]), 0.0034, STEEL, { rough: 0.25, metal: 1 }); }
    }
    k.groove(0.5, 0.02, 0.085, 0.085, 0.95, 0.003); k.add(place(new TorusGeometry(0.066, 0.006, 14, 64).rotateX(Math.PI / 2), 0, 0.254, -0.02), STEEL, { rough: 0.3, metal: 0.9 }); k.add(place(new CylinderGeometry(0.060, 0.064, 0.012, 56), 0, 0.256, -0.02), WHITE, { rough: 0.5 });
    k.add(place(new RoundedBoxGeometry(0.056, 0.010, 0.010, 3, 0.004), 0, 0.268, -0.02), RED, { rough: 0.4 });
  },
  (k) => { // the engines
    const [X, Y] = [0.485, -0.215], put = (g, s) => place(g, s * X, Y, 0);
    for (const s of [1, -1]) {
      const body = [[-0.80, 0.050], [-0.795, 0.056], [-0.74, 0.062], [-0.60, 0.070], [-0.44, 0.077], [-0.435, 0.081], [-0.395, 0.081], [-0.39, 0.078], [-0.1, 0.082], [0.18, 0.083], [0.185, 0.087], [0.215, 0.087], [0.22, 0.084], [0.32, 0.084], [0.36, 0.082], [0.395, 0.076], [0.402, 0.071], [0.400, 0.066], [0.385, 0.063], [0.30, 0.061]];
      const sharp = []; body.forEach((q, i) => { const a = body[i - 1]; if (a) { const l = Math.hypot(q[0] - a[0], q[1] - a[1]), m = Math.max(1, Math.round(l / 0.05)); for (let j = 1; j <= m; j++) sharp.push([a[0] + (q[0] - a[0]) * j / m, a[1] + (q[1] - a[1]) * j / m]); } else sharp.push(q); });
      k.add(put(lathe(sharp, 72), s), STEEL, { rough: 0.33, metal: 0.55 });
      for (const [f, r] of [[0.200, 0.0875], [-0.415, 0.0815]]) k.add(put(lathe([[f - 0.010, r - 0.001], [f - 0.009, r + 0.0008], [f + 0.009, r + 0.0008], [f + 0.010, r - 0.001]], 96), s), RED, { rough: 0.4 });
      // In front a fan behind a lit ring.
      k.add(put(lathe([[0.305, 0.061], [0.300, 0]], 64), s), BLACK, { rough: 0.7 });
      k.add(put(lathe([[0.388, 0.0635], [0.384, 0.0600], [0.378, 0.0600], [0.374, 0.0630]], 80), s), [2.4, 0.62, 0.14], { kind: GLOW });
      k.add(put(lathe([[0.392, 0.0002], [0.388, 0.007], [0.374, 0.014], [0.350, 0.020], [0.310, 0.023]], 48), s), STEEL, { rough: 0.2, metal: 1 });
      for (let i = 0; i < 22; i++) k.add(put(new BoxGeometry(0.040, 0.0022, 0.022, 4, 1, 2).rotateX(0.65).translate(0.041, 0, -0.335).rotateZ((i / 22) * 2 * Math.PI), s), STEEL, { rough: 0.28, metal: 0.9 });
      // At the back a nozzle, still warm.
      k.add(put(lathe([[-0.800, 0.050], [-0.838, 0.046], [-0.842, 0.043], [-0.838, 0.041], [-0.79, 0.036], [-0.76, 0.030]], 72), s), DARK, { rough: 0.3, metal: 0.9 });
      k.add(put(lathe([[-0.762, 0.031], [-0.768, 0]], 48), s), [0.35, 0.9, 2.2], { kind: GLOW }); k.add(put(lathe([[-0.835, 0.0004], [-0.80, 0.010], [-0.765, 0.015]], 32), s), STEEL, { rough: 0.3, metal: 1 });
      // Along the outside a glowing coil behind slats; cooling fins on top.
      const out = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), s > 0 ? 0.12 : Math.PI - 0.12), ring = (g) => put(g.applyQuaternion(out), s);
      k.add(ring(new RoundedBoxGeometry(0.010, 0.036, 0.50, 3, 0.004).translate(0.0815, 0, 0.12)), DARK, { rough: 0.4, metal: 0.7 }); k.add(ring(new BoxGeometry(0.004, 0.022, 0.476).translate(0.0855, 0, 0.12)), [0.10, 0.62, 1.7], { kind: GLOW });
      for (let i = 0; i < 25; i++) k.add(ring(new RoundedBoxGeometry(0.006, 0.028, 0.0062, 2, 0.002).translate(0.0880, 0, -0.116 + i * 0.01965)), STEEL, { rough: 0.3, metal: 0.8 });
      for (let i = 0; i < 7; i++) k.add(put(new RoundedBoxGeometry(0.0035, 0.020, 0.17, 2, 0.0015).translate(0, 0.078, 0).rotateZ((i - 3) * 0.11).translate(0, 0, 0.555 - 0.0), s), DARK, { rough: 0.35, metal: 0.8 });
      // The wing that carries it: thick at the root, swept back.
      const foil = (t) => { const a = t * 2 * Math.PI, c = Math.cos(a); return [c, Math.sin(a) * (0.62 + 0.38 * c) ]; };
      k.sheet(56, 18, (v, t) => { const [c, q] = foil(v), x = 0.300 + 0.150 * t, chord = 0.235 - 0.075 * t, f = 0.02 - 0.17 * t + chord * c, thick = 0.030 - 0.012 * t; return new Vector3(s * x, -0.085 - 0.105 * t ** 1.3 + thick * q, -f); }, WHITE, { rough: 0.42 });
      k.tube([[0.312, -0.078, 0.10], [0.375, -0.104, 0.155], [0.43, -0.150, 0.20]].map(([x, y, z]) => [s * x, y + 0.028, z]), 0.0045, DARK, { rough: 0.5 });
      // Lamps: red to the left, green to the right, and one that flashes once a second.
      k.add(place(new SphereGeometry(0.0105, 20, 14).scale(1, 0.8, 1.7), s * (X + 0.083), Y + 0.030, -0.262), s > 0 ? [0.05, 2.2, 0.35] : [2.6, 0.06, 0.03], { kind: GLOW });
      k.add(place(new SphereGeometry(0.0095, 20, 14), s * X, Y + 0.072, 0.735), [9, 9, 10], { kind: STROBE });
    }
  },
  (k) => { // the roof, the belly, the stern
    const M = { rough: 0.5 }, fair = (w, h, l, x, y, f, c = WHITE, m = M) => k.add(place(new RoundedBoxGeometry(w, h, l, 5, Math.min(w, h, l) * 0.42), x, y, -f), c, m);
    fair(0.120, 0.044, 0.50, 0, 0.250, -0.46); for (let i = 0; i < 16; i++) fair(0.092, 0.007, 0.0085, 0, 0.2725, -0.27 - i * 0.0245, DARK, { rough: 0.5, metal: 0.6 });
    for (const s of [1, -1]) {
      fair(0.052, 0.040, 0.23, s * 0.135, 0.250, -0.42); fair(0.040, 0.024, 0.012, s * 0.135, 0.254, -0.306, BLACK, { rough: 0.8 }); for (let i = 0; i < 4; i++) fair(0.0018, 0.022, 0.010, s * 0.135 - 0.012 + i * 0.008, 0.254, -0.300, STEEL, { rough: 0.3, metal: 0.9 });
      // Small thrusters for turning, four in a block.
      for (const f of [0.345, -0.72]) { const x = s * (f > 0 ? 0.176 : 0.170), y = f > 0 ? 0.243 : 0.226; fair(0.036, 0.020, 0.052, x, y, f, STEEL, { rough: 0.4, metal: 0.6 }); for (const [a, b, rx, rz] of [[0.019, 0.013, 0, -s * 1.25], [-0.019, 0.013, 0, -s * 1.25], [0, 0.015, 0, 0]]) k.add(place(new CylinderGeometry(0.0082, 0.0045, 0.016, 24, 1, true).rotateZ(rz), x + (rz ? s * 0.021 : 0), y + (rz ? 0 : b), -f + a), DARK, { rough: 0.3, metal: 0.9 }); }
      // Skids on two legs.
      k.tube([[s * 0.19, -0.262, 0.52], [s * 0.19, -0.272, 0.46], [s * 0.19, -0.272, 0], [s * 0.19, -0.272, -0.42], [s * 0.19, -0.255, -0.50]], 0.0105, STEEL, { rough: 0.35, metal: 0.9 }, 60);
      for (const f of [-0.34, 0.30]) for (const d of [-0.03, 0.03]) k.tube([[s * 0.165, -0.196, -f + d], [s * 0.178, -0.235, -f + d * 0.6], [s * 0.19, -0.268, -f]], 0.0068, DARK, { rough: 0.4, metal: 0.8 }, 12);
      // At the stern: the main engines behind louvres, lamps, a ladder.
      k.add(place(new RoundedBoxGeometry(0.170, 0.092, 0.060, 4, 0.014), s * 0.118, 0.085, 0.812), STEEL, { rough: 0.35, metal: 0.8 }); k.add(place(new BoxGeometry(0.146, 0.068, 0.004), s * 0.118, 0.085, 0.8425), [1.9, 0.62, 0.16], { kind: GLOW });
      for (let i = 0; i < 6; i++) k.add(place(new RoundedBoxGeometry(0.150, 0.0042, 0.016, 2, 0.0016).rotateX(0.5), s * 0.118, 0.056 + i * 0.0117, 0.846), DARK, { rough: 0.4, metal: 0.8 });
      k.add(place(new CylinderGeometry(0.017, 0.019, 0.012, 32).rotateX(Math.PI / 2), s * 0.21, -0.055, 0.800), STEEL, { rough: 0.3, metal: 0.8 }); k.add(place(new SphereGeometry(0.0135, 24, 14).scale(1, 1, 0.5), s * 0.21, -0.055, 0.806), [2.4, 0.10, 0.05], { kind: GLOW });
    }
    k.add(place(new RoundedBoxGeometry(0.27, 0.135, 0.016, 4, 0.007), 0, -0.080, 0.792), WHITE, { rough: 0.5 }); for (const s of [1, -1]) k.add(place(new CylinderGeometry(0.006, 0.006, 0.05, 16), s * 0.115, -0.022, 0.802), DARK, { metal: 0.7 });
    // On the roof a dome, a dish and two aerials; in the nose a lamp and a sensor.
    k.add(place(new SphereGeometry(0.034, 40, 20, 0, 2 * Math.PI, 0, Math.PI / 2).scale(1, 0.8, 1), 0, 0.2515, -0.215), BLACK, { kind: GLASS, rough: 0.06 }); k.add(place(new TorusGeometry(0.0345, 0.0042, 12, 56).rotateX(Math.PI / 2), 0, 0.2525, -0.215), STEEL, { rough: 0.3, metal: 0.9 });
    k.add(place(lathe([[0.016, 0.040], [0.009, 0.032], [0.003, 0.018], [0, 0.0005], [-0.004, 0.016], [0.006, 0.034], [0.016, 0.041]], 56).rotateX(0.95), 0.115, 0.292, -0.16), WHITE, { rough: 0.35 }); k.tube([[0.115, 0.246, -0.155], [0.115, 0.270, -0.152], [0.115, 0.288, -0.158]], 0.005, STEEL, { metal: 0.9, rough: 0.3 }, 10); k.tube([[0.115, 0.293, -0.162], [0.115, 0.310, -0.186]], 0.0018, STEEL, { metal: 0.9 }, 4);
    for (const [x, z, l] of [[-0.10, 0.02, 0.13], [-0.125, 0.06, 0.085]]) { k.tube([[x, 0.244, z], [x, 0.244 + l * 0.5, z + 0.006], [x, 0.244 + l, z + 0.020]], 0.0017, STEEL, { metal: 0.9, rough: 0.3 }, 10); k.add(place(new SphereGeometry(0.0038, 12, 8), x, 0.244 + l, z + 0.020), DARK); }
    k.add(place(new CapsuleGeometry(0.0125, 0.110, 6, 20).rotateZ(Math.PI / 2).scale(1, 1, 0.55), 0, -0.114, -0.893), BLACK, { kind: GLASS, rough: 0.05 }); for (const s of [1, -1]) k.add(place(new SphereGeometry(0.0085, 20, 12), s * 0.048, -0.114, -0.8955), [5, 4.6, 3.8], { kind: GLOW });
    for (let i = 0; i < 5; i++) fair(0.30 - 0.02 * (i % 2), 0.010, 0.10, 0, -0.208, -0.45 + i * 0.19, DARK, { rough: 0.6, metal: 0.3 });
  },
];

/* ---------- paint ---------- */
/** The hull unrolled: across it once round, from the floor over the right side, the roof and the left side; upwards from the stern to the nose. */
function paint() {
  const W = 2048, make = () => { const c = document.createElement('canvas'); c.width = c.height = W; return c.getContext('2d'); }, [a, b] = [make(), make()]; let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const X = (u) => u * W, Y = (f) => W - ((f + 0.80) / 1.675) * W;
  a.fillStyle = '#d3d6d9'; a.fillRect(0, 0, W, W); b.fillStyle = 'rgb(160,110,0)'; b.fillRect(0, 0, W, W); // height, roughness
  a.fillStyle = '#4a4f56'; for (const [p, q] of [[0, 0.09], [0.91, 1]]) a.fillRect(X(p), 0, X(q - p), W); // the belly
  // Plates of slightly different shades, with grooves between them and rivets along the edges.
  const us = [0, 0.05, 0.09, 0.14, 0.19, 0.25, 0.33, 0.37, 0.43, 0.5], fs = [-0.80, -0.68, -0.48, -0.345, -0.27, -0.06, 0.03, 0.17, 0.33, 0.47, 0.60, 0.72, 0.80, 0.875];
  for (const flip of [false, true]) for (let i = 0; i + 1 < us.length; i++) for (let j = 0; j + 1 < fs.length; j++) {
    const [p, q] = flip ? [1 - us[i + 1], 1 - us[i]] : [us[i], us[i + 1]], [x, y, w, h] = [X(p), Y(fs[j + 1]), X(q - p), Y(fs[j]) - Y(fs[j + 1])], t = rnd();
    a.fillStyle = t > 0.5 ? `rgba(255,255,255,${(t - 0.5) * 0.42})` : `rgba(40,48,60,${(0.5 - t) * 0.44})`; a.fillRect(x, y, w, h);
    a.strokeStyle = 'rgba(20,24,30,0.62)'; a.lineWidth = 2.2; a.strokeRect(x, y, w, h); b.strokeStyle = 'rgb(20,190,0)'; b.lineWidth = 3; b.strokeRect(x, y, w, h); b.fillStyle = `rgba(160,${80 + 70 * rnd()},0,0.7)`; b.fillRect(x + 3, y + 3, w - 6, h - 6);
    for (let e = 12; e < h - 8; e += 15) for (const d of [8, w - 8]) { b.fillStyle = 'rgb(225,90,0)'; b.beginPath(); b.arc(x + d, y + e, 2.0, 0, 7); b.fill(); a.fillStyle = 'rgba(30,34,40,0.25)'; a.fillRect(x + d - 1.6, y + e + 1.4, 3.2, 1.2); }
  }
  // A red band along the belt with a thin line above it, dark round the front windows.
  for (const s of [0, 1]) { const x = (u) => X(s ? 1 - u : u), bar = (u, v, f, g, c) => { a.fillStyle = c; a.fillRect(Math.min(x(u), x(v)), Y(g), Math.abs(x(v) - x(u)), Y(f) - Y(g)); }; bar(0.196, 0.214, -0.80, 0.78, '#a3160d'); bar(0.2195, 0.2225, -0.80, 0.78, '#a3160d'); bar(0.196, 0.2225, -0.345, -0.325, '#d3d6d9'); }
  a.fillStyle = '#1c1f24'; a.beginPath(); a.roundRect(X(0.432), Y(0.715), X(0.136), Y(0.44) - Y(0.715), 26); a.fill();
  // Names on both sides, to be read from outside; signs at the hatches.
  const write = (text, u, f, size, c, side) => { a.save(); a.translate(X(side > 0 ? u : 1 - u), Y(f)); a.rotate((-side * Math.PI) / 2); a.scale(1, -1); a.font = `700 ${size}px Inter, system-ui, sans-serif`; a.textAlign = 'center'; a.textBaseline = 'middle'; a.fillStyle = c; a.fillText(text, 0, 0); a.restore(); };
  for (const s of [1, -1]) { write('UNDER THE c', 0.4005, 0.02, 84, '#20242b', s); write('299 792 458 m/s', 0.4005, -0.56, 44, '#8d1a10', s); write('RESCUE', 0.150, -0.165, 26, '#c9a227', s); }
  // Wear: soot behind the thrusters, streaks backwards, scratches.
  for (let i = 0; i < 700; i++) { const x = rnd() * W, y = rnd() * W, l = 20 + 170 * rnd() ** 3; const g = a.createLinearGradient(0, y, 0, y + l), d = 0.03 + 0.10 * rnd(); g.addColorStop(0, `rgba(38,34,30,${d})`); g.addColorStop(1, 'rgba(38,34,30,0)'); a.fillStyle = g; a.fillRect(x, y, 1 + 5 * rnd(), l); }
  const map = (g, colour) => { const t = new CanvasTexture(g.canvas); t.wrapS = RepeatWrapping; t.anisotropy = 8; if (colour) t.colorSpace = SRGBColorSpace; return t; };
  return [map(a, true), map(b)];
}

/* ---------- how it is seen ---------- */
/** The angle, from straight away from a hole, at which someone at rest at R sees what is at Rp, psi round the hole from
 *  them. All in Schwarzschild radii. The path of the light: u″ + u = 3u²/2, with u = 1/R. */
export function bearing(R0, Rp, psi) {
  const s0 = Math.sqrt(1 - 1 / R0), steps = 36, h = psi / steps, f = (u) => 1.5 * u * u - u;
  const end = (b) => { let u = 1 / R0, v = -s0 / (R0 * Math.tan(b)); for (let i = 0; i < steps; i++) { const k1 = f(u), k2 = f(u + (h / 2) * v), k3 = f(u + (h / 2) * v + (h * h / 4) * k1), k4 = f(u + h * v + (h * h / 2) * k2); u += h * v + (h * h / 6) * (k1 + k2 + k3); v += (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4); if (u > 3) return 3; } return u; };
  const goal = 1 / Rp; let a = Math.atan2(Rp * Math.sin(psi), Rp * Math.cos(psi) - R0), lo = 1e-4, hi = Math.PI - 1e-4, ga = end(a) - goal, b = a + (ga > 0 ? -0.05 : 0.05);
  for (let i = 0; i < 40; i++) {
    if (ga > 0) hi = Math.min(hi, a); else lo = Math.max(lo, a); // turned further to the hole, the light comes from deeper
    b = Math.min(hi, Math.max(lo, b)); const gb = end(b) - goal; if (Math.abs(gb) < 1e-7) return b;
    let c = gb !== ga && gb < 1.9 && ga < 1.9 ? b - (gb * (b - a)) / (gb - ga) : (lo + hi) / 2; if (gb > 0) hi = Math.min(hi, b); else lo = Math.max(lo, b);
    if (!(c > lo && c < hi)) c = (lo + hi) / 2; a = b; ga = gb; b = c;
  }
  return b;
}

const ROWS = 17, REACH = 1.0, TIP = 0.88, WIDE = 0.05, NEAR = 12; // of the table of bearings: along the ship, how far; rad to its sides; m from the eye for one unit of the map
/** How it lies: nose to the hole, and turned towards the eye, so that one sees its side, its roof and its front. */
const f_ = new Vector3(0, -0.90, 0.436).normalize(), u_ = new Vector3(0.80, 0, 0.60); u_.addScaledVector(f_, -u_.dot(f_)).normalize();
const POSE = new Matrix4().makeBasis(f_.clone().cross(u_), u_, f_.clone().negate());

const DEPTH = 'vec4 pack(float d) { vec4 e = fract(vec4(1.0, 255.0, 65025.0, 16581375.0) * d); return e - e.yzww * vec4(1.0 / 255.0, 1.0 / 255.0, 1.0 / 255.0, 0.0); } float unpack(vec4 c) { return dot(c, vec4(1.0, 1.0 / 255.0, 1.0 / 65025.0, 1.0 / 16581375.0)); }';
export class Shuttle extends Mesh {
  constructor(sky, shape) {
    super(new BufferGeometry(), new ShaderMaterial({
      side: 2,
      uniforms: {
        ...rel, uSky: sky.uSky, uWay: sky.uWay, uGlow: sky.uGlow, uSun: sky.uSun, uPose: { value: new Matrix3().setFromMatrix4(POSE) }, uBasis: { value: new Matrix3() }, uHome: { value: new Matrix3() }, uEye: { value: new Vector3() }, uRows: { value: new Float32Array(4 * ROWS) }, uPsi: { value: 1 },
        uQ: { value: new Vector3() }, uM: { value: 0.1 }, uMore: { value: 0 }, uBright: { value: 1 }, uTau: { value: 0 }, uPaint: { value: null }, uBump: { value: null }, uShade: { value: null }, uSunCam: { value: new Matrix4() }, uSunAt: { value: new Vector3() },
      },
      vertexShader: `
attribute vec4 aCol; attribute vec2 aMat; attribute float aOpen;
uniform mat3 uPose, uBasis, uHome; uniform vec3 uEye, uQ; uniform vec4 uRows[${ROWS}]; uniform float uPsi, uM, uMore; uniform mat4 uSunCam;
varying vec3 vN, vV, vP; varying vec4 vC, vS; varying vec3 vMat; varying vec2 vUv; varying float vR;
vec4 row(float t) { // a smooth curve through the rows
  t = clamp(t, 0.0, ${(ROWS - 1).toFixed(1)}); int i = min(int(t), ${ROWS - 2}); float f = t - float(i);
  vec4 b = uRows[i], c = uRows[i + 1], a = i > 0 ? uRows[i - 1] : 2.0 * b - c, d = i < ${ROWS - 2} ? uRows[i + 2] : 2.0 * c - b;
  return b + 0.5 * f * (c - a + f * (2.0 * a - 5.0 * b + 4.0 * c - d + f * (3.0 * (b - c) + d - a)));
}
void main() {
  vec3 p = uPose * position;
  float R_ = pow(max(uQ.x + (p.y + uMore * (1.0 - p.y * p.y / ${(TIP * TIP).toFixed(4)}) * ${TIP.toFixed(2)}) * uQ.y, 1.002), 2.0 / 3.0), wide = uQ.z * pow(R_ / uM, 1.6); // the nearer, the thinner
  vec4 at = row((p.y / ${(2 * REACH).toFixed(2)} + 0.5) * ${(ROWS - 1).toFixed(1)});
  vec3 side = vec3(p.x, 0.0, p.z) * wide, o = uBasis * vec3(side.x, sqrt(1.0 - dot(side, side)), side.z), e = normalize(uEye);
  // In the plane of the hole, the eye and this point: the way its light comes from.
  float c = clamp(dot(o, e), -1.0, 1.0), x = (acos(c) - uPsi) / ${WIDE.toFixed(3)}; vec3 t = normalize(o - e * c);
  float b = at.y + 0.5 * x * (at.z - at.x) + 0.5 * x * x * (at.x + at.z - 2.0 * at.y);
  vec3 X = o * at.w - uEye;
  vec3 n = uPose * normal; n.y *= 1.5 * pow(R_, 1.5) * wide / (uQ.y * max(1.0 - 2.0 * uMore * p.y / ${TIP.toFixed(2)}, 0.2)); // much longer than wide
  vN = uBasis * n; vV = -normalize(X); vP = position; vC = aCol; vMat = vec3(aMat, aOpen); vUv = uv; vR = R_; vS = uSunCam * vec4(position, 1.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(uHome * (e * cos(b) + t * sin(b)) * length(X) * ${NEAR.toFixed(1)}, 1.0);
}`,
      fragmentShader: `${COLOUR}
uniform mat3 uSky, uBasis, uPose; uniform sampler2D uWay, uPaint, uBump, uShade; uniform vec3 uSun, uSunAt; uniform float uGlow, uBright, uTau;
varying vec3 vN, vV, vP; varying vec4 vC, vS; varying vec3 vMat; varying vec2 vUv; varying float vR;
${DEPTH}
/** What is around: the Milky Way, and the hole below, from which nothing comes. */
vec3 around(vec3 d, float rough) {
  vec3 q = uSky * d; vec2 uv = vec2(atan(-q.z, -q.x) / 6.2831853 + 0.5, asin(clamp(q.y, -1.0, 1.0)) / 3.14159265 + 0.5);
  vec3 c = textureLod(uWay, uv, 1.0 + 6.0 * rough).rgb; float up = dot(d, uBasis[1]), rim = sqrt(max(1.0 - min(6.75 / (vR * vR) * (1.0 - 1.0 / vR), 1.0), 0.0));
  if (vR < 1.5) rim = -rim;
  return (c * c * uGlow * 5.0 + vec3(0.010, 0.012, 0.016)) * smoothstep(-rim - 0.05 - 0.5 * rough, -rim + 0.05 + 0.5 * rough, up);
}
float lit() { // by the sun, or in the shadow of another part
  vec3 s = vS.xyz / vS.w * 0.5 + 0.5; float sum = 0.0;
  for (int i = 0; i < 9; i++) sum += step(s.z - 0.006, unpack(texture2D(uShade, s.xy + vec2(float(i % 3 - 1), float(i / 3 - 1)) * 0.0011)));
  return sum / 9.0;
}
void main() {
  int kind = int(vC.a + 0.5); vec3 n = normalize(vN), v = normalize(vV), base = vC.rgb, glow = vec3(0.0); float rough = vMat.x, metal = vMat.y, open = clamp(vMat.z, 0.0, 1.0);
  if (dot(n, v) < 0.0) n = -n;
  if (kind == ${HULL}) {
    base = texture2D(uPaint, vUv).rgb; vec2 b = texture2D(uBump, vUv).rg; rough = 0.20 + 0.58 * b.g;
    // The grooves and the rivets, from how the height changes across the picture.
    vec3 px = dFdx(vP), py = dFdy(vP); float hx = dFdx(b.r), hy = dFdy(b.r); mat3 to = uBasis * uPose; vec3 a = to * px, c = to * py, r1 = cross(c, n), r2 = cross(n, a); float det = dot(a, r1);
    n = normalize(abs(det) * n - sign(det) * (hx * r1 + hy * r2) * 0.0030 / (1.0 + 60000.0 * dot(fwidth(vUv), fwidth(vUv))));
  }
  if (kind == ${GLOW}) glow = base; if (kind == ${STROBE}) { glow = base * (exp(-fract(uTau) * 9.0) * 1.4 + 0.02); }
  if (kind >= ${GLOW}) base = vec3(0.02);
  vec3 h = normalize(uSun + v), to = reflect(-v, n); float nl = max(dot(n, uSun), 0.0), nv = max(dot(n, v), 1e-3), nh = max(dot(n, h), 0.0), sun = nl > 0.0 ? lit() : 0.0;
  vec3 f0 = mix(vec3(0.045), base, metal), F = f0 + (1.0 - f0) * pow(1.0 - max(dot(v, h), 0.0), 5.0), Fe = f0 + (max(vec3(1.0 - rough), f0) - f0) * pow(1.0 - nv, 5.0);
  float a = max(rough * rough, 0.004), q = nh * nh * (a * a - 1.0) + 1.0, k = (rough + 1.0) * (rough + 1.0) / 8.0, D = a * a / (3.14159 * q * q), G = 0.25 / ((nl * (1.0 - k) + k) * (nv * (1.0 - k) + k));
  vec3 lamp = vec3(1.0, 0.97, 0.92) * 4.2, L = (base * (1.0 - metal) / 3.14159 + F * min(D * G, 40.0)) * lamp * nl * sun;
  // Light from all the stars, and a little from the side of the eye, so that nothing is lost in the dark.
  L += base * (1.0 - metal) * (around(n, 1.0) * 1.6 + vec3(0.050, 0.056, 0.066) * (0.35 + 0.65 * nv)) * open + Fe * (around(to, rough) + vec3(0.045, 0.050, 0.060) * pow(max(dot(to, v), 0.0), 2.0) * 4.0) * mix(1.0, open, 0.8) * 1.6;
  if (kind == ${GLASS}) { // a lit cabin behind the glass, darker towards its floor, with seats and someone in them
    vec3 in_ = vP - vec3(0.0, 0.03, 0.0) + normalize(transpose(uPose) * transpose(uBasis) * -v) * 0.10; float deep = smoothstep(-0.16, 0.14, in_.y), seat = smoothstep(0.012, 0.0, max(abs(fract(in_.z / 0.14) - 0.5) * 0.14 - 0.030, in_.y - 0.015));
    vec3 room = mix(vec3(0.10, 0.040, 0.015), vec3(1.5, 0.92, 0.46), deep * deep) * (1.0 - 0.8 * seat) + vec3(1.7, 1.35, 0.95) * smoothstep(0.022, 0.0, abs(in_.y - 0.10)); if (vP.y > 0.20) room *= 0.12;
    L = room * 0.9 * (1.0 - Fe) + Fe * around(to, 0.0) * 2.4 + F * min(D * G, 60.0) * lamp * nl * sun;
  }
  L += glow;
  float dim = clamp(sqrt(max(1.0 - 1.0 / vR, 0.0)), 0.52, 1.0); // redder and fainter the deeper; it would be too dark to see, so only half of that is shown
  gl_FragColor = develop(shift(L, vec2(0.8, 0.2) * dot(L, vec3(0.21, 0.72, 0.07)), dim * uBright) / (dim * dim) * 0.75);
}`,
    }));
    this.frustumCulled = false; this.visible = false; this.shape = shape;
    this.shot = new WebGLRenderTarget(1024, 1024, { minFilter: NearestFilter, magFilter: NearestFilter }); this.material.uniforms.uShade.value = this.shot.texture;
    this.deep = new ShaderMaterial({ side: 2, vertexShader: 'varying float vZ; void main() { gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); vZ = gl_Position.z * 0.5 + 0.5; }', fragmentShader: `varying float vZ; ${DEPTH} void main() { gl_FragColor = pack(clamp(vZ, 0.0, 0.9999)); }` });
  }

  /** Builds it, a part at a time, so that nothing stops. */
  build(renderer) { return this.built ??= this.make(renderer); }
  async make(renderer) {
    const wait = () => new Promise((r) => setTimeout(r, 0)), k = new Kit();
    for (const s of steps) { s(k); await wait(); }
    const [map, bump] = paint(), U = this.material.uniforms; U.uPaint.value = map; U.uBump.value = bump; await wait();
    const g = mergeGeometries(k.parts), n = g.attributes.position.count; g.setAttribute('aOpen', new BufferAttribute(new Float32Array(n).fill(1), 1)); this.geometry = g; await wait();
    await this.nooks(renderer, g, wait);
    await renderer.compileAsync(this, this.eye).catch(() => {});
    this.done = true;
  }
  /** What someone far away in the direction d would see, by depth. */
  depth(renderer, d, target) {
    const c = this.eye ??= new OrthographicCamera(-1.1, 1.1, 1.1, -1.1, 0, 4), scene = this.alone ??= new Scene(), m = this.twin ??= new Mesh(); m.geometry = this.geometry; m.material = this.deep; m.frustumCulled = false; if (!m.parent) scene.add(m);
    c.position.copy(d).multiplyScalar(2); c.up.set(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0); c.lookAt(0, 0, 0); c.updateMatrixWorld();
    const was = [renderer.xr.enabled, renderer.getRenderTarget()], colour = renderer.getClearColor(this.tint ??= new Color()), alpha = renderer.getClearAlpha();
    renderer.xr.enabled = false; renderer.setRenderTarget(target); renderer.setClearColor(0xffffff, 1); renderer.clear(); renderer.render(scene, c); renderer.setClearColor(colour, alpha); renderer.setRenderTarget(was[1]); renderer.xr.enabled = was[0];
    return new Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
  }
  /** How much of the sky each point sees: looked at from 42 sides. */
  async nooks(renderer, g, wait) {
    const S = 256, t = new WebGLRenderTarget(S, S, { minFilter: NearestFilter, magFilter: NearestFilter }), px = new Uint8Array(S * S * 4), p = g.attributes.position.array, N = g.attributes.normal.array, n = p.length / 3, sum = new Float32Array(n), all = new Float32Array(n);
    for (let i = 0; i < 42; i++) {
      const y = 1 - (2 * i + 1) / 42, a = i * 2.39996, r = Math.sqrt(1 - y * y), d = new Vector3(r * Math.cos(a), y, r * Math.sin(a)), e = this.depth(renderer, d, t).elements; renderer.readRenderTargetPixels(t, 0, 0, S, S, px);
      for (let v = 0, k = 0; v < n; v++, k += 3) {
        const w = Math.abs(N[k] * d.x + N[k + 1] * d.y + N[k + 2] * d.z), [x, y_, z] = [p[k], p[k + 1], p[k + 2]], X = ((e[0] * x + e[4] * y_ + e[8] * z + e[12]) * 0.5 + 0.5) * S | 0, Y = ((e[1] * x + e[5] * y_ + e[9] * z + e[13]) * 0.5 + 0.5) * S | 0, Z = (e[2] * x + e[6] * y_ + e[10] * z + e[14]) * 0.5 + 0.5, j = 4 * (Y * S + X);
        all[v] += w; if (px[j] / 255 + px[j + 1] / 65025 + px[j + 2] / 16581375 > Z - 0.004) sum[v] += w;
      }
      if (i % 3 === 2) await wait();
    }
    const o = g.attributes.aOpen; for (let v = 0; v < n; v++) o.array[v] = Math.min(1, 0.04 + (1.9 * sum[v]) / Math.max(all[v], 1e-6)); o.needsUpdate = true; t.dispose();
  }

  /** eye: from the middle of the hole; n: outwards along the fall; front: from the ship towards the eye; nose, tail: their R^1.5; thin, more: how much, and how unevenly; turn: how the one who looks is turned. */
  show(renderer, { hole, eye, n, front, nose, tail, thin, more, turn, tau }) {
    const U = this.material.uniforms, { tall, from, at } = this.shape, X = new Vector3(...n), side = X.clone().cross(front), K = (tail - nose) / (2 * TIP), q = (tail + nose) / 2, r0 = eye.length(), R0 = R.areal(r0, hole.m) / hole.rs, psi = Math.acos(X.dot(eye) / r0);
    U.uBasis.value.set(side.x, X.x, front.x, side.y, X.y, front.y, side.z, X.z, front.z); U.uHome.value.setFromMatrix4(new Matrix4().makeRotationFromQuaternion(turn.clone().invert())); U.uEye.value.copy(eye); U.uPsi.value = psi;
    U.uQ.value.set(q, K, (thin * tall) / from); U.uM.value = at; U.uMore.value = more / 2; U.uTau.value = tau; U.uBright.value = Math.min(1.2, 1 / Math.sqrt(1 - 1 / R0));
    for (let i = 0; i < ROWS; i++) {
      const y = REACH * ((2 * i) / (ROWS - 1) - 1), R_ = Math.max(q + K * (y + (more / 2) * (1 - (y / TIP) ** 2) * TIP), 1.002) ** (2 / 3), at = [-WIDE, 0, WIDE].map((d) => bearing(R0, R_, psi + d));
      U.uRows.value.set([...at, R.isotropic(R_ * hole.rs, hole.m)], 4 * i);
    }
    if (!this.done) return;
    this.visible = true;
    const sun = new Vector3().copy(U.uSun.value), local = new Vector3(sun.dot(side), sun.dot(X), sun.dot(front)).transformDirection(new Matrix4().copy(POSE).transpose());
    if (!this.lit || this.lit.angleTo(local) > 0.01) { this.lit = local; U.uSunCam.value.copy(this.depth(renderer, local, this.shot)); }
  }
}
