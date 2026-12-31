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

/** One line of coefficients: ds² where I stand. */
export function metric(s) {
  const f = (x) => { // three figures, and no exponent as long as that is short
    if (x === 0) return '0';
    const e = Math.floor(Math.log10(x));
    return e >= 5 || e < -3 ? `${(x / 10 ** e).toFixed(2)}·10${String(e).replace(/[-0-9]/g, (k) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[k] ?? '⁻')}` : digits(x);
  };
  const a2c2 = s.alpha ** 2 * s.c ** 2, p4 = s.psi ** 4;
  return `ds² = −${f(a2c2)} dt² + ${p4 < 1.0005 ? '' : `${digits(p4, 4)} (`}dx² + dy² + dz²${p4 < 1.0005 ? '' : ')'}`;
}

/** 330 × 196, in px of the page. */
export const SIZE = [330, 206];
export function instruments(g, s) {
  const [W] = SIZE;
  g.clearRect(0, 0, ...SIZE);
  g.shadowColor = 'rgba(8,6,4,0.75)'; g.shadowBlur = 5 * (g.getTransform().a || 1);
  const text = (t, x, y, font, colour = INK, align = 'left') => { g.font = font; g.fillStyle = colour; g.textAlign = align; g.fillText(t, x, y); };
  const line = (colour, width, ...p) => { g.strokeStyle = colour; g.lineWidth = width; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  const right = 196; // where the drawing on the right begins

  // Light and me, on one scale: each step to the right is a factor of ten.
  text('light', 0, 12, `400 12px ${SANS}`, GOLD); text(speed(s.c), 32, 12, `400 14px ${MONO}`, GOLD);
  text('you', 0, 31, `400 12px ${SANS}`); text(`${speed(s.v)}  ${(s.v / s.c).toFixed(s.v / s.c > 0.995 ? 4 : 2)} c`, 32, 31, `400 14px ${MONO}`);
  const [lo, hi] = [s.kind === 'you' ? -4.3 : s.kind === 'walk' ? -0.5 : -1.3, 8.7], X = (v) => ((Math.log10(Math.max(v, 1e-9)) - lo) / (hi - lo)) * (right - 34);
  const y = 58;
  line(FAINT, 1, [X(MARKS[s.kind][0][0]), y], [X(C0), y]);
  for (const [v, name] of MARKS[s.kind]) { line(FAINT, 1, [X(v), y], [X(v), y + 4]); text(name, X(v), y + 15, `400 10px ${SANS}`, DIM, 'center'); }
  line(FAINT, 1, [X(C0), y], [X(C0), y + 4]);
  line(GOLD, 2, [X(s.c), y - 9], [X(s.c), y + 1]);
  if (s.v > 10 ** lo) { g.fillStyle = INK; g.beginPath(); g.arc(X(s.v), y, 3, 0, 7); g.fill(); }

  // Clocks.
  text(s.kind === 'walk' ? 'your clock' : 'your clock', 0, 97, `400 12px ${SANS}`, DIM); text(time(s.own), 150, 97, `400 13px ${MONO}`, INK, 'right');
  text(s.kind === 'walk' ? 'the town’s' : 'far away', 0, 115, `400 12px ${SANS}`, DIM); text(time(s.far), 150, 115, `400 13px ${MONO}`, INK, 'right');
  text('one of your seconds is', 0, 137, `400 12px ${SANS}`, DIM);
  const rate = s.gamma / s.alpha; text(`${rate > 99 ? Math.round(rate) : rate.toFixed(rate < 1.0095 ? 4 : 2)} ${s.kind === 'walk' ? 'of theirs' : 'there'}`, 0, 153, `400 13px ${MONO}`);

  // The metric where I am.
  text(metric(s), 0, 181, `400 ${s.psi > 1.0002 ? 12 : 13}px ${MONO}`, TEAL);
  text(s.kind === 'walk' ? 'metric here, in the town’s metres and seconds' : 'metric here, in m and s of someone far away', 0, 197, `400 10px ${SANS}`, DIM);

  g.save(); g.translate(right, 0);
  (s.kind === 'walk' ? cone : well)(g, s, W - right, 158, text, line);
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
  text('later', at[0], 10, `400 10px ${SANS}`, DIM, 'center');
  text('your past', at[0], h + 11, `400 10px ${SANS}`, DIM, 'center');
  if (Math.abs(b) > 0.04) text('your now', b > 0 ? w : 0, Math.max(22, Math.min(h - 4, X(12, (12 * Math.abs(b)) / s.c)[1] - 5)), `400 10px ${SANS}`, TEAL, b > 0 ? 'right' : 'left');
  text('12 m', w, at[1] + 12, `400 10px ${SANS}`, DIM, 'right');
}

/** How fast clocks run, at each distance from the middle of the thing. */
function well(g, s, w, h, text, line) {
  const most = 7, X = (R) => (R / most) * w, Y = (a) => h - 14 - a * (h - 30);
  const { rs, surface, name, gone } = s.main;
  const from = Math.max(surface, rs * 1.0005), p = [];
  for (let i = 0; i <= 60; i++) { const R = from + (most - from) * (i / 60) ** 2; p.push([X(R), Y(Math.sqrt(Math.max(1 - rs / R, 0)))]); }
  line(FAINT, 1, [X(from), Y(0)], [w, Y(0)]);
  line(FAINT, 1, [0, Y(1)], [w, Y(1)]);
  line(TEAL, 1.5, ...p);
  line(FAINT, 1, [X(from), Y(0)], p[0]);
  const at = [Math.min(X(s.main.at), w), Y(s.alpha)];
  g.fillStyle = INK; g.beginPath(); g.arc(...at, 3, 0, 7); g.fill();
  text(s.alpha.toFixed(s.alpha > 0.9995 ? 6 : 3), Math.min(Math.max(at[0], 20), w - 20), at[1] + (s.alpha > 0.3 ? 17 : -8), `400 12px ${MONO}`, INK, 'center');
  text('rate of clocks', w, Y(1) - 5, `400 10px ${SANS}`, DIM, 'right');
  text('1', -5, Y(1) + 3, `400 10px ${SANS}`, DIM, 'right');
  text('0', X(from) - 5, Y(0) + 3, `400 10px ${SANS}`, DIM, 'right');
  text(gone ? 'horizon' : 'surface', X(from), h - 2, `400 10px ${SANS}`, DIM, X(from) < 22 ? 'left' : 'center');
  text(length(most * s.main.unit), w, h - 2, `400 10px ${SANS}`, DIM, 'right');
  text(`from the middle of ${name}`, w, h + 11, `400 10px ${SANS}`, DIM, 'right');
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
