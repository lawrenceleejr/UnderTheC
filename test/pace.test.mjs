// The picture must be as fine as a machine can draw at 24 a second or more, and settle there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Pace, LEVELS } from '../src/pace.js';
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
