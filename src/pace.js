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
// On foot the whole town bends with every step and turn, and a picture that comes late spoils that. So there it is finer only
// where that leaves 45 frames a second, and down to a level that still looks good it rather shows more than 40 of them.
const [BRISK, LATE, GOOD] = [1000 / 45, 1000 / 40, 5];
const none = () => ({ t: 0, n: 0, worst: 0 });

export class Pace {
  constructor(level) { this.level = level; }
  window = none(); strikes = 0; easy = 0; wait = 1200; since = Infinity;
  get now() { return LEVELS[this.level]; }

  /** Each place has a level of its own: what the ground leaves time for is too much in space. */
  at(place) {
    this.brisk = place === 'ground' && !(this.stuck > 0);
    if (place === this.place) return;
    if (this.place) { (this.levels ??= {})[this.place] = this.level; this.level = this.levels[place] ?? Math.max(this.level, 3); this.window = none(); this.strikes = this.easy = 0; this.wait = 1200; this.since = Infinity; this.before = null; }
    this.place = place;
  }
  /** After each frame, which took `ms`. True when the level has changed. */
  tick(ms) {
    this.slow = ms > 400 && ms < 5000 ? (this.slow ?? 0) + 1 : 0;
    if (this.slow > 2) { this.slow = 0; this.window = none(); if (this.level >= LEVELS.length - 1) return false; this.level = Math.min(LEVELS.length - 1, this.level + 3); this.since = Infinity; return true; } // one after the other: it is not asleep but far too slow
    if (ms > 400) { this.window = none(); return false; } // it slept
    this.since += ms; if (this.stuck > 0) this.stuck -= ms;
    const w = this.window;
    w.t += ms; w.n++; w.worst = Math.max(w.worst, ms);
    if (w.t - w.worst < 600 || w.n < 5) return false;
    const mean = (w.t - w.worst) / (w.n - 1), cost = (l) => (mean * l.cost) / this.now.cost;
    this.window = none();
    const capped = Math.abs(mean - 1000 / 30) < 1.2 && w.worst < 45; // a telephone that saves power shows 30 a second, however little there is to do
    // Where a coarser picture comes no sooner, something else holds it up, and it may as well be fine.
    if (this.before) { const { level, mean: was } = this.before; this.before = null; if (mean > 0.9 * was && mean < SLOWEST) { this.stuck = this.rest = Math.min(600000, (this.rest ?? 15000) * 2); /* ms, and then it tries again */ this.brisk = false; this.level = level; this.strikes = this.easy = 0; return true; } }
    const keen = this.brisk && this.level < GOOD;
    this.strikes = mean > (keen ? LATE : SLOWEST) ? this.strikes + 1 : 0;
    if (this.level < LEVELS.length - 1 && (this.strikes > 1 || mean > AWFUL)) {
      if (this.since < 20000) this.wait = Math.min(60000, this.wait * 4); // it had climbed too high
      this.since = Infinity; this.strikes = this.easy = 0;
      const fits = LEVELS.findIndex((l, i) => i > this.level && (keen && i < GOOD ? cost(l) < BRISK : cost(l) < ROOM));
      if (keen && mean < SLOWEST) this.before = { level: this.level, mean };
      this.level = fits < 0 ? LEVELS.length - 1 : fits;
      return true;
    }
    // At the rate of the screen nobody can tell how much time is left; then it just tries.
    const next = LEVELS[this.level - 1];
    this.easy = next && (mean < 18 || capped || cost(next) < (this.brisk ? BRISK : ROOM)) ? this.easy + w.t || 600 : 0;
    if (!next || this.easy < this.wait) return false;
    this.easy = this.since = 0;
    this.level--;
    return true;
  }
}

/** The same for the sky of a headset: how many thousand pixels are drawn in a frame. A picture of it is made in several
 *  frames, and turned with the head in each. While one hardly moves it may take longer, and is finer. */
