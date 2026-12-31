// The physics against results one can look up. Run with `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/relativity.js';
import { Probe, delay, fall } from '../src/probe.js';
import { BARN, BARN_LIGHT, DOOR, LADDER, ladder, seenBy, slam } from '../src/barn.js';
import { BELL, BELL_LIGHT, FRONT, REAR, along, last, meets, measure, pace as speedUp, tear } from '../src/bell.js';
import { table, planck, cie, SUN, WIDTH, TEMP } from '../src/spectrum.js';

const near = (a, b, tol, what = '') => assert.ok(Math.abs(a - b) <= tol, `${what} ${a} is not within ${tol} of ${b}`);
const RAD = Math.PI / 180;

test('apparent places: null, invertible, aberrated by the textbook formula', () => {
  const beta = [0, 0, -0.8];
  const g = R.gammaOf(beta);
  for (const th of [0, 20, 70, 90, 140, 180]) {
    const r = [9 * Math.sin(th * RAD), 0, -9 * Math.cos(th * RAD)];
    const q = R.seen(r, beta);
    // The event is null in both frames, so |q| = c|t'| = γ(|r| + β·r).
    near(R.len(q), g * (9 + R.dot(beta, r)), 1e-9);
    near(-q[2] / R.len(q), (Math.cos(th * RAD) + 0.8) / (1 + 0.8 * Math.cos(th * RAD)), 1e-9, 'aberration');
    near(R.len(R.add(R.unseen(q, beta), r, -1)), 0, 1e-9, 'there and back');
    near(R.len(q) / 9, R.doppler(R.unit(r), beta), 1e-9, 'distance grows by D');
  }
});

test('Doppler: along, against and across', () => {
  near(R.doppler([1, 0, 0], [0.6, 0, 0]), 2, 1e-12);
  near(R.doppler([-1, 0, 0], [0.6, 0, 0]), 0.5, 1e-12);
  near(R.doppler([0, 1, 0], [0.6, 0, 0]), 1.25, 1e-12);
});

test('rulers at rest with me: lengths along the motion shrink by γ, across it not', () => {
  const q = R.measured([5, 3, 0], [0.6, 0, 0]);
  near(q[0], 4, 1e-12); near(q[1], 3, 1e-12);
});

test('a moving source is seen where it was', () => {
  const b = [0.5, 0, 0];
  const p = [3, 4, 0];
  const r = R.late(p, b);
  near(R.len(R.add(R.add(r, b, R.len(r)), p, -1)), 0, 1e-12);
});

test('effort never adds up to the speed of light', () => {
  near(R.len(R.betaOf([0, 0, 1e6], 1)), 1, 1e-9);
  assert.ok(R.len(R.betaOf([0, 0, 1e3], 1)) < 1);
  near(R.len(R.betaOf([0, 0, 3], 4)), 0.6, 1e-12);
});

test('colour: at rest nothing changes', () => {
  const m = table().row(1);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) near(m[j][i], i === j ? 1 : 0, 1e-9);
  for (const c of [m[3], m[4]]) assert.ok(Math.max(...c.map(Math.abs)) < 0.02, 'infrared and ultraviolet are invisible at rest');
});

test('colour: a shifted black body is a black body at D·T', () => {
  const { row, data } = table();
  for (const D of [0.6, 0.8, 1.3, 2, 3]) {
    const white = [0, 1, 2].map((i) => row(D).reduce((s, c) => s + c[i], 0));
    const x = ((Math.log2(D * SUN) - TEMP[0]) / (TEMP[1] - TEMP[0])) * (WIDTH - 1);
    const at = (i, f = x % 1) => data[(6 * WIDTH + Math.floor(x)) * 4 + i] * (1 - f) + data[(6 * WIDTH + Math.ceil(x)) * 4 + i] * f;
    for (let i = 0; i < 3; i++) near(white[i] / at(i), 1, 0.01, `D=${D}`);
  }
  // And its brightness, straight from Planck's law through the eye's middle curve.
  let [a, b] = [0, 0];
  for (let l = 380; l < 780; l++) { a += planck(l, 2 * SUN) * cie(l)[1]; b += planck(l, SUN) * cie(l)[1]; }
  const w = [0, 1, 2].map((i) => row(2).reduce((s, c) => s + c[i], 0));
  near((0.2126 * w[0] + 0.7152 * w[1] + 0.0722 * w[2]) / (a / b), 1, 0.06);
});

