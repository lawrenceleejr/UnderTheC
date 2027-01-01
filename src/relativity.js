// The physics, on its own: no three.js, no page. Vectors are arrays of three numbers.
// The shaders (glsl.js, space.js) say the same things in GLSL; test/physics.test.mjs
// holds both this file and the picture against textbook results.

export const C0 = 299792458; // m/s
export const G = 6.6743e-11; // m³ kg⁻¹ s⁻²

export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const len = (a) => Math.sqrt(dot(a, a));
export const unit = (a) => mul(a, 1 / (len(a) || 1));

/* ---------- flat spacetime ---------- */

export const gammaOf = (beta) => 1 / Math.sqrt(Math.max(1 - dot(beta, beta), 1e-12));

/** v/c from the proper velocity w = γv. It never reaches 1, however hard you push. */
export const betaOf = (w, c) => { const b = mul(w, 1 / c); return mul(b, 1 / Math.sqrt(1 + dot(b, b))); };

/** Where light from `r` (world frame, relative to the eye) seems to come from, in the
 *  frame that moves with `beta`: the Lorentz transform of the event (-|r|/c, r). */
export function seen(r, beta) {
  const g = gammaOf(beta);
  return add(r, beta, (g * g / (g + 1)) * dot(r, beta) + g * len(r));
}

/** The way back: from an apparent place to the world. */
export function unseen(q, beta) {
  const g = gammaOf(beta);
  return add(q, beta, (g * g / (g + 1)) * dot(q, beta) - g * len(q));
}

/** What rulers at rest with me find at one instant of mine: only the length contraction. */
export function measured(r, beta) {
  const g = gammaOf(beta);
  return add(r, beta, (-g / (g + 1)) * dot(r, beta));
}

/** γβ of something thrown with w = γβ by someone who moves with u = γβ. */
export function compose(u, w) {
  const g = Math.sqrt(1 + dot(u, u)), G = Math.sqrt(1 + dot(w, w));
  return add(w, u, dot(u, w) / (g + 1) + G);
}

/** Frequency I see over frequency sent out, for light that comes from direction d (world frame). */
export const doppler = (d, beta) => gammaOf(beta) * (1 + dot(beta, d));

/** Place, relative to the eye, where something that moves with b·c was when it sent the light seen now. */
export function late(p, b) {
  const pb = dot(p, b);
  const a = 1 - dot(b, b);
  const l = (-pb + Math.sqrt(pb * pb + a * dot(p, p))) / a;
  return add(p, b, -l);
}

/* ---------- curved spacetime ----------

   Bodies at rest, in isotropic coordinates:

     ds² = −α² c² dt² + ψ⁴ (dx² + dy² + dz²),   ψ = 1 + S,   α = (1 − S)/(1 + S),
     S = Σ GMᵢ / (2 c² rᵢ)

   For one body this is the Schwarzschild metric exactly. For several, ψ is the exact
   Brill–Lindquist geometry of space, and α the matching choice that is right to first
   post-Newtonian order. The horizon is where S = 1.

   `bodies`: [{ x: [3], m }], m = GM/(2c²) in the unit of length of x. One that is spread out has `soft`, the square of a
   length, and pulls as if it were that much farther off: m / √(r² + soft). */

const apart = (d, b) => Math.max(b.soft ? Math.sqrt(dot(d, d) + b.soft) : len(d), 1e-9);
export function field(x, bodies) {
  let S = 0;
  const g = [0, 0, 0];
  for (const b of bodies) {
    const d = add(x, b.x, -1);
    const r = apart(d, b);
    const s = b.m / r;
    S += s;
    for (let i = 0; i < 3; i++) g[i] -= (s / (r * r)) * d[i];
  }
  return { S, grad: g, psi: 1 + S, alpha: (1 - S) / (1 + S) };
}

/* What spins drags space around with it. To first order in the spin J (Lense and Thirring, 1918; the slow limit of Kerr)

     ds² = −α² c² dt² + ψ⁴ |dx − w c dt|²,   w = 2GJ/c³ × d / R³,   R the areal radius of that body alone.

   `spin` of a body: 2GJ/c³ along its axis, in the unit of length of x, squared. */
