// The picture must be as fine as a machine can draw at 24 a second or more, and settle there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Eyes, EYES, STEPS, STREET, Pace, LEVELS, shape } from '../src/pace.js';
/** A machine that needs `full` ms for the level of cost 1. */
function run(full, s = 90) {
  const p = new Pace(3); let t = 0, slow = 0, changes = 0;
  while (t < s * 1000) { const ms = Math.max(16.7, full * p.now.cost); if (p.tick(ms) && t > 30000) changes++; if (t > 30000 && ms > 1000 / 24) slow += ms; t += ms; }
  return { level: p.level, slow: slow / (s * 1000 - 30000), changes, ms: full * p.now.cost };
}
test('fast machines get every pixel', () => { assert.equal(run(8).level, 0); assert.equal(run(20).level, 0); });
test('slower ones the finest picture that keeps 24 frames a second', () => {
  for (const full of [30, 45, 70, 120, 200, 350]) {
    const r = run(full), best = LEVELS.findIndex((l) => full * l.cost <= 1000 / 24);
    assert(r.level >= best && r.level <= best + 1, `${full} ms: level ${r.level}, best ${best}`);
    assert(r.slow < 0.08, `${full} ms: too slow for ${r.slow} of the time`); assert(r.changes < 6, `${r.changes} changes`);
  }
});

/** On foot: a screen of 60 Hz, a machine that needs `full` ms for the level of cost 1, and `other` ms whatever the level. */
function stroll(full, other = 0, s = 120) {
  const p = new Pace(3); let t = 0, slow = 0, n = 0;
  while (t < s * 1000) { p.at('ground'); const ms = Math.max(16.7, other, full * p.now.cost); p.tick(ms); if (t > 60000) { n += ms; if (ms > 1000 / 39) slow += ms; } t += ms; }
  return { level: p.level, slow: slow / n, ms: Math.max(other, full * p.now.cost) };
}
test('on foot the picture is not finer than 45 frames a second allow, where there is a choice', () => {
  for (const full of [14, 22, 30, 45, 70]) { const r = stroll(full), best = LEVELS.findIndex((l) => full * l.cost <= 1000 / 45); assert(r.level >= best - 1 && r.level <= best + 1 && r.ms <= 1000 / 40 && r.slow < 0.1, `${full} ms: level ${r.level}, best ${best}, slow ${r.slow}`); }
  const r = stroll(110); assert(r.level === 5 && r.ms < 1000 / 24, `and not coarser than level 5 for more than 24: ${JSON.stringify(r)}`);
});
test('a telephone that saved power for a while is as quick as others after that', () => {
  const p = new Pace(3); p.at('ground'); let t = 0; while (t < 240000) { p.at('ground'); const ms = Math.max(t < 60000 ? 33.3 : 16.7, 50 * p.now.cost); p.tick(ms); t += ms; } assert(50 * p.now.cost < 1000 / 44, `level ${p.level}`);
});
test('and where a coarser one comes no sooner it stays fine', () => { const r = stroll(20, 33.3); assert(r.level <= 3, JSON.stringify(r)); });

/** The town in a headset: `pixels` ms for all of them without a coarse edge, `green` ms for all leaves and grass, `other` ms for the rest. */
function street({ pixels, green = 2, other = 2, s = 240 }) {
  const e = new Eyes(STREET, 2), T = 1000 / 72; let t = 0, late = 0, n = 0, most = 0;
  while (t < s * 1000) { const ms = Math.ceil((other + pixels * (1 - 0.3 * e.edge) * e.size ** 2 + green * e.green) / T - 1e-9) * T; e.tick(ms); t += ms; if (t < 5000) most = Math.max(most, ms > 1.5 * T ? t : 0); if (t > 60000) { n++; late += ms > 1.5 * T; } }
  return { step: e.step, late: late / n, most };
}
test('the town of a headset keeps up with the head, and is as fine as that allows', () => {
  assert.equal(street({ pixels: 8 }).step, STREET.length - 1);
  for (const pixels of [11, 14, 18, 24]) { const r = street({ pixels }); assert(r.late < 0.08 && r.most < 4000, `${pixels}: ${JSON.stringify(r)}`); }
  assert(street({ pixels: 14 }).step > street({ pixels: 22 }).step);
  for (let i = 1; i < STREET.length; i++) assert(STREET[i][1] <= STREET[i - 1][1] && STREET[i][2] >= STREET[i - 1][2] && STREET[i][3] >= STREET[i - 1][3]);
});

/** A headset at 72 Hz: `sky` ms for each 100 000 pixels, `other` ms for the rest, and every `each`-th frame is held up by something else. */
function wear({ sky, other = 4, each = 0, s = 240 }) {
  const e = new Eyes(), T = 1000 / 72; let t = 0, late = 0, n = 0;
  for (let i = 0; t < s * 1000; i++) { const work = other * (1.15 - 0.3 * e.edge) * e.size ** 2 + (sky * EYES[e.level]) / 100 + (each && i % each === 0 ? 12 : 0), ms = Math.ceil(work / T - 1e-9) * T; e.tick(ms); t += ms; if (t > 60000) { n++; late += ms > 1.5 * T; } }
  return { level: e.level, step: e.step, late: late / n };
}
test('the sky of a headset is as fine as its frames allow', () => {
  assert.equal(wear({ sky: 0.35 }).level, EYES.length - 1);
  const mid = wear({ sky: 0.9 }); assert(EYES[mid.level] * 0.009 < 10.5 && mid.level >= 3 && mid.late < 0.12, JSON.stringify(mid));
  assert(wear({ sky: 2.2 }).level <= 1);
});
test('and does not become coarse for what is not its fault', () => {
  assert(wear({ sky: 0.3, each: 9 }).level >= 4, 'something else holds up a frame now and then');
  const e = new Eyes(); let coarse = 0, t = 0; for (; t < 240; t += 0.0278) { e.tick(27.8); if (e.level < 4) coarse += 0.0278; }
  assert(coarse < 15, `or all of them: coarse for ${coarse} of 240 s`);
  const cabin = wear({ sky: 0.25, other: 14 }); assert(cabin.late < 0.12 && cabin.step < STEPS.length - 1, `the edge of the view gives way when the cockpit takes too long: ${JSON.stringify(cabin)}`);
});
test('it is finer while one is at rest, for the same work', () => {
  for (let l = 0; l < EYES.length; l++) for (const h of [0, 1, 2]) { const [size, parts] = shape(l, h); assert((size * size * 0.9) / parts < EYES[l] * 1100, `${l} ${h}: ${size} in ${parts}`); }
  assert(shape(1, 0)[0] > 1.5 * shape(1, 2)[0] && shape(0, 2)[0] >= 900 && shape(5, 2)[0] > 1650);
  const e = new Eyes(); for (let i = 0; i < 200; i++) e.move(0, 0.014); assert.equal(e.haste, 0); e.move(0.5, 0.014); assert.equal(e.haste, 2);
});
