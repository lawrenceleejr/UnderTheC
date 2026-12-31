// What is said, and when: one thing to look at, in one breath. {mesh}, {see} and the like become
// the key, button or gesture that does it.
export const WALK_NOTES = {
  0: 'Pick up an orb.',
  1: 'Light now goes as fast as a racing car.',
  3: 'The far clocks seem late. Their light is.',
  5: '{run}. Blue ahead, red behind.',
  8: '{watch} for your watch and your ruler.',
  11: 'Leaves glow in the infrared you run into.',
  13: '{see} to see what rulers find instead of what light shows.',
  16: '{mesh} for the mesh and the metric.',
  19: 'Watch the tram. It stretches as it comes, and shrinks as it goes.',
  22: 'Push as hard as you like. You will not catch it.',
  24: 'Light walks. Next: gravity.',
};
export const FLY_NOTES = {
  saturn: {
    1: '{launch} to launch a clock.',
    2: 'The far side of the rings rises. Its light is bent over the planet.',
    4: '{mesh} for the shape of space.',
    6: 'Launch a clock at the planet. Low clocks run slow.',
    8: 'Nothing this compact can hold itself up.',
  },
  earth: { 3: 'You see round the edge of the Earth.', 7: 'One orb too many.' },
  moon: { 1: 'The ring of stars far behind the Moon is Earth.', 4: '{assist} to cut the engines, and fall.', 7: 'And the Moon goes, too.' },
  bennu: { 4: 'Even gravel bends light now.', 7: 'Now for something lighter.' },
  you: { 1: 'Which of you bends the light?', 4: 'You are at the bottom of a well, and the well is yours.', 7: 'All this is done by 150 pounds.', 8: 'One more.', 9: 'You are falling into yourself.' },
};
export const HOLE = 'You crossed the horizon. Here you are again.';
export const SYNC = { done: 'Clocks synchronized in the lab frame.', not: 'Stand still to synchronize clocks.' };
export const SAY = {
  keys: { launch: 'Click', watch: 'Press T', assist: 'Press F', mesh: 'Press M', see: 'Press V', run: 'Hold Shift to run', go: 'Press Enter' },
  touch: { launch: 'Tap the clock', watch: 'Tap the watch', assist: 'Tap the rocket', mesh: 'Tap the net', see: 'Tap the eye', run: 'Push the left stick to its edge to run', go: 'Tap' },
  pad: { launch: 'Press A', watch: 'Press up on the cross', assist: 'Press B', mesh: 'Press Y', see: 'Press X', run: 'Press the left stick to run', go: 'Press A' },
  xr: { launch: 'Pull the right trigger', watch: 'Look at your left wrist', assist: 'Press X', mesh: 'Press A', see: 'Press B', run: 'Hold the left trigger to run', go: 'Pull the right trigger' },
};