/* ---------- gravity; M = GM/c² = 1, so m = 1/2 and the horizon is at R = 2 ---------- */
const hole = [{ x: [0, 0, 0], m: 0.5 }];

test('isotropic coordinates are Schwarzschild in other clothes', () => {
  for (const RR of [2.5, 6, 40]) {
    const r = R.isotropic(RR, 0.5);
    near(R.areal(r, 0.5), RR, 1e-9);
    near(R.field([r, 0, 0], hole).alpha, Math.sqrt(1 - 2 / RR), 1e-9, 'clock rate');
  }
});

/** The deflection as an integral over u = 1/R. */
function exact(b) {
  let lo = 0, hi = 1 / 3;
  const f = (u) => 1 / b ** 2 - u * u + 2 * u ** 3;
  for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (f(m) > 0) lo = m; else hi = m; }
  let s = 0;
  const n = 20000;
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; s += (2 * lo * t) / Math.sqrt(Math.max(f(lo * (1 - t * t)), 1e-300)) / n; }
  return 2 * s - Math.PI;
}
const bend = (b, o) => {
  const far = 4000;
  const d = R.ray([-far, b, 0], [1, 0, 0], hole, { far, steps: 1e5, ...o });
  if (!d) return null;
  return Math.atan2(-d[1], d[0]);
};

test('light bends by the exact amount', () => {
  for (const b of [6, 8, 15, 50]) near(bend(b, { stride: 0.03 }) / exact(b), 1, 0.01, `b=${b}`);
  near(exact(1000), 4 / 1000, 2e-5, 'Einstein, 1915');
});

test('light is caught below b = √27 M', () => {
  assert.equal(bend(5.15), null);
  assert.notEqual(bend(5.25), null);
});

test('a spin drags light and things with it, as in Kerr to first order', () => {
  // GM/c² = 1; J = a. Light in the plane of the equator; y is up in ray(), so the axis is z here.
  const spun = (a) => [{ ...hole[0], spin: [0, 0, 2 * a] }];
  const turn = (b, a) => { const far = 4000, d = R.ray([-far, b, 0], [1, 0, 0], spun(a), { far, steps: 1e5, stride: 0.02 }); return d && Math.atan2(-d[1], d[0]); };
  // Traced backwards: light that arrives like this went −x above the centre, round it with the spin if a > 0.
  const b = 60, a = 0.2; near((turn(b, a) - turn(b, -a)) / 2, (-4 * a) / b ** 2, 4e-5, 'less with the spin'); // 4M/b (1 − a/b)
  for (const [spin, edge] of [[0.1, Math.sqrt(27) - 0.2], [-0.1, Math.sqrt(27) + 0.2], [0.02, Math.sqrt(27) - 0.04]]) { assert.equal(turn(edge - 0.05, spin), null, `caught, ${spin}`); assert.notEqual(turn(edge + 0.05, spin), null, `passes, ${spin}`); }
  // Who falls without ever having pushed sideways still goes round, with dφ/dt = 2J/R³.
  let s = { x: [R.isotropic(12, 0.5), 0, 0], u: [0, 0, 0], t: 0 }, phi = 0;
  while (R.areal(R.len(s.x), 0.5) > 4) { const t = s.t; s = R.fly(s, spun(a), 1, 0.02); phi += ((2 * a) / R.areal(R.len(s.x), 0.5) ** 3) * (s.t - t); }
  near(Math.atan2(s.x[1], s.x[0]) / phi, 1, 0.01);
  near(R.dot(s.u, R.unit([-s.x[1], s.x[0], 0])), 0, 1e-6);
});

