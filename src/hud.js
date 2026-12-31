// The instruments. After Tufte: no frames, no grids, no dials; every mark is a number, and it is
// named where it stands. One drawing serves the page and the wrist of someone in a headset.
import { C0 } from './relativity.js';

const [INK, DIM, FAINT, GOLD, TEAL] = ['#f5eee6', '#b3aaa0', 'rgba(245,238,230,0.34)', '#ffc46b', '#6fd6cf'];
const SANS = 'Inter, sans-serif', MONO = "'IBM Plex Mono', monospace";

const digits = (x, n = 3) => { const e = Math.floor(Math.log10(Math.abs(x) || 1)); return x.toFixed(Math.max(0, n - 1 - e)); };
/** A speed, as one would say it. */
export function speed(v) {
  if (v > 0.999 * C0) return '299 792 km/s';
  if (v >= 1e6) return `${Math.round(v / 1000).toLocaleString('en-US').replace(/,/g, ' ')} km/s`;
  if (v >= 1000) return `${digits(v / 1000)} km/s`;
  if (v >= 1) return `${digits(v)} m/s`;
  if (v >= 0.01) return `${digits(v * 100)} cm/s`;
  if (v >= 1e-5) return `${digits(v * 1000)} mm/s`;
  return `${digits(v * 1e6)} µm/s`;
}
export function time(s) {
  if (s < 3600) return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
  if (s < 86400 * 2) return `${Math.floor(s / 3600)} h ${String(Math.floor(s / 60) % 60).padStart(2, '0')}`;
  return `${digits(s / 86400)} days`;
}
export function length(m) {
  if (m >= 1e4) return `${Math.round(m / 1000).toLocaleString('en-US').replace(/,/g, ' ')} km`;
  if (m >= 1) return `${digits(m)} m`;
  return `${digits(m * 100)} cm`;
}

const MARKS = { walk: [[1.4, 'walk'], [30, 'car'], [343, 'sound'], [7800, 'orbit']], fly: [[1.4, 'walk'], [343, 'sound'], [7800, 'orbit']], you: [[1e-3, 'snail'], [1.4, 'walk'], [343, 'sound'], [7800, 'orbit']] };

const sup = (e) => String(e).replace(/[-0-9]/g, (k) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[k] ?? '⁻');
/** Three figures, and no exponent as long as that is short. */
const figure = (x) => { const e = Math.floor(Math.log10(x)); return e >= 5 || e < -3 ? `${(x / 10 ** e).toFixed(2)}·10${sup(e)}` : digits(x); };
/** The metric g of ds² = g dx dx, for t in seconds and x, y, z in metres: 4 × 4 numbers, as they are written. */
export function metric(s) {
  const time = `−${figure(s.alpha ** 2 * s.c ** 2)}`, space = s.psi ** 4 < 1.0005 ? '1' : digits(s.psi ** 4, 4);
  return [0, 1, 2, 3].map((i) => [0, 1, 2, 3].map((j) => (i !== j ? '0' : i ? space : time)));
}

