// What one can read. After Tufte: no frames, no grids, and nothing twice. White is mine, gold is the
// town's or far away. The same drawings serve the page and the wrist of someone in a headset.
import * as R from './relativity.js';
import { FROM } from './stops.js';
const { C0 } = R;
import { BARN, LADDER, seenBy } from './barn.js';
import { LAB, relative, strikes, train } from './lab.js';
import { BELL, FRONT, REAR, along, last, measure, tear } from './bell.js';

const [INK, DIM, FAINT, GOLD, TEAL] = ['#f5eee6', '#b3aaa0', 'rgba(245,238,230,0.34)', '#ffc46b', '#6fd6cf'];
const RED = '#ff8d78'; // the barn
const TAU = 2 * Math.PI;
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
export function length(m) {
  if (m >= 1e4) return `${Math.round(m / 1000).toLocaleString('en-US').replace(/,/g, ' ')} km`;
  if (m >= 1) return `${digits(m)} m`;
  return `${digits(m * 100)} cm`;
}

const sup = (e) => String(e).replace(/[-0-9]/g, (k) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[k] ?? '⁻');
/** Three figures, and no exponent as long as that is short. */
const figure = (x) => { const e = Math.floor(Math.log10(x)); return e >= 5 || e < -3 ? `${(x / 10 ** e).toFixed(2)}·10${sup(e)}` : digits(x); };
/** The metric g of ds² = g dx dx, for ct, x, y and z, all in meters: 4 × 4 numbers, as they are written.
 *  `plus`: time counts as +, as particle physicists have it, or space does. */
export function metric(s, plus = true) {
  if (s.inside) { // of someone who falls in: time and space mix, and inside time has the sign of space
    const { n, R } = s.inside, v = R ** -0.5, k = plus ? 1 : -1;
    const put = (x) => { const a = Math.abs(x), e = Math.floor(Math.log10(a)); return a < 5e-3 ? '0' : `${x < 0 ? '−' : ''}${a === 1 ? 1 : e >= 4 ? `${(a / 10 ** e).toFixed(1)}·10${sup(e)}` : digits(a)}`; };
    return [0, 1, 2, 3].map((i) => [0, 1, 2, 3].map((j) => put(k * (i && j ? -(i === j) : i || j ? -v * n[i + j - 1] : 1 - v * v))));
  }
  const k = plus ? 1 : -1, w = s.drag ?? [0, 0, 0]; // over c: how space is dragged along by what spins
  const mix = (v) => { const x = k * v * s.psi ** 4, a = Math.abs(x), e = Math.floor(Math.log10(a)); return a < 1e-9 ? '0' : `${x < 0 ? '−' : ''}${a < 1e-3 ? `${Math.round(a / 10 ** e)}·10${sup(e)}` : a < 0.1 ? a.toFixed(4) : digits(a)}`; };
  const time = `${plus ? '' : '−'}${s.alpha ** 2 > 0.9995 ? '1' : s.alpha ** 2 < 1e-3 ? figure(s.alpha ** 2) : digits(s.alpha ** 2, s.alpha ** 2 < 0.1 ? 2 : 3)}`, space = `${plus ? '−' : ''}${s.psi ** 4 < 1.0005 ? '1' : digits(s.psi ** 4, 4)}`;
  return [0, 1, 2, 3].map((i) => [0, 1, 2, 3].map((j) => (i !== j ? (i && j ? '0' : mix(w[i + j - 1])) : i ? space : time)));
}
/** By a watch: with tenths in the town; without them in a ship, where time is sped up. */
export function reading(t, kind) {
  if (t >= 360000) { // too long for hours
    const y = t / 31557600, e = Math.floor(Math.log10(y)); return t === Infinity ? '∞' : y < 1 ? `${Math.floor(t / 86400)} days` : y < 1e4 ? `${Math.floor(y)} years` : `10${sup(e)} years`;
  }
  if (kind === 'walk') t = Math.floor(t * 10 + 1e-6) / 10;
  const two = (x) => String(Math.floor(x)).padStart(2, '0');
  return `${Math.floor(t / 3600)}:${two((t / 60) % 60)}:${two(t % 60)}${kind === 'walk' ? `.${Math.floor((t * 10 + 1e-6) % 10)}` : ''}`;
}

