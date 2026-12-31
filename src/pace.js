// The picture is as fine as the machine can draw it at 24 frames a second or more. It begins in the
// middle, climbs while there is time, and gives up first what nobody misses. (After MAIA's pace.js.)
export const LEVELS = [
  // size of the picture, taps of shutter and iris, light in the air, fine relief, steps of a ray, size of the traced sky, cost
  { size: 1, taps: 13, bokeh: 56, shafts: 12, fine: 1, steps: 130, trace: 1.3, msaa: 4, cost: 1.5 },
  { size: 1, taps: 9, bokeh: 40, shafts: 7, fine: 1, steps: 105, trace: 1, msaa: 4, cost: 1.05 },
  { size: 0.86, taps: 9, bokeh: 32, shafts: 5, fine: 1, steps: 95, trace: 1, msaa: 4, cost: 0.77 },
  { size: 0.72, taps: 7, bokeh: 28, shafts: 4, fine: 1, steps: 88, trace: 1, msaa: 4, cost: 0.55 },
  { size: 0.6, taps: 7, bokeh: 24, shafts: 4, fine: 1, steps: 80, trace: 1, msaa: 4, cost: 0.39 },
  { size: 0.5, taps: 7, bokeh: 20, shafts: 0, fine: 1, steps: 74, trace: 1, msaa: 4, cost: 0.28 },
  { size: 0.4, taps: 5, bokeh: 16, shafts: 0, fine: 0, steps: 66, trace: 0.9, msaa: 2, cost: 0.18 },
  { size: 0.3, taps: 5, bokeh: 0, shafts: 0, fine: 0, steps: 58, trace: 0.85, msaa: 2, cost: 0.11 },
  { size: 0.23, taps: 0, bokeh: 0, shafts: 0, fine: 0, steps: 50, trace: 0.8, msaa: 0, cost: 0.07 },
];
const [SLOWEST, AWFUL, ROOM] = [1000 / 24, 75, 36]; // ms a frame: the limit, what cannot wait, and what a new level may cost
const none = () => ({ t: 0, n: 0, worst: 0 });

export class Pace {
  constructor(level) { this.level = level; }
  window = none(); strikes = 0; easy = 0; wait = 1200; since = Infinity;
  get now() { return LEVELS[this.level]; }

  /** After each frame, which took `ms`. True when the level has changed. */
  tick(ms) {
    if (ms > 400) { this.window = none(); return false; } // it slept
    this.since += ms;
    const w = this.window;
    w.t += ms; w.n++; w.worst = Math.max(w.worst, ms);
    if (w.t - w.worst < 600 || w.n < 5) return false;
    const mean = (w.t - w.worst) / (w.n - 1), cost = (l) => (mean * l.cost) / this.now.cost;
    this.window = none();
    this.strikes = mean > SLOWEST ? this.strikes + 1 : 0;
    if (this.level < LEVELS.length - 1 && (this.strikes > 1 || mean > AWFUL)) {
      if (this.since < 20000) this.wait = Math.min(60000, this.wait * 4); // it had climbed too high
      this.since = Infinity; this.strikes = this.easy = 0;
      const fits = LEVELS.findIndex((l, i) => i > this.level && cost(l) < ROOM);
      this.level = fits < 0 ? LEVELS.length - 1 : fits;
      return true;
    }
    // At the rate of the screen nobody can tell how much time is left; then it just tries.
    const next = LEVELS[this.level - 1];
    this.easy = next && (mean < 18 || cost(next) < ROOM) ? this.easy + w.t || 600 : 0;
    if (!next || this.easy < this.wait) return false;
    this.easy = this.since = 0;
    this.level--;
    return true;
  }
}

/** The same for the sky of a headset: how many pixels long the picture is, and in how many frames it is made. Here a
 *  frame that is late is felt, so it only climbs while all are on time, and is slow to try again what was too much. */
export const EYES = [[560, 4], [700, 4], [900, 4], [1100, 4], [1250, 3], [1400, 3], [1600, 3], [1800, 3]];
export class Eyes {
  level = 4; n = 0; t = 0; good = 0; wait = 4; // s
  get now() { return EYES[this.level]; }
  /** `ahead`: one looks out in front. The walls of the ship cost nothing, so what goes well there says little. */
  tick(ms, rate = 72, ahead = true) {
    if (ms > 250) { this.n = this.t = 0; return; }
    this.n++; this.t += ms;
    if (this.n < 48 && !(this.n > 11 && this.t / this.n > 26)) return; // very late is seen at once
    const late = (this.t / this.n / 1000) * rate, s = this.t / 1000; this.n = this.t = 0;
    if (late > 1.12) { this.level = Math.max(0, this.level - (late > 1.6 ? 2 : 1)); if (this.good < 12) this.wait = Math.min(120, this.wait * 2); this.good = 0; }
    else if (ahead && (this.good += s) > this.wait && this.level < EYES.length - 1) { this.level++; this.good = 0; }
  }
}
