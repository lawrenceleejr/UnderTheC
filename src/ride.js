// A ride through all of it for someone who has never held a controller. One sits; it moves, and a few words tell what to look at.
// Each scene has a place and cues, `at` s after it comes into view. What a cue can do is in main.js, at `drives`:
// `say`: a line of words.json; `s`: where the slider of light goes, in `slide` s; `go`: m/s along the avenue; `turn`: on a
// screen, where to look, in rad; `mesh`. In space, where steer.js flies: `near`: so close that the thing reaches that many rad from its
// middle, or as many as a small screen has room for, in `over` s; `orbit`: rad/s around it; `behind`: in so many s to where the
// star is right behind the dark thing; `dive`: into it; `tilt`: on a screen, so far up in `over` s. `stars`: circles around the two pictures of the star; `offer`: whoever presses something may stay.
// `swing`: in a headset, the ship turns in the dark until the light is on one side.
// A scene lasts `long` s, or until something has happened, and then at most `long`.
import WORDS from './words.json' with { type: 'json' };

const SOFT = 1.3; // m/s²

/** s it takes to read a line without haste. */
export const reads = (line) => 1.2 + 0.33 * line.split(' ').length;

/** Of the gold orbs on the avenue: m along it, and how slow light is after each. */
export const GOLD = [[26, 7], [20, 12], [15, 17], [11, 21], [8, 24]];
export const LANE = { x: 0, from: 33 }; // m

export const RIDE = [
  { place: 'town', long: 45, cues: [
    { at: 1, say: 'hello' }, { at: 6.5, say: 'town' }, { at: 8, go: 1.9 }, { at: 12, say: 'orbs' },
    { at: 22, go: 2.3, say: 'ahead' }, { at: 28.5, say: 'side', turn: 1.4 }, { at: 35.5, say: 'behind', turn: 2.9 }, { at: 40, go: 0, say: 'stop' },
  ] },
  { place: 'earth', long: 22, cues: [{ at: 1, say: 'earth' }, { at: 1, near: 0.30, over: 11 }, { at: 6.5, mesh: true, say: 'bend', orbit: 0.09 }, { at: 12.5, s: 8, slide: 5, say: 'more' }] },
  { place: 'saturn', long: 22.5, cues: [{ at: 0.5, near: 0.24, over: 11 }, { at: 1, say: 'saturn' }, { at: 4.5, s: 4, slide: 6, say: 'rings' }, { at: 10, orbit: 0.09 }, { at: 15.5, say: 'live' }] },
  { place: 'dark', long: 28, cues: [{ at: 1, say: 'dark' }, { at: 8, stars: true, say: 'twice' }, { at: 15, behind: 7 }, { at: 22, stars: false, say: 'ring' }] },
  { place: 'hole', long: 20, cues: [{ at: 1, s: 5, slide: 1, say: 'hole' }, { at: 6, near: 0.37, over: 9 }, { at: 8.5, orbit: 0.095, say: 'circle' }] },
  { long: 20, until: 'inside', cues: [{ at: 0, dive: true, say: 'dive' }] },
  { long: 25, until: 'outside', cues: [{ at: 0, swing: true }, { at: 1.5, say: 'inside' }] },
  { long: 18, cues: [{ at: 1.5, say: 'outside' }, { at: 11.5, say: 'magic' }] },
  { place: 'ball', long: 45, until: 'me', cues: [{ at: 1, say: 'ball' }, { at: 1, near: 0.22, over: 8 }, { at: 3, s: 24, slide: 6 }, { at: 9, orbit: 0.09 }, { at: 12, s: 25, slide: 1, say: 'you' }, { at: 13, tilt: 0.3, over: 13 }, { at: 19, orbit: 0.02 }] },
  { place: 'credits', long: 35, cues: [{ at: 0.5, say: 'end' }, { at: 9, say: 'stay', screen: 'stay2', offer: true }] },
];
export { WORDS };

export class Ride {
  on = false; n = 0; t = 0; drives = null; go = 0; going = 0; rate = 0; arc = null;
  start() { this.on = true; this.to(0); }
  stop() { this.on = false; }
  /** On a screen: turn to `yaw`, rad, with a slow start and a slow end. */
  turnTo(yaw, now = false) { this.arc = now ? { from: yaw, to: yaw, t: 1, over: 1 } : { from: this.face(0), to: yaw, t: 0, over: Math.max(1.8, Math.abs(yaw - this.face(0)) / 0.5) }; }
  /** Where it looks now. */
  face(dt) { const a = this.arc; if (!a) return 0; a.t += dt; const k = Math.min(1, a.t / a.over); return a.from + (a.to - a.from) * k * k * k * (10 + k * (6 * k - 15)); }
  /** m/s along the avenue: toward `go`, as softly as a tram starts. */
  roll(dt) { const d = this.go - this.going, most = (this.rate = Math.min(SOFT, this.rate + SOFT * 1.5 * dt, 0.15 + 1.6 * Math.abs(d))) * dt; this.going += Math.max(-most, Math.min(most, d)); if (this.going === this.go) this.rate = 0; return this.going; }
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
    if (c.s !== undefined) { if (c.slide) this.slide = { from: this.drives.light(), s: c.s, over: c.slide, t: this.t }; else this.drives.light(c.s, true); }
    this.drives.cue(c);
  }
}
