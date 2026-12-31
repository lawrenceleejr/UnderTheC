// The way through it all: what each level says and shows, and what opens it. A level opens once the one
// before it is done and light has become slow enough, by orbs one has found on foot or in the ship.
// Text: one breath, one thing to look at. A step with `ask` is a question; `go` is the right answer
// unless `right` says 'stay'. The next step may answer with `yes` or `no`.
// `s`: where to put the slider; `frame`: whose; `run`, `loose`, `force`, `show`, `rise`, `stop`: see main.js.
import { TOUR } from './bell.js';

export const LEVELS = [
  {
    id: 'diagram', title: 'Reading a diagram', mode: 'lab', need: 0, steps: [
      { s: 8, frame: 0, has: { car: false }, show: ['axes'], text: 'A diagram of space and time. Across is where. Up is when.', go: 'Go on' },
      { frame: 0, has: { car: false, people: true }, show: ['axes', 'still'], text: 'Someone who stands still. Time goes by, the place stays: a line straight up.', go: 'And who moves?' },
      { frame: 0, has: { people: true }, show: ['axes', 'still', 'moving'], text: 'The train moves. Its line leans over: the faster, the more.', go: 'And light?' },
      { frame: 0, has: { people: true }, show: ['axes', 'still', 'moving', 'beam'], text: 'Light leans the most: nothing is faster. And it leans the same for everyone, however they move.', go: 'Go on' },
      { frame: 0, has: { people: true }, show: ['axes', 'still', 'moving', 'cone'], text: 'All that can be reached from here lies between the lines of light. That is the light cone.', go: 'Go on' },
      { frame: 0, has: { people: true }, show: ['axes', 'still', 'moving', 'cone'], text: 'In this game magic orbs change the speed of light. {light} and see its lines lean more, or less.', go: 'Got it', stay: 'Again' },
    ],
  },
  {
    id: 'train', title: 'Einstein’s train', mode: 'lab', need: 4, slider: 'Make light faster, and the two moments come together.', steps: [
      { s: 8, frame: 0, has: {}, show: ['platform', 'train', 'now'], text: 'Everyone sees light go at the same speed, however they move. That is Einstein’s one surprising idea, and all the rest follows from it.', go: 'What follows?' },
      { frame: 0, has: { strikes: true }, slow: true, show: ['platform', 'train', 'now'], text: 'Lightning strikes both ends of a train. Someone stands on the platform, right in the middle, someone else rides in the middle of the train.', go: 'Go on' },
      { frame: 0, has: { strikes: true }, slow: true, show: ['platform', 'train', 'light', 'dots', 'now'], text: 'Both flashes reach the one on the platform together. They came equally far, so the strikes were at the same time.', go: 'And for the rider?' },
      { frame: 0, has: { strikes: true }, slow: true, show: ['platform', 'train', 'light', 'dots', 'now'], text: 'The rider runs towards the flash from ahead, and meets it first. Was the strike ahead earlier, for the rider?', go: 'Yes, earlier', stay: 'No, only its light', ask: true },
      { frame: 1, has: { strikes: true }, slow: true, show: ['platform', 'train', 'light', 'dots', 'now'], yes: 'Yes. Light has the same speed for the rider too, and equally far to go. What comes first happened first.', no: 'It was. Light has the same speed for the rider too, and equally far to go. What comes first happened first.', go: 'Who is right?' },
      { frame: 0, has: { strikes: true }, slow: true, show: ['platform', 'train', 'light', 'dots', 'now'], text: 'Both. “At the same time” means something else on the train.', go: 'Explore', stay: 'Again' },
    ],
  },
  {
    id: 'length', title: 'Length contraction', mode: 'lab', need: 7, slider: 'The slower light is, the shorter the train.', steps: [
      { s: 0, frame: 0, has: {}, show: ['platform', 'train', 'now'], text: 'Train and platform are both 10 m long, and at the usual speed of light they stay so.', go: 'Slow down light' },
      { s: 9, frame: 0, has: {}, show: ['platform', 'train', 'now'], text: 'Now the train is shorter than the platform. Its marks are a metre apart by its own rulers.', go: 'And for the train?' },
      { frame: 0, has: {}, show: ['platform', 'train', 'now'], text: 'How long is the platform, measured from the train?', go: 'Shorter', stay: 'Longer', ask: true },
      { frame: 1, has: {}, show: ['platform', 'train', 'now'], yes: 'Shorter. For the train it is the platform that runs.', no: 'Shorter, too. For the train it is the platform that runs.', go: 'How can both be?' },
      { frame: 1, has: {}, show: ['platform', 'train', 'now', 'ends'], text: 'To measure what moves, you mark both ends at the same time. And they do not agree on what that is.', go: 'Explore', stay: 'Again' },
    ],
  },
  {
    id: 'time', title: 'Time dilation', mode: 'lab', need: 10, slider: 'The slower light is, the longer the zigzag.', steps: [
      { s: 7, frame: 0, has: { clocks: true, car: false }, slow: 0.45, show: ['platform', 'train', 'now', 'ticks'], text: 'A clock of light: a flash between two mirrors, and each hit is a tick. One stands on the platform, one like it rides past.', go: 'Go on' },
      { frame: 0, has: { clocks: true, car: false }, slow: 0.45, show: ['platform', 'train', 'now', 'ticks'], text: 'On the train the flash has to go along, in a zigzag. That is further, and light is no faster. So?', go: 'It ticks slower', stay: 'It ticks the same', ask: true },
      { frame: 0, has: { clocks: true, car: false }, slow: 0.45, show: ['platform', 'train', 'now', 'ticks'], yes: 'Yes, slower. And with it every other clock aboard, and every heart.', no: 'It ticks slower. And with it every other clock aboard, and every heart.', go: 'And for the rider?' },
      { frame: 1, has: { clocks: true, car: false }, slow: 0.45, show: ['platform', 'train', 'now', 'ticks'], text: 'The rider’s flash goes straight up and down. Now the platform’s clock has the zigzag, and is the slow one.', go: 'Explore', stay: 'Again' },
    ],
  },
  {
    id: 'barn', title: 'The ladder and the barn', mode: 'barn', need: 14, slider: 'From 14 m/s down the ladder fits.', steps: [
      { s: 0, frame: 0, text: 'A ladder of 14 m runs through a barn of 12. Light is as fast as ever.', go: 'Slam both doors' },
      { frame: 0, force: true, text: 'Too long. It sticks out at both ends, and the doors break.', go: 'Slow down light' },
      { s: 9, frame: 0, text: 'What runs is shorter. Now the ladder fits, and both doors slam with all of it inside.', go: 'But wait' },
      { frame: 1, text: 'For the ladder it is the barn that runs, and the barn that is shorter. 14 m of ladder, 6 m of barn. Do the doors break?', go: 'They hold', stay: 'They break', ask: true },
      { frame: 1, yes: 'They hold. Listen: here they do not slam together. The door ahead opens again before the ladder gets there, and the one behind waits.', no: 'They hold. Listen: here they do not slam together. The door ahead opens again before the ladder gets there, and the one behind waits.', go: 'Who is right?' },
      { frame: 0, text: 'Both. The dots are the same two slams. Only “at the same time” is different, and without it “inside” means nothing.', go: 'Explore', stay: 'Again' },
    ],
  },
  {
    id: 'doppler', title: 'The Doppler shift', mode: 'lab', need: 17, slider: 'The slower light is, the further the colours run.', steps: [
      { s: 3, frame: 0, see: true, has: { lamp: true }, show: ['platform', 'train', 'now'], text: 'The lamp on the roof is yellow. Watch it come, and go.', go: 'Why does it change?' },
      { frame: 0, see: false, rise: true, has: { lamp: true }, show: ['platform', 'train', 'crests', 'now'], text: 'Each ring is a crest of its light. The train runs after those ahead, so there they are close together: blue. Behind they are far apart: red.', go: 'And in the diagram?' },
      { frame: 0, see: false, rise: true, has: { lamp: true }, show: ['platform', 'train', 'crests', 'now'], text: 'All crests lean alike. Count those that come to the platform: first many, then few.', go: 'And right beside it?' },
      { frame: 0, see: true, s: 6, has: { lamp: true }, show: ['platform', 'train', 'crests', 'now'], text: 'There sound would not change. Light is still a little redder, as the lamp’s time runs slow.', go: 'Explore', stay: 'Again' },
    ],
  },
  { id: 'bell', title: 'Rockets', mode: 'bell', need: 20, slider: 'Make light faster, and the thread holds.', steps: [{ s: 8, ...TOUR[0], stay: undefined }, { ...TOUR[1], ask: true }, ...TOUR.slice(2)] },
  {
    id: 'warp', title: 'Curved spacetime', mode: 'fly', need: 4, sky: true, stop: 1, slider: 'Explore: slide, fly around, throw clocks.', steps: [
      { s: 0, mesh: true, text: 'Mass bends space. The net shows how: far out it is flat, near the Earth there is more room than you would think.', go: 'Go on' },
      { s: 3, mesh: true, text: 'Light is slower now, and so the same Earth bends it more. What counts is mass over size, over the speed of light squared.', go: 'And time?' },
      { s: 4, mesh: true, launch: true, text: 'Time runs slower down there. Your clock falls, and falls behind.', go: 'Go on' },
      { mesh: true, text: 'The table says it all: the first number is time, the other three are space.', go: 'Go on', stay: 'Read the table', table: true },
      { mesh: true, fall: true, text: 'Engines off. Nothing pulls at you: you go straight ahead, through a time that is bent. That is gravity.', go: 'Explore', stay: 'Again' },
    ],
  },
  {
    id: 'lens', title: 'Lensing', mode: 'fly', need: 7, sky: true, stop: 0, slider: 'Slide, and watch the stars beside the planet.', steps: [
      { s: 0, text: 'Saturn, at the usual speed of light. Its rings go behind it.', go: 'Slow down light' },
      { s: 2, text: 'Light from behind is bent around the planet. You see the far side of the rings, above and below.', go: 'And the stars?' },
      { s: 3, text: 'They move outwards, away from its edge. In 1919 Eddington saw that at the Sun, and Einstein was famous overnight.', go: 'More' },
      { s: 4, text: 'What is right behind the mass comes to you around all sides at once: as a ring. Galaxies do this to galaxies.', go: 'Explore', stay: 'Again' },
    ],
  },
  {
    id: 'hole', title: 'Black holes', mode: 'fly', need: 9, sky: true, stop: 2, slider: 'You have seen it all. Now go and pick up the rest.', steps: [
      { s: 3, text: 'To leave the Moon you need 2.4 km/s. Light is slower and slower. What if it is slower than that?', go: 'Nothing gets out', stay: 'It gets out late', ask: true },
      { s: 5, yes: 'Nothing. And nothing can hold the Moon up either.', no: 'It never does. And nothing can hold the Moon up either.', go: 'What do I see?' },
      { text: 'Not the hole itself, but its shadow, 2.6 times as wide: light that comes closer than that falls in.', go: 'Throw a clock in' },
      { launch: true, text: 'For you it never arrives. It gets slower and redder, and stops at the edge.', go: 'And for the clock?' },
      { text: 'It falls right through, and notices nothing. Then all ways lead to the middle.', go: 'Explore', stay: 'Again' },
    ],
  },
];

