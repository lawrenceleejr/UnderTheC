// What one flies among: five things, each lighter than the last, with their real masses, sizes and spins
// (J in kg m²/s, day in s of a turn, both counted from the way the Earth turns: Bennu turns the other way).
// A thing of mass M and radius R bends light by 2u where u = 2GM/Rc² = (escape speed / c)².
// So as c falls the heavy things go first, and in the end so do you.
import { G, C0 } from './relativity.js';

export const YOU = { M: 68.04, R: (3 * 68.04 / (4 * Math.PI * 1000)) ** (1 / 3) }; // 150 lb, as a ball of water
export const BUCHDAHL = 8 / 9; // nothing at rest can be more compact than this: it falls in

export const FROM = 4.13; // rs: how far your ship is from a hole when one begins to watch it fall in

export const KIND = { saturn: 0, earth: 1, moon: 2, bennu: 3, ball: 4, you: 5 };
const SATURN = { name: 'Saturn', kind: KIND.saturn, M: 5.683e26, R: 5.8232e7, J: 7.44e37, day: 38362 };
const EARTH = { name: 'Earth', kind: KIND.earth, M: 5.972e24, R: 6.371e6, J: 5.86e33, day: 86164, size: 0.9 };
const MOON = { name: 'the Moon', kind: KIND.moon, M: 7.342e22, R: 1.7374e6, J: 2.32e29, day: 2360592, size: 0.75 };
const BENNU = { name: 'Bennu', kind: KIND.bennu, M: 7.329e10, R: 245, J: -7.15e11, day: -15469, size: 0.58 };
const BALL = { name: 'the bowling ball', kind: KIND.ball, M: 7.26, R: 0.1085, size: 0.1085 / YOU.R };

export const kg = (M) => { const e = Math.round(Math.log10(M)); return `~${e < 3 ? 10 ** e : `10${String(e).replace(/\d/g, (k) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[k])}`} kg`; }; // the nearest power of ten
/** v/c of the equator of b, for those who stand still there and count with their own slow clocks (`dense`: rs/R). Kept below 3/4. */
export const equator = (b, c) => Math.max(-0.75, Math.min(0.75, (2 * Math.PI * b.R) / (b.day * c * Math.sqrt(Math.max(1 - b.dense, 1e-4)))));
export const SOFT = 0.5; // how far an invisible mass is spread out, squared
export const escape = ({ M, R }) => Math.sqrt((2 * G * M) / R);

/* One map holds them all, each magnified by its own factor. Its radius on the map is `size`, or 1 for Saturn
   and for you: what is smaller is drawn smaller, and the bowling ball and you are to scale. When the
   horizon would be larger than the thing, it is the horizon that has this size. The metric only knows GM/Rc², so each looks
   and bends light exactly as it would. What the map leaves out is how far they are apart.
   `at`: place on the map. `u`: how compact the thing is with each of its orbs, which gives the speed
   of light that the orb unlocks. `orbit`: of its orbs, distance and rise. */
export const STOPS = [
  { id: 'saturn', title: 'Saturn', body: SATURN, at: [0, 0, 0], from: [-3.2, 1.55, 7.6], u: [0.03, 0.12, 0.30, 0.60, 0.93], orbit: [4.4, 0.55], note: `Saturn, ${kg(SATURN.M)}.` },
  { id: 'earth', title: 'Earth', body: EARTH, at: [24, 3, -13], from: [2.6, 0.9, 5.4], u: [0.14, 0.25, 0.45, 0.70, 0.93], orbit: [3.7, 0.9], note: `The Earth, ${kg(EARTH.M)}. That is a hundredth of Saturn, so light must be slower still.` },
  { id: 'moon', title: 'The Moon', body: MOON, at: [36, -2, 5], from: [-1.8, 0.7, 5.4], u: [0.10, 0.22, 0.45, 0.70, 0.93], orbit: [3.6, 0.8], note: `The Moon, ${kg(MOON.M)}.` },
  { id: 'bennu', title: 'Asteroid Bennu', body: BENNU, at: [58, 4, -12], from: [-1.5, 0.8, 5.2], u: [0.01, 0.08, 0.30, 0.60, 0.93], orbit: [3.5, 0.9], note: `Bennu, ${kg(BENNU.M)}. It turns once in 4.3 hours, and drags space around with it.` },
  { id: 'you', title: 'A bowling ball', body: BALL, heavy: YOU, at: [78, 1, 22], from: [-1.1, 0.45, 4.4], u: [0.03, 0.15, 0.40, 0.70, 0.93], orbit: [2.7, 0.6], note: `A bowling ball, ${kg(BALL.M)}. You are about ten times heavier.` },
];
export const EACH = 5; // orbs to a thing
export const SUNWARD = [0.70, 0.34, 0.50];

/** m/s: the speed of light that 0, 1, 2 … orbs unlock. */
export const SPACE_LIGHT = [C0, ...STOPS.flatMap((s) => s.u.map((u) => escape(s.heavy ?? s.body) / Math.sqrt(u)))];

/** Orbs lie on a rising and falling path around their thing. Relative to it. */
export function orbAt(stop, k) {
  const [R, h] = stop.orbit;
  const a = Math.atan2(stop.from[0], stop.from[2]) + 0.45 + k * 1.2, r = R + 0.5 * Math.sin(k * 2.1);
  return [r * Math.sin(a), h * Math.sin(k * 1.7 + 0.8) + 0.35, r * Math.cos(a)];
}

/* ---------- on foot ---------- */
export const WALK = { orbs: 24, first: 110, last: 3.6 }; // m/s, after the first orb and after the last
export const footSpeed = (k) => (k <= 0 ? C0 : WALK.first * (WALK.last / WALK.first) ** ((k - 1) / (WALK.orbs - 1)));
export const WALK_LIGHT = Array.from({ length: WALK.orbs + 1 }, (_, k) => footSpeed(k));

/** The slider: at s, between the orbs, light has this speed. */
export const lightAt = (list, s) => { const i = Math.min(list.length - 2, Math.max(0, Math.floor(s))), t = Math.min(1, Math.max(0, s - i)); return list[i] ** (1 - t) * list[i + 1] ** t; };