const pens = (g) => ({
  /** On top of lines. */
  tag: (t, x, y, align = 'left', color = INK) => { g.font = `400 13px ${SANS}`; g.textAlign = align; g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = 'rgba(28,23,19,0.85)'; g.strokeText(t, x, y); g.fillStyle = color; g.fillText(t, x, y); },
  text: (t, x, y, font, color = INK, align = 'left') => { g.font = font; g.fillStyle = color; g.textAlign = align; g.fillText(t, x, y); },
  line: (color, width, ...p) => { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); },
});

/** The metric where I am, as a matrix. What is not zero stands out. */
export function matrix(g, s) {
  const { text, line } = pens(g), right = [168, 240, 312, 384], top = 16; // rows and columns have names
  ['ct', 'x', 'y', 'z'].forEach((n, i) => { const f = `italic 400 14px ${SANS}`; text(n, right[i] - 14, 11, f, DIM, 'center'); text(n, 62, top + 15 + i * 20, f, DIM, 'center'); });
  text('g', 0, top + 46, `400 22px ${MONO}`, TEAL); text('μν', 14, top + 52, `400 12px ${SANS}`, TEAL); text('=', 32, top + 47, `400 20px ${MONO}`, TEAL);
  metric(s, s.plus).forEach((r, i) => r.forEach((v, j) => text(v, right[j], top + 15 + i * 20, `${s.lit?.includes(`${i}${j}`) ? 600 : 400} ${s.inside ? 12 : 14}px ${MONO}`, s.lit?.length ? (s.lit.includes(`${i}${j}`) ? GOLD : FAINT) : v === '0' ? FAINT : TEAL, 'right')));
  for (const [x, k] of [[76, 1], [394, -1]]) line(TEAL, 1.2, [x + 5 * k, top + 1], [x, top + 1], [x, top + 83], [x + 5 * k, top + 83]);
}
matrix.size = [396, 102];

/** My watch and my ruler, white; beside them, gold, those of the town, or of someone far away. */
export function watch(g, s) {
  const { text, line } = pens(g), at = [62, 62], r = 58, whole = s.kind === 'walk' ? 60 : 3600; // s, once round, for the hand that tells us apart
  const spot = (turn, l) => [at[0] + l * Math.sin(turn * TAU), at[1] - l * Math.cos(turn * TAU)];
  g.lineCap = 'round';
  const apart = (s.far - s.own) / whole;
  if (Math.abs(apart) > 0.004) { // how far one has fallen behind the other
    g.fillStyle = 'rgba(255,196,107,0.26)'; g.beginPath(); g.moveTo(...at);
    if (Math.abs(apart) >= 1) g.arc(...at, r - 13, 0, TAU); else g.arc(...at, r - 13, ((s.own / whole) % 1) * TAU - TAU / 4, ((s.far / whole) % 1) * TAU - TAU / 4, apart < 0);
    g.fill();
  }
  g.strokeStyle = DIM; g.lineWidth = 1.2; g.beginPath(); g.arc(...at, r, 0, TAU); g.stroke();
  for (let i = 0; i < 12; i++) line(i % 3 ? DIM : INK, i % 3 ? 1.2 : 2.4, spot(i / 12, r - 9), spot(i / 12, r - 4));
  const hand = (t, round, l, color, wide) => line(color, wide, spot(t / round, -7), spot(t / round, l));
  hand(s.own, 43200, 28, INK, 3.4);
  if (s.kind === 'walk') hand(s.own, 3600, r - 18, INK, 2.4);
  if (s.far < Infinity) hand(s.far, whole, r - 13, GOLD, 1.5); hand(s.own, whole, r - 13, INK, s.kind === 'walk' ? 1.5 : 2.4);
  g.fillStyle = INK; g.beginPath(); g.arc(...at, 3.2, 0, TAU); g.fill();

  const x = 146;
  text('you', x, 20, `400 13px ${SANS}`); text(reading(s.own, s.kind), x + 200, 21, `400 17px ${MONO}`, INK, 'right');
  text(s.kind === 'walk' ? 'town' : 'in flat lab frame', x, 44, `400 13px ${SANS}`, GOLD); text(reading(s.far, s.kind), x + 200, 45, `400 17px ${MONO}`, GOLD, 'right');

  // Mine on top. Theirs as I find it along my way: shorter by γ, and longer by ψ² where space is stretched.
  const y = 91, W = 420 - x - 8, meter = W / 5, theirs = (meter * s.psi ** 2) / s.gamma;
  line(INK, 1.2, [x, y], [x + W, y]);
  for (let i = 0; i <= 50; i++) line(i % 10 ? DIM : INK, i % 10 ? 0.8 : 1.6, [x + (i * meter) / 10, y], [x + (i * meter) / 10, y - (i % 10 ? 4 : 10)]);
  for (let i = 1; i <= 5; i++) text(i === 5 ? '5 m' : i, x + i * meter + (i === 5 ? 4 : 0), y - 14, `400 11px ${MONO}`, INK, i === 5 ? 'right' : 'center');
  const each = theirs > 22 ? 1 : theirs > 9 ? 5 : 10;
  for (let i = 0; i * theirs <= W + 0.5 && i < 400; i++) {
    line(GOLD, 1.6, [x + i * theirs, y + 2], [x + i * theirs, y + (i % each ? 7 : 12)]);
    if (i && i % each === 0 && i * theirs < W - 6) text(i, x + i * theirs, y + 26, `400 11px ${MONO}`, GOLD, 'center');
  }
}
watch.size = [420, 124];

