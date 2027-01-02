// The light of the piazza, as numbers that the bake (scripts/bake.mjs) and the shaders share:
// the last hours of an afternoon, after rain.
const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
export const SUN = unit([-0.78, 0.60, 0.44]); // toward the sun, 34° up: the shadows of the columns reach halfway across the avenue
export const KEY = [5.4, 3.75, 2.05]; // what a white surface that faces the sun gives back
export const SIGMA = [0.0034, 0.0042, 0.0058]; // haze, per meter
export const ZENITH = [0.050, 0.205, 0.66];
export const HORIZON = [0.60, 0.68, 0.78];
export const EARTH = [0.20, 0.155, 0.095]; // what comes up from fields that are not there
export const LAMP = [3.4, 1.55, 0.50]; // a lamp in the arcade, at one meter
export const HALF = 128; // m, what ±1 stands for in the packed positions
export const GI_MAX = 2.4; // what 1 stands for in the packed light, before the square root

const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Light from the clear sky in direction d. The same as `heaven()` in glsl.js, without its clouds. */
export function heaven(d) {
  const s = Math.max(d[0] * SUN[0] + d[1] * SUN[1] + d[2] * SUN[2], 0);
  const up = Math.max(d[1], 0) ** 0.55, low = Math.exp(-7 * Math.max(d[1], 0));
  const g = 0.34 * s ** 4 * low + 0.22 * s ** 14 + 0.10 * low;
  const w = step(0.02, -0.10, d[1]);
  return [0, 1, 2].map((i) => { const c = HORIZON[i] + (ZENITH[i] - HORIZON[i]) * up + g * [1.9, 1.05, 0.42][i]; return c + (EARTH[i] - c) * w; });
}
