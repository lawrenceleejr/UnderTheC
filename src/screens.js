// What the two outer screens in the ship show: the same as the watch and the metric of hud.js, but in letters that one can
// read from the seat. These screens are 46 cm wide and about 1 m away, so a line must be 2 cm tall or more.
import { metric, reading } from './hud.js';

const [INK, DIM, FAINT, GOLD, TEAL] = ['#f5eee6', '#b3aaa0', 'rgba(245,238,230,0.42)', '#ffc46b', '#6fd6cf'], TAU = 2 * Math.PI;
const SANS = 'Inter, sans-serif', MONO = "'IBM Plex Mono', monospace";
const text = (g, t, x, y, font, color = INK, align = 'left', most) => { g.font = font; g.fillStyle = color; g.textAlign = align; g.fillText(t, x, y, most); };
const line = (g, color, width, ...p) => { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };

/** My clock and my ruler, white, and gold those of the flat lab frame. 1380 × 522. */
export function times(g, s) {
  const at = [212, 261], r = 168, whole = 3600, apart = (s.far - s.own) / whole, spot = (turn, l) => [at[0] + l * Math.sin(turn * TAU), at[1] - l * Math.cos(turn * TAU)];
  g.lineCap = 'round';
  if (Math.abs(apart) > 0.004) { // how far one has fallen behind the other
    g.fillStyle = 'rgba(255,196,107,0.26)'; g.beginPath(); g.moveTo(...at);
    if (Math.abs(apart) >= 1) g.arc(...at, r - 34, 0, TAU); else g.arc(...at, r - 34, ((s.own / whole) % 1) * TAU - TAU / 4, ((s.far / whole) % 1) * TAU - TAU / 4, apart < 0);
    g.fill();
  }
  g.strokeStyle = DIM; g.lineWidth = 4; g.beginPath(); g.arc(...at, r, 0, TAU); g.stroke();
  for (let i = 0; i < 12; i++) line(g, i % 3 ? DIM : INK, i % 3 ? 4 : 8, spot(i / 12, r - 26), spot(i / 12, r - 12));
  const hand = (t, round, l, color, wide) => line(g, color, wide, spot(t / round, -18), spot(t / round, l));
  hand(s.own, 43200, 84, INK, 11); if (s.far < Infinity) hand(s.far, whole, r - 36, GOLD, 5); hand(s.own, whole, r - 36, INK, 8);
  g.fillStyle = INK; g.beginPath(); g.arc(...at, 10, 0, TAU); g.fill();

  const [x, end] = [456, 1322];
  text(g, 'you', x, 104, `400 50px ${SANS}`); text(g, reading(s.own, 'fly'), end, 108, `400 78px ${MONO}`, INK, 'right', 640);
  text(g, 'in flat lab frame', x, 206, `400 50px ${SANS}`, GOLD); text(g, reading(s.far, 'fly'), end, 210, `400 78px ${MONO}`, GOLD, 'right', 440);
  g.lineCap = 'butt';
  const y = 372, W = end - x, meter = W / 5, theirs = (meter * s.psi ** 2) / s.gamma; // mine on top; theirs as I find it along my way
  line(g, INK, 4, [x, y], [end, y]);
  for (let i = 0; i <= 50; i++) line(g, i % 10 ? DIM : INK, i % 10 ? 2.4 : 5, [x + (i * meter) / 10, y], [x + (i * meter) / 10, y - (i % 10 ? 13 : 30)]);
  for (let i = 1; i <= 5; i++) text(g, i === 5 ? '5 m' : i, x + i * meter + (i === 5 ? 6 : 0), y - 42, `400 42px ${MONO}`, INK, i === 5 ? 'right' : 'center');
  const each = theirs > 60 ? 1 : theirs > 24 ? 5 : 10;
  for (let i = 0; i * theirs <= W + 0.5 && i < 400; i++) {
    line(g, GOLD, 5, [x + i * theirs, y + 6], [x + i * theirs, y + (i % each ? 20 : 36)]);
    if (i && i % each === 0 && i * theirs < W - 16) text(g, i, x + i * theirs, y + 84, `400 42px ${MONO}`, GOLD, 'center');
  }
}
/** The metric where the ship is. 1380 × 522. */
export function numbers(g, s) {
  const right = (j) => 512 + j * 272, row = (i) => 152 + i * 100, f = `italic 400 48px ${SANS}`;
  ['ct', 'x', 'y', 'z'].forEach((n, i) => { text(g, n, right(i) - 62, 66, f, DIM, 'center'); text(g, n, 214, row(i), f, DIM, 'center'); });
  text(g, 'g', 30, 316, `400 84px ${MONO}`, TEAL); text(g, 'μν', 82, 338, `400 42px ${SANS}`, TEAL); text(g, '=', 130, 318, `400 62px ${MONO}`, TEAL);
  metric(s, s.plus).forEach((r, i) => r.forEach((v, j) => { const lit = s.lit?.includes(`${i}${j}`); text(g, v, right(j), row(i) + 4, `${lit ? 600 : 400} 62px ${MONO}`, s.lit?.length ? (lit ? GOLD : FAINT) : v === '0' ? FAINT : TEAL, 'right', 250); }));
  for (const [x, k] of [[252, 1], [1350, -1]]) line(g, TEAL, 4, [x + 18 * k, 92], [x, 92], [x, 480], [x + 18 * k, 480]);
}