/** The thrown clock against mine: two numbers, and each once more as a length. */
export function race(g, s) {
  const { text, line } = pens(g), { mine, tau, full } = s.race, most = 420;
  [['you', mine, INK], ['clock', tau, TEAL]].forEach(([name, t, color], i) => {
    const y = 42 + i * 62;
    text(name, 0, y, `400 17px ${SANS}`, color); text(reading(t, s.kind), most, y, `400 48px ${MONO}`, color, 'right');
    line(color, 3, [0, y + 12], [Math.max(0.5, Math.min(1, t / full) * most), y + 12]);
  });
}
race.size = [420, 120];

/** The clocks of a fall into a hole: my time upward against that of the lab to the right. From outside my clock never gets
 *  past the time at which I cross the edge; for me it just goes on. The faint line: two clocks that agree. */
export function fall(g, s) {
  const { text, line } = pens(g), { tick, edge, own, lab, slower, inside } = s.fall, W = 420, [top, low] = [92, 206], most = Math.min(40, Math.max(12, lab * 1.1));
  const X = (t) => (Math.min(t, most) / most) * (W - 5), Y = (t) => low - (t / (edge + 0.75)) * (low - top), n = slower >= 10 ? Math.round(slower) : slower?.toFixed(1);
  text('flat lab frame', 0, 30, `400 17px ${SANS}`, GOLD); text(reading(lab * tick, s.kind), W, 32, `400 36px ${MONO}`, GOLD, 'right');
  text(inside ? 'you, past the edge' : slower > 9999 ? 'you, almost stopped' : `you, now ${n} times slower`, 0, 70, `400 17px ${SANS}`); text(reading(own * tick, s.kind), W, 72, `400 36px ${MONO}`, INK, 'right');
  const up = Math.min(most, edge + 0.75); line(FAINT, 1, [X(0), Y(0)], [X(up), Y(up)]);
  g.setLineDash([3, 5]); line(DIM, 1, [0, Y(edge)], [W, Y(edge)]); g.setLineDash([]); text('you cross the edge', W, Y(edge) + 16, `400 13px ${SANS}`, DIM, 'right');
  const way = [], to = inside ? most : Math.min(lab, most); for (let i = 0; i <= 80; i++) { const t = (to * i) / 80; way.push([X(t), Y(R.ownFall(FROM) - R.ownFall((1 + R.fallen(FROM, t)) ** 2))]); }
  if (inside) way.push([X(most), Y(own)]); line(INK, 2, ...way);
  g.fillStyle = INK; g.beginPath(); g.arc(X(lab), Y(own), 4, 0, TAU); g.fill();
}
fall.size = [420, 212];

