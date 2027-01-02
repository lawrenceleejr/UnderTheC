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
test('the gold ball waits for who rides, however long a picture takes', async () => {
  const { Ride } = await import('../src/ride.js');
  for (const dt of [1 / 90, 1 / 30, 0.1]) for (const when of [1.5, 99]) {
    const ride = new Ride(), cues = []; let s = 0, clock = 0, hung = null, taken = null;
    ride.drives = { place(name, go) { go(); }, light: (v) => { if (v !== undefined) s = v; return s; }, happened: (what) => what === 'touch' && hung !== null && clock - hung >= when, over() {}, cue(c) { cues.push(c.at); if (c.ball) hung = clock; if (c.take || c.picks) taken ??= clock; } };
    ride.start(); while (taken === null && clock < 30) { ride.step(dt); clock += dt; }
    assert.ok(hung !== null && Math.abs(taken - hung - Math.min(when, 4.5)) < 3 * dt + 0.05, `${dt} s a picture, touched after ${when} s: it was there for ${taken - hung} s`);
    assert.deepEqual(cues, [...cues].sort((a, b) => a - b));
  }
});
