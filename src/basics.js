// The first minute: how to look and move, and where the menu is. One thing to try at a time, and on once it is done.
// All else is told by the orbs as one picks them up (notes.js). Who asks for the tutorial again gets all of it: `more`. `less` is only for the first time.
// of: what is added up, need: how much of it is enough. show: what lights up on the screen; at: the same on a controller.
export const BASICS = {
  walk: [
    { of: 'turned', need: 1.1, show: '#right', keys: 'Move the mouse to look around, or press the left and right arrows.', touch: 'Slide the right stick to look around.', pad: 'Push the right stick to look around.', xr: 'Turn your head to look around.' },
    { of: 'spun', need: 0.6, at: ['right', 'stick'], xr: 'Push the right stick left or right to turn around.' },
    { of: 'gone', need: 3, show: '#left', at: ['left', 'stick'], keys: 'Press W, A, S and D to walk, or the up and down arrows.', touch: 'Slide the left stick to walk.', pad: 'Push the left stick to walk.', xr: 'Push the left stick to walk.' },
    { more: 1, of: 'ran', need: 0.8, show: '#left', at: ['left', 'grip'], keys: 'Hold Shift while you walk to run.', touch: 'Push the left stick all the way to run.', pad: 'Press the left stick in while you walk to run.', xr: 'Squeeze the left grip while you walk to run.' },
    { more: 1, of: 'orbs', need: 1, all: 'Walk into a gold orb. Each one unlocks more of the slider.' },
    { more: 1, of: 'light', need: 0.5, show: '#light', at: ['both', 'trigger'], all: 'The slider sets the speed of light. {light} to move it.', xr: 'Pull the right trigger to slow light down, and the left one to speed it up.' },
    { of: 'lever', need: 1, rest: 1.2, xr: 'Raise your left hand to your face to see how fast light is.' },
    { more: 1, of: 'watch', need: 1, rest: 2.6, show: '#t-watch', all: '{watch} for your watch and ruler.', xr: '{watch} for your watch, ruler and the metric.' },
    { more: 1, of: 'sync', need: 1, rest: 1.6, with: 'watch', show: '#sync', keys: 'Stand still and press R to set your watch and the town clocks to the same time.', touch: 'Stand still and tap the button on the watch. It sets your watch and the town clocks to the same time.' },
    { more: 1, of: 'see', need: 1, rest: 2.6, show: '#t-see', at: ['left', 'low'], all: '{see} to leave out the time light takes to reach you. Then you see what rulers measure.' },
    { more: 1, of: 'mesh', need: 1, rest: 2.6, show: '#t-mesh', at: ['right', 'high'], all: '{mesh} for a mesh of spacetime and the metric.', xr: '{mesh} for a mesh of spacetime.' },
    { of: 'clear', need: 2, at: ['left', 'stick'], xr: 'Click the left stick to hide everything, and again to bring it back.' },
    { of: 'menu', need: 1, show: '#t-options', at: ['left', 'high'], keys: 'Press Esc for the options, and again to close them.', touch: 'Tap the sliders at the top for the options, then close them.', pad: 'Press Start for the options, and again to close them.', xr: 'Hit Y for the menu, and again to close it.' },
    { more: 1, go: 'Done', all: 'These are all the controls on foot. The ship has a tutorial too, if you start it in space.' },
    { less: 1, go: 'Start', show: '#t-home', keys: 'Press H to go home, where the chapters are. This tutorial is also in the options.', touch: 'The house takes you home, where the chapters are. This tutorial is also in the options.', pad: 'The house takes you home, where the chapters are. This tutorial is also in the options.', xr: 'The chapters are in the menu. This tutorial is there too, under Options.' },
  ],
  fly: [
    { of: 'turned', need: 0.7, show: '#right', at: ['right', 'stick'], keys: 'Move the mouse to steer, or press the left and right arrows.', touch: 'Slide the right stick to steer.', pad: 'Push the right stick to steer.', xr: 'Push the right stick to steer.' },
    { of: 'gone', need: 0.9, show: '#left', at: ['left', 'stick'], keys: 'Hold W to fly forward.', touch: 'Slide the left stick up to fly forward.', pad: 'Push the left stick forward to fly.', xr: 'Push the left stick forward to fly.' },
    { of: 'ran', need: 0.7, show: '#left', at: ['left', 'grip'], keys: 'Hold Shift as well to fly faster.', touch: 'Push the left stick all the way to fly faster.', pad: 'Press the left stick in to fly faster.', xr: 'Squeeze the left grip as well to fly faster.' },
    { of: 'held', need: 2.5, xr: 'There is a lever at your left and a stick at your right. Hold a controller there and squeeze its grip. Then tilt it to fly.' },
    { of: 'rose', need: 0.7, keys: 'Hold Space to go up and C to go down.', pad: 'Hold the right trigger to go up and the left one to go down.' },
    { of: 'rolled', need: 0.5, keys: 'Hold Q or E to roll.', pad: 'Hold a shoulder button to roll.' },
    { more: 1, of: 'sailed', need: 1, rest: 2, show: '#ways', at: ['left', 'high'], keys: 'Press a number from 1 to 5 to fly to that place.', touch: 'Tap a name at the top to fly there.', pad: 'Press Back to fly to the next place.', xr: 'Hit Y and pick a place to fly to.' },
    { more: 1, of: 'launched', need: 1, rest: 2.6, show: '#launch', at: ['right', 'stick'], all: '{launch} to launch a clock.' },
    { more: 1, of: 'light', need: 0.5, show: '#light', at: ['both', 'trigger'], all: '{light} to change the speed of light.', xr: 'Pull the right trigger to slow light down, and the left one to speed it up.' },
    { more: 1, of: 'watch', need: 1, rest: 2.6, show: '#t-watch', keys: '{watch} for your watch.', touch: '{watch} for your watch.', pad: '{watch} for your watch.' },
    { more: 1, of: 'mesh', need: 1, rest: 2.6, show: '#t-mesh', at: ['right', 'high'], all: '{mesh} for the shape of space.' },
    { more: 1, of: 'assist', need: 1, rest: 3, show: '#t-assist', keys: '{assist} to turn off the engines. Then you fall.', touch: '{assist} to turn off the engines. Then you fall.', pad: '{assist} to turn off the engines. Then you fall.' },
    { more: 1, go: 'Done', all: 'These are all the controls of the ship.' },
  ],
};
const KEY = 'under-the-c-basics';
let known = [];
try { known = JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { /* private window */ }
export const knows = (key) => known.includes(key);
export const unlearn = () => { known = []; };
export function learned(key) { if (!knows(key)) known.push(key); try { localStorage.setItem(KEY, JSON.stringify(known)); } catch { /* private window */ } }