/** What light and motion do in any of the diagrams. Time goes upward in seconds, not in meters of light: `kt` is
 *  px to a meter of ct, so that the lines of light lean further the faster it is. While its speed changes one sees
 *  the light cone of the event in the middle; and while one walks, the hyperbola on which each event is moved. */
function guides(g, { spot, cone = 0, hyper = 0 }, events, w) {
  const { text, line } = pens(g), was = g.globalAlpha;
  if (cone > 0.01) {
    g.globalAlpha = Math.min(1, cone); g.fillStyle = 'rgba(245,238,230,0.13)';
    for (const up of [-1, 1]) { g.beginPath(); g.moveTo(...spot(0, 0)); g.lineTo(...spot(-90, 90 * up)); g.lineTo(...spot(90, 90 * up)); g.fill(); }
    for (const d of [-1, 1]) line(INK, 1.4, spot(-90 * d, -90), spot(90 * d, 90));
    text('light', w / 2, 14, `400 13px ${SANS}`, INK, 'center');
  }
  if (hyper > 0.01) for (const [u, v] of events) {
    const far = u * u - v * v, p = [];
    for (let i = -40; i <= 40; i++) { const q = 24 * Math.sinh(i / 14); p.push(far >= 0 ? spot(Math.sign(u || 1) * Math.sqrt(far + q * q), q) : spot(q, Math.sign(v) * Math.sqrt(q * q - far))); }
    g.globalAlpha = 0.6 * hyper; g.setLineDash([2, 4]); line(INK, 1.3, ...p); g.setLineDash([]);
  }
  g.globalAlpha = was;
}

/** What the two directions are. */
const names = (g, h) => { const { tag } = pens(g);
  tag('time', 20, 15); arrow(g, 9, 11, 0, -1); tag('space', 4, h - 6); arrow(g, 53, h - 10, 1, 0); };
/** The arrow of the whole game, 16 px long, around (x, y) and along (u, v). */
const arrow = (g, x, y, u, v) => {
  const at = (a, b) => [x + a * u - b * v, y + a * v + b * u]; g.lineCap = g.lineJoin = 'round';
  for (const [c, n] of [['rgba(28,23,19,0.85)', 5.5], [INK, 2.4]]) { pens(g).line(c, n, at(-8, 0), at(7.5, 0)); pens(g).line(c, n, at(1, -6.5), at(8, 0), at(1, 6.5)); }
  g.lineCap = 'butt'; g.lineJoin = 'miter';
};
/** Space across, time upward, in my frame, along the line through the barn: the barn and the ladder as
 *  bands, a slam as a dot, and the moment I have got to. To me what is at rest stands upright. */
