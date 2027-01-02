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

test('color: at rest nothing changes', () => {
  const m = table().row(1);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) near(m[j][i], i === j ? 1 : 0, 1e-9);
  for (const c of [m[3], m[4]]) assert.ok(Math.max(...c.map(Math.abs)) < 0.02, 'infrared and ultraviolet are invisible at rest');
});

test('color: a shifted black body is a black body at D·T', () => {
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
  // Traced backward: light that arrives like this went −x above the center, round it with the spin if a > 0.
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

/* ---------- the shaders themselves, run as numbers: see glsl.mjs ---------- */
const { shader } = await import('./glsl.mjs');
const { REL, PLACE, rel } = await import('../src/glsl.js');
const { Space } = await import('../src/space.js');
const { STOPS, BUCHDAHL, FROM, YOU, equator, escape } = await import('../src/stops.js');
const { FLAT } = await import('../src/ladder.js');
const { lightOn } = await import('../src/sunlit.js');
const S = await import('../src/daylight.js'), { train, relative, strikes, doppler: bells } = await import('../src/lab.js'), { metric } = await import('../src/hud.js');
const close = (a, b, tol, what) => a.forEach((v, i) => near(v, b[i], tol, `${what ?? ''} [${i}]`));
const eyes = (g, beta, C, head, eye, now = 0) => g.set({ uBeta: beta, uGamma: R.gammaOf(beta), uC: C, uNow: now, uSee: 1, uHead: head, cameraPosition: eye, viewMatrix: [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]], projectionMatrix: [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]] });
/** An event from the world (ct, x) to the frame that moves with b, by the general Lorentz transform; both have the same origin. */
const lorentz = (ct, x, b) => { const g = R.gammaOf(b), p = R.dot(x, b); return [g * (ct - p), R.add(x, b, ((g - 1) * p) / Math.max(R.dot(b, b), 1e-12) - g * ct)]; };

test('the shader of the town: boost and its way back are the Lorentz transform of the event that one sees', () => {
  const g = shader(REL + PLACE).take(rel), beta = [0.5, 0.1, -0.6], r = [3, -2, 7];
  eyes(g, beta, 5, [0, 0, 0], [0, 0, 0]);
  const [ct, x] = lorentz(-R.len(r), r, beta);
  close(g.call('boost', r), x, 1e-9, 'place'); near(-ct, R.len(x), 1e-9, 'light in both frames');
  close(g.call('unboost', g.call('boost', r)), r, 1e-9, 'back'); near(g.call('dopplerOf', R.unit(r)), R.doppler(R.unit(r), beta), 1e-9);
  near(g.call('when', r), -R.len(r) / 5, 1e-9);
  g.set({ uSee: 0 }); close(g.call('boost', r), R.measured(r, beta), 1e-9, 'as it is now'); close(g.call('unboost', g.call('boost', r)), r, 1e-9);
});