export const EYES = [400, 520, 680, 850, 1050, 1300, 1700, 2200];
const MOST = 2048, FRAMES = [7, 4, 2];
/** [how many pixels long, in how many frames]; one or two more go to the first rays and the edges. `haste`: 0 at rest, 1, or 2 when what one sees changes fast; `flat`: height over width. */
export function shape(level, haste, flat = 0.9) {
  const all = EYES[level] * 1000, size = Math.min(MOST, Math.sqrt((all * FRAMES[haste]) / flat));
  return [Math.round(size / 32) * 32, Math.max(2, Math.min(FRAMES[haste], Math.ceil((size * size * flat) / all - 0.05)))];
}
/** Of a headset not only the sky costs time: the cockpit costs more. So all that can give way does so together, from the
 *  worst to the best: [level of the sky, how coarse the edge of the view is, 0 to 1, and how long each side of both pictures is]. */
export const STEPS = [[0, 1, 0.8], [1, 1, 0.9], [2, 1, 1], [3, 1, 1], [4, 0.67, 1], [5, 0.67, 1], [5, 0.34, 1], [6, 0.34, 1], [7, 0.34, 1]];
/** And in the town, where nothing is drawn in parts: [nothing, the edge, the size, how much of the grass and the leaves]. */
export const STREET = [[0, 1, 0.65, 0.35], [0, 1, 0.75, 0.5], [0, 1, 0.85, 0.7], [0, 1, 0.93, 0.85], [0, 1, 1, 1], [0, 0.67, 1, 1], [0, 0.34, 1, 1]];
export class Eyes {
  constructor(steps = STEPS, start = 5) { this.steps = steps; this.start = this.step = start; }
  haste = 2; calm = 0; n = 0; t = 0; late = 0; good = 0; wait = 3; // s
  before = null; rest = 0; pause = 30; fps = 0; full = false;
  get level() { return this.steps[this.step][0]; } get edge() { return this.steps[this.step][1]; } get size() { return this.steps[this.step][2]; } get green() { return this.steps[this.step][3] ?? 1; }
  get now() { return shape(this.full ? Math.max(this.level, 6) : this.level, this.haste); }
  /** `rate`: rad/s that things move across the view. Hurries at once, and calms down after a while. */
  move(rate, dt) { const h = rate > 0.10 ? 2 : rate > 0.012 ? 1 : 0; if (h >= this.haste) { this.haste = h; this.calm = 0; } else if ((this.calm += dt) > 0.6) { this.haste--; this.calm = 0; } }
  /** A frame took `ms`. It counts how many are late, not by how much: now and then something else holds one up, and a coarser
   *  picture would not help. Nor would it if frames stay late however coarse it gets. That is known within two seconds, and
   *  then it goes back to a fine one, and waits longer and longer before it tries again.
   *  `ahead`: one looks out in front. What goes well before the walls of the ship says little. */
  tick(ms, rate = 72, ahead = true) {
    if (ms > 250) { this.n = this.t = this.late = 0; return; }
    this.n++; this.t += ms; if (ms > 1450 / rate) this.late++;
    if (this.n < 72 && !(this.n > 14 && this.late / this.n > 0.6)) return;
    const late = this.late / this.n, mean = this.t / this.n, s = this.t / 1000; this.n = this.t = this.late = 0; this.fps = 1000 / mean;
    if ((this.rest -= s) > 0) return;
    if (late > 0.25) {
      this.before ??= mean;
      if (this.step === 0) { if (mean > 0.88 * this.before) { this.step = this.start; this.rest = this.pause = Math.min(600, this.pause * 2); } this.before = null; this.good = 0; return; }
      if (this.good < 12) this.wait = Math.min(90, this.wait * (this.climbed ? 3 : 1)); // it had climbed too high
      this.step = Math.max(0, this.step - (this.climbed || late < 0.6 ? 1 : 3)); this.climbed = false; this.good = 0;
    } else {
      this.before = null;
      if (late < 0.1 && ahead && (this.good += s) > this.wait && this.step < this.steps.length - 1) { this.step++; this.good = 0; this.climbed = true; }
    }
  }
}
