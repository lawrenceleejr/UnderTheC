import test from 'node:test';
import assert from 'node:assert/strict';
import { RIDE, WORDS, reads } from '../src/ride.js';

test('the ride takes less than five minutes, and there is time to read every line', () => {
  const change = 1.5; // s, dark and back
  assert(RIDE.reduce((t, s) => t + s.long + s.cues.reduce((w, c) => w + (c.wait ?? 0), 0) + (s.place ? change : 0), 0) < 270);
  for (const { cues, long } of RIDE) {
    assert(cues.every((c, i) => !i || c.at >= cues[i - 1].at), 'cues are in order');
    const said = cues.filter((c) => c.say);
    said.forEach((c, i) => { const end = said[i + 1]?.at ?? long; const over = c.at + Math.max(reads(WORDS[c.say]), reads(WORDS[c.screen ?? c.say])); assert(over < end, `${c.say} is read at ${over}, ${end} comes next`); });
  }
  const used = RIDE.flatMap((s) => s.cues.flatMap((c) => [c.say, c.screen])).filter(Boolean);
  assert.deepEqual([...used].sort(), Object.keys(WORDS).sort());
});
