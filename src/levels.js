// The way through it all: what each level says and shows, and what opens it. A level opens once the one
// before it is done and light has become slow enough, by orbs one has found on foot or in the ship.
// Text: one breath, one thing to look at. The order is always the same: say what you expect, try it, and then hear why.
// `recall` is asked when the next chapter begins, some time after this one. With `try` one has to do it: see TRY in main.js.
// A step with `ask` is a question; `go` is the right answer
// unless `right` says 'stay'. The next step may answer with `yes` or `no`.
// `alone`: the mesh without the table of its numbers, until the words come to that.
// `s`: where to put the slider; `frame`: whose; `run`, `loose`, `force`, `show`, `rise`, `stop`: see main.js.
import { TOUR } from './bell.js';

export const LEVELS = [
  {
    id: 'diagram', title: 'Reading a diagram', recall: { text: 'Someone draws a line that tilts more than light does. Could it be a very fast train?', go: 'No', stay: 'Yes', second: true, why: 'Nothing is faster than light, so no line can tilt more than it.' }, mode: 'lab', need: 0, steps: [
      { s: 6, frame: 0, has: { car: false }, show: ['axes'], text: 'This is a diagram of space and time. Space goes across and time goes up.', go: 'Go on' },
      { frame: 0, has: { car: false, people: true }, show: ['axes', 'still'], text: 'Someone standing still stays in one place while time passes. That makes a vertical line.', go: 'Go on' },
      { frame: 0, has: { car: false, people: true }, show: ['axes', 'still', 'now'], text: 'The white line is now. Everything on it happens at the same time.', go: 'What about moving?' },
      { frame: 0, has: { people: true }, show: ['axes', 'still', 'moving'], text: 'The train is moving, so its line is tilted. How would the line of a faster train look?', go: 'More tilted', stay: 'Closer to vertical', ask: true },
      { frame: 0, has: { people: true }, show: ['axes', 'still', 'moving', 'beam'], yes: 'Right, it gets farther in the same time. Light tilts the most, because nothing is faster.', no: 'It tilts more, because it gets farther in the same time. Light tilts the most, because nothing is faster.', go: 'Go on' },
      { frame: 0, has: { people: true }, show: ['axes', 'still', 'moving', 'cone'], text: 'From the point where the lines meet, you can only reach places and times between the two lines of light. This region is called the light cone.', go: 'Go on' },
      { s: 6, frame: 0, has: { people: true }, show: ['axes', 'still', 'moving', 'cone'], try: 'cone', text: "The speed of light is called c, as in E = mc². In this game, magic orbs change it. {light} until the train's line almost touches the light cone." },
      { s: 9, frame: 0, has: { people: true }, show: ['axes', 'still', 'moving', 'cone'], text: 'The train is almost as fast as light now. Its line can get closer and closer to the edge, and it can never cross it.', go: 'Explore', stay: 'Again' },
    ],
  },
  {
    id: 'train', title: "Einstein's train", recall: { text: 'Bells at both ends of a platform ring at the same time for the people there. What does a passing rider find?', go: 'Different times', stay: 'The same time', why: 'The rider finds different times, even after allowing for the delay of light.' }, mode: 'lab', need: 4, slider: 'With faster light, the two times get closer together.', steps: [
      { s: 8, frame: 0, has: {}, show: ['plain', 'platform', 'train', 'now'], text: 'Everyone measures the same speed of light, c, however they move. Special relativity starts from this.', go: 'Show me' },
      { frame: 0, has: { strikes: true }, slow: true, show: ['plain', 'platform', 'train', 'now'], text: 'Lightning strikes both ends of a train. One person stands at the middle of the platform. Another rides in the middle of the train.', go: 'Go on' },
      { frame: 0, has: { strikes: true }, slow: true, show: ['plain', 'platform', 'train', 'light', 'dots', 'now'], text: 'Both flashes reach the person on the platform together. They traveled the same distance, so the strikes happened at the same time.', go: 'What about the rider?' },
      { frame: 0, has: { strikes: true }, slow: true, show: ['plain', 'platform', 'train', 'light', 'dots', 'now'], text: 'The rider moves toward the front flash and sees it first. Did the front strike also happen first for the rider?', go: 'Yes, it did', stay: 'No, only seen first', ask: true },
      { frame: 1, has: { strikes: true }, slow: true, show: ['plain', 'platform', 'train', 'light', 'dots', 'now'], yes: 'Yes. For the rider, both flashes traveled half a train at the same speed of light. The one that arrived first happened first.', no: 'It did happen first. For the rider, both flashes traveled half a train at the same speed of light, so the delay is the same for both.', go: 'Who is right?' },
      { frame: 0, has: { strikes: true }, slow: true, show: ['plain', 'platform', 'train', 'light', 'dots', 'now'], text: 'They both are. The white dots are the strikes. They are at the same time on the platform, and at different times on the train.', go: 'Why do we never notice?' },
      { s: 8, frame: 1, has: { strikes: true }, slow: 0.45, show: ['plain', 'platform', 'train', 'light', 'dots', 'now'], try: 'close', text: 'You are on the train. {light} until the strikes are less than 0.1 s apart.' },
      { s: 2, frame: 1, has: { strikes: true }, slow: 0.45, show: ['plain', 'platform', 'train', 'light', 'dots', 'now'], text: 'The faster light is, the closer the two times get. Real light is so fast that nobody notices the difference in daily life.', go: 'Explore', stay: 'Again' },
    ],
  },
  {
    id: 'length', title: 'Length contraction', recall: { text: 'You sit in a very fast train. How long is your seat when you measure it?', go: 'As long as ever', stay: 'Shorter than usual', second: true, why: 'It does not move relative to you. Only people outside find it shorter.' }, mode: 'lab', need: 7, slider: 'With slower light, the train gets shorter.', steps: [
      { s: 0, frame: 0, has: {}, show: ['platform', 'train', 'now'], text: 'The train and the platform are both 10 m long. What will slower light do to the moving train?', go: 'Make it shorter', stay: 'Nothing', ask: true },
      { s: 0, frame: 0, has: {}, show: ['platform', 'train', 'now'], try: 'short', text: 'Find out. {light} and watch the length of the train.' },
      { s: 9, frame: 0, has: {}, show: ['platform', 'train', 'now'], yes: 'Right, it is shorter than 7 m now. On board nothing has changed. For the riders, the marks on the train are still one meter apart.', no: 'It is shorter than 7 m now. On board nothing has changed. For the riders, the marks on the train are still one meter apart.', go: 'What about on the train?' },
      { s: 9, frame: 0, has: {}, show: ['platform', 'train', 'now'], text: 'How long is the platform when measured from the train?', go: 'Under 10 m', stay: 'Over 10 m', second: true, ask: true },
      { frame: 1, has: {}, show: ['platform', 'train', 'now'], yes: 'Right, it is shorter. Physics is the same for both sides, and from the train the platform is the thing that moves.', no: 'It is shorter too. Physics is the same for both sides, and from the train the platform is the thing that moves.', go: 'How can both be true?' },
      { frame: 1, has: {}, show: ['platform', 'train', 'now', 'ends'], text: 'To measure the moving platform, you mark both ends at the same time. These are the white dots. As with the lightning, people on the platform find two different times.', go: 'Explore', stay: 'Again' },
    ],
  },
  {
    id: 'time', title: 'Time dilation', recall: { text: 'You find that the clock of someone passing by runs slow. What do they find about yours?', go: 'It runs slow', stay: 'It runs fast', second: true, why: 'You move relative to them as much as they move relative to you.' }, mode: 'lab', need: 10, slider: 'With slower light, the zigzag gets longer.', steps: [
      { s: 7, frame: 0, has: { clocks: true, car: false }, slow: 0.45, show: ['platform', 'train', 'now', 'clocks'], text: 'This clock is a flash of light bouncing between two mirrors. It ticks at each bounce. An identical one is on the train.', go: 'Go on' },
      { frame: 0, has: { clocks: true, car: false }, slow: 0.45, show: ['platform', 'train', 'now', 'clocks'], text: 'On the train the flash follows a zigzag, which is a longer path at the same speed of light. What happens to its ticks?', go: 'They slow down', stay: 'No change', second: true, ask: true },
      { frame: 0, has: { clocks: true, car: false }, slow: 0.45, show: ['platform', 'train', 'now', 'ticks'], yes: 'Right, they slow down. So does everything else on the train, including heartbeats.', no: 'They slow down. The path is longer, and light cannot go faster to make up for it. Everything else on the train slows down too, including heartbeats.', go: 'What about the rider?' },
      { frame: 1, has: { clocks: true, car: false }, slow: 0.45, show: ['platform', 'train', 'now', 'clocks'], text: 'Now you ride with the train. Which clock runs slow for you?', go: "The platform's", stay: "The train's", ask: true },
      { frame: 1, has: { clocks: true, car: false }, slow: 0.45, show: ['platform', 'train', 'now', 'ticks'], yes: 'Right. The platform is the thing that moves now, so its flash has the zigzag.', no: "It is the platform's. The platform is the thing that moves now, so its flash has the zigzag.", go: 'How can both run slow?' },
      { frame: 1, has: { clocks: true, car: false }, slow: 0.45, show: ['platform', 'train', 'now', 'ticks'], text: 'To check a moving clock, you compare it with two of your own that stand apart. As with the lightning, the two sides disagree about whether those two agree.', go: 'Go on' },
      { s: 5, frame: 0, has: { clocks: true, car: false }, slow: 0.45, show: ['platform', 'train', 'now', 'ticks'], try: 'slow', text: '{light} until light is as slow as it gets, and watch the zigzag.' },
      { s: 10, frame: 0, has: { clocks: true, car: false }, slow: 0.45, show: ['platform', 'train', 'now', 'ticks'], text: 'The zigzag got longer and the ticks got rarer. Nature does this too. Particles called muons only reach the ground from high up because their time runs slow.', go: 'Explore', stay: 'Again' },
    ],
  },
  {
    id: 'barn', title: 'The ladder and the barn', recall: { text: 'Could the doors hold in the frame of the barn and break in the frame of the ladder?', go: 'No', stay: 'Yes', why: 'Observers can disagree about lengths and times. They always agree about what happened.' }, mode: 'barn', need: 14, slider: 'The ladder fits when light is at 14 m/s or slower.', steps: [
      { s: 0, frame: 0, text: 'A 14 m ladder flies through a 12 m barn. Light has its real speed.', go: 'Slam both doors' },
      { frame: 0, force: true, text: 'The ladder is too long. It sticks out at both ends and breaks the doors.', go: 'Slow down light' },
      { s: 0, frame: 0, try: 'fits', text: 'You know what slow light does to a moving ladder. {light} until it fits in the barn.' },
      { s: 9, frame: 0, text: 'Now it fits. Both doors slam with the whole ladder inside.', go: 'But wait...' },
      { frame: 1, text: 'Now ride with the ladder. The barn is moving, so the barn is shorter. The ladder is 14 m and the barn is 6 m. Do the doors break?', go: 'No, they hold', stay: 'Yes, they break', second: true, ask: true },
      { frame: 1, yes: 'Right. In this frame they slam at different times. The door ahead opens again before the ladder reaches it, and the door behind slams after the ladder is in.', no: 'They hold. What does not break in one frame does not break in any. Here the door ahead slams and opens again before the ladder reaches it, and the door behind slams after the ladder is in.', go: 'Who is right?' },
      { frame: 0, text: 'They both are. In the barn the two slams, the white dots, happen together. For the ladder they do not, so it never fits inside.', go: 'Explore', stay: 'Again' },
    ],
  },
  {
    id: 'doppler', title: 'The Doppler shift', recall: { text: 'A galaxy moves away from you very fast. How does its light look?', go: 'Redder', stay: 'Bluer', second: true, why: 'Its wave crests arrive farther apart, and we see that as red.' }, mode: 'lab', need: 17, slider: 'With slower light, the colors shift more.', steps: [
      { s: 3, frame: 0, see: true, has: {}, show: ['platform', 'train', 'now'], text: 'There is a yellow lamp on the roof of the train, and it is off. How will its light look while the train comes toward you?', go: 'Bluer', stay: 'Redder', ask: true },
      { frame: 0, see: true, has: { lamp: true }, show: ['platform', 'train', 'now'], yes: 'Right. Watch it pass. It is bluer as it comes and redder as it goes.', no: 'Watch it pass. It is bluer as it comes and redder as it goes.', go: 'Why does it change?' },
      { frame: 0, see: false, rise: true, slow: 0.4, has: { lamp: true }, show: ['platform', 'train', 'now'], text: 'Now you are above the track. The lamp sends out a light wave, and each ring is one crest of it, growing at the speed of light.', go: 'Go on' },
      { frame: 0, see: false, rise: true, slow: 0.4, has: { lamp: true }, show: ['platform', 'train', 'now'], text: 'The train follows the rings ahead of it, so they are close together there. That is blue light. Behind the train they are far apart, and that is red light.', go: 'Show the diagram' },
      { frame: 0, see: false, rise: true, has: { lamp: true }, show: ['platform', 'train', 'crests', 'now'], text: 'Each thin line is a crest, and it moves at the speed of light. Many reach the platform each second as the train approaches, and fewer after it passes.', go: 'What about right beside it?' },
      { frame: 0, see: true, s: 6, has: { lamp: true }, show: ['platform', 'train', 'crests', 'now'], text: "Sound would have no shift there. Light is still redder, because the lamp's time runs slow. Astronomers use the Doppler shift to measure how fast stars move.", go: 'Explore', stay: 'Again' },
    ],
  },
  { id: 'bell', title: 'Rockets', recall: { text: 'The two rockets fly again, with no thread between them. What does the ground find for the gap?', go: 'It stays 6 m', stay: 'It shrinks', why: 'Length contraction shortens each rocket. The gap is set by how they fly.' }, mode: 'bell', need: 20, slider: 'With faster light, the thread holds.', steps: [{ s: 8, ...TOUR[0], stay: undefined }, { ...TOUR[1], ask: true }, ...TOUR.slice(2)] },
  {
    id: 'warp', title: 'Curved spacetime', recall: { text: 'One clock is at the beach and one is on a mountain. Which runs slower?', go: 'At the beach', stay: 'On the mountain', second: true, why: 'It is closer to the Earth. Satellite navigation has to correct for this every day.' }, mode: 'fly', need: 4, sky: true, stop: 1, slider: 'Change the speed of light, fly around, or launch a clock.', steps: [
      { s: 0, mesh: true, alone: true, text: 'Energy and mass warp spacetime. The mesh is flat far from the Earth. Close to it, there is more space than you would expect.', go: 'Go on' },
      { s: 0, mesh: true, alone: true, formula: true, text: "This is Einstein's equation. Curvature is on the left, and energy and mass are on the right. What does slower light do?", go: 'More curvature', stay: 'Less curvature', second: true, ask: true },
      { s: 0, mesh: true, alone: true, try: 'curve', text: 'Find out. {light} and watch the mesh.' },
      { s: 3, mesh: true, alone: true, yes: 'Right, it curves more. The c is at the bottom of the fraction, so the same Earth warps spacetime more when light is slow.', no: 'It curves more. The c is at the bottom of the fraction, so the same Earth warps spacetime more when light is slow.', go: 'What about time?' },
      { s: 4, mesh: true, alone: true, text: 'You are about to launch a clock toward the Earth. Which clock will show less time?', go: 'The one near the Earth', stay: 'Yours', ask: true },
      { s: 4, mesh: true, alone: true, try: 'landed', text: '{launch} to launch it, and compare the two times.' },
      { mesh: true, alone: true, yes: 'Right, it lost time. Clocks run slower near the Earth, and a moving clock runs slow too, as on the train.', no: 'The falling clock lost time. Clocks run slower near the Earth, and a moving clock runs slow too, as on the train.', go: 'Go on' },
      { mesh: true, text: 'This table is the metric. It turns small steps in time and space into one number that everyone agrees on.', go: 'Go on', stay: 'Read the table', table: true },
      { mesh: true, fall: true, text: 'The engines are off and you feel no force. You are following the straightest path through curved spacetime. We call that gravity.', go: 'Explore', stay: 'Again' },
    ],
  },
  {
    id: 'lens', title: 'Lensing', recall: { text: 'You see the same galaxy on both sides of a dark patch of sky. What is there?', go: 'Something heavy', stay: 'Nothing', why: 'Its gravity bends the light of the galaxy around both sides.' }, mode: 'fly', need: 7, sky: true, stop: 0, slider: 'Fly around it and watch the stars.', steps: [
      { s: 0, text: 'This is Saturn at the real speed of light. Its rings pass behind it. What will you see of them when light is slower?', go: 'More of them', stay: 'Less of them', ask: true },
      { s: 0, try: 'rings', text: 'Find out. {light} and watch the edge of the planet.' },
      { s: 2, yes: 'Right. Light from behind bends around the planet, so you see the far side of the rings above and below it.', no: 'You see more. Light from behind bends around the planet and shows you the far side of the rings above and below it.', go: 'What about the stars?' },
      { s: 3, text: 'The stars appear pushed away from its edge. Eddington measured this around the Sun in 1919.', go: 'What if the mass is dark?' },
      { s: 4, dark: true, stars: true, text: 'Something heavy is in front of you, and it gives off no light. The two gold stars are one star behind it, seen on both sides.', go: 'Go on' },
      { s: 4, dark: true, stars: true, try: 'ring', text: 'Fly sideways until the two gold stars join into a ring. If they move apart, go the other way.' },
      { dark: true, text: 'You see a ring when you, the dark object and the star are in one line. The heavier the object is, the wider the ring.', go: 'Is this real?' },
      { dark: true, text: 'Telescopes see many such rings. Galaxies bend light much more than all their stars and gas could. The missing mass is called dark matter, and nobody knows what it is.', go: 'Explore', stay: 'Again' },
    ],
  },
  {
    id: 'hole', title: 'Black holes', mode: 'fly', need: 9, sky: true, stop: 2, slider: 'There may still be orbs to find.', steps: [
      { s: 3, text: 'To escape the Moon you need 2.4 km/s. What happens to light when it gets almost that slow?', go: 'It cannot escape', stay: 'It escapes late', second: true, ask: true },
      { s: 5, yes: 'Right. At 2.5 km/s the Moon can no longer hold itself up. It collapses, and then no light gets out.', no: 'It never escapes. At 2.5 km/s the Moon can no longer hold itself up. It collapses, and then no light gets out.', go: 'What do I see?' },
      { s: 5, text: 'You see its shadow, which is 2.6 times as wide as the hole. Light aimed anywhere inside it falls in.', go: 'Go on' },
      { s: 5, text: 'You are about to throw a clock in. When will you see it cross the edge?', go: 'Never', stay: 'After a few seconds', ask: true },
      { s: 5, try: 'thrown', text: '{launch} to throw it in, and watch its time.' },
      { s: 5, yes: 'Right, never. Light from near the edge takes longer and longer to get out. So the clock seems to slow down as it turns red and fades.', no: 'You never do. Light from near the edge takes longer and longer to get out. So the clock seems to slow down as it turns red and fades.', go: 'What does the clock see?' },
      { s: 5, text: 'It crosses the edge and notices nothing special. After that, every path leads to the middle.', go: 'Explore', stay: 'Again' },
    ],
  },
];

