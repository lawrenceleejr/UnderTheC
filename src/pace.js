// The picture keeps up with the screen. It spends the frames it has to spare, and gives up
// first what nobody misses. What each level costs beside the others is known roughly, so it
// goes up by several at once. (After MAIA's pace.js.)
export const LEVELS = [
  // size of the picture, taps of shutter and iris, light in the air, fine relief, steps of a ray, size of the traced sky, cost
  { size: 1, taps: 13, bokeh: 56, shafts: 12, fine: 1, steps: 130, trace: 1, msaa: 4, cost: 1.25 },
  { size: 1, taps: 9, bokeh: 40, shafts: 7, fine: 1, steps: 100, trace: 0.85, msaa: 4, cost: 1 },
  { size: 0.85, taps: 9, bokeh: 32, shafts: 5, fine: 1, steps: 90, trace: 0.85, msaa: 4, cost: 0.74 },
  { size: 0.72, taps: 7, bokeh: 26, shafts: 4, fine: 1, steps: 80, trace: 0.85, msaa: 4, cost: 0.55 },
  { size: 0.6, taps: 7, bokeh: 20, shafts: 0, fine: 0, steps: 70, trace: 0.85, msaa: 4, cost: 0.38 },
  { size: 0.5, taps: 5, bokeh: 0, shafts: 0, fine: 0, steps: 60, trace: 0.8, msaa: 2, cost: 0.26 },
  { size: 0.4, taps: 0, bokeh: 0, shafts: 0, fine: 0, steps: 50, trace: 0.75, msaa: 0, cost: 0.17 },
];
const [AIM, LATE, AWFUL] = [15.5, 19, 45]; // ms: it aims at 60 a second here, as one steers
const none = () => ({ t: 0, n: 0, worst: 0 });

export class Pace {
  constructor(level) { this.level = level; }
  window = none(); strikes = 0; easy = 0; wait = 3000; since = Infinity;
  get now() { return LEVELS[this.level]; }

  /** After each frame, which took `ms`. True when the level has changed. */
  tick(ms) {
    if (ms > 400) { this.window = none(); return false; } // it slept
    this.since += ms;
    const w = this.window;
    w.t += ms; w.n++; w.worst = Math.max(w.worst, ms);
    if (w.t - w.worst < 600 || w.n < 5) return false;
    const mean = (w.t - w.worst) / (w.n - 1);
    this.window = none();
    this.strikes = mean > LATE ? this.strikes + 1 : 0;
    if (this.level < LEVELS.length - 1 && (this.strikes > 1 || mean > AWFUL)) {
      if (this.since < 30000) this.wait = Math.min(40000, this.wait * 2);
      this.since = Infinity; this.strikes = this.easy = 0;
      const fits = LEVELS.findIndex((l, i) => i > this.level && (mean * l.cost) / this.now.cost < AIM * 1.15);
      this.level = fits < 0 ? LEVELS.length - 1 : fits;
      return true;
    }
    // At the rate of the screen nobody can tell whether there is time left; it tries now and then.
    this.easy = mean < LATE - 1.5 ? this.easy + w.t || 600 : 0;
    if (!this.level || this.easy < this.wait) return false;
    this.easy = this.since = 0;
    this.level--;
    return true;
  }
}
