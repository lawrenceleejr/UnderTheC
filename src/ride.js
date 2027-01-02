// A ride through all of it for someone who has never held a controller. One sits; it moves, and a few words tell what to look at.
// Each scene has a place and cues, `at` s after it comes into view. What a cue can do is in main.js, at `drives`:
// `say`: a line of words.json; `s`: where the slider of light goes, in `slide` s; `go`: m/s along the avenue; `turn`: on a
// screen, where to look, in rad; `mesh`. In space, where steer.js flies: `near`: so close that the thing reaches that many rad from its
// middle, or as many as a small screen has room for, in `over` s; `far`: so far away, on the map, in `over` s; `orbit`: rad/s around it; `behind`: in so many s to where the
// star is right behind the dark thing; `dive`: into it; `tilt`: on a screen, so far up in `over` s. `stars`: circles around the two pictures of the star; `offer`: whoever presses something may stay.
// `swing`: in a headset, the ship turns in the dark until the light is on one side. `hide`: the thing one is beside is gone, and only its
// gravity is left; or it is back. `ball`: the first gold ball hangs in front of one's eyes, and after `wait` s, or as soon as it is touched, the
// ride goes on with `take`. `sound`, `hush`: no music, or music again. `cast`: who made it. First something happens, and then the words say what it was.
// A scene lasts `long` s, or until something has happened, and then at most `long`.
import WORDS from './words.json' with { type: 'json' };

const SOFT = 1.3; // m/s²

/** s it takes to read a line without haste. */
export const reads = (line) => 1.2 + 0.33 * line.split(' ').length;

/** Of the gold orbs on the avenue: m along it, and how slow light is after each. The first one comes to you. */
export const GOLD = [[31, 17], [18, 21], [10, 24]];
export const LANE = { x: 0, from: 33 }; // m

export const RIDE = [
  { place: 'town', long: 38, cues: [
    { at: 1, say: 'hello' }, { at: 5, say: 'ball', ball: true, wait: 4.5 }, { at: 5.01, take: true }, { at: 6, go: 1.9 }, { at: 9.5, say: 'trees' },
    { at: 20, go: 2.3, say: 'ahead' }, { at: 27, say: 'side', turn: 1.25, sound: 'left' }, { at: 33, turn: 0 }, { at: 34, go: 0, say: 'stop', sound: 'tower' },
  ] },
  { place: 'saturn', long: 21, cues: [{ at: 0.5, near: 0.24, over: 11 }, { at: 1, say: 'saturn' }, { at: 5, s: 4, slide: 6 }, { at: 8, orbit: 0.09 }, { at: 11, sound: 'low' }, { at: 12.5, say: 'rings' }, { at: 17.5, orbit: 0 }] },
  { long: 25.5, cues: [{ at: 0.5, say: 'gone' }, { at: 0.5, far: 7.5, over: 8 }, { at: 3, hide: true, sound: 'gone' }, { at: 6.5, stars: true, say: 'twice', sound: 'pair' }, { at: 12.5, behind: 7 }, { at: 17, stars: false }, { at: 19.3, sound: 'full' }, { at: 20, say: 'ring' }] },
  { long: 22, cues: [{ at: 0, hide: false }, { at: 0.5, say: 'back' }, { at: 4, s: 5, slide: 1 }, { at: 6, hush: true }, { at: 9.5, say: 'hole' }, { at: 10, near: 0.37, over: 9 }, { at: 12, orbit: 0.095 }] },
  { long: 20, until: 'inside', cues: [{ at: 0, dive: true, say: 'dive' }] },
  { long: 15, cues: [{ at: 0, swing: true }, { at: 2.5, say: 'inside' }, { at: 9, say: 'magic', sound: 'chime' }] },
  { place: 'earth', long: 31, cues: [{ at: 1, say: 'earth', hush: false }, { at: 1, near: 0.30, over: 11 }, { at: 6, mesh: true, say: 'bend', orbit: 0.08 }, { at: 11, far: 5.5, over: 9 }, { at: 12, s: 9, slide: 6, hush: true }, { at: 18, orbit: 0 }, { at: 20, s: 10, slide: 1 }, { at: 21.5, near: 0.30, over: 9 }, { at: 25, say: 'falls' }] },
  { place: 'ball', long: 45, until: 'me', cues: [{ at: 1, say: 'bowling' }, { at: 1, near: 0.22, over: 8 }, { at: 8.5, s: 25, slide: 4, say: 'you' }, { at: 9, orbit: 0.09 }, { at: 13, tilt: 0.3, over: 13 }, { at: 19, orbit: 0.02 }, { at: 20, say: 'sky' }] },
  { long: 5, cues: [{ at: 1, say: 'dark' }] },
  { place: 'home', long: 28, cues: [{ at: 1, say: 'home', hush: false, sound: 'chime' }, { at: 6, cast: true, say: 'live' }, { at: 14, say: 'stay', screen: 'stay2', offer: true }] },
];
/** The scene of this name; also those that are now a part of another one. */
export const scene = (name) => Math.max(0, RIDE.findIndex((s) => s.place === ({ dark: 'saturn', hole: 'saturn', credits: 'home' }[name] ?? name)));
export { WORDS };