test('a moving thing is seen where its world line meets the past light cone of each eye', () => {
  const g = shader(REL + PLACE).take(rel), C = 7;
  for (const beta of [[0.86, 0, 0], [-0.3, 0.1, 0.7], [0, 0, 0]]) for (const b of [[0.86, 0, 0], [0, 0, -0.5]]) for (const off of [[0, 0, 0], [0.032, 0, 0], [0.01, 0.02, -0.3]]) {
    const head = [1, 2, 3], X = [5, 2.4, -3], now = 11;
    eyes(g, beta, C, head, R.add(head, off), now); g.call('placeMoving', X, b);
    // The eye is `off` from the head for me, at one instant of mine: an event of the world, from the head.
    const gm = R.gammaOf(beta), e = R.add(off, beta, ((gm - 1) * R.dot(off, beta)) / Math.max(R.dot(beta, beta), 1e-12)), t = gm * R.dot(off, beta);
    const path = (ct) => R.add(R.add(R.add(X, head, -1), b, ct), e, -1); // from the eye, at the time ct after that of the head
    let lo = t - 500, hi = t; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (t - m > R.len(path(m))) lo = m; else hi = m; } // when the light left
    const [, x] = lorentz(lo - t, path(lo), beta), got = g.get('gl_Position').slice(0, 3);
    close(got, x, 1e-6, `me ${beta}, it ${b}, eye ${off}`);
    const d = R.unit(path(lo)), own = Math.sqrt(1 - R.dot(b, b)) / (1 + R.dot(b, d)); near(g.get('vOwn'), own, 1e-9, 'its own Doppler shift');
  }
  // What goes along with me stays where it is, for both eyes: a seat does not stretch when the train is fast.
  const beta = [0.86, 0, 0], head = [0, 0, 0], gm = R.gammaOf(beta), seat = [0.5, -0.4, -0.6], X = [seat[0] / gm, seat[1], seat[2]]; // where it is now, by the clocks of the world
  for (const off of [[0, 0, 0], [0.032, 0, 0], [-0.032, 0.1, 0]]) { eyes(g, beta, C, head, off); g.call('placeMoving', X, beta); close(g.get('gl_Position').slice(0, 3), R.add(seat, off, -1), 1e-9, `beside me, ${off}`); }
});

test('the shadow of a moving thing is where the light is missing that it stopped', () => {
  const g = shader(`${REL}${PLACE}uniform vec4 uRun;\n#define SUN_ vec3(${S.SUN.map((v) => v.toFixed(9)).join(', ')})\n${FLAT}\nvoid run(inout vec3 X, float b) { lay(X, b); }`, { defines: { FLAT: '' } }), b = 0.86, X = [3, BARN.y + 1.4, 5];
  const at = g.call('run', X, b)[1], h = X[1] - at[1], long = h / S.SUN[1]; near(at[1], BARN.y + 0.015, 1e-9, 'on the ground');
  // Light left X(−ct) for the ground, and is missing there now: |at − X(−ct)| = ct, along the rays of the sun.
  const from = R.add(X, [b, 0, 0], -long), way = R.add(at, from, -1); near(R.len(way), long, 1e-6); close(R.unit(way), R.mul(S.SUN, -1), 1e-6, 'along the light');
});

test('what the sun and the sky give a thing that moves', () => {
  const still = lightOn([0, 0, 0]), of = (l, n) => [0, 1, 2].map((q) => l.even.reduce((s, c, k) => s + c[q] * n[k] ** 2 + l.odd[k][q] * n[k], 0));
  close(still.key, S.KEY, 0.02); close(still.to, S.SUN, 1e-9); close(of(still, [0, 1, 0]), [0.40, 0.47, 0.62], 0.01, 'sky'); close(of(still, [0, -1, 0]), [0.34, 0.27, 0.17], 0.01, 'ground'); close(of(still, [1, 0, 0]), [0.37, 0.37, 0.395], 0.01);
  close(lightOn([0.8, 0, 0], 0, 0).key, S.KEY, 1e-9, 'with the changes of color and brightness turned off'); close(of(lightOn([0.8, 0, 0], 0, 0), [0, 1, 0]), [0.40, 0.47, 0.62], 0.02);
  const b = 0.8, l = lightOn([b, 0, 0]), c = S.SUN[0]; near(l.to[0], (c + b) / (1 + b * c), 1e-9, 'aberration');
  assert.ok(of(l, [1, 0, 0])[2] > 3 * of(l, [-1, 0, 0])[2], 'the sky is brighter ahead');
  const D = R.doppler(S.SUN, [b, 0, 0]); assert.ok(l.key[0] < S.KEY[0] * D, `dimmer when it flees the sun, D ${D}`);
});