/** In px of the page. */
export const SIZE = [340, 268];
export function instruments(g, s) {
  const [W] = SIZE;
  g.clearRect(0, 0, ...SIZE);
  g.shadowColor = 'rgba(8,6,4,0.85)'; g.shadowBlur = 4 * (g.getTransform().a || 1);
  const text = (t, x, y, font, colour = INK, align = 'left') => { g.font = font; g.fillStyle = colour; g.textAlign = align; g.fillText(t, x, y); };
  const line = (colour, width, ...p) => { g.strokeStyle = colour; g.lineWidth = width; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  const right = 204; // where the drawing on the right begins

  // Light and me, on one scale: each step to the right is a factor of ten.
  const slow = s.v / s.c, mine = slow < 1e-4 && s.v < 0.05 ? 'at rest' : `${speed(s.v)}  ${slow.toFixed(slow > 0.995 ? 4 : 2)} c`;
  text('light', 0, 13, `400 13px ${SANS}`, GOLD); text(speed(s.c), 36, 13, `400 15px ${MONO}`, GOLD);
  text('you', 0, 33, `400 13px ${SANS}`); text(mine, 36, 33, `400 15px ${MONO}`);
  const lo = s.kind === 'you' ? -4.3 : s.kind === 'walk' ? -0.7 : -1.2, hi = 8.48, end = W - 26, X = (v) => ((Math.log10(Math.max(v, 1e-9)) - lo) / (hi - lo)) * end;
  const y = 58;
  line(FAINT, 1, [X(MARKS[s.kind][0][0]), y], [X(C0), y]);
  for (const [v, name] of [...MARKS[s.kind], [C0, 'real light']]) { line(FAINT, 1, [X(v), y], [X(v), y + 4]); text(name, X(v), y + 16, `400 11px ${SANS}`, DIM, 'center'); }
  line(GOLD, 2, [X(s.c), y - 10], [X(s.c), y + 1]);
  if (mine !== 'at rest' && s.v > 10 ** lo) { g.fillStyle = INK; g.beginPath(); g.arc(X(s.v), y, 3, 0, 7); g.fill(); }

  // Clocks.
  text('your clock', 0, 101, `400 12px ${SANS}`, DIM); text(time(s.own), 166, 101, `400 13px ${MONO}`, INK, 'right');
  text(s.kind === 'walk' ? 'the town’s' : 'far away', 0, 119, `400 12px ${SANS}`, DIM); text(time(s.far), 166, 119, `400 13px ${MONO}`, INK, 'right');
  const rate = s.gamma / s.alpha;
  text(s.kind === 'walk' ? '1 s of yours, there' : '1 s of yours, far off', 0, 137, `400 12px ${SANS}`, DIM);
  text(`${rate > 99 ? Math.round(rate) : rate.toFixed(rate < 1.0095 ? 4 : 2)} s`, 184, 137, `400 13px ${MONO}`, INK, 'right');
  if (s.lapse > 2) text(`all sped up ${Math.round(s.lapse)} ×`, 0, 155, `400 11px ${SANS}`, DIM);

  // The metric where I am, as a matrix. What is not zero stands out.
  const rows = metric(s), columns = [128, 188, 248, 308], top = 194;
  text('metric', 0, top + 10, `400 12px ${SANS}`, DIM); text('g', 0, top + 32, `400 20px ${MONO}`, TEAL); text('μν', 13, top + 37, `400 12px ${SANS}`, TEAL);
  ['t', 'x', 'y', 'z'].forEach((n, i) => { text(n, columns[i], top - 14, `400 11px ${SANS}`, DIM, 'right'); });
  rows.forEach((r, i) => r.forEach((v, j) => text(v, columns[j], top + 4 + i * 18, `400 13px ${MONO}`, v === '0' ? FAINT : TEAL, 'right')));
  for (const [x, k] of [[42, 1], [318, -1]]) line(TEAL, 1.2, [x + 5 * k, top - 10], [x, top - 10], [x, top + 64], [x + 5 * k, top + 64]);
  text(s.kind === 'walk' ? 'here, for t in s and x, y, z in m of the town' : 'here, for t in s and x, y, z in m of someone far away', 340, SIZE[1] - 1, `400 10px ${SANS}`, DIM, 'right');

  g.save(); g.translate(right, 86);
  (s.kind === 'walk' ? cone : well)(g, s, W - right, 72, text, line);
  g.restore();
}

/** Spacetime around me: metres to the side, seconds upwards. */
function cone(g, s, w, h, text, line) {
  const at = [w / 2, h * 0.66], kx = w / 24, kt = h / 5.2; // px a metre, px a second
  const X = (x, t) => [at[0] + x * kx, at[1] - t * kt];
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
  const up = at[1] / kt, down = (h - at[1]) / kt;
  // What I see, and what I can still reach.
  const fill = (t, a) => { g.fillStyle = `rgba(255,196,107,${a})`; g.beginPath(); g.moveTo(...at); g.lineTo(...X(-s.c * Math.abs(t), t)); g.lineTo(...X(s.c * Math.abs(t), t)); g.fill(); };
  g.shadowBlur = 0; fill(-down, 0.17); fill(up, 0.07);
  for (const k of [-1, 1]) { line(GOLD, 1.3, at, X(k * s.c * down, -down)); line('rgba(255,196,107,0.45)', 1, at, X(k * s.c * up, up)); }
  // Now: the town's, and mine.
  line(FAINT, 1, X(-12, 0), X(12, 0));
  const b = s.along;
  line(TEAL, 1.2, X(-12, (-12 * b) / s.c), X(12, (12 * b) / s.c));
  if (s.trail.length > 1) line(INK, 1.8, ...s.trail.map(([x, t]) => X(x, t)));
  g.fillStyle = INK; g.beginPath(); g.arc(...at, 2.6, 0, 7); g.fill();
  g.restore();
  text('later', at[0], 11, `400 11px ${SANS}`, DIM, 'center');
  text('your past', at[0], h + 12, `400 11px ${SANS}`, DIM, 'center');
  if (Math.abs(b) > 0.04) text('your now', b > 0 ? w : 0, Math.max(22, Math.min(h - 4, X(12, (12 * Math.abs(b)) / s.c)[1] - 5)), `400 11px ${SANS}`, TEAL, b > 0 ? 'right' : 'left');
  text('12 m', w, at[1] + 12, `400 11px ${SANS}`, DIM, 'right');
}

/** How fast clocks run, at each distance from the middle of the thing. */
function well(g, s, w, h, text, line) {
  const most = 7, X = (R) => (R / most) * w, Y = (a) => h - 12 - a * (h - 20);
  const { rs, surface, name, gone } = s.main;
  const from = Math.max(surface, rs * 1.0005), p = [];
  for (let i = 0; i <= 60; i++) { const R = from + (most - from) * (i / 60) ** 2; p.push([X(R), Y(Math.sqrt(Math.max(1 - rs / R, 0)))]); }
  line(FAINT, 1, [X(from), Y(0)], [w, Y(0)]);
  line(FAINT, 1, [0, Y(1)], [w, Y(1)]);
  line(TEAL, 1.5, ...p);
  line(FAINT, 1, [X(from), Y(0)], p[0]);
  const at = [Math.min(X(s.main.at), w), Y(s.alpha)];
  g.fillStyle = INK; g.beginPath(); g.arc(...at, 3, 0, 7); g.fill();
  text(s.alpha.toFixed(s.alpha > 0.9995 ? 6 : 3), Math.min(Math.max(at[0], 24), w - 18), at[1] + (s.alpha > 0.3 ? 17 : -8), `400 12px ${MONO}`, INK, 'center');
  text(`clocks near ${name}`, w, Y(1) - 6, `400 11px ${SANS}`, DIM, 'right');
  text('1', -5, Y(1) + 3, `400 11px ${SANS}`, DIM, 'right');
  text('0', X(from) - 5, Y(0) + 3, `400 11px ${SANS}`, DIM, 'right');
  text(gone ? 'horizon' : 'surface', X(from), h + 2, `400 11px ${SANS}`, DIM, X(from) < 22 ? 'left' : 'center');
  text(length(most * s.main.unit), w, h + 2, `400 11px ${SANS}`, DIM, 'right');
}

/** On the page. */
export class Hud {
  constructor(canvas) { this.canvas = canvas; this.g = canvas.getContext('2d'); this.t = 0; }
  draw(s, dt) {
    this.t += dt;
    if (this.t < 0.05) return;
    this.t = 0;
    const k = this.canvas.clientWidth / SIZE[0] || 1, r = Math.min(3, devicePixelRatio) * k, w = Math.round(SIZE[0] * r), h = Math.round(SIZE[1] * r);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    this.g.setTransform(r, 0, 0, r, 0, 0);
    instruments(this.g, s);
  }
}
