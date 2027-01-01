// Sheets that hang in the air of a headset: drawn on a canvas, and pointed at with a laser.
import { CanvasTexture, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3 } from 'three';

const [INK, DIM, GOLD, TEAL] = ['#f5eee6', '#b3a99e', '#ffc46b', '#6fd6cf'];
/** w × h m, drawn on in px × py units. `k`: pixels to a unit. Copying them to the graphics takes a headset long, so there are no more than it can show. */
export const sheet = (w, h, px, py, k = 1) => {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(px * k); canvas.height = Math.round(py * k);
  const g = canvas.getContext('2d'), set = g.setTransform.bind(g);
  g.setTransform = (...t) => set(...t.map((x) => x * k)); g.setTransform(1, 0, 0, 1, 0, 0);
  const map = new CanvasTexture(canvas);
  map.anisotropy = 8; map.colorSpace = SRGBColorSpace; // without it every dark ground is pale, and the gold is cream
  const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  m.material.onBeforeCompile = crisp;
  m.renderOrder = 40; m.frustumCulled = false;
  return Object.assign(m, { canvas: { width: px, height: py }, g, map, wide: w, high: h, zones: [] });
};
/** Letters are a little smaller on the screen than on the canvas. Between two sizes of the picture the graphics would blur them; a quarter of a size finer they stay sharp (measured against the same letters drawn 4 times finer: a quarter is nearest, and half already worse than none). */
const crisp = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor *= texture2D( map, vMapUv, -0.25 );'); };
const box = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
/** A button; `z`: { label, note, on, off, tick, red }. */
function button(g, z, x, y, w, h, hover, size = 40) {
  g.globalAlpha = z.off ? 0.62 : 1;
  g.fillStyle = z.red ? (hover ? '#a02a14' : '#74190a') : hover && !z.off ? 'rgba(255,196,107,0.26)' : z.on && z.tick === undefined ? 'rgba(111,214,207,0.20)' : 'rgba(255,255,255,0.075)'; box(g, x, y, w, h, 18); g.fill();
  g.lineWidth = 3; g.strokeStyle = hover && !z.off ? GOLD : z.on && z.tick === undefined ? TEAL : 'rgba(255,255,255,0.20)'; g.stroke();
  g.textBaseline = 'middle'; const m = y + h / 2 + 3; let left = x + 28;
  if (z.tick !== undefined) { // on or off
    g.fillStyle = z.on ? TEAL : 'rgba(255,255,255,0.16)'; box(g, left, y + h / 2 - 17, 62, 34, 17); g.fill();
    g.fillStyle = z.on ? '#0e1413' : INK; g.beginPath(); g.arc(left + (z.on ? 45 : 17), y + h / 2, 12, 0, 7); g.fill(); left += 84;
  }
  const room = x + w - 24 - left; g.fillStyle = INK; g.font = `400 ${size}px Inter, sans-serif`;
  if (z.note) { g.textAlign = 'left'; g.fillText(z.label, left, m - 17, room); g.fillStyle = DIM; g.font = `400 27px Inter, sans-serif`; g.fillText(z.note, left, m + 23, room); }
  else if (z.tick !== undefined || z.left) { g.textAlign = 'left'; g.fillText(z.label, left, m, room); }
  else if (z.arrow) { // the way on is gold, the way back is not
    const l = z.label && Math.min(g.measureText(z.label).width, w - 100), d = z.arrow, s = x + w / 2 + (l ? (l + 22) / 2 : 0), c = y + h / 2;
    if (d > 0) { g.fillStyle = hover ? '#ffdba6' : GOLD; box(g, x, y, w, h, h / 2); g.fill(); }
    g.fillStyle = g.strokeStyle = d > 0 ? '#1c1714' : INK; g.textAlign = 'left'; if (l) g.fillText(z.label, s - l - 34, m, l);
    g.lineWidth = 8; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(s - 20 * d, c); g.lineTo(s + 19 * d, c); g.moveTo(s + 2.5 * d, c - 17.5); g.lineTo(s + 20 * d, c); g.lineTo(s + 2.5 * d, c + 17.5); g.stroke(); g.lineCap = 'butt'; g.lineJoin = 'miter';
  }
  else { g.textAlign = 'center'; g.fillText(z.label, x + w / 2, m, w - 30); }
  g.globalAlpha = 1; g.textBaseline = 'alphabetic';
}
/** The black glass of a screen in the ship. */
export function pane({ g, canvas: { width: w, height: h } }) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  const s = g.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h * 0.45, w * 0.62); s.addColorStop(0, '#0b1417'); s.addColorStop(1, '#020505'); g.fillStyle = s; g.fillRect(0, 0, w, h);
}
/** A menu of rows: { title }, { cols, buttons, high } or { slider: { label, text, v, max, set } }. Returns nothing, but leaves its zones on the sheet. */
export function menu(m, rows, hover) {
  const { g, canvas } = m, f = m.glass ? 1.25 : 1 /* a screen of the ship is small, so all on it is larger */, [W, P] = [canvas.width / f, 56]; let y = 48; m.zones = [];
  if (m.glass) { pane(m); g.setTransform(f, 0, 0, f, 0, 0); y = Math.max(6, (canvas.height / f - rows.reduce((s, r) => s + (r.title ? 62 : r.slider ? 112 : 122), 0)) / 2); } else { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, canvas.height); }
  const tall = rows.reduce((s, r) => s + (r.title ? 62 : r.pairs ? 40 + r.pairs.length * 62 : r.slider ? 112 : Math.ceil(r.buttons.length / r.cols) * ((r.high ?? 88) + 16) + 14), 0) + 76;
  if (!m.glass) { g.fillStyle = 'rgba(16,13,12,0.93)'; box(g, 0, 0, W, tall, 44); g.fill(); }
  for (const r of rows) {
    if (r.title) { g.fillStyle = r.head ? INK : DIM; g.font = `400 ${r.head ? 46 : 32}px Inter, sans-serif`; g.textAlign = 'left'; g.fillText(r.title, P + 4, y + 40, W - 2 * P); y += 62; } else if (r.pairs) { // what each control does
      for (const [what, does] of r.pairs) { g.textAlign = 'left'; g.font = '400 36px Inter, sans-serif'; g.fillStyle = GOLD; g.fillText(what, P + 4, y + 42, 520); g.fillStyle = INK; g.fillText(does, P + 560, y + 42, W - 2 * P - 560); y += 62; }
      y += 40;
    } else if (r.slider) {
      const { label, text, v, max = 1, set, n } = r.slider, id = `s${label}`, [a, b, t] = [P + 20, W - P - 20, y + 76];
      g.font = '400 34px Inter, sans-serif'; g.textAlign = 'left'; g.fillStyle = INK; g.fillText(label, P + 4, y + 34); g.textAlign = 'right'; g.fillStyle = GOLD; g.fillText(text, W - P - 4, y + 34);
      g.lineCap = 'round'; g.lineWidth = 6; g.strokeStyle = 'rgba(255,255,255,0.22)'; g.beginPath(); g.moveTo(a, t); g.lineTo(b, t); g.stroke();
      g.strokeStyle = GOLD; g.beginPath(); g.moveTo(a, t); g.lineTo(a + (b - a) * max, t); g.globalAlpha = 0.6; g.stroke(); g.globalAlpha = 1;
      if (n) for (let i = 0; i <= n; i++) { g.fillStyle = i / n <= max + 1e-6 ? GOLD : 'rgba(255,255,255,0.3)'; g.beginPath(); g.arc(a + ((b - a) * i) / n, t, 7, 0, 7); g.fill(); }
      g.fillStyle = hover === id ? '#fff' : GOLD; g.beginPath(); g.arc(a + (b - a) * v, t, hover === id ? 25 : 21, 0, 7); g.fill();
      m.zones.push({ id, x: a - 30, y: y + 36, w: b - a + 60, h: 76, drag: (u) => set(Math.max(0, Math.min(max, (u - a) / (b - a)))) }); y += 112;
    } else {
      const [gap, h] = [16, r.high ?? 88], w = (W - 2 * P - gap * (r.cols - 1)) / r.cols;
      r.buttons.forEach((z, i) => { const [x, v] = [P + (i % r.cols) * (w + gap), y + Math.floor(i / r.cols) * (h + gap)], id = `b${z.label}`; button(g, z, x, v, w, h, hover === id, r.size); if (!z.off) m.zones.push({ id, x, y: v, w, h, run: z.run }); });
      y += Math.ceil(r.buttons.length / r.cols) * (h + gap) + 14;
    }
  }
  if (f !== 1) for (const z of m.zones) { const { drag } = z; z.x *= f; z.y *= f; z.w *= f; z.h *= f; if (drag) z.drag = (u) => drag(u / f); }
  m.map.needsUpdate = true;
}
/** Einstein's equation, its middle at x, y. */
function einstein(g, x, y, size) {
  const f = (t, dx, dy, k, face = 'italic 400') => { g.font = `${face} ${size * k}px "Times New Roman", Tinos, serif`; g.fillText(t, x + dx * size, y + dy * size); };
  g.textAlign = 'left'; g.fillStyle = GOLD;
  f('G', -2.45, 0.3, 1); f('μν', -1.75, 0.5, 0.6); f('=', -0.95, 0.3, 1, '400'); f('8π', -0.10, -0.12, 0.8, '400'); f('G', 0.72, -0.12, 0.8); f('c', 0.25, 0.82, 0.8); f('4', 0.62, 0.50, 0.5, '400'); f('T', 1.55, 0.3, 1); f('μν', 2.12, 0.5, 0.6);
  g.fillRect(x - 0.15 * size, y + 0.07 * size, 1.45 * size, 0.045 * size);
}
/** What is said, with its answers under it. */
export function words(m, text, actions, hover, formula) {
  const { g, canvas, map } = m, W = canvas.width; m.zones = [];
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, canvas.height); if (!text) { map.needsUpdate = true; return; }
  g.font = '400 48px Inter, sans-serif'; const rows = [''];
  for (const word of text.split(' ')) { const t = `${rows[rows.length - 1]} ${word}`.trim(); if (g.measureText(t).width > 1260) rows.push(word); else rows[rows.length - 1] = t; }
  const extra = formula ? 190 : 0, tall = 62 + extra + rows.length * 64 + (actions.length ? 126 : 0), wide = Math.max(...rows.map((r) => g.measureText(r).width), actions.reduce((n, z) => n + (z.w ?? 400) + 20, 0)) + 120;
  m.used = [wide / W, tall / canvas.height];
  g.fillStyle = 'rgba(16,13,12,0.62)'; box(g, (W - wide) / 2, 0, wide, tall, 38); g.fill();
  g.fillStyle = INK; g.textAlign = 'center'; rows.forEach((r, i) => g.fillText(r, W / 2, 80 + i * 64)); if (formula) einstein(g, W / 2, 120 + rows.length * 64, 84);
  const all = actions.reduce((n, z) => n + (z.w ?? 400) + 20, -20); let x = (W - all) / 2;
  actions.forEach((z) => { const y = 58 + extra + rows.length * 64, w = z.w ?? 400, id = `a${z.arrow || ''}${z.label}`; g.font = '400 40px Inter, sans-serif'; button(g, z, x, y, w, 92, hover === id); m.zones.push({ id, x, y, w, h: 92, run: z.run }); x += w + 20; });
  map.needsUpdate = true;
}
/** Where a ray (from, along) meets a sheet: { d: how far, u, v: in pixels, zone }, or null. */
export function meets(m, from, along) {
  if (!m.visible) return null;
  _q.copy(m.quaternion).invert(); _a.copy(from).sub(m.position).applyQuaternion(_q); _b.copy(along).applyQuaternion(_q);
  const d = -_a.z / _b.z; if (!(d > 0.02) || _a.z < 0) return null;
  const u = ((_a.x + _b.x * d) / m.wide + 0.5) * m.canvas.width, v = (0.5 - (_a.y + _b.y * d) / m.high) * m.canvas.height;
  if (u < 0 || v < 0 || u > m.canvas.width || v > m.canvas.height) return null;
  return { d, u, v, zone: m.zones.find((z) => u >= z.x && u <= z.x + z.w && v >= z.y && v <= z.y + z.h) ?? null };
}
/** The four corners of a sheet as seen from an eye, in tangents, or null if it is not in front. `used`: its share from the top that is not empty. */
export function covers(m, eye, look) {
  const [w, h] = m.used ?? [1, 1], out = []; _q.copy(look).invert();
  for (const [x, y] of [[-0.5 * w, 0.5], [0.5 * w, 0.5], [0.5 * w, 0.5 - h], [-0.5 * w, 0.5 - h]]) {
    _a.set(x * m.wide, y * m.high, 0).applyQuaternion(m.quaternion).add(m.position).sub(eye).applyQuaternion(_q);
    if (_a.z > -0.05) return null;
    out.push([-_a.x / _a.z, -_a.y / _a.z]);
  }
  return out;
}
/** How deep two of these lie in each other, in tangents; below 0 they are apart. */
export function overlap(a, b) {
  let least = Infinity;
  for (const p of [a, b]) for (let i = 0; i < 4; i++) {
    const q = p[(i + 1) % 4], x = p[i][1] - q[1], y = q[0] - p[i][0], l = Math.hypot(x, y) || 1, [s, t] = [a, b].map((c) => c.map((v) => (v[0] * x + v[1] * y) / l));
    least = Math.min(least, Math.min(Math.max(...s), Math.max(...t)) - Math.max(Math.min(...s), Math.min(...t)));
  }
  return least;
}
const [_a, _b, _q] = [new Vector3(), new Vector3(), new Quaternion()];
const _m = new Matrix4();
/** Turns a sheet toward `eye`, upright. */
export const face = (m, eye) => m.quaternion.setFromRotationMatrix(_m.lookAt(eye, m.position, _a.set(0, 1, 0)));