/** The rays of the space shader, before one body alone in the middle, for an eye at (0, 0, far) on the map. */
function rays(i, u, far, { bare = false } = {}) {
  const s = new Space(), t = shader(s.few.fragmentShader, { defines: s.few.defines }), c = escape(STOPS[i].body) / Math.sqrt(u);
  s.arrive(i, c); s.tell(0); t.take(s.uniforms); const b = s.bodies[0], fill = (k, v, rest) => t.get(k).map((_, j) => (j ? rest : v));
  const body = { ...b, x: [0, 0, 0], spin: bare ? undefined : b.spin }, eye = [0, 0, far * 2 * b.m], F = R.field(eye, [body]), n = F.psi ** 2 / F.alpha;
  const w = R.drag(eye, [body]);
  t.set({ uTurn: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], uMass: fill('uMass', b.m, 0), uBody: fill('uBody', [0, 0, 0, b.r], [0, 0, 0, 0]), uTwist: body.spin ?? [0, 0, 0], uDrag: R.mul(w, n), uRing: -1, uEye: eye, uVel: [0, 0, 0], uSteps: 500, uOrb: [[0, 0, 0, 0], [0, 0, 0, 0]], uGrid: 0, uAura: 0, uDial: [0, 0, 0, 0], uIn: [0, 0, 0, 0], ...(t.get('uNear') !== undefined ? { uNear: 1, uMany: 1, uHere: F.S } : {}) });
  const go = (a) => { t.call('trace', [Math.sin(a), 0, -Math.cos(a)]); return t.get('o0'); };
  const edge = (side) => { let lo = 0, hi = 1.2; for (let k = 0; k < 14; k++) { const q = (lo + hi) / 2; if (go(side * q)[3] === 2) lo = q; else hi = q; } return (lo + hi) / 2; };
  return { M: 2 * b.m, body, eye, n, w, go, edge, t };
}

test('the picture of a hole: its shadow has the exact size, and light beside it goes the exact way', () => {
  for (const far of [6, 12, 30]) {
    const { go, edge, M, eye, body } = rays(1, 1.05, far, { bare: true }), RR = R.areal(eye[2], body.m) / M, want = Math.asin((Math.sqrt(27) / RR) * Math.sqrt(1 - 2 / RR));
    near(edge(1) / want, 1, 0.006, `shadow from R = ${RR.toFixed(1)} M`);
  }
  const { go, M, eye, body } = rays(1, 1.05, 24, { bare: true }), RR = R.areal(eye[2], body.m) / M;
  for (const b of [6, 7, 9, 14]) { // from here to far away: half of it is a little less than half the whole
    const a = Math.asin((b / RR) * Math.sqrt(1 - 2 / RR)), k = go(a); let sum = 0; const N = 40000;
    // φ = ∫ b du / √(1 − b²u² (1 − 2u)) down from 1/RR to the turning point and back to 0, with the root in the variable.
    let lo = 0, hi = 1 / 3; for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; if (1 / b ** 2 - m * m + 2 * m ** 3 > 0) lo = m; else hi = m; }
    for (const [from, to] of [[1 / RR, lo], [0, lo]]) { const end = Math.sqrt(to - from); for (let i = 0; i < N; i++) { const q = ((i + 0.5) / N) * end, v = to - q * q; sum += (2 * q * (end / N)) / Math.sqrt(1 / b ** 2 - v * v + 2 * v ** 3); } }
    near(Math.atan2(k[0], k[2]) + (Math.atan2(k[0], k[2]) < 0 ? 2 * Math.PI : 0), sum, b < 7 ? 0.02 : 0.012, `b = ${b} M`);
  }
});