export function chart(g, s) {
  if (s.chart.bell) return ships(g, s);
  if (s.chart.lab) return rails(g, s);
  const { text, line } = pens(g), { c, b, x, late, fits, lad, see, away } = s.chart, [w, h] = [300, 232], k = w / 44, kt = (k * 6) / c; // px to a meter, and to a meter of ct
  const spot = (X, T) => [w / 2 + k * X, h / 2 - kt * T], at = (X, T) => spot(...seenBy(b, X, T)), far = Math.max(90, 12 * c), half = BARN.long / 2;
  const own = (lad.b - b) / (1 - lad.b * b), [barn, ladder] = [BARN.long * Math.sqrt(1 - b * b), LADDER.long * Math.sqrt(1 - own * own)];
  const band = (edge, fill, stroke) => { // `edge`: where an end is, at ct
    const p = [edge(-1, -far), edge(-1, far), edge(1, far), edge(1, -far)].map(([X, T]) => at(X, T));
    g.fillStyle = fill; g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.fill();
    line(stroke, 1.4, p[0], p[1]); line(stroke, 1.4, p[2], p[3]);
  };
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
  band((e, T) => [e * half, T], 'rgba(255,122,98,0.22)', RED);
  band((e, T) => [lad.b * T + (e * LADDER.long) / 2 / lad.g, T], 'rgba(111,214,207,0.22)', TEAL);
  { // now: a level line; or, for the eye, what light has brought by now
    const [mx, mt] = seenBy(b, x, c * late), p = [];
    for (let X = -22; X <= 22; X += 1) p.push(spot(X, mt - see * Math.hypot(X - mx, away)));
    line(INK, 1.2, ...p);
  }
  guides(g, { ...s.chart, spot }, fits ? [seenBy(b, -half, 0), seenBy(b, half, 0)] : [], w);
  if (fits) for (const e of [-1, 1]) { g.fillStyle = INK; g.beginPath(); g.arc(...at(e * half, 0), 4.4, 0, TAU); g.fill(); }
  g.restore();
  names(g, h);
  const F = `400 14px ${SANS}`, y = h + 24;
  text(`barn ${length(barn)}`, 0, y, F, RED); text(`ladder ${length(ladder)}`, w, y, F, TEAL, 'right');
  const apart = Math.abs(seenBy(b, half, 0)[1] - seenBy(b, -half, 0)[1]) / c;
  if (fits) {
    pens(g).tag(apart < 0.05 ? 'both slam' : `${apart.toFixed(1)} s apart`, w, b > 0.25 ? 14 : h - 6, 'right');
  }
}
chart.size = [300, 262];
/** The same for Bell's ships: their paths, the thread that is tied to both, and the length a loose one has. */
function ships(g, s) {
  const { text, line } = pens(g), { c, b, x, ct, see, away, loose, mine } = s.chart, [w, h] = [300, 232], k = w / (mine ? 36 : 29), kt = (k * 4) / c;
  // In the frame of the start all of it stands still on the paper. Else I am in the middle, and my frame is that of this moment.
  const [ox, ot, px, py] = mine ? [x, ct, w / 2, h / 2] : [0, last(c) / 2, w / 2, h / 2 + 4], o = seenBy(b, ox, ot);
  const at = (X, T) => { const [u, v] = seenBy(b, X, T); return [px + k * (u - o[0]), py - kt * (v - o[1])]; };
  const end = tear(c), top = last(c) * 1.6, path = (from, q, rigid, to = top, start = -6.5 * c) => { const p = []; for (let i = 0; i <= 90; i++) { const T = start + ((to - start) * i) / 90; p.push(at(along(T, from, q, c, rigid), T)); } return p; };
  const fill = (p, q, color) => { g.fillStyle = color; g.beginPath(); p.concat(q.slice().reverse()).forEach((r, i) => (i ? g.lineTo(...r) : g.moveTo(...r))); g.fill(); };
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
  const most = Math.min(end, top);
  fill(path(REAR, 0, true, most), path(FRONT, 0, true, most), 'rgba(111,214,207,0.20)');
  if (loose) { g.setLineDash([5, 4]); line(TEAL, 1.4, ...path(REAR, BELL.apart, true)); g.setLineDash([]); }
  for (const from of [REAR, FRONT]) line(GOLD, 1.8, ...path(from, 0, true));
  if (end < top) { // the tear, at one instant of the start's frame
    line(TEAL, 1.2, at(along(end, REAR, 0, c), end), at(along(end, FRONT, 0, c), end));
    g.fillStyle = INK; g.beginPath(); g.arc(...at(along(end, REAR, BELL.apart / 2, c), end), 4.4, 0, TAU); g.fill();
  }
  { const [mx, mt] = seenBy(b, x, ct), p = []; for (let X = -20; X <= 20; X += 1) p.push([px + k * (mx + X - o[0]), py - kt * (mt - see * Math.hypot(X, away) - o[1])]); line(INK, 1.2, ...p); }
  const from = ([X, T]) => seenBy(b, X - ox, T - ot), [cx, cy] = mine ? [px, py] : at(0, 0);
  guides(g, { ...s.chart, spot: (u, v) => [cx + k * u, cy - kt * v] }, [[REAR, 0], [FRONT, 0], ...(end < top ? [[along(end, REAR, BELL.apart / 2, c), end]] : [])].map(from), w);
  g.restore();
  names(g, h);
  const F = `400 14px ${SANS}`, y = h + 24, m = measure(b, x, ct, c);
  text(`rockets ${length(m.apart)} apart`, 0, y, F, GOLD); text(`thread ${length(m.loose)}`, w, y, F, TEAL, 'right');
}

