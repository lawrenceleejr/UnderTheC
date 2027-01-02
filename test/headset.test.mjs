// What a headset needs that can be checked without one: dark edges, sticks in the air, and the way over uneven ground.
import { make } from '../src/piazza.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { needed, opening, Tunnel } from '../src/comfort.js';
import { Pinch } from '../src/pinch.js';
import { Neck, Walk } from '../src/walk.js';

const near = (a, b, e = 1e-6) => assert(Math.abs(a - b) < e, `${a} is not ${b}`), dt = 1 / 72;

test('edges go dark with speed and with turning, not at a stroll', () => {
  assert.equal(needed(0, 0), 0); assert.equal(needed(2.3, 0), 0, 'the ride'); assert(needed(4.2, 0) < 0.25, 'a walk'); assert(needed(8, 0) > 0.7, 'a run'); assert(needed(0, 1.9) > 0.9, 'a turn');
  assert(opening(0) > 1.1 && opening(1) > 0.65, 'the middle always stays clear');
});
test('only the sticks count, not the head itself', () => {
  const t = new Tunnel(), rig = new Group(), head = new Vector3(0, 1.2, 0);
  for (let i = 0; i < 72; i++) { head.x = 0.4 * Math.sin(i / 8); t.tick(dt, rig, head); } assert.equal(t.visible, false, 'a head that moves');
  for (let i = 0; i < 72; i++) { rig.position.z -= 8 * dt; t.tick(dt, rig, head); } assert(t.k > 0.7 && t.visible); near(t.v, 8, 1e-6);
  rig.position.x += 40; t.tick(dt, rig, head); assert.equal(t.v, 0, 'a new place is no motion'); for (let i = 0; i < 200; i++) t.tick(dt, rig, head); assert.equal(t.visible, false);
  for (let i = 0; i < 72; i++) { const h = head.clone().applyAxisAngle(new Vector3(0, 1, 0), rig.rotation.y); rig.rotation.y += 1.9 * dt; rig.position.add(h.sub(head.clone().applyAxisAngle(new Vector3(0, 1, 0), rig.rotation.y))); t.tick(dt, rig, head); } assert(t.v < 1e-6, 'a turn about the head'); assert(t.k > 0.8);
  t.on = false; for (let i = 0; i < 200; i++) t.tick(dt, rig, head); assert.equal(t.visible, false, 'switched off');
});
test('a pinch is a stick in the air', () => {
  const h = new Pinch(), p = new Vector3(0.2, 1, -0.3), by = (x, y, z, yaw = 0) => h.stick(p.clone().add(new Vector3(x, y, z)), yaw, dt); assert.equal(by(0, 0, 0), null);
  h.hold(true); let s = by(0, 0, 0); near(s.x, 0); near(s.z, 0); near(by(0, 0, -0.01).z, 0); // a hand trembles
  s = by(0, 0, -0.11); near(s.z, -1, 0.01); assert(!s.fast); s = by(0, 0, -0.18); assert(s.fast && s.z === -1);
  s = by(-0.11, 0, 0, Math.PI / 2); near(s.z, -1, 0.01); near(s.x, 0, 0.01); // whoever looks to the left and pushes that way
  assert.equal(h.hold(false), false); h.hold(true); by(0, 0, 0); assert.equal(h.hold(false), true, 'a short pinch');
});
test('in a headset a curb is no jolt', () => {
  const town = { time: 0, ground: (x) => (x > 2 ? 0.16 : 0), room: () => 9, update() {} }, most = (soft) => { const w = new Walk(town); w.x.set(0, 0, 0); w.soft = soft; let [y, v, a] = [0, 0, 0]; for (let i = 0; i < 180; i++) { w.step(dt, new Vector3(1, 0, 0), false, 1e9); const u = (w.x.y - y) / dt; a = Math.max(a, Math.abs(u - v) / dt); y = w.x.y; v = u; } near(y, 0.16, 0.01); return a; };
  const [hard, soft] = [most(false), most(true)]; assert(hard > 50 && soft < 5, `${hard} and ${soft} m/s²`);
});
/** Out of a walk straight ahead one looks `turn` rad to the left within 0.3 s: how far the way one goes is behind the eyes, at most, in rad, and how much the speed changes. */
function about(turn, change = {}) {
  const w = new Walk({ time: 0, ground: () => 0, room: () => 9, update() {} }), up = new Vector3(0, 1, 0), dir = new Vector3(); Object.assign(w, change); w.x.set(0, 0, 0); let [behind, low] = [0, 9];
  for (let t = 0; t < 2.5; t += dt) { w.yaw = Math.min(1, Math.max(0, (t - 1.5) / 0.3)) * turn; w.step(dt, dir.set(0, 0, -1).applyAxisAngle(up, w.yaw), false, 5); if (t > 1.4) { behind = Math.max(behind, dir.angleTo(w.w)); low = Math.min(low, w.w.length()); } }
  return [behind, low];
}
test('one goes where one looks, at once', () => {
  const [behind, low] = about(1.4); assert(behind < 0.02 && low > 4, `${behind} rad behind, ${low} m/s`);
  assert(about(1.4, { glide: true })[0] > 0.3, 'but not on the ride, where a look to the side is none to go there');
  const w = new Walk({ time: 0, ground: () => 0, room: () => 9, update() {} }); w.x.set(0, 0, 0); for (let i = 0; i < 90; i++) w.step(dt, new Vector3(0, 0, -1), false, 5);
  w.yaw = Math.PI; w.step(dt, new Vector3(0, 0, 1), false, 5); assert(w.w.z < -3, 'what flips by looking straight down is no turn'); w.yaw += 0.3; const x = w.w.x; w.step(dt, new Vector3(), false, 5); assert(Math.abs(w.w.x - x) < 1e-9, 'and whoever lets go just slows down');
});
test('the motion of the head counts within two frames, and trembling does not', () => {
  for (const said of [true, false]) {
    const n = new Neck(), x = new Vector3(); let s = 3, t = 0, worst = 0; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * 2, go = (v, noise) => { t += 1000 * dt; x.x += v * dt; return n.read(new Vector3(x.x + noise * rnd(), 1.2, 0), t, said ? { x: v + 30 * noise * rnd(), y: 0, z: 0 } : null).x; };
    for (let i = 0; i < 200; i++) { const v = go(0, 0.0002); if (i > 20) worst = Math.max(worst, Math.abs(v)); } assert(worst < 0.006, `${worst} m/s at rest`);
    go(0.6, 0); assert(go(0.6, 0) > 0.55, 'there within two frames'); go(0, 0); assert(Math.abs(go(0, 0)) < 0.05);
    n.forget(); x.x += 5; assert.equal(go(0, 0), 0, 'put somewhere else, it has not moved');
  }
});
test('the twin of a material for a headset has all that its original has', () => { const m = make('', '', { defines: { FLAT: 1, BITS: 1 } }); assert.deepEqual(m.twin.defines, { FLAT: 1, BITS: 1, WORN: 1 }); assert.equal(m.defines.WORN, undefined); });
test('the eye moves with the legs and the neck, and the clocks of the town run on for both', () => {
  let ran = 0; const w = new Walk({ ground: () => 0, room: () => 99, time: 0, update: (dt) => { ran += dt; } }); w.neck.set(0, 0, -1); w.faced = 0;
  for (let i = 0; i < 200; i++) w.step(0.01, new Vector3(0, 0, -1), false, 4); ran = 0; w.step(0.01, new Vector3(0, 0, -1), false, 4);
  const s = (w.w.length() + 1) / 4, g = Math.sqrt(1 + s * s); assert(Math.abs(w.gamma - g) < 1e-9 && Math.abs(w.beta.z + s / g) < 1e-9 && Math.abs(ran - 0.01 * g) < 1e-9);
});
