// Colour under a Doppler shift. A pixel has three numbers, a spectrum has many, so each colour
// is read as sunlight (a black body at 5800 K) that a surface has filtered: one smooth band
// each for red, green and blue, one for the infrared beyond, one for the ultraviolet. A shift
// by D moves the whole spectrum, I'(λ) = D⁵ I(Dλ), which is Lorentz invariance of I_ν/ν³. What
// falls on the eye's three curves then is the new colour.
//
// All of that is linear, so it is worked out once for every D and kept in a small texture.
// With all bands full, white is a black body, and a shifted black body is one at D·T, exactly.

export const SUN = 5800; // K
export const ROWS = 7; // red, green, blue, infrared, ultraviolet; single lines; black bodies
export const WIDTH = 512;
export const SPAN = 4; // the table reaches from D = 2⁻⁴ to 2⁴
export const LINE = [360, 760]; // nm
export const TEMP = [8, 18]; // log2 of the temperature in K

/** Planck's law in W per wavelength, up to a constant. λ in nm. */
export const planck = (l, T) => 1e15 / (l ** 5 * Math.expm1(1.4387769e7 / (l * T)));

const lobe = (x, m, a, b) => { const t = (x - m) / (x < m ? a : b); return Math.exp(-0.5 * t * t); };
/** CIE 1931 colour matching (Wyman, Sloan and Shirley's fit, 2013). */
export const cie = (l) => [
  1.056 * lobe(l, 599.8, 37.9, 31.0) + 0.362 * lobe(l, 442.0, 16.0, 26.7) - 0.065 * lobe(l, 501.1, 20.4, 26.2),
  0.821 * lobe(l, 568.8, 46.9, 40.5) + 0.286 * lobe(l, 530.9, 16.3, 31.1),
  1.217 * lobe(l, 437.0, 11.8, 36.0) + 0.681 * lobe(l, 459.0, 26.0, 13.8),
];
const toRGB = ([x, y, z]) => [
  3.2406 * x - 1.5372 * y - 0.4986 * z,
  -0.9689 * x + 1.8758 * y + 0.0415 * z,
  0.0557 * x - 0.2040 * y + 1.0570 * z,
];

const up = (l, at, w) => { const t = Math.min(1, Math.max(0, (l - at) / w + 0.5)); return t * t * (3 - 2 * t); };
const EDGES = [395, 492, 582, 715];
/** Share of the light at λ that belongs to each band; they add up to one. */
export function bands(l) {
  const [a, b, c, d] = [up(l, EDGES[0], 20), up(l, EDGES[1], 34), up(l, EDGES[2], 34), up(l, EDGES[3], 40)];
  return [c * (1 - d), b * (1 - c), a * (1 - b), d, 1 - a];
}

function invert(m) { // 3×3, by rows
  const [a, b, c, d, e, f, g, h, i] = m.flat();
  const k = 1 / (a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g));
  return [[e * i - f * h, c * h - b * i, b * f - c * e], [f * g - d * i, a * i - c * g, c * d - a * f], [d * h - e * g, b * g - a * h, a * e - b * d]].map((r) => r.map((v) => v * k));
}

const STEP = 4;
/** Integrate a spectrum over the eye's curves, to linear sRGB. */
function look(spectrum) {
  const s = [0, 0, 0];
  for (let l = 362; l < 800; l += STEP) {
    const e = spectrum(l);
    if (e) { const m = cie(l); for (let i = 0; i < 3; i++) s[i] += m[i] * e * STEP; }
  }
  return toRGB(s);
}

let cache;
export function table() {
  if (cache) return cache;
  // White balance: sunlight is white, as for an eye that is used to it.
  const sun = look((l) => planck(l, SUN));
  const balance = (c) => c.map((v, i) => v / sun[i]);
  const shifted = (D) => {
    const out = [0, 1, 2, 3, 4].map(() => [0, 0, 0]);
    for (let l = 362; l < 800; l += STEP) {
      const at = l * D;
      const e = D ** 5 * planck(at, SUN) * STEP;
      const m = cie(l);
      bands(at).forEach((w, j) => { if (w) for (let i = 0; i < 3; i++) out[j][i] += m[i] * e * w; });
    }
    return out.map((c) => balance(toRGB(c)));
  };
  // At rest every colour has to come out as it went in.
  const rest = shifted(1);
  const W = invert([0, 1, 2].map((i) => [0, 1, 2].map((j) => rest[j][i])));
  const row = (D) => {
    const m = shifted(D);
    const rgb = [0, 1, 2].map((j) => [0, 1, 2].map((i) => m[0][i] * W[0][j] + m[1][i] * W[1][j] + m[2][i] * W[2][j]));
    return [...rgb, m[3], m[4]];
  };
  const data = new Float32Array(WIDTH * ROWS * 4);
  const put = (x, y, c) => data.set([...c, 1], (y * WIDTH + x) * 4);
  for (let x = 0; x < WIDTH; x++) {
    const f = x / (WIDTH - 1);
    row(2 ** ((2 * f - 1) * SPAN)).forEach((c, y) => put(x, y, c));
    // One wavelength alone, all of the same power.
    const l = LINE[0] + f * (LINE[1] - LINE[0]);
    put(x, 5, balance(toRGB(cie(l))).map((v) => v * sun[1]));
    // A black body: its colour, and how bright it is beside the sun.
    const T = 2 ** (TEMP[0] + f * (TEMP[1] - TEMP[0]));
    put(x, 6, balance(look((w) => planck(w, T))));
  }
  cache = { data, row, sun };
  return cache;
}
