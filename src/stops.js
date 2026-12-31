// Where one flies: five places, each lighter than the last, with their real masses and sizes.
// A thing of mass M and radius R bends light by 2u where u = 2GM/Rc² = (escape speed / c)².
// So as c falls the heavy things go first, and in the end so do you.
import { G, C0 } from './relativity.js';

export const YOU = { M: 68.04, R: (3 * 68.04 / (4 * Math.PI * 1000)) ** (1 / 3) }; // 150 lb, as a ball of water
export const BUCHDAHL = 8 / 9; // nothing at rest can be more compact than this: it falls in

export const KIND = { saturn: 0, earth: 1, moon: 2, bennu: 3, ball: 4, you: 5 };
const SATURN = { name: 'Saturn', kind: KIND.saturn, M: 5.683e26, R: 5.8232e7 };
const EARTH = { name: 'Earth', kind: KIND.earth, M: 5.972e24, R: 6.371e6 };
const MOON = { name: 'the Moon', kind: KIND.moon, M: 7.342e22, R: 1.7374e6 };
const BENNU = { name: 'Bennu', kind: KIND.bennu, M: 7.329e10, R: 245 };
const BALL = { name: 'the bowling ball', kind: KIND.ball, M: 7.26, R: 0.1085 };

export const escape = ({ M, R }) => Math.sqrt((2 * G * M) / R);

// `u`: how compact the main thing is after each orb. `L`: the unit of length, m.
export const STOPS = [
  {
    id: 'saturn', title: 'Saturn', L: SATURN.R, main: SATURN, bodies: [{ ...SATURN, x: [0, 0, 0] }], u: [0.006, 0.03, 0.08, 0.17, 0.30, 0.47, 0.68, 0.93],
    from: [-3.2, 1.55, 7.6], sun: [0.80, 0.30, 0.42], orbit: [4.4, 0.55],
    note: 'Your ship circles a planet with real mass. While light is fast, spacetime around it is flat to one part in a hundred million. Each second you play is 26 minutes on board.',
  },
  {
    id: 'earth', title: 'Earth', L: EARTH.R, main: EARTH, bodies: [{ ...EARTH, x: [0, 0, 0] }], u: [0.14, 0.22, 0.33, 0.47, 0.64, 0.80, 0.93],
    from: [2.6, 0.9, 6.2], sun: [-0.75, 0.25, 0.55], orbit: [3.7, 0.9],
    note: 'Earth is a hundredth of Saturn’s mass. Light has to be three times slower still before it matters.',
  },
  {
    id: 'moon', title: 'The Moon', L: MOON.R, main: MOON, bodies: [{ ...MOON, x: [0, 0, 0] }, { ...EARTH, x: [-118, 34, -184] }], u: [0.07, 0.13, 0.22, 0.35, 0.52, 0.74, 0.93],
    from: [1.8, 0.7, 6.4], sun: [0.55, 0.42, 0.55], orbit: [3.6, 0.8],
    note: 'Look past the Moon: that is Earth, at its real distance of 221 Moon radii. It is a black hole now, and it grows.',
  },
  {
    id: 'bennu', title: 'Asteroid Bennu', L: BENNU.R, main: BENNU, bodies: [{ ...BENNU, x: [0, 0, 0] }], u: [0.01, 0.05, 0.13, 0.26, 0.45, 0.70, 0.93],
    from: [-1.5, 0.8, 6.0], sun: [0.72, 0.38, 0.42], orbit: [3.5, 0.9],
    note: 'A pile of rubble half a kilometre wide. You could jump off it. Light will have to crawl to feel it.',
  },
  {
    id: 'you', title: 'You', L: YOU.R, main: YOU, bodies: [{ ...BALL, x: [0, 0, 0] }], u: [0.01, 0.04, 0.10, 0.19, 0.32, 0.48, 0.64, 0.80, 0.93],
    from: [0.7, 0.35, 5.2], sun: [0.62, 0.45, 0.50], orbit: [3.0, 0.7], eva: true,
    note: 'You have left the ship. There is a bowling ball, and there is you: 150 lb. You are the heavier one.',
  },
];
export const speedAt = (stop, k) => (k > 0 ? escape(stop.main) / Math.sqrt(stop.u[Math.min(k, stop.u.length) - 1]) : null);
/** c on arrival: as it was left at the stop before. */
export const arrival = (i) => (i === 0 ? C0 : speedAt(STOPS[i - 1], STOPS[i - 1].u.length));
/** One second for you is this many seconds there: light crosses L in one of yours at the last orb. */
export const lapse = (stop) => stop.L / speedAt(stop, stop.u.length);

/** Orbs lie on a rising and falling path around the main thing. */
export function orbAt(stop, k) {
  const [R, h] = stop.orbit;
  const a0 = Math.atan2(stop.from[0], stop.from[2]);
  const a = a0 + 0.45 + k * 0.95;
  const r = R + 0.5 * Math.sin(k * 2.1);
  return [r * Math.sin(a), h * Math.sin(k * 1.7 + 0.8) + 0.35, r * Math.cos(a)];
}

/* ---------- on foot ---------- */
export const WALK = { orbs: 24, first: 110, last: 3.6 }; // m/s, after the first orb and after the last
export const footSpeed = (k) => (k <= 0 ? C0 : WALK.first * (WALK.last / WALK.first) ** ((k - 1) / (WALK.orbs - 1)));
