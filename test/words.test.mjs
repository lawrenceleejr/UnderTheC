// The words of the chapters: that each question has its answers, and that the numbers in the text are those of the physics.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, OUTSIDE, INSIDE } from '../src/levels.js';
import { REVIEW, review } from '../src/review.js';
import { BARN, BARN_LIGHT, LADDER, ladder, slam } from '../src/barn.js';
import { LAB, strikes, train } from '../src/lab.js';
import { STOPS, BUCHDAHL, SPACE_LIGHT, escape, lightAt } from '../src/stops.js';

const level = (id) => LEVELS.find((l) => l.id === id), step = (id, words) => level(id).steps.find((s) => [s.text, s.yes, s.no].some((t) => t?.includes(words)));
const said = [...LEVELS.flatMap((l) => l.steps.flatMap((s) => [s.text, s.yes, s.no]).concat(l.slider, l.recall?.text, l.recall?.why)), ...OUTSIDE.map((s) => s.text), ...INSIDE.map((s) => s.text), ...REVIEW.flatMap((q) => [q.text, q.why])].filter(Boolean);

test('each question has two answers, and what follows says something to both', () => {
  for (const l of LEVELS) l.steps.forEach((s, i) => {
    assert(s.ask || s.text || (s.yes && s.no), `${l.id} ${i} says something`);
    if (s.ask) assert(s.go && s.stay && s.go !== s.stay, `${l.id} ${i} has two answers`);
    if (!s.text) { const asks = l.steps.slice(0, i).reverse().find((q) => q.ask || !q.try); assert(asks?.ask, `${l.id} ${i} answers a question`); assert.notEqual(s.yes, s.no); }
  });
  for (const l of LEVELS.slice(0, -1)) assert(l.recall.why && l.recall.go !== l.recall.stay, `${l.id} is asked about later`);
});
test('one breath: nothing is longer than 200 letters, and it is written plainly', () => {
  for (const t of said) { assert(t.length <= 200, `${t.length}: ${t}`); assert.doesNotMatch(t, /[—–“”‘’]|\blessons?\b/i, t); }
});
test('the numbers in the words are those one sees', () => {
  const at = (id, words) => lightAt(BARN_LIGHT, step(id, words).s);
  assert(train(at('length', 'shorter than 7 m')).long < 7);
  const c = lightAt(BARN_LIGHT, 2), t = train(c), [[a], [b]] = strikes(c).hit; assert((t.g * t.b * (b - a)) / c < 0.1, 'the strikes are less than 0.1 s apart');
  assert.match(step('barn', 'the barn is 6 m').text, new RegExp(`is ${(BARN.long / ladder(lightAt(BARN_LIGHT, 9)).g).toFixed(0)} m`)); assert(slam(14).fits && !slam(14.8).fits && LADDER.long === 14 && LAB.long === 10);
  const moon = STOPS[2], v = escape(moon.body); assert.equal((v / 1000).toFixed(1), '2.4'); assert.equal((v / Math.sqrt(BUCHDAHL) / 1000).toFixed(1), '2.5'); assert(SPACE_LIGHT[15] < v / Math.sqrt(BUCHDAHL), 'there it does fall in');
});
test('the last questions: each about another chapter, and those one missed are named', () => {
  assert.equal(new Set(REVIEW.map((q) => q.of)).size, 9); for (const q of REVIEW) assert(level(q.of));
  const play = (wrong, out = []) => { let s, n = 0, over = false; const say = (text, o) => { s = { text, ...o.action }; out.push(text); }; review(say, () => { over = true; }); while (!over) (s.ask && wrong.includes(REVIEW[n++].of) ? s.no : s.run)(); return out.join('\n'); };
  assert.match(play([]), /You knew all nine\./); assert.match(play(['lens']), /You knew 8 of 9\. Chapter 8 is/); assert.match(play(['hole', 'time', 'length']), /You knew 6 of 9\. Chapters to look at again are 2, 3 and 9\./);
});