/** The railway: platform gold, train red, and what happens on them. */
function rails(g, s) {
  const { text, line } = pens(g), { c, b, x, see, away, show, ticks } = s.chart, [w, h] = [300, 232], k = w / 34, kt = (k * 7.5) / c, on = (n) => show.includes(n);
  const late = on('axes') && !on('moving') ? (((s.chart.late + 1.6) % 3.2) + 3.2) % 3.2 - 1.6 : s.chart.late; // without a train to wait for, now is always on the paper
  const t = train(c), half = LAB.long / 2, at = (X, T) => { const [u, v] = seenBy(b, X, T); return [w / 2 + k * u, h / 2 - kt * v]; }, far = Math.max(90, 10 * c);
  const band = (edge, fill, stroke) => {
    const p = [edge(-1, -far), edge(-1, far), edge(1, far), edge(1, -far)].map(([X, T]) => at(X, T));
    g.fillStyle = fill; g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.fill();
    line(stroke, 1.4, p[0], p[1]); line(stroke, 1.4, p[2], p[3]);
  };
  const dot = (p, r = 4.4, color = INK) => { g.fillStyle = color; g.beginPath(); g.arc(...p, r, 0, TAU); g.fill(); };
  const e = strikes(c), clocks = on('ticks') || on('clocks'); // the latter before one has said how the ticks go
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
  if (clocks) { // here only the clocks count
    line(GOLD, 1.8, at(LAB.clock, -far), at(LAB.clock, far)); line(RED, 1.8, at(-t.b * far, -far), at(t.b * far, far));
    if (on('ticks') && kt * LAB.h > 3) for (let i = -60; i <= 60; i++) { const T = LAB.h * i; dot(at(LAB.clock, T), 2.6, GOLD); dot(at(t.b * t.g * T, t.g * T), 2.6, RED); }
  } else {
    if (on('platform')) band((s_, T) => [s_ * half, T], 'rgba(255,196,107,0.20)', GOLD);
    if (on('train')) band((s_, T) => [t.b * T + (s_ * half) / t.g, T], 'rgba(255,122,98,0.22)', RED);
  }
  // Someone who stands, the train, and light, each as one line; so far it has come, and there it will go.
  if (on('beam')) { for (const d of [-1, 1]) line(INK, 1.4, at(0, 0), at(d * 60, 60)); text('light', w - 26, 40, `400 13px ${SANS}`, INK, 'right'); }
  if (on('cone')) { g.fillStyle = 'rgba(245,238,230,0.13)'; g.beginPath(); g.moveTo(...at(0, 0)); g.lineTo(...at(-60, 60)); g.lineTo(...at(60, 60)); g.fill(); for (const d of [-1, 1]) line(INK, 1.4, at(0, 0), at(d * 60, 60)); text('light cone', w / 2, 16, `400 13px ${SANS}`, INK, 'center'); }
  for (const [n, v, color] of [['still', 0, GOLD], ['moving', t.b, RED]]) if (on(n)) { const T = Math.max(-far, Math.min(far, c * late)); g.globalAlpha = 0.4; line(color, 1.6, at(v * T, T), at(v * far, far)); g.globalAlpha = 1; line(color, 2.4, at(-v * far, -far), at(v * T, T)); dot(at(v * T, T), 5, color); }
  if (on('light')) e.hit.forEach(([X, T], i) => line('rgba(245,238,230,0.75)', 1.1, at(X, T), at(X + (i ? -1 : 1) * 16, T + 16)));
  if (on('crests')) for (let i = -14; i <= 14; i++) { const T = LAB.crest * t.g * i, X = t.b * T; for (const d of [-1, 1]) line('rgba(255,196,107,0.5)', 1, at(X, T), at(X + d * 60, T + 60)); }
  if (on('ends')) for (const i of [-1, 1]) line(INK, 3, at(i * half, b * i * half), at(i * half, b * i * half + 0.01)), dot(at(i * half, b * i * half), 3.4);
  if (on('now')) { const [mx, mt] = seenBy(b, x, c * late), p = []; for (let X = -20; X <= 20; X += 1) p.push([w / 2 + k * X, h / 2 - kt * (mt - see * Math.hypot(X - mx, away))]); line(INK, 1.2, ...p); if (on('axes')) pens(g).tag('now', w - 4, p[40][1] - 6, 'right'); }
  guides(g, { ...s.chart, cone: on('cone') || on('beam') ? 0 : s.chart.cone, spot: (u, v) => [w / 2 + k * u, h / 2 - kt * v] }, on('dots') ? e.hit.map(([X, T]) => seenBy(b, X, T)) : [], w);
  if (on('dots')) { e.hit.forEach(([X, T]) => dot(at(X, T))); }
  if (on('light') && on('dots')) { dot(at(0, e.stands[0]), 3.4, GOLD); for (const T of e.rides) dot(at(t.b * T, T), 3.4, RED); }
  g.restore();
  const F = `400 14px ${SANS}`, y = h + 24, me = relative(0, b).g, own = relative(t.b, b).g;
  if (on('axes')) {
    line(DIM, 1.2, [6, 2], [6, h - 6], [w, h - 6]); arrow(g, 7, 10, 0, -1); arrow(g, w - 9, h - 6, 1, 0);
    text('space', w - 24, h - 14, F, INK, 'right'); text('time', 20, 16, F, INK);
  }
  else names(g, h);
  if (on('still')) text('stands still', 0, y, F, GOLD);
  if (on('moving')) text('moves', w, y, F, RED, 'right');
  if (clocks) { const n = (k) => `${Math.floor(k)} ${Math.floor(k) === 1 ? 'tick' : 'ticks'}`; text(on('ticks') ? `platform ${n(ticks[0])}` : 'platform', 0, y, F, GOLD); text(on('ticks') ? `train ${n(ticks[1])}` : 'train', w, y, F, RED, 'right'); return; }
  if (on('platform')) text(on('plain') ? 'platform' : `platform ${length(LAB.long / me)}`, 0, y, F, GOLD);
  if (on('train')) text(on('plain') ? 'train' : `train ${length(LAB.long / own)}`, w, y, F, RED, 'right');
  if (on('dots')) { const apart = Math.abs(seenBy(b, ...e.hit[1])[1] - seenBy(b, ...e.hit[0])[1]) / c; pens(g).tag(apart < 0.03 ? 'at the same time' : `${digits(apart, 2)} s apart`, w, 14, 'right'); }
}

/** One of these on the page. */
export class Panel {
  constructor(canvas, draw) { this.canvas = canvas; this.g = canvas.getContext('2d'); this.of = draw; canvas.style.aspectRatio = draw.size.join('/'); }
  draw(s) {
    const [w0, h0] = this.of.size, k = this.canvas.getBoundingClientRect().width / w0; // as large as it is in the end, --big and all
    if (!k) return;
    const r = Math.min(3, devicePixelRatio) * k, w = Math.round(w0 * r), h = Math.round(h0 * r);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
    paint(this.g, this.of, s, r);
  }
}
/** `r` px to one of its own. `clear`: nothing lies under it. */
export function paint(g, draw, s, r, x = 0, y = 0, clear = true) {
  g.setTransform(r, 0, 0, r, x, y);
  if (clear) g.clearRect(0, 0, ...draw.size);
  draw(g, s);
}