const times = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** w: how fast space goes round there, over c. */
export function drag(x, bodies) {
  let w = [0, 0, 0];
  for (const b of bodies) if (b.spin) { const d = add(x, b.x, -1); w = add(w, times(b.spin, d), areal(Math.max(len(d), b.m), b.m) ** -3); }
  return w;
}
/* What it does to light. The ray goes from the eye back to where the light came from, and ω = |k|/n − w·k stays 1 along it. K is k made
   as long as n: the way it points for those whom space drags along. Then v = x' = K − W, W = n² w, and v' has what follows
   beside n ∇n. Nothing is left out: these are the light rays of the metric above, and only that itself is of first order in the spin. */
function swirl(x, bodies) { // W
  let t = [0, 0, 0];
  for (const b of bodies) if (b.spin) { const d = add(x, b.x, -1), r = len(d), s = Math.min(b.m / r, 0.97); t = add(t, times(b.spin, d), ((1 + s) ** 3 / (1 - s)) ** 2 / areal(r, b.m) ** 3); }
  return t;
}
function twist(v, x, bodies) {
  let t = [0, 0, 0]; const K = add(v, swirl(x, bodies)), K2 = dot(K, K);
  for (const b of bodies) if (b.spin) {
    const d = add(x, b.x, -1), r = len(d), s = Math.min(b.m / r, 0.97), h = mul(d, 1 / r), n = (1 + s) ** 3 / (1 - s);
    const g = (n * n) / areal(r, b.m) ** 3, fall = (-3 * (1 - s)) / (1 + s), slope = 2 * s * (3 / (1 + s) + 1 / (1 - s)); // d ln w/r and −d ln n² / d ln r
    const e = times(K, b.spin), to = fall * dot(h, e), up = (slope - fall) * dot(h, v); // n² ∇(w·K), across K; and −(v·∇) W
    t = add(t, add(add(add(e, h, to), K, (-to * dot(h, K)) / K2), add(times(v, b.spin), times(b.spin, h), up)), g);
  }
  return t;
}
/** v for light that comes from the direction d, for someone there whom space drags along. */
const towards = (x, d, n, bodies) => add(mul(d, n), swirl(x, bodies), -1);

/** Schwarzschild's (areal) radius R ↔ isotropic r, for m = GM/(2c²). */
export const areal = (r, m) => r * (1 + m / r) ** 2;
export const isotropic = (R, m) => (R <= 8 * m * 0.5 ? m : 0.5 * (R - 2 * m + Math.sqrt(R * (R - 4 * m))));
/** Light that goes in past the innermost circle it could run on does not come back; closer in, the first order of the
 *  spin says too much. The circle is that of Kerr, for light that goes round with the spin. */
export const noReturn = (b) => 0.97 * isotropic(4 * b.m * (1 + Math.cos((2 / 3) * Math.acos(-Math.min(1, len(b.spin) / (8 * b.m * b.m))))), b.m);

/** One step of the ship, `dtau` of its own time. `s`: { x, u, t }, u = γβ as an observer at
 *  rest there measures it. `push`: thrust, in c per unit of time. `c` in units of x per unit
 *  of time. Without thrust it is a geodesic, from H = α √(1 + p²/ψ⁴). */
