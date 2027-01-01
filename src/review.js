// After the last chapter: does one remember, and can one use it somewhere else? One question for each numbered chapter, about
// something the chapters have not shown, and out of their order. Each goes after a mistake that many people make.
// As in levels.js: `go` is right, `stay` is wrong, and with `second` the right answer stands second.
import { LEVELS } from './levels.js';

export const REVIEW = [
  { of: 'train', text: 'You see two flashes of light at the same moment. Did they happen at the same time?', go: 'Not always', stay: 'Yes', second: true, why: 'If one came from farther away, its light took longer, so it happened earlier.' },
  { of: 'warp', text: 'You fall freely in a closed box. What do you feel?', go: 'No force', stay: 'A pull downward', why: 'You follow the straightest path through spacetime, and the box falls along with you.' },
  { of: 'length', text: 'A train passes you at almost the speed of light. Do its passengers feel squeezed?', go: 'No', stay: 'Yes', why: 'For them the train is at rest, and everything in it has its usual size.' },
  { of: 'lens', text: 'A cloud of dark matter gives off no light. Can we still find it?', go: 'Yes', stay: 'No', why: 'It bends the light of the galaxies behind it.' },
  { of: 'time', text: 'Your twin flies away at almost the speed of light and comes back. Who is older now?', go: 'You', stay: 'Your twin', why: 'The clock on board ran slow. It cannot be the other way around, because only your twin had to turn back.' },
  { of: 'bell', text: 'People on the ground watched the thread between the two rockets break. Why did it?', go: 'It could not contract', stay: 'The front rocket was faster', second: true, why: 'For them both rockets were always equally fast. The gap stayed the same, and the thread needed to get shorter.' },
  { of: 'doppler', text: 'A lamp is yellow when it stands still. Now it looks red to you. Where is it going?', go: 'Away from you', stay: 'Toward you', why: 'The crests of its light reach you farther apart.' },
  { of: 'barn', text: 'Two balls collide. Could someone who passes by very fast find that they missed each other?', go: 'No', stay: 'Yes', second: true, why: 'A collision is at one place and one time, and everyone agrees about it. People only disagree about the order of events that are far apart.' },
  { of: 'hole', text: 'Imagine that the Sun became a black hole with the same mass. What would happen to the path of the Earth?', go: 'Nothing', stay: 'The Earth would fall in', why: 'Far away, gravity depends only on the mass. A black hole does not pull harder than a star of the same mass.' },
];
const SUM = 'Everyone measures the same speed of light, and that is why clocks and rulers disagree. Mass and energy bend spacetime, and that is gravity.';

/** Asks them all, unless one has had enough. `say` is that of main.js, and `then` is what follows. */
export function review(say, then) {
  const n = REVIEW.length, missed = [];
  const end = () => say(SUM, { action: { on: true, label: 'Explore', run: then } });
  const score = () => {
    const at = missed.sort((a, b) => a - b), last = at.pop();
    say(`You knew ${last === undefined ? 'all nine' : `${n - at.length - 1} of ${n}`}.${last === undefined ? '' : at.length ? ` Chapters to look at again are ${at.join(', ')} and ${last}.` : ` Chapter ${last} is worth another look.`}`, { action: { on: true, label: 'Go on', run: end } });
  };
  const ask = (k) => {
    if (k === n) return score();
    const q = REVIEW[k], where = `${k + 1} of ${n}`, on = (right) => () => {
      if (!right) missed.push(LEVELS.findIndex((l) => l.id === q.of));
      say(`${right ? 'Right.' : `The answer is "${q.go}".`} ${q.why}`, { where, action: { label: 'Go on', stay: k < n - 1 && 'Enough', run: () => ask(k + 1), no: then } });
    };
    say(q.text, { where, action: { ask: true, second: q.second, label: q.go, stay: q.stay, run: on(true), no: on(false) } });
  };
  say('That was the last chapter. Here are nine short questions, if you want to see what you remember.', { action: { on: true, label: 'Ask me', stay: 'Stay here', run: () => ask(0), no: then } });
}
