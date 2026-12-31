// The light under the sea, as numbers that the bake (scripts/bake.mjs) and the shaders share.
const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
export const SUN = unit([-0.60, 0.80, -0.34]); // towards the sun, bent already at the surface
export const KEY = [3.55, 3.30, 2.80]; // what a white surface that faces the sun gives back
export const SIGMA = [0.062, 0.030, 0.026]; // per metre: water takes red first
export const DEEP = [0.004, 0.030, 0.046];
export const LEVEL = [0.012, 0.118, 0.158];
export const ABOVE = [0.150, 0.560, 0.640];
export const SURFACE = 24; // m, height of the water above the sand
export const HALF = 128; // m, what ±1 stands for in the packed positions
export const GI_MAX = 2.0; // what 1 stands for in the packed light, before the square root

const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Light that the open water sends from direction d. The same as `water()` in glsl.js. */
export function water(d) {
  const [a, b] = [step(-0.7, 0.2, d[1]), step(0.1, 0.95, d[1])];
  const s = Math.max(d[0] * SUN[0] + d[1] * SUN[1] + d[2] * SUN[2], 0);
  const g = 0.16 * s ** 5 + 0.10 * s ** 24;
  return [0, 1, 2].map((i) => { const c = DEEP[i] + (LEVEL[i] - DEEP[i]) * a; return c + (ABOVE[i] - c) * b + g * [0.55, 0.95, 0.9][i]; });
}