test('a circular orbit closes, and keeps its energy', () => {
  const RR = 12;
  const r = R.isotropic(RR, 0.5);
  const v = R.orbital(RR, 2);
  let s = { x: [r, 0, 0], u: [0, 0, v / Math.sqrt(1 - v * v)], t: 0 };
  const energy = () => R.field(s.x, hole).alpha * Math.sqrt(1 + R.dot(s.u, s.u));
  const e0 = energy();
  const T = 2 * Math.PI * Math.sqrt(RR ** 3); // Kepler's third law holds exactly in t
  while (s.t < T) s = R.fly(s, hole, 1, 0.05);
  near(R.len(s.x), r, 0.01);
  near(Math.atan2(s.x[2], s.x[0]), 0, 0.02, 'back where it began');
  near(energy() / e0, 1, 1e-6);
});

test('to hover, one has to push; falling clocks and far clocks part', () => {
  const r = R.isotropic(6, 0.5);
  // Proper acceleration of a hovering ship: (M/R²)/√(1 − 2M/R).
  const a = 1 / 36 / Math.sqrt(1 - 2 / 6);
  let s = { x: [r, 0, 0], u: [0, 0, 0], t: 0 };
  s = R.fly(s, hole, 1, 1, [a, 0, 0]);
  near(R.len(s.u), 0, 2e-3);
  near(1 / s.t, Math.sqrt(1 - 2 / 6), 1e-3, 'my second is longer out there');
});

test('a thrown clock: velocities add up, and its time falls behind by γ', () => {
  const u = [0.8, 0, 0], w = [0.5, 0.3, 0], [a, b] = [u, w].map((v) => v[0] / Math.sqrt(1 + R.dot(v, v)));
  const s = R.compose(u, [0.5, 0, 0]), b2 = 0.5 / Math.sqrt(1.25);
  near(s[0] / Math.sqrt(1 + s[0] ** 2), (a + b2) / (1 + a * b2), 1e-12);
  near(Math.sqrt(1 + R.dot(R.compose(u, w), R.compose(u, w))), Math.sqrt(1.64) * Math.sqrt(1.34) + 0.4, 1e-12); // γ = γ₁γ₂(1 + β₁·β₂)
  const p = fall({ x: [0, 0, 0], u: [0, 0, -2.4], tau: 0 }, 5, [], 1);
  near(p.tau, 5 / 2.6, 1e-6); near(p.x[2], (-5 * 2.4) / 2.6, 1e-6);
});
test('a thrown clock: dropped from rest it reaches the right depth by both times', () => {
  // Schwarzschild, rs = 1, from rest at R₀ = 8 to R = 2: the cycloid, and energy.
  const m = 0.25, bodies = [{ x: [0, 0, 0], m }], R0 = 8, eta = Math.acos((2 * 2) / R0 - 1), tau = Math.sqrt(R0 ** 3) / 2 * (eta + Math.sin(eta));
  const s = { x: [R.isotropic(R0, m), 0, 0], u: [0, 0, 0], tau: 0 };
  let t = 0;
  while (R.areal(s.x[0], m) > 2) { fall(s, 0.02, bodies, 1); t += 0.02; }
  near(s.tau, tau, 0.01);
  near(R.field(s.x, bodies).alpha * Math.sqrt(1 + R.dot(s.u, s.u)), Math.sqrt(1 - 1 / R0), 1e-4);
  assert(t > s.tau * 1.1);
});
test('light from the clock is as late as Shapiro says', () => {
  const m = 0.25, at = (r) => [R.isotropic(r, m), 0, 0];
  for (const [a, b] of [[1.2, 8], [3, 12]]) near(delay(at(a), at(b), [{ x: [0, 0, 0], m }], 1) / (b - a + Math.log((b - 1) / (a - 1))), 1, 0.01);
});
test('a thrown clock is seen to land after it has landed', () => {
  const p = new Probe(), bodies = [{ x: [0, 0, 0], m: 0, r: 1, name: 'it' }], eye = [0, 0, 6];
  p.launch(eye, [0, 0, 0], [0, 0, -1], 1);
  for (let i = 0; i < 2000 && !p.done; i++) p.step(0.01, 0.01, bodies, 1, eye);
  near(p.end.mine, 4.65 / (2.4 / 2.6), 0.03); near(p.mine, p.end.mine + 5, 0.03); near(p.end.tau, p.end.mine / 2.6, 0.02);
});