test('the picture of a hole that spins: both edges are where Kerr has them', () => {
  const kerr = (a, s) => { const r = 2 * (1 + Math.cos((2 / 3) * Math.acos(-s * a))); return Math.abs((r ** 3 - 3 * r * r + a * a * r + a * a) / (a * (r - 1))); };
  const ray = (a, s) => { let lo = 2, hi = 8; for (let i = 0; i < 16; i++) { const b = (lo + hi) / 2; if (R.ray([-4000, b, 0], [1, 0, 0], [{ ...hole[0], spin: [0, 0, 2 * s * a] }], { far: 4000, steps: 1e5, stride: 0.04 })) hi = b; else lo = b; } return lo; };
  for (const a of [0.13, 0.41]) for (const s of [1, -1]) near(ray(a, s) / kerr(a, s), 1, 0.006, `a ${a}, ${s}`);
  for (const i of [0, 3]) { // Saturn and Bennu, just after they have fallen in
    const { edge, M, eye, n, w, body } = rays(i, 1.05, 12), a = Math.abs(body.spin[1]) / (2 * M * M);
    for (const side of [1, -1]) { const q = Math.sin(edge(side)), b = (q * n * eye[2]) / (1 - n * w[0] * side * q) / M; near(b / kerr(a, side * w[0] < 0 ? 1 : -1), 1, 0.01, `${STOPS[i].id}, a ${a.toFixed(2)}, ${side}`); } // the map's own angular momentum of that light, over its energy
  }
});

test('an invisible mass: the circles are where the picture has the star, also though the mass is spread out', () => {
  for (const u of [0.45, 0.6]) {
    const s = new Space(), t = shader(s.few.fragmentShader, { defines: s.few.defines }); s.arrive(1, escape(STOPS[1].body) / Math.sqrt(u)); s.hide(true); s.tell(0); t.take(s.uniforms);
    const at = s.images(); t.set({ uTurn: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], uBody: t.get('uBody').map((b, j) => (j ? [0, 0, 0, 0] : b)), uMass: t.get('uMass').map((m, j) => (j ? 0 : m)), uSteps: 400 });
    for (const d of at) { t.call('trace', d); const k = t.get('o0').slice(0, 3); assert.ok(Math.acos(Math.min(1, R.dot(k, s.lamp))) < 0.006, `u ${u}: ${Math.acos(R.dot(k, s.lamp))} rad from the star`); }
  }
});

test('a planet that turns: one side comes, the other goes', () => {
  near(equator({ R: 6.378e6, day: 86164, dense: 0 }, R.C0) * R.C0, 465.1, 0.2, 'm/s at the equator of the Earth');
  const { t } = rays(2, 0.3, 12), v = 0.3, k = [0, 0, -1], sun = t.get('uSun'), spin = (x) => t.set({ uSpin: t.get('uSpin').map((_, j) => (j ? 0 : x)) });
  t.set({ uColor: 1, uBeam: 0 }); // the color alone
  for (const n of [[1, 0, 0], [0.6, 0, 0.8]]) {
    spin(v); const got = t.call('surface', 0, n, k, 0.9), w = R.mul([n[2], 0, -n[0]], v); spin(0);
    close(got, t.call('surface', 0, n, k, (0.9 * (1 + R.dot(w, sun))) / (1 + R.dot(w, k))), 2e-3, `n ${n}`);
  }
});

test('inside a hole the shader sees what plunge() says', () => {
  const { t } = rays(1, 1.05, 12), n = R.unit([0.3, 0.9, 0.2]);
  for (const RR of [0.4, 0.9, 1.1]) { t.set({ uIn: [...n, RR] }); for (const q of [[0, 1, 0], [0.9, 0.3, 0.1], [0.5, 0.2, -0.9]]) { const d = R.unit(q), want = R.plunge(RR, n, d), [, got, T] = t.call('plunge', d, 1, 1, [0, 0, 0]); if (!want) near(T, 0, 1e-12); else close(got, want.d, 1e-6, `R ${RR}`); } }
});

