// What is said, and when: one thing to look at, in one breath. {mesh}, {see} and the like become
// the key, button or gesture that does it.
export const WALK_NOTES = {
  0: 'Pick up an orb.',
  1: 'The speed of light is called c. It is the c in E = mc², and you just made it slower.',
  2: 'The far clocks look late because their light takes time to reach you.',
  3: 'The slider sets c, the speed of light. {light} to move it.',
  5: '{run}. Things look bluer ahead and redder behind.',
  8: '{watch} for your watch and ruler.',
  11: 'Leaves reflect a lot of infrared, and the Doppler shift makes it visible.',
  12: '{watch} after a run. It has fallen behind the town clocks.',
  13: '{see} to leave out the time light takes to reach you, and see what rulers measure.',
  16: '{mesh} for the mesh and the metric.',
  19: 'Watch the tram. It looks longer as it approaches and shorter as it leaves.',
  22: 'However hard you run, you cannot catch up with light.',
  24: 'Light is at walking speed. Gravity is next.',
};
/** After so many orbs; with a name, only there. */
export const FLY_NOTES = {
  0: ['', 'There are five things to explore. {next} to fly there.'],
  1: ['', '{launch} to launch a clock.'],
  2: ['saturn', 'You can see the far side of the rings because their light bends over the planet.'],
  3: ['', 'The slider sets c, the speed of light. {light} to change it.'],
  4: ['', '{mesh} for the shape of space.'],
  5: ['saturn', 'Something this compact cannot hold itself up.'],
  8: ['earth', 'You can see around the edge of the Earth.'],
  10: ['earth', 'The Earth has collapsed.'],
  12: ['moon', '{assist} to turn off the engines and fall.'],
  15: ['moon', 'The Moon has collapsed too.'],
  17: ['bennu', '{mesh}. The small numbers beside the diagonal are not zero, because Bennu spins and drags space with it.'],
  18: ['bennu', 'Even an asteroid bends light now.'],
  21: ['', 'Your own mass is bending light now.'],
  23: ['', 'Your own gravity is slowing your clock.'],
  24: ['', 'You weigh 150 pounds. One more orb.'],
  25: ['', 'You are collapsing. Make light faster to stop it.'],
};
/** At the barn: for each frame one can choose, and when the ladder stays too long. */
export const BARN_NOTES = [
  'The ladder is 14 m long and the barn is 12 m. Both doors slam at once with the ladder inside.',
  'Now the barn is shorter, and the doors slam at different times.',
  'Walk along the barn and the two slams happen at different times.',
];
/** At Bell's ships, once one is through with the question. */
export const BELL_NOTES = Object.assign([
  'The distance between the rockets stays the same.',
  'The front rocket moves away from you. The loose thread keeps its length.',
  'Run along with them and look again.',
], { free: 'With faster light, the thread holds.' });
export const LONG = 'Light is too fast here. The ladder does not fit, so the doors stay open.';
/** Beside the rails in the town. */
export const TRACKS = 'The marks on the tram are one meter apart for its passengers. The clocks at both ends agree for you, and disagree for them.';
export const HOLE = 'You are inside a black hole, and there is no way out. The fall is shown in slow motion.';
export const SIGN = 'The first number of the metric has changed its sign. Nothing can stay in one place here.';
export const THREAD = 'From outside, this is your ship. The hole pulls harder on the front than on the back, so it stretches you into a thread.';
export const NEVER = 'Nobody outside ever sees you cross the edge. By their clocks it takes forever. You can fly around and look.';
export const FALLING = 'Light is so slow now that your own gravity is stronger than your body. You are collapsing into a black hole.';
export const SAVED = 'Now your body can hold itself up again.';
export const BACK = 'Whew!';
export const BEWARE = 'A black hole! Don\'t fall in!';
export const SYNC = { done: 'Clocks synchronized in the lab frame.', not: 'Stand still to synchronize clocks.' };
/** What lights up with them: on the screen, and on a controller. */
export const GLOW = {
  light: ['#light', ['both', 'trigger']], next: ['#ways', ['left', 'high']], launch: ['#launch', ['right', 'stick']], watch: ['#t-watch'], assist: ['#t-assist', ['left', 'high']],
  mesh: ['#t-mesh', ['right', 'high']], see: ['#t-see', ['left', 'low']], run: ['#left', ['left', 'grip']],
};
export const SAY = {
  keys: { light: 'Scroll (or press [ and ])', next: 'Press a number', launch: 'Click', watch: 'Press T', assist: 'Press F', mesh: 'Press M', see: 'Press V', run: 'Hold Shift to run', go: 'Press Enter' },
  touch: { light: 'Drag the gold knob', next: 'Tap it, or its name', launch: 'Tap the clock', watch: 'Tap the watch', assist: 'Tap the rocket', mesh: 'Tap the net', see: 'Tap the eye', run: 'Push the left stick to its edge to run', go: 'Tap' },
  pad: { light: 'Press left and right on the cross', next: 'Press Back', launch: 'Press A', watch: 'Press up on the cross', assist: 'Press B', mesh: 'Press Y', see: 'Press X', run: 'Press the left stick to run', go: 'Press A' },
  xr: { light: 'Pull the triggers', next: 'Hit Y and pick it', launch: 'Click the right thumbstick', watch: 'Raise your right hand to your face', assist: 'Hit Y and go to Options', mesh: 'Press B', see: 'Press X', run: 'Squeeze the left grip to run', go: 'Pull the right trigger' },
  bare: { light: 'Raise your left hand and drag the slider', next: 'Use the menu', launch: 'Make a short pinch with your right hand', watch: 'Raise your right hand to your face', assist: 'Use the menu', mesh: 'Use the menu', see: 'Use the menu', run: 'Push your left hand further to run', go: 'Pinch with your right hand' }, // a headset without controllers
};