test('the ladder fits into the barn, and the doors never touch it', () => {
  // The doors as the shader has them.
  const open = new Function('t', 'uSlam', 'mix', 'min', 'abs', DOOR.slice(DOOR.indexOf('return'), DOOR.lastIndexOf('}'))), mix = (a, b, k) => a + (b - a) * k;
  let shut = 0;
  for (const c of [...BARN_LIGHT, 11.5, 10, 8, 6.7, 5.5]) {
    const l = slam(c), u = { x: 0, y: l.swing, z: l.fits ? 1 : 0 }, at = (t) => open(t, u, mix, Math.min, Math.abs);
    near(l.long, LADDER.long * Math.sqrt(1 - (l.v / c) ** 2), 1e-6, 'contracted');
    if (l.fits) { shut++; assert.ok(l.long < BARN.long); assert.equal(at(0), 0, 'shut'); assert.ok(at(1e-3) > 0 && at(-1e-3) > 0, 'for one instant only'); assert.ok((at(1e-3) / 1e-3) * BARN.door < c, 'slower than light'); }
    for (let t = -4; t < 4; t += 0.005) {
      const gap = BARN.door * (1 - Math.cos(Math.min(Math.PI / 2, at(t)))); // from the middle to the tip of a leaf
      for (const s of [-1, 1]) if (Math.abs(s * BARN.long / 2 - l.v * t) < l.long / 2) assert.ok(gap > 0.03, `c = ${c}: a door touches it at ${t.toFixed(3)} s`);
    }
  }
  assert.ok(shut >= 8);
});
test('one after the other for the ladder, at once for the barn', () => {
  const c = 6, l = ladder(c), [xa, a] = seenBy(l.b, -BARN.long / 2, 0), [xb, b] = seenBy(l.b, BARN.long / 2, 0);
  assert.ok(b < a, 'the far door is first'); near((a - b) / c, (l.g * l.v * BARN.long) / c ** 2, 1e-9);
  assert.ok(xb > LADDER.long / 2 && xa < -LADDER.long / 2, 'neither end is at a door when it slams');
  assert.deepEqual(seenBy(0, 6, 0), [6, 0]);
});

test('Bell: the ships keep their distance, the loose thread does not, and the tied one tears', () => {
  for (const c of [3, 4, 5, 8]) for (const k of [0.2, 0.5, 1]) {
    const ct = last(c) * k, { b, g } = speedUp(ct, c), ground = measure(0, 0, ct, c), ship = measure(b, along(ct, REAR, 0, c), ct, c);
    near(ground.apart, BELL.apart, 1e-9, 'apart'); assert.ok(ground.loose < BELL.apart && ground.loose > BELL.apart / g - 1e-9);
    near(ship.loose, BELL.apart, 1e-6, 'aboard it keeps its length'); assert.ok(ship.apart > BELL.apart * g - 1e-6, 'and the front ship gets away');
    // Speed by the world line itself, and the felt acceleration a = d(γv)/dt.
    const h = 1e-4, v = (along(ct + h, REAR, 0, c) - along(ct - h, REAR, 0, c)) / (2 * h);
    near(v, b, 1e-6); near(g * b * c, (BELL.a * ct) / c, 1e-9);
    const e = meets(b, 0, ct, (t) => along(t, FRONT, 0, c)); near(e.ct - ct, b * e.x, 1e-6, 'at one instant of mine');
  }
  near(speedUp(tear(4), 4).g, BELL.tears, 1e-9); assert.equal(tear(8), Infinity); assert.equal(tear(BELL_LIGHT[0]), Infinity);
  near(along(3 * BELL_LIGHT[0], REAR, 0, BELL_LIGHT[0]) - REAR, 4.5, 1e-3, 'at² / 2 for real light');
});

