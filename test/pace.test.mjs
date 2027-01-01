// The picture must be as fine as a machine can draw at 24 a second or more, and settle there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Eyes, EYES, STEPS, Pace, LEVELS, shape } from '../src/pace.js';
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
  assert(shape(1, 0)[0] > 1.5 * shape(1, 2)[0] && shape(0, 2)[0] >= 900 && shape(5, 2)[0] >= 1700);
  const e = new Eyes(); for (let i = 0; i < 200; i++) e.move(0, 0.014); assert.equal(e.haste, 0); e.move(0.5, 0.014); assert.equal(e.haste, 2);
});
