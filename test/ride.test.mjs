import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { RIDE, WORDS, LONG } from '../src/ride.js';

test('the ride takes less than five minutes, and no line cuts off another', () => {
  const change = 1.5; // s, dark and back
  assert(RIDE.reduce((t, s) => t + s.long + (s.place ? change : 0), 0) < 300);
  for (const { cues, long } of RIDE) {
    const said = cues.filter((c) => c.say);
    said.forEach((c, i) => { const end = said[i + 1]?.at ?? long; assert(c.at + Math.max(LONG[c.say], LONG[c.screen] ?? 0) + 0.3 < end, `${c.say} ends at ${c.at + LONG[c.say]}, ${end} comes next`); });
  }
  const used = RIDE.flatMap((s) => s.cues.flatMap((c) => [c.say, c.screen])).filter(Boolean);
  assert.deepEqual([...used].sort(), Object.keys(WORDS).sort()); for (const k of used) assert(existsSync(new URL(`../public/voice/${k}.mp3`, import.meta.url)), k);
});
