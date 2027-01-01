// A ride through all of it for someone who has never held a controller. One sits; it moves, and a voice tells what to look at.
// Each scene has a place and cues, `at` s after it comes into view. What a cue can do is in main.js, at `drives`:
// `say`: a line of words.json; `s`: where the slider of light goes, in `over` s; `go`: m/s along the avenue; `turn`: on a
// screen, where to look, in rad; `set`: what PREPARE in main.js wants for that place; `mesh`; `push`: of the ship's engines, 'in' is toward the planet.
// `swing`: in a headset, the ship turns in the dark until the light is on one side.
// A scene lasts `long` s, or until something has happened, and then at most `long`.
import WORDS from './words.json' with { type: 'json' };
import LONG from './voice.json' with { type: 'json' };

/** Of the gold orbs on the avenue: m along it, and how slow light is after each. */
export const GOLD = [[21, 7], [14, 12], [7, 17], [0, 21], [-7, 24]];
export const LANE = { x: 0, from: 33 }; // m

export const RIDE = [
  { place: 'town', long: 48, cues: [
    { at: 1, say: 'hello' }, { at: 6.5, say: 'town' }, { at: 8, go: 1.9 }, { at: 13, say: 'orbs' },
    { at: 28, say: 'ahead' }, { at: 34.5, say: 'behind', turn: 2.9 }, { at: 42.5, turn: 0 }, { at: 43.5, go: 0, say: 'stop' },
  ] },
  { place: 'train', long: 36, cues: [
    { at: 0, s: 0, set: { has: {}, show: [] } }, { at: 1, say: 'train' }, { at: 6, say: 'short', s: 9, over: 5 },
    { at: 17, set: { has: { clocks: true, car: false }, slow: 0.45, show: [] }, say: 'clocks' }, { at: 25, say: 'slow' },
  ] },
  { place: 'barn', long: 25, cues: [
    { at: 0, s: 0, set: { force: true } }, { at: 1, say: 'ladder' }, { at: 11, s: 9, set: {} }, { at: 12.5, say: 'fits' },
  ] },
  { place: 'rockets', long: 20, cues: [{ at: 0, s: 8, set: {} }, { at: 1, say: 'rockets' }, { at: 6, set: { run: true }, say: 'snap' }] },
  { place: 'earth', long: 22, cues: [{ at: 1, say: 'earth' }, { at: 6.5, mesh: true, say: 'bend' }, { at: 12.5, s: 8, over: 5, say: 'more' }] },
  { place: 'saturn', long: 29, cues: [
    { at: 1, say: 'saturn' }, { at: 4, push: [0.12, 0.05, 0] }, { at: 6, s: 4, over: 6, say: 'rings' }, { at: 16, s: 5, over: 1, say: 'hole', push: [0, 0, 0] },
  ] },
  { long: 20, until: 'inside', cues: [{ at: 0, say: 'dive' }, { at: 2, push: 'in' }] },
  { long: 25, until: 'outside', cues: [{ at: 0, push: [0, 0, 0], swing: true }, { at: 1.5, say: 'inside' }] },
  { long: 17, cues: [{ at: 1.5, say: 'outside' }, { at: 11.5, say: 'magic' }] },
  { place: 'out', long: 24, cues: [{ at: 1, say: 'bye' }, { at: 3, s: 0, over: 4 }, { at: 8, say: 'thanks', screen: 'thanks2' }] },
];
export { WORDS, LONG };

export class Ride {
  on = false; n = 0; t = 0; drives = null;
  start() { this.on = true; this.to(0); }
  stop() { this.on = false; }
  to(n) { this.n = n; this.t = 0; this.next = 0; this.slide = null; this.here = !RIDE[n].place; }
  /** dt: s of the ride. */
  step(dt) {
    const scene = RIDE[this.n], { drives } = this;
    if (!this.here) { const { n } = this; drives.place(scene.place, () => { if (this.n === n) { this.here = true; this.t = 0; } }); return; }
    this.t += dt;
    while (this.next < scene.cues.length && scene.cues[this.next].at <= this.t) this.cue(scene.cues[this.next++]);
    if (this.slide) { const { from, s, over, t } = this.slide, k = Math.min(1, (this.t - t) / over); drives.light(from + (s - from) * k); if (k >= 1) this.slide = null; }
    if (this.t < scene.long && !(scene.until && drives.happened(scene.until))) return;
    if (RIDE[this.n + 1]) this.to(this.n + 1); else { this.here = false; this.t = 0; drives.over(); }
  }
  cue(c) {
    if (c.s !== undefined) { if (c.over) this.slide = { from: this.drives.light(), s: c.s, over: c.over, t: this.t }; else this.drives.light(c.s, true); }
    this.drives.cue(c);
  }
}