export function fly(s, bodies, c, dtau, push = [0, 0, 0]) {
  const psi2 = (S) => (1 + S) * (1 + S), spun = bodies.some((b) => b.spin);
  const f0 = field(s.x, bodies);
  let state = [...s.x, ...mul(s.u, psi2(f0.S)), s.t];
  const rate = (q) => {
    const x = [q[0], q[1], q[2]];
    const p = [q[3], q[4], q[5]];
    const { S, grad, alpha } = field(x, bodies);
    const psi = 1 + S;
    const a = Math.max(alpha, 1e-5);
    const p2 = dot(p, p);
    const E = Math.sqrt(1 + p2 / psi ** 4);
    const dx = mul(p, c / psi ** 4); // dx/dτ = (E/α) · c α p / (ψ⁴ E)
    const k = (c * E / a) * ((2 * E) / (psi * psi) + (2 * a * p2) / (psi ** 5 * E));
    const dp = add(mul(grad, k), push, psi * psi);
    if (spun) for (const b of bodies) if (b.spin) { // and H + c w·p, where space is dragged along
      const d = add(x, b.x, -1), r = len(d), s = Math.min(b.m / r, 1), k3 = (c * E) / a / areal(r, b.m) ** 3, side = times(p, b.spin);
      const slope = (-3 * (1 - s)) / (1 + s), w = times(b.spin, d);
      for (let i = 0; i < 3; i++) { dx[i] += k3 * w[i]; dp[i] -= k3 * (side[i] + ((slope * dot(d, side)) / (r * r)) * d[i]); }
    }
    return [...dx, ...dp, E / a];
  };
  const mix = (q, d, h) => q.map((v, i) => v + d[i] * h);
  // Shorter steps where the field changes fast.
  let near = Infinity;
  for (const b of bodies) near = Math.min(near, len(add(s.x, b.x, -1)));
  const speed = c * len(s.u) + c * Math.sqrt(Math.min(f0.S * 2, 4)) + 1e-9;
  const n = Math.min(64, Math.max(1, Math.ceil((dtau * speed) / (0.04 * near))));
  const h = dtau / n;
  for (let i = 0; i < n; i++) {
    const k1 = rate(state);
    const k2 = rate(mix(state, k1, h / 2));
    const k3 = rate(mix(state, k2, h / 2));
    const k4 = rate(mix(state, k3, h));
    state = state.map((v, j) => v + (h / 6) * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]));
  }
  const x = state.slice(0, 3);
  return { x, u: mul(state.slice(3, 6), 1 / psi2(field(x, bodies).S)), t: state[6] };
}

/** A ray of light, traced as in the shader: x' = k, k' = n ∇n, with n = ψ²/α.
 *  Returns its direction far away, or null if it ends at the horizon. */
export function ray(x, d, bodies, { stride = 0.12, steps = 4000, far = 400 } = {}) {
  let f = field(x, bodies);
  const index = (S) => (1 + S) ** 3 / (1 - S);
  const pull = (g) => { const n = index(g.S); return mul(g.grad, n * n * (3 / (1 + g.S) + 1 / (1 - g.S))); };
  let k = towards(x, unit(d), index(f.S), bodies); const spun = bodies.some((b) => b.spin);
  for (let i = 0; i < steps; i++) {
    if (f.S > 0.97) return null;
    let near = Infinity;
    for (const b of bodies) near = Math.min(near, apart(add(x, b.x, -1), b) - 0.93 * b.m);
    const h = (stride * near * (1 - 0.7 * f.S)) / index(f.S);
    k = add(k, add(pull(f), twist(k, x, bodies)), h / 2);
    x = add(x, k, h);
    f = field(x, bodies);
    if (f.S >= 1 || bodies.some((b) => { const d = add(x, b.x, -1); return b.spin && len(d) < noReturn(b) && dot(d, k) < 0; })) return null;
    k = add(k, add(pull(f), twist(k, x, bodies)), h / 2);
    if (spun) k = towards(x, unit(add(k, swirl(x, bodies))), index(f.S), bodies); else k = mul(k, index(f.S) / len(k)); // light stays light
    if (len(x) > far && dot(x, k) > 0) break;
  }
  return unit(k);
}

/** Where one at x sees a star that is at `star`, a direction, behind one body: on its side of the body and on the other.
 *  `was`: the two angles from the body, as they were a moment ago. Gives [the directions, the angles]. */
export function twice(x, star, body, bodies, was = []) {
  const h = unit(add(body.x, x, -1)), side = unit(add(star, h, -dot(star, h))), beta = Math.acos(Math.min(1, dot(star, h)));
  const at = (a, s) => add(mul(h, Math.cos(a)), side, s * Math.sin(a));
  const angles = [1, -1].map((s, i) => { // light that passes farther out is bent less
    const over = (a) => { const k = ray(x, at(a, s), bodies); return !!k && Math.atan2(s * dot(k, side), dot(k, h)) > s * beta; };
    let lo = was[i] - 0.04, hi = was[i] + 0.04, n = 6;
    if (!(was[i] > 0.04) || over(lo) || !over(hi)) { hi = 1.4; while (hi > 0.05 && over(hi - 0.05)) hi -= 0.05; lo = hi - 0.05; }
    while (n--) { const a = (lo + hi) / 2; if (over(a)) hi = a; else lo = a; }
    return (lo + hi) / 2;
  });
  return [angles.map((a, i) => at(a, i ? -1 : 1)), angles];
}