export class Ride {
  on = false; n = 0; t = 0; drives = null; go = 0; going = 0; rate = 0; arc = null; wait = 0;
  start() { this.on = true; this.to(0); }
  stop() { this.on = false; }
  /** On a screen: turn to `yaw`, rad, with a slow start and a slow end. */
  turnTo(yaw, now = false) { this.arc = now ? { from: yaw, to: yaw, t: 1, over: 1 } : { from: this.face(0), to: yaw, t: 0, over: Math.max(1.8, Math.abs(yaw - this.face(0)) / 0.5) }; }
  /** Where it looks now. */
  face(dt) { const a = this.arc; if (!a) return 0; a.t += dt; const k = Math.min(1, a.t / a.over); return a.from + (a.to - a.from) * k * k * k * (10 + k * (6 * k - 15)); }
  /** m/s along the avenue: toward `go`, as softly as a tram starts. */
  roll(dt) { const d = this.go - this.going, most = (this.rate = Math.min(SOFT, this.rate + SOFT * 1.5 * dt, 0.15 + 1.6 * Math.abs(d))) * dt; this.going += Math.max(-most, Math.min(most, d)); if (this.going === this.go) this.rate = 0; return this.going; }
  to(n) { this.n = n; this.t = 0; this.next = 0; this.slide = null; this.wait = 0; this.here = !RIDE[n].place; }
  /** dt: s of the ride. */
  step(dt) {
    const scene = RIDE[this.n], { drives } = this;
    if (!this.here) { const { n } = this; drives.place(scene.place, () => { if (this.n === n) { this.here = true; this.t = 0; } }); return; }
    if (this.wait > 0) { this.wait = drives.happened('touch') ? 0 : this.wait - dt; return; }
    this.t += dt;
    while (!(this.wait > 0) && this.next < scene.cues.length && scene.cues[this.next].at <= this.t) this.cue(scene.cues[this.next++]);
    if (this.slide) { const { from, s, over, t } = this.slide, k = Math.min(1, (this.t - t) / over); drives.light(from + (s - from) * k); if (k >= 1) this.slide = null; }
    if (this.t < scene.long && !(scene.until && drives.happened(scene.until))) return;
    if (RIDE[this.n + 1]) this.to(this.n + 1); else { this.here = false; this.t = 0; drives.over(); }
  }
  cue(c) {
    if (c.wait) { this.wait = c.wait; this.t = c.at; } // what comes after waits too, however long this picture took
    if (c.s !== undefined) { if (c.slide) this.slide = { from: this.drives.light(), s: c.s, over: c.slide, t: this.t }; else this.drives.light(c.s, true); }
    this.drives.cue(c);
  }
}