test('the numbers of the metric, in both conventions', () => {
  const num = (s) => { const [m, e] = s.replace('−', '-').split('·10'); return m * 10 ** (e ? [...e].reduce((t, k) => t + (k === '⁻' ? '-' : '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(k)), '') : 0); }, at = (s, plus) => metric(s, plus).map((r) => r.map(num));
  const u = 0.4, RR = 1 / u, S0 = 0.25 / R.isotropic(RR, 0.25), s = { alpha: (1 - S0) / (1 + S0), psi: 1 + S0, drag: [0, 0, 0], c: 1 }, k = (S0 + 1) ** 4;
  for (const [plus, sign] of [[true, 1], [false, -1]]) { const g = at(s, plus); near(g[0][0], sign * (1 - u), 1e-3, 'g_tt = 1 − rs/R'); for (const i of [1, 2, 3]) near(g[i][i], -sign * k, 2e-3 * k); near(g[0][1], 0, 1e-12); }
  // Time is in seconds: far from everything it has c², whatever that is, and what mixes time and space has one c.
  for (const c of [299792458, 46600, 3.6, 2e-4]) { const g = at({ alpha: 1, psi: 1, drag: [0.01, 0, 0], c }, true); near(g[0][0] / c ** 2, 1, 6e-3); near(g[0][1] / (0.01 * c), 1, 0.4); assert.equal(g[0][1], g[1][0]); near(g[1][1], -1, 1e-9); }
  for (const RR of [0.25, 0.81]) for (const plus of [true, false]) { // inside, of someone who falls: the determinant is −1, and light falls in on both sides
    const n = [0.6, 0, 0.8], g = at({ inside: { n, R: RR }, c: 1 }, plus), v = RR ** -0.5, q = plus ? 1 : -1, ds = (d) => d.reduce((a, x, i) => a + d.reduce((b, y, j) => b + x * y * g[i][j], 0), 0);
    near(q * g[0][0], 1 - 1 / RR, 0.01 / RR); for (const out of [1, -1]) near(ds([1, ...R.mul(n, out - v)]), 0, 0.03, 'light along the radius'); near(q * ds([1, ...R.mul(n, -v)]), 1, 0.02, 'their own clock');
  }
});

test('what falls in, when, and how long that takes', () => {
  // A ball of even density has a finite pressure inside only up to rs/R = 8/9: p(0) ∝ (1 − √(1−u)) / (3√(1−u) − 1).
  near(3 * Math.sqrt(1 - BUCHDAHL), 1, 1e-12);
  near(escape({ M: 5.972e24, R: 6.371e6 }), 11186, 2, 'm/s from the Earth'); near(escape(YOU) / Math.sqrt(BUCHDAHL), 2.009e-4, 1e-7, 'you, as a ball of water');
  let t = 0; for (let r = FROM; r > 1e-6; r *= 0.999) t += (r * 0.001) / Math.sqrt(1 / (r * 0.9995)); near(R.ownFall(FROM), t, 1e-3, '∫ dR √R');
});

test('the sheet: what is measured along it is what rulers find', () => {
  const { t, body } = rays(2, 0.5, 12), m = body.m, W = (r) => t.call('well', r, 0);
  for (const r of [1.05 * body.r, 2, 5]) { const e = 1e-4, rise = (W(r + e) - W(r - e)) / (2 * e), ruler = (1 + m / r) ** 2; near(Math.hypot(1, rise) / ruler, 1, 0.03, `r = ${r}`); }
});

test('the train: bells, clocks and lengths, for both', () => {
  for (const C of [7.5, 20]) {
    const l = train(C), g = 1 / Math.sqrt(1 - l.b ** 2); near(l.g, g, 1e-12); near(l.long * g, 10, 1e-9);
    // Two clocks at the ends of the car, set right there, are b·L apart for the platform; and two events at once there are that much apart on board.
    const [t1] = lorentz(0, [-l.long / 2, 0, 0], [l.b, 0, 0]), [t2] = lorentz(0, [l.long / 2, 0, 0], [l.b, 0, 0]); near(t1 - t2, l.b * 10, 1e-9, 'the one behind is later');
    near(bells(l.b)[0] * bells(l.b)[1], 1, 1e-12); near(bells(l.b)[0], R.doppler([1, 0, 0], [l.b, 0, 0]), 1e-12);
    near(relative(l.b, 0.3).b, R.len(R.betaOf(R.compose([-0.3 / Math.sqrt(0.91), 0, 0], [l.b * l.g, 0, 0]), 1)), 1e-9, 'velocities');
  }
  assert.ok(strikes(7.5));
});
