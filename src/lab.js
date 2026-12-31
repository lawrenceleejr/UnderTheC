// The railway out in the country on which the levels are played: sizes, and how the train moves.
import { BARN } from './barn.js';

/** m; `long`: train and platform, each at rest; `w`: γv in m/s, whatever light does; `h`: between the
 *  mirrors of a light clock; `clock`: where on the platform its clock stands; `crest`: from one crest of the lamp to the next. */
export const LAB = { x: -45, y: BARN.y + 0.08, z: 108, long: 10, w: 8, h: 1.9, clock: -3.6, crest: 2.2, top: 3.3 };
/** The train when light goes at c: speed over c, γ, speed, and its length for the platform. */
export function train(c) { const g = Math.sqrt(1 + (LAB.w / c) ** 2), b = LAB.w / c / g; return { b, g, v: b * c, long: LAB.long / g }; }
/** Speed over c of something with b, for one who moves with `me`; and its γ. */
export function relative(b, me) { const r = (b - me) / (1 - b * me); return { b: r, g: 1 / Math.sqrt(1 - r * r) }; }
/** Lightning strikes both ends at ct = 0 of the platform: as events [x, ct], and when their light meets the
 *  one who stands in the middle of the platform, and the one who rides in the middle of the train. */
export function strikes(c) {
  const { b, long } = train(c), h = long / 2;
  return { hit: [[-h, 0], [h, 0]], stands: [h, h], rides: [h / (1 - b), h / (1 + b)] }; // ct, for the light from behind and from ahead
}
/** Colour of the lamp for one on the line: the shift of what comes, and of what goes. */
export const doppler = (b) => [Math.sqrt((1 + b) / (1 - b)), Math.sqrt((1 - b) / (1 + b))];