/** How to read the metric: what is said, and which numbers light up. */
export const TABLE = [
  { on: [], text: 'The metric. It turns small steps in time and space into the one distance that all agree on.', go: 'Go on' },
  { on: ['00'], text: 'Time: what a second counts for. Far from everything it is c². Deep in a well it is less: clocks run slow there.', go: 'And these?' },
  { on: ['11', '22', '33'], text: 'Space: what a metre counts for, each way. Near a mass it is more than 1. There is more room than it seems from outside.', go: 'The signs?' },
  { on: ['00', '11', '22', '33'], text: 'Time has one sign, space the other. That is all that makes them different. For light both add up to exactly 0.', go: 'And the zeros?' },
  { on: ['01', '02', '03', '10', '12', '13', '20', '21', '23', '30', '31', '32'], text: 'Here the directions do not mix. Near something that spins fast, they would.', go: 'Got it' },
];

/* ---------- what is yours to keep: levels done, orbs found ---------- */
const KEY = 'under-the-c-way', NONE = () => ({ done: [], town: [], sky: [] });
export const way = NONE();
try { Object.assign(way, JSON.parse(localStorage.getItem(KEY)) ?? {}); } catch { /* private window */ }
export function keep() { try { localStorage.setItem(KEY, JSON.stringify(way)); } catch { /* private window */ } }
export function forget() { Object.assign(way, NONE()); keep(); }
/** What a level still waits for: { after: a level before it, orbs: how many more }, or null if it is open. */
export function waits(i) {
  const l = LEVELS[i], orbs = Math.max(0, l.need - (l.sky ? way.sky : way.town).length);
  const after = i > 0 && !way.done.includes(LEVELS[i - 1].id);
  return after || orbs ? { after, orbs, sky: !!l.sky } : null;
}
/** The first level that is not done yet. */
export const ahead = () => LEVELS.findIndex((l) => !way.done.includes(l.id));