/** The direction in which one at rest at x sees what is at y: the ray is aimed, traced, and aimed again. */
export function sight(x, y, bodies) {
  const straight = unit(add(y, x, -1)), far = len(add(y, x, -1));
  bodies = bodies.filter((b) => len(add(b.x, y, -1)) > 1e-6); // the middle of a thing is seen where its own field does not bend
  let d = straight;
  for (let k = 0; k < 6; k++) {
    let p = x, f = field(p, bodies), v = towards(p, d, (1 + f.S) ** 3 / (1 - f.S), bodies), miss = null;
    for (let i = 0; i < 80 && !miss; i++) {
      const n = (1 + f.S) ** 3 / (1 - f.S), pull = mul(f.grad, n * n * (3 / (1 + f.S) + 1 / (1 - f.S)));
      let near = Infinity;
      for (const b of bodies) near = Math.min(near, apart(add(p, b.x, -1), b) - 0.93 * b.m);
      const h = Math.min(0.15 * near, 0.08 * far) / n, w = add(v, add(pull, twist(v, p, bodies)), h), s = mul(add(v, w), h / 2), l = len(s), u = mul(s, 1 / l), to = dot(add(y, p, -1), u);
      if (to < l) miss = add(add(y, p, -1), u, -to);
      p = add(p, s); v = w; f = field(p, bodies);
      if (f.S > 0.9) return straight;
    }
    if (!miss) return straight;
    d = unit(add(d, miss, 0.9 / far));
    if (len(miss) < 0.002 * far) break;
  }
  return d;
}

/** Someone falls freely, from rest far away, into a hole. In units of rs and rs/c: how long that takes from the radius R to
 *  the middle by their own clock, and (up to a constant) by clocks far away, for which it never comes to R = 1. */
export const ownFall = (R) => (2 / 3) * R ** 1.5;
export const labFall = (R) => (2 / 3) * R ** 1.5 + 2 * Math.sqrt(R) + Math.log((Math.sqrt(R) - 1) / (Math.sqrt(R) + 1));
/** Where they are, t by the clocks far away after they were at R0. Gives √R − 1, which gets too small for R. */
export function fallen(R0, t) {
  const goal = labFall(R0) - t, at = (y) => { const e = Math.exp(y), s = 1 + e; return (2 / 3) * s ** 3 + 2 * s + y - Math.log(e + 2); };
  let lo = Math.min(-1, goal - 5), hi = Math.log(Math.sqrt(R0) - 1); if (t <= 0) return Math.exp(hi);
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (at(m) > goal) hi = m; else lo = m; }
  return Math.exp((lo + hi) / 2);
}
/** Speed, over c, of a circular orbit at areal radius R, as measured by someone at rest there. */
export const orbital = (R, rs) => Math.sqrt(Math.min(0.5 * rs / Math.max(R - rs, 1e-6), 0.9999));

/* ---------- close to a hole, and inside ----------

   Someone who falls from rest far away has the simplest view of it (Painlevé, Gullstrand): space is flat for
   them, their clock keeps the time T, and ds² = c²dT² − (dx + v c n dT)², with v = √(rs/R), n outwards.
   Nothing special happens at R = rs. Lengths here are in rs. */
/** Someone falling in like that, at R, looks along d (unit; n points out of the hole). Returns where the light comes
 *  from, far away, and by how much it is shifted; or null, where no light comes from. */
export function plunge(R, n, d, N = 24) {
  const v = Math.sqrt(1 / R), out = dot(n, d), E = 1 + v * out; // the light's energy far away, for 1 here
  if (out <= -Math.min(v, 1 / v)) return null;
  const across = add(d, n, -out), s = len(across), b = (R * s) / E;
  if (b >= Math.sqrt(6.75)) return null;
  // The angle it goes round, ∫ b du / √(1 − b²u²(1 − u)), u = 1/R. It is steepest at u = 2/3: finer steps there.
  let phi = 0;
  for (const to of [1 / R, 0]) for (let i = 0; i < N; i++) {
    const q = (i + 0.5) / N, u = 2 / 3 + (to - 2 / 3) * q * q;
    phi += (Math.abs(to - 2 / 3) * 2 * q * b) / Math.sqrt(1 - b * b * u * u * (1 - u)) / N;
  }
  return { d: add(mul(n, Math.cos(phi)), across, Math.sin(phi) / Math.max(s, 1e-9)), D: 1 / E };
}