/** How to read the metric: what is said, and which numbers light up. */
export const OUTSIDE = [
  { on: [], text: 'This table is the metric. Each row and column is a direction in spacetime: t in seconds, and x, y and z in meters.', go: 'Go on' },
  { on: ['00'], text: 'The number at the top left is for time. Far from any mass it is c², so it gets smaller when light is slower. It is also smaller near a mass, because clocks run slow there.', go: 'Go on' },
  { on: ['11', '22', '33'], text: 'The rest of the diagonal is for the three directions of space. These numbers grow near a mass, because there is more space than you would measure from outside.', go: 'Go on' },
  { on: ['00', '11', '22', '33'], text: 'Time has the opposite sign from space. For light, the two parts add up to exactly 0.', go: 'Go on' },
  { on: ['01', '02', '03', '10', '20', '30'], text: 'The rest of the top row and left column mix time and space. They are 0 unless something spins, because a spinning mass drags space around with it.', go: 'Go on' },
  { on: ['12', '13', '21', '23', '31', '32'], text: 'The last six would mix the directions of space with each other. Here they are always 0.', go: 'Got it' },
];

/** And inside a hole, where it is that of someone who falls in freely. */
export const INSIDE = [
  { on: [], text: 'This is the metric for someone who falls in. The one from outside does not reach past the edge.', go: 'Go on' },
  { on: ['00'], text: 'The number at the top left is for time, and its sign has changed. Nothing can stay in one place here, not even light.', go: 'Go on' },
  { on: ['01', '02', '03', '10', '20', '30'], text: 'The rest of the top row and left column mix time and space. Space flows inward here, faster than light can move through it.', go: 'Go on' },
  { on: ['11', '22', '33'], text: 'The rest of the diagonal is for space. It is the same as far from any mass, so space is flat for you while you fall.', go: 'Got it' },
];

/* ---------- what is yours to keep: levels done, orbs found ---------- */
const KEY = 'under-the-c-way';
export const way = { done: [], town: [], sky: [] };
try { Object.assign(way, JSON.parse(localStorage.getItem(KEY)) ?? {}); } catch { /* private window */ }
export function keep() { try { localStorage.setItem(KEY, JSON.stringify(way)); } catch { /* private window */ } }
/** What a level still waits for: { after: a level before it, orbs: how many more }, or null if it is open. */
export function waits(i) {
  const l = LEVELS[i], orbs = Math.max(0, l.need - (l.sky ? way.sky : way.town).length);
  const after = i > 0 && !way.done.includes(LEVELS[i - 1].id);
  return after || orbs ? { after, orbs, sky: !!l.sky } : null;
}
/** The first level that is not done yet. */
export const ahead = () => LEVELS.findIndex((l) => !way.done.includes(l.id));
