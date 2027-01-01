// What a headset needs that can be checked without one: dark edges, sticks in the air, and the way over uneven ground.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { needed, opening, Tunnel } from '../src/comfort.js';
import { Pinch } from '../src/pinch.js';
import { Walk } from '../src/walk.js';

const near = (a, b, e = 1e-6) => assert(Math.abs(a - b) < e, `${a} is not ${b}`), dt = 1 / 72;

test('edges go dark with speed and with turning, not at a stroll', () => {
  assert.equal(needed(0, 0), 0); assert.equal(needed(2.3, 0), 0, 'the ride'); assert(needed(4.2, 0) < 0.25, 'a walk'); assert(needed(8, 0) > 0.7, 'a run'); assert(needed(0, 1.9) > 0.9, 'a turn');
  assert(opening(0) > 1.1 && opening(1) > 0.55, 'the middle always stays clear');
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
