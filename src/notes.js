// What is said, and when: one thing to look at, in one breath. {mesh}, {see} and the like become
// the key, button or gesture that does it.
export const WALK_NOTES = {
  0: 'Pick up an orb.',
  1: 'Light now goes as fast as a racing car.',
  2: '{light} to change the speed of light. Orbs unlock more.',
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
/** After so many orbs; with a name, only there. */
export const FLY_NOTES = {
  0: ['', 'Five things to explore. {next} to fly there.'],
  1: ['', '{launch} to launch a clock.'],
  2: ['', '{light} to change the speed of light.'],
  3: ['saturn', 'The far side of the rings rises. Its light is bent over the planet.'],
  4: ['', '{mesh} for the shape of space.'],
  5: ['saturn', 'Nothing this compact can hold itself up.'],
  8: ['earth', 'You see round the edge of the Earth.'],
  10: ['earth', 'One orb too many.'],
  12: ['moon', '{assist} to cut the engines, and fall.'],
  15: ['moon', 'And the Moon goes, too.'],
  18: ['bennu', 'Even gravel bends light now.'],
  21: ['', 'Now light bends around you.'],
  23: ['', 'You are at the bottom of a well, and the well is yours.'],
  24: ['', 'All this is done by 150 pounds. One more.'],
  25: ['', 'You are falling into yourself. Make light faster, or stay.'],
};
/** At the barn: for each frame one can choose, and when the ladder stays too long. */
export const BARN_NOTES = [
  'The ladder is 14 m long, the barn 12. Both doors slam at once, with the ladder inside.',
  'Now the barn is the short one. One door slams, and later the other.',
  'Walk along the barn, and the two slams drift apart.',
];
/** At Bell's ships, once one is through with the question. */
export const BELL_NOTES = Object.assign([
  'The rockets stay as far apart as they were.',
  'The front rocket gets away from you. The loose thread stays as it is.',
  'Run along with them, and look again.',
], { free: 'Make light faster, and the thread holds.' });
export const LONG = 'Light is too fast for this. The ladder stays too long, and the doors wait.';
/** Beside the rails in the town. */
export const TRACKS = 'The tram pushes along at 6 m/s, whatever light does. Its marks are a metre apart by its own rulers. The clocks over both sheds strike together here, but not for those aboard.';
export const HOLE = 'You are inside. There is no way out: every path leads to the middle. From far away you seem to fall forever. By your own watch it takes ';
export const BACK = 'Nobody has ever done that.';
export const SYNC = { done: 'Clocks synchronized in the lab frame.', not: 'Stand still to synchronize clocks.' };
export const SAY = {
  keys: { light: 'Turn the wheel, or press [ and ],', next: 'Press its number', launch: 'Click', watch: 'Press T', assist: 'Press F', mesh: 'Press M', see: 'Press V', run: 'Hold Shift to run', go: 'Press Enter' },
  touch: { light: 'Slide along the gold dots', next: 'Tap it, or its name', launch: 'Tap the clock', watch: 'Tap the watch', assist: 'Tap the rocket', mesh: 'Tap the net', see: 'Tap the eye', run: 'Push the left stick to its edge to run', go: 'Tap' },
  pad: { light: 'Press left and right on the cross', next: 'Press Back', launch: 'Press A', watch: 'Press up on the cross', assist: 'Press B', mesh: 'Press Y', see: 'Press X', run: 'Press the left stick to run', go: 'Press A' },
  xr: { light: 'Hold the right grip and push its stick', next: 'Press the left stick', launch: 'Pull the right trigger', watch: 'Look at your left wrist', assist: 'Press X', mesh: 'Press A', see: 'Press B', run: 'Hold the left trigger to run', go: 'Pull the right trigger' },
};
