// The light that falls on a thing that moves, as it is for the thing itself: the sun stands elsewhere for it (aberration),
// has another color (Doppler shift) and another strength, and the sky is bluer and brighter ahead of it. What the
// thing gives back of that is then shifted once more, on the way to the eye, by finish() in piazza.js.
import { Matrix3, Vector3 } from 'three';
import * as S from './daylight.js';
import * as R from './relativity.js';
import { rel } from './glsl.js';
import { table, WIDTH, SPAN } from './spectrum.js';

const [GROUND, SKY] = [[0.34, 0.27, 0.17], [0.40, 0.47, 0.62]]; // light from below and from above: ambient() in piazza.js
const [GROUND_, SKY_, KEY_] = [[0.50, 0.08], [0.32, 0.70], [6.2, 1.1]]; // the infrared and the ultraviolet beside them: guesses, that go on where the colors end
/** shift() of glsl.js: the color c, with so much infrared and ultraviolet beside it, shifted by D. `color` and `beam`: how much of the
 *  change of the colors and of the brightness is shown, as in the options. */
export function shifted(c, [ir, uv], D, color = 1, beam = 1) {
  const { data } = table(), f = Math.min(1, Math.max(0, Math.log2(Math.max(D, 1e-4)) / (2 * SPAN) + 0.5)) * (WIDTH - 1), i = Math.min(WIDTH - 2, Math.floor(f)), t = f - i;
  const at = (row, k) => data[(row * WIDTH + i) * 4 + k] * (1 - t) + data[(row * WIDTH + i + 1) * 4 + k] * t, more = D > 2 ** SPAN ? D / 2 ** SPAN : 1;
  const D3 = D ** 3, dim = (1 - beam) / D3 + beam;
  return [0, 1, 2].map((k) => dim * ((1 - color) * c[k] * D3 + color * Math.max(0, more * (c[0] * at(0, k) + c[1] * at(1, k) + c[2] * at(2, k) + ir * at(3, k) + uv * at(4, k)))));
}

/** For a thing that moves with b = v/c: where the sun stands for it, what it gives a white surface that faces it, and what comes
 *  from all around, for a surface that faces n: even · n² + odd · n, which is exact if the thing stands still. */
export function lightOn(b, color = 1, beam = 1) {
  const D = R.doppler(S.SUN, b), to = R.unit(R.seen(S.SUN, b));
  const key = shifted(S.KEY, KEY_, D, color, beam).map((v) => v * (1 - beam + beam / (D * D))); // the sun's disk is smaller by D²
  const sum = Array.from({ length: 6 }, () => [0, 0, 0]), N = 12, M = 16;
  for (let j = 0; j < N; j++) for (let i = 0; i < M; i++) { // directions in its own frame, all with the same share of the sky
    const y = 1 - (2 * j + 1) / N, a = ((i + 0.5) / M) * 2 * Math.PI, r = Math.sqrt(1 - y * y), d = [r * Math.cos(a), y, r * Math.sin(a)], from = R.unit(R.unseen(d, b));
    const l = shifted(...(from[1] > 0 ? [SKY, SKY_] : [GROUND, GROUND_]), R.doppler(from, b), color, beam);
    d.forEach((x, k) => { const s = sum[2 * k + (x < 0 ? 1 : 0)], w = (4 * Math.abs(x)) / (N * M); for (let q = 0; q < 3; q++) s[q] += l[q] * w; });
  }
  const half = (s) => [0, 1, 2].map((k) => sum[2 * k].map((v, q) => (v + s * sum[2 * k + 1][q]) / 2));
  return { to, key, even: half(1), odd: half(-1) };
}

/** For a material: put LIT_BY before a fragment shader that takes SUN, KEY and ambient() as in the town. Normals are then those
 *  of the thing itself, and met() turns a direction of the world into one of its own. */
export const lit = () => ({ uOwnSun: { value: new Vector3(...S.SUN) }, uOwnKey: { value: new Vector3(...S.KEY) }, uEven: { value: new Matrix3() }, uOdd: { value: new Matrix3() }, uOwnB: { value: new Vector3() } });
const _b = new Vector3(), shown = new WeakMap();
/** For a thing that moves with b. Rulers know nothing of light: with them it is lit as if it stood still. */
export function relight(u, b) { // only when it has changed: it takes about a ms
  _b.copy(b).multiplyScalar(rel.uSee.value); const [color, beam] = [rel.uColor.value, rel.uBeam.value], was = shown.get(u);
  if (was && u.uOwnB.value.distanceToSquared(_b) < 1e-7 && Math.abs(was[0] - color) + Math.abs(was[1] - beam) < 1e-3) return;
  shown.set(u, [color, beam]); u.uOwnB.value.copy(_b); const l = lightOn(_b.toArray(), color, beam);
  u.uOwnSun.value.set(...l.to); u.uOwnKey.value.set(...l.key); u.uEven.value.fromArray(l.even.flat()); u.uOdd.value.fromArray(l.odd.flat());
}
export const OWN = /* glsl */ `
uniform vec3 uOwnSun, uOwnKey, uOwnB; uniform mat3 uEven, uOdd;
vec3 ownAmbient(vec3 n) { return uEven * (n * n) + uOdd * n; }
/** A direction of the world, as one who moves with the thing has it. */
vec3 met(vec3 d) { float g = 1.0 / sqrt(1.0 - dot(uOwnB, uOwnB)); return normalize(d + uOwnB * (g * g / (g + 1.0) * dot(d, uOwnB) + g)); }
`;
export const LIT_BY = `${OWN}
#define SUN uOwnSun
#define KEY uOwnKey
#define ambient ownAmbient
`;
