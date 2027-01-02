import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { Helm, HELM, leaning } from '../src/helm.js';

const seat = new Vector3(0.1, 1.2, -0.05), at = (k, z = 0) => new Vector3((k === 'left' ? -1 : 1) * HELM.x, HELM.y + 0.085, HELM.z - 0.02 + z).add(seat), tilt = (fwd, side, held) => new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -fwd).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -side)).multiply(held);

test('a grip squeezed at the stick or the lever takes hold of it, and elsewhere it does not', () => {
  const h = new Helm(), q = new Quaternion();
  assert.equal(h.hand('right', seat, at('right', -0.3), q, 1, true), null); assert(!h.held.right, 'too far away');
  assert.equal(h.hand('right', seat, at('right'), q, 1, true), null); assert(!h.held.right, 'it was squeezed before it got there');
  h.hand('right', seat, at('right'), q, 0, true); assert(h.near.right);
  assert.equal(h.hand('right', seat, at('right'), q, 1, true), 'take'); assert.deepEqual([h.at.x, h.at.y], [0, 0], 'the ship does not turn as one takes it');
  assert.equal(h.hand('right', seat, at('right', -0.5), q, 1, true), null); assert(h.held.right, 'and it stays in hand until one lets go');
  assert.equal(h.hand('right', seat, at('right'), q, 0.1, true), 'leave'); assert(!h.held.right);
  h.hand('left', seat, at('left'), q, 0, false); h.hand('left', seat, at('left'), q, 1, false); assert(!h.held.left, 'not where there is no ship');
});
test('they go where the controller leans, however it was held', () => {
  for (const held of [new Quaternion(), new Quaternion().setFromAxisAngle(new Vector3(0.6, 0.8, 0), 0.9)]) {
    const h = new Helm(); for (const k of ['left', 'right']) { h.hand(k, seat, at(k), held, 0, true); h.hand(k, seat, at(k), held, 1, true); }
    h.hand('right', seat, at('right'), tilt(0.25, 0, held), 1, true); assert(h.at.y > 0.5 && Math.abs(h.at.x) < 1e-6, 'forward');
    h.hand('right', seat, at('right'), tilt(0, 0.25, held), 1, true); assert(h.at.x > 0.5 && Math.abs(h.at.y) < 1e-6, 'to the right');
    h.hand('right', seat, at('right'), tilt(0.02, -0.02, held), 1, true); assert.deepEqual([Math.abs(h.at.x), Math.abs(h.at.y)], [0, 0], 'a hand is never quite still');
    h.hand('left', seat, at('left'), tilt(-0.25, 0, held), 1, true); assert(h.at.left < -0.5, 'back');
    h.hand('left', seat, at('left', -0.12), held, 1, true); assert.equal(h.at.left, 1, 'a lever can be pushed as well');
    h.hand('left', seat, at('left'), tilt(0, 0.4, held), 1, true); assert(Math.abs(h.at.left) < 1e-6, 'and knows nothing of sideways');
    h.hand('left', seat, at('left'), held, 0, true); assert.equal(h.at.left, 0);
  }
});
test('the stick leans the way the hand does', () => {
  const up = new Vector3(0, 1, 0).applyQuaternion(leaning('right', new Vector3(0.3, 0.2, 0))); assert(up.z < -0.2 && up.x > 0.15);
  assert(new Vector3(0, 1, 0).applyQuaternion(leaning('left', new Vector3(0, 0, 0.3))).z < -0.2);
});