test('falling into a hole: the view of plunge() is that of the rays, and goes on over the horizon', () => {
  const m = 0.25, hole = [{ x: [0, 0, 0], m }], n = R.unit([0.3, 0.5, 0.8]);
  let seen = 0;
  for (const at of [1.3, 1.1]) for (let k = 0; k < 24; k++) { // outside, someone at rest there sees the same, but for their motion
    const v = Math.sqrt(1 / at), r = R.isotropic(at, m), d = R.unit([Math.sin(k * 2.4), Math.cos(k * 1.7), Math.sin(k * 0.9 + 1)]);
    const p = R.plunge(at, n, d, 200), beta = R.mul(n, -v), g = 1 / Math.sqrt(1 - v * v), e = R.dot(d, beta);
    const rest = R.unit(R.add(d, beta, (g * g / (g + 1)) * e - g)), far = R.ray(R.mul(n, r), rest, hole, { stride: 0.01, steps: 60000, far: 4000 });
    assert.equal(!p, !far, `at ${at}, ${d}`);
    if (!p) continue;
    seen++; assert(R.dot(p.d, R.unit(far.d ?? far)) > 0.9999, `at ${at}: ${p.d} and ${far.d ?? far}`);
    const D = g * (1 + R.dot(beta, rest)) / Math.sqrt(1 - 1 / at); near(p.D, D, 1e-9);
  }
  assert(seen > 12);
  const side = R.unit(R.add([1, 0, 0], n, -n[0])), look = R.unit(R.add(n, side, 0.7)), a = R.plunge(1.0001, n, look), b = R.plunge(0.9999, n, look);
  assert(R.dot(a.d, b.d) > 0.999999); near(a.D, b.D, 1e-3); // nothing happens at the horizon
  // Deep inside, the dark in front takes half of the sky, and the rest is drawn together to a ring.
  const edge = (at) => { let lo = 0, hi = Math.PI; for (let i = 0; i < 40; i++) { const t = (lo + hi) / 2; if (R.plunge(at, n, R.add(R.mul(n, Math.cos(t)), side, Math.sin(t)))) lo = t; else hi = t; } return (lo * 180) / Math.PI; };
  assert(edge(1) > 130 && edge(0.01) < 100 && edge(0.01) > 90, `${edge(1)} ${edge(0.01)}`);
});

test('light from the ship that falls in takes the path of least time', async () => {
  const { bearing } = await import('../src/shuttle.js'), m = 0.25, n = (x, y) => { const s = m / Math.hypot(x, y); return (1 + s) ** 3 / (1 - s); };
  for (const [R0, Rp, psi] of [[3, 4, 1.2], [2.5, 2, 1], [3, 1.5, 0.9], [2.2, 1.2, 1.3], [3, 6, 0.4]]) {
    const a = bearing(R0, Rp, psi), p = R.isotropic(Rp, m), [X, Y] = [p * Math.cos(psi), p * Math.sin(psi)], h = 5e-4, e = 1e-6;
    let [x, y, u, v, best] = [R.isotropic(R0, m), 0, Math.cos(a), Math.sin(a), 9];
    for (let i = 0; i < 20000; i++) {
      const k = n(x, y), gx = (n(x + e, y) - n(x - e, y)) / (2 * e), gy = (n(x, y + e) - n(x, y - e)) / (2 * e), c = gx * u + gy * v;
      u += (h * (gx - c * u)) / k; v += (h * (gy - c * v)) / k; const l = Math.hypot(u, v); u /= l; v /= l; x += h * u; y += h * v;
      const d = Math.hypot(x - X, y - Y); if (d < best) best = d; else if (d > best + 0.1) break;
    }
    assert.ok(best < 0.002, `${R0} ${Rp} ${psi}: misses by ${best}`);
  }
});

test('the clocks of a fall: mine ends at the edge, that of the lab never does', () => {
  const R0 = 4.13; let [R1, own, lab] = [R0, 0, 0]; const h = 1e-5;
  while (R1 > 1.01) { const v = R1 ** -0.5, m = R1 - (v * h) / 2, u = m ** -0.5; own += h; lab += h / (1 - 1 / m); R1 -= u * h; } // dR/dτ = −√(1/R), dt/dτ = 1/(1 − 1/R)
  assert.ok(Math.abs(R.ownFall(R0) - R.ownFall(R1) - own) < 1e-4); assert.ok(Math.abs(R.labFall(R0) - R.labFall(R1) - lab) < 1e-3);
  assert.ok(Math.abs((1 + R.fallen(R0, lab)) ** 2 - R1) < 1e-4);
  for (const t of [50, 1000, 1e6]) { const g = R.fallen(R0, t); assert.ok(g >= 0 && g < 1e-9 && R.ownFall(R0) - R.ownFall((1 + g) ** 2) <= R.ownFall(R0) - R.ownFall(1)); }
});
