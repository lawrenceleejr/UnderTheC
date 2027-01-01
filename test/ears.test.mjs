// What one hears in the town: node --test test/ears.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector2, Vector3 } from 'three';
import { Ears } from '../src/ears.js';
import { rel } from '../src/glsl.js';
import * as R from '../src/relativity.js';
import { THROW, fall } from '../src/probe.js';

const rows = [[0, 13.9, -60], [2.5, 13.9, -62.5], [0, 13.9, -65], [-2.5, 13.9, -62.5], [-3.9, 2.7, 26.06], [-3.9, 2.7, 25.94], [-60, 7.3, 6], [-60.8, 7.3, 6], [86, 7.3, 62], [86.2, 7.3, 62.1]];
/** A town without a picture, where somebody goes with γv = `w`, and a list of all that sounded. */
function world(c, w = [0, 0, 0], see = 1) {
  const out = [], sound = new Proxy({ ctx: {}, root: 2 }, { get: (o, k) => o[k] ?? ((...a) => { out.push([k, game.town.time, ...a]); }), set: (o, k, v) => { o[k] = v; return true; } });
  const g = Math.hypot(1, R.len(w) / c), line = { x: new Vector3(0, 0.3, 6), d: new Vector3(1, 0, 0), w: 6, L: 136 };
  const game = { mode: 'walk', c, aim: c, s: 3, since: 9, dark: 1, most: () => 24, sound, ride: { on: false }, headset: { knock() {} }, rig: { quaternion: new Quaternion() }, camera: { quaternion: new Quaternion() }, space: {},
    walk: { x: new Vector3(30, 0, 30), w: new Vector3(...w), gamma: g, beta: new Vector3(...w).divideScalar(c * g) },
    town: { time: 0, way: [-40, 0, 0, 0], lines: [line, line, line, line], orbs: [], flash() {}, info: { track: 6, plaza: [0, -42], clocks: rows.map((x) => ({ x, r: x[1] > 3 ? 1.5 : 0.44 })) } } };
  const ears = new Ears(game), { town, walk } = game; ears.bird = 1e9; rel.uSee.value = see; rel.uDay.value = 100; rel.uZero.value = new Vector2(); rel.uHead.value.set(walk.x.x, 1.65, walk.x.z);
  const go = (dt) => { const b = line.w / Math.hypot(c, line.w); town.time += dt * g; town.way[0] += b * c * dt * g; walk.x.addScaledVector(walk.w, dt); rel.uHead.value.set(walk.x.x, 1.65, walk.x.z); };
  return { game, ears, out, go, run(time, dt = 1 / 60) { for (let t = 0; t < time; t += dt) { go(dt); ears.step(dt, dt); } } };
}
for (const w of [[0, 0, 0], [5, 0, -4], [-3, 0, 2]]) test(`the tram is heard as fast as its light comes, for one who goes with ${w}`, () => {
  const c = 7, q = world(c, w), { town } = q.game, sent = () => town.time - q.ears.on(0).far / c, was = sent(), dt = 1e-4; // when the light left that I have now
  q.go(dt); const ticks = (sent() - was) / Math.hypot(1, 6 / c); // on its own clock
  assert.ok(Math.abs(ticks / dt - q.ears.on(0).D) < 1e-3, `${ticks / dt} and ${q.ears.on(0).D}`);
});
test('with rulers instead of eyes only its slow clock is left', () => { const q = world(7, [0, 0, 0], 0); assert.ok(Math.abs(q.ears.on(0).D - 1 / Math.hypot(1, 6 / 7)) < 1e-9); });
test('the other clocks answer as late as light goes there and back', () => {
  const c = 20, q = world(c); q.game.walk.x.set(-3.9, 0, 27.2); q.game.walk.w.set(0, 0, 0); q.run(30);
  const at = q.out.filter(([k, , , loud]) => k === 'strike' && loud).map(([, t]) => t), me = [-3.9, 1.65, 27.2], from = [-3.9, 2.7, 26];
  const want = [from, [0, 13.9, -62.5], [-60.4, 7.3, 6], [86.1, 7.3, 62.05]].map((x) => (R.len(R.add(x, from, -1)) + R.len(R.add(x, me, -1))) / c).sort((a, b) => a - b);
  assert.equal(at.length, 4); at.forEach((t, i) => assert.ok(Math.abs(t - want[i]) < 0.06, `${t} and ${want[i]}`));
  q.run(20); assert.equal(q.game.calls, 1, 'once for each visit');
});
test('the tower strikes the hour, and no more', () => {
  const q = world(1e9); rel.uDay.value = 3 * 3600 - 5; q.game.walk.x.set(0, 0, -30); q.run(30); assert.equal(q.out.filter(([k]) => k === 'strike').length, 3);
});
test('feet know the ground', () => { const { ears } = world(20); assert.deepEqual([[0, 0], [30, 30], [0, 100], [50, 6]].map((p) => ears.floor(...p)), ['stone', 'grass', 'wood', 'stone']); });
test('a clock thrown at the bowling ball gets there, with fast light too', () => {
  for (const c of [3e12, 1e4, 3]) { const s = { x: [0, 0, 0], u: [THROW / c, 0, 0], tau: 0 }; for (let i = 0; i < 60; i++) fall(s, 1 / 60, [{ x: [4.5, 0, 0], m: 0.1 / c ** 2 }], c); assert.ok(s.x[0] > 1.8 && s.x[0] < 2.6, `${s.x[0]} of 2.4 m at ${c}`); }
});
