// The first minute: how to look and move, and where the menu is. One thing to try at a time, and on once it is done.
// All else is told by the orbs as one picks them up (notes.js).
// of: what is added up, need: how much of it is enough. show: what lights up on the screen; at: the same on a controller.
export const BASICS = {
  walk: [
    { of: 'turned', need: 1.1, show: '#right', keys: 'Move the mouse to look around.', touch: 'Slide the right stick to look around.', pad: 'Push the right stick to look around.', xr: 'Turn your head to look around.' },
    { of: 'spun', need: 0.6, at: ['right', 'stick'], xr: 'Push the right stick left or right to turn around.' },
    { of: 'gone', need: 3, show: '#left', at: ['left', 'stick'], keys: 'Press W, A, S and D to walk.', touch: 'Slide the left stick to walk.', pad: 'Push the left stick to walk.', xr: 'Push the left stick to walk.' },
    { of: 'lever', need: 1, rest: 1.2, xr: 'Raise your left hand to your face to see how fast light is.' },
    { of: 'clear', need: 2, at: ['left', 'stick'], xr: 'Click the left stick to hide everything, and again to bring it back.' },
    { of: 'menu', need: 1, show: '#t-options', at: ['left', 'high'], keys: 'Press Esc for the options, and again to close them.', touch: 'Tap the sliders at the top for the options, then close them.', pad: 'Press Start for the options, and again to close them.', xr: 'Hit Y for the menu, and again to close it.' },
    { go: 'Start', show: '#t-home', keys: 'Press H to go home, where the chapters are. This tutorial is also in the options.', touch: 'The house takes you home, where the chapters are. This tutorial is also in the options.', pad: 'The house takes you home, where the chapters are. This tutorial is also in the options.', xr: 'The chapters are in the menu. This tutorial is there too, under Options.' },
  ],
  fly: [
    { of: 'turned', need: 0.7, show: '#right', at: ['right', 'stick'], keys: 'Move the mouse to steer.', touch: 'Slide the right stick to steer.', pad: 'Push the right stick to steer.', xr: 'Push the right stick to steer.' },
    { of: 'gone', need: 0.9, show: '#left', at: ['left', 'stick'], keys: 'Hold W to fly forward.', touch: 'Slide the left stick up to fly forward.', pad: 'Push the left stick forward to fly.', xr: 'Push the left stick forward to fly.' },
    { of: 'ran', need: 0.7, show: '#left', at: ['left', 'trigger'], keys: 'Hold Shift as well to fly faster.', touch: 'Push the left stick all the way to fly faster.', pad: 'Press the left stick in to fly faster.', xr: 'Hold the left trigger as well to fly faster.' },
    { of: 'rose', need: 0.7, at: ['right', 'grip'], keys: 'Hold Space to go up and C to go down.', pad: 'Hold the right trigger to go up and the left one to go down.', xr: 'Hold the right grip to go up and the left grip to go down.' },
    { of: 'rolled', need: 0.5, keys: 'Hold Q or E to roll.', pad: 'Hold a shoulder button to roll.' },
  ],
};
const KEY = 'under-the-c-basics';
let known = [];
try { known = JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { /* private window */ }
export const knows = (key) => known.includes(key);
export function learnt(key) { if (!knows(key)) known.push(key); try { localStorage.setItem(KEY, JSON.stringify(known)); } catch { /* private window */ } }
