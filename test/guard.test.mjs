// A mistake in one picture must not stop the game: node --test test/guard.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { graphics, steady } from '../src/guard.js';

let time = 0; const clock = () => (time += 25);
const quietly = (f) => { const was = console.error, said = []; console.error = (e) => said.push(e); try { f(); } finally { console.error = was; } return said; };

test('the loop goes on after a mistake, and says it once', () => {
  let n = 0, drawn = 0, out = 0; const loop = steady(() => { if (n++ % 2) throw new Error('now and then'); drawn++; }, () => out++, () => out++);
  const said = quietly(() => { for (let i = 0; i < 200; i++) loop(); });
  assert.equal(drawn, 100); assert.equal(said.length, 1); assert.equal(out, 0, 'nobody is sent home for that');
});
test('when pictures go on failing it goes home, and then it says so', () => {
  let broken = true; const did = [], loop = steady(() => { if (broken) throw new Error('always'); }, () => did.push('home'), () => did.push('sorry'), clock);
  quietly(() => { for (let i = 0; i < 100; i++) loop(); }); assert.deepEqual(did, ['home']);
  quietly(() => { for (let i = 0; i < 300; i++) loop(); }); assert.deepEqual(did, ['home', 'sorry'], 'each of them once');
  broken = false; loop(); broken = true; quietly(() => { for (let i = 0; i < 60; i++) loop(); }); assert.deepEqual(did, ['home', 'sorry', 'home']);
});
test('a way out that fails as well does not stop it', () => { const loop = steady(() => { throw new Error('a'); }, () => { throw new Error('b'); }, () => {}, clock); quietly(() => { for (let i = 0; i < 100; i++) loop(); }); });
test('without graphics there are words', () => { let text = ''; assert.throws(() => graphics(() => { throw new Error('no context'); }, (t) => { text = t; })); assert.match(text, /WebGL 2/); assert.equal(graphics(() => 7), 7); });
