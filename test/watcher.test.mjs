import test from 'node:test';
import assert from 'node:assert/strict';
import { Peek } from '../src/watcher.js';

const e = (type, id, x, t, isPrimary = id === 1) => ({ type, pointerId: id, clientX: x, clientY: 100, timeStamp: t, isPrimary });
test('on the ride a tap is a tap, and a drag or two fingers only look around', () => {
  const p = new Peek();
  p.down(e('pointerdown', 1, 100, 0)); p.move(e('pointermove', 1, 104, 50), 0.002); assert(p.up(e('pointerup', 1, 104, 100)), 'a finger that trembles taps');
  p.down(e('pointerdown', 1, 100, 1000)); p.move(e('pointermove', 1, 200, 1050), 0.002); p.step(0.1); assert(p.yaw > 0.1, 'what one holds stays under the finger'); assert(!p.up(e('pointerup', 1, 200, 1100)));
  for (let t = 0; t < 12; t += 0.05) p.step(0.05); assert(Math.abs(p.yaw) < 0.01, 'and later it looks ahead again');
  p.down(e('pointerdown', 1, 100, 2000)); p.down(e('pointerdown', 2, 200, 2010)); assert(!p.up(e('pointerup', 1, 100, 2050)), 'two fingers'); // and the second one is lost
  p.down(e('pointerdown', 1, 100, 3000)); assert(p.up(e('pointerup', 1, 100, 3060)), 'a lost finger does not matter later');
  p.down(e('pointerdown', 1, 100, 4000)); assert(!p.up(e('pointerup', 1, 100, 5000)), 'nor does a hand that rests on the glass stop it');
});
