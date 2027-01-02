// A controller held up to the face shows what its buttons do: a thin line goes from each one, with a bend, to its name.
// The names stand in a column on the outer side of the hand, in the order in which their buttons are seen, so that no two lines cross.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, Mesh, ShaderMaterial, Vector3 } from 'three';
import { sheet } from './sheet.js';

const MAX = 5, ROW = 0.0225, W = 0.165, OUT = 0.078, MID = -0.018; // m: from name to name, the sheet, from the hand to the names, and how far below it their middle is
const K = 4400, PX = [W * K, (MAX * ROW + 0.01) * K]; // units of the sheet
const SPOTS = ['high', 'low', 'stick', 'trigger', 'grip'];
/** What to write: { spot: [name, and with a click] }. */
export function names(hand, { ship, eye, ride }) {
  if (ride) return hand === 'left' ? { high: ['Menu'] } : {}; // it goes by itself
  if (hand === 'left') return { high: ['Menu'], low: ship ? null : ['Light travel time'], stick: [ship ? 'Fly' : 'Walk', 'click: clear view'], trigger: ['Faster light'], grip: [ship ? 'Fly faster' : 'Run'] };
  return { high: ['Mesh'], low: [ship ? 'Fly faster' : 'Run'], stick: [ship ? 'Look around' : 'Turn'], trigger: ['Slower light'], grip: ship && !eye ? ['Throw a clock'] : null };
}

const _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _d = new Vector3(), _e = new Vector3(), X = new Vector3(), Y = new Vector3(), Z = new Vector3();
export class Tips extends Group {
  /** `hand`: 'left' or 'right'; `controller`: of controller.js. */
  constructor(hand, controller) {
    super(); Object.assign(this, { hand, controller, side: hand === 'left' ? -1 : 1, on: 0, order: '' }); this.visible = false;
    this.text = sheet(W, PX[1] / K, ...PX); this.text.renderOrder = 46.2; // beside the hand, and its lines over it
    // Two straight pieces and a dot for each name. A piece is 4 corners; `aAt`: which side of the line, and how far along the edge of the dot.
    const n = MAX * 12, g = this.lines = new BufferGeometry(), at = new Float32Array(2 * n), idx = [];
    for (let q = 0; q < MAX * 3; q++) { at.set([-1, -1, -1, 1, 1, -1, 1, 1], 8 * q); idx.push(4 * q, 4 * q + 1, 4 * q + 2, 4 * q + 1, 4 * q + 3, 4 * q + 2); }
    for (const [k, s] of [['position', 3], ['aTo', 3]]) g.setAttribute(k, new BufferAttribute(new Float32Array(s * n), s).setUsage(DynamicDrawUsage));
    g.setAttribute('aAt', new BufferAttribute(at, 2)); g.setIndex(idx);
    this.ink = new Mesh(g, new ShaderMaterial({
      side: 2, transparent: true, depthTest: false, depthWrite: false, uniforms: { uOn: { value: 0 } },
      vertexShader: `attribute vec3 aTo; attribute vec2 aAt; varying vec2 vAt; varying float vDot;
        void main() { vAt = aAt; vec4 a = modelViewMatrix * vec4(position, 1.0), b = modelViewMatrix * vec4(aTo, 1.0); vec2 d = b.xy - a.xy; float l = length(d); vDot = step(l, 1e-6);
          vec4 p = aAt.x < 0.0 ? a : b; // from the one end to the other, or round a dot
          p.xy += vDot > 0.5 ? aAt * 0.0042 : vec2(-d.y, d.x) / l * aAt.y * 0.0019; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `uniform float uOn; varying vec2 vAt; varying float vDot;
        void main() { float d = vDot > 0.5 ? length(vAt) : abs(vAt.y), k = vDot > 0.5 ? 0.55 : 0.36, px = max(fwidth(d), 1e-4), ink = clamp((k - d) / px + 0.5, 0.0, 1.0), dark = 1.0 - smoothstep(k, 1.0, d); // white, with a soft dark edge to be seen before the sky
          float a = max(ink, 0.55 * dark); if (a < 0.01) discard; gl_FragColor = vec4(vec3(0.06, 0.05, 0.045) * (1.0 - ink) + vec3(0.96, 0.93, 0.90) * ink, a * uOn); }`,
    })); this.ink.frustumCulled = false; this.ink.renderOrder = 46.1;
    this.add(this.text, this.ink);
  }
  /** `plain`: on something dark, as the screens of the ship are behind them. */
  write(rows, plain) {
    const { g, map } = this.text, left = this.side < 0, x = left ? PX[0] - 22 : 22; g.clearRect(0, 0, ...PX); if (plain) { const w = Math.max(...rows.map(([a, b]) => { g.font = '500 54px Inter, sans-serif'; const l = g.measureText(a).width; g.font = '500 40px Inter, sans-serif'; return l + (b ? 18 + g.measureText(b).width : 0); })) + 44, h = rows.length * ROW * K + 24; g.fillStyle = 'rgba(12,12,13,0.86)'; g.beginPath(); g.roundRect(left ? PX[0] - w : 0, (PX[1] - h) / 2, w, h, 30); g.fill(); }
    g.textBaseline = 'middle'; g.textAlign = left ? 'right' : 'left'; g.lineJoin = 'round';
    const put = (t, x, y, size, color) => { g.font = `500 ${size}px Inter, sans-serif`; g.lineWidth = 13; g.strokeStyle = 'rgba(16,13,12,0.72)'; g.strokeText(t, x, y); g.fillStyle = color; g.fillText(t, x, y); return g.measureText(t).width + 18; };
    rows.forEach(([name, more], i) => { const y = PX[1] / 2 + (i - (rows.length - 1) / 2) * ROW * K, w = put(name, x, y, 54, '#f5eee6'); if (more) put(more, left ? x - w : x + w, y + 4, 40, '#d8cfc5'); });
    map.needsUpdate = true;
  }
  /** `want`: whether the hand is up; `head`: where the eyes are. */
  show(dt, want, head, state) {
    const { controller: c, side, text, ink } = this; this.on += ((want && c.spots.trigger ? 1 : 0) - this.on) * (1 - Math.exp(-dt * 9)); this.visible = this.on > 0.03 && c.visible; if (!this.visible) { if (!c.visible) this.on = 0; return; }
    text.material.opacity = ink.material.uniforms.uOn.value = this.on;
    // Facing the eyes, around the hand.
    Z.copy(head).sub(c.position).normalize(); X.set(0, 1, 0).cross(Z).normalize(); Y.crossVectors(Z, X);
    text.position.copy(c.position).addScaledVector(X, side * (OUT + W / 2)).addScaledVector(Y, MID); text.quaternion.setFromRotationMatrix(text.matrix.makeBasis(X, Y, Z));
    c.updateMatrixWorld(); const said = names(this.hand, state), all = SPOTS.filter((s) => said[s] && c.spots[s]).map((s) => { const p = c.spots[s].mid.clone().applyQuaternion(c.quaternion).add(c.position); return { s, p, y: _a.copy(p).sub(c.position).dot(Y) }; });
    // From top to bottom as they are seen. Two that are almost level keep their places.
    const before = this.order.split(','), rank = (o) => o.y + (before.length - before.indexOf(o.s)) * 0.0025; all.sort((a, b) => rank(b) - rank(a));
    const order = all.map((o) => o.s).join(), key = JSON.stringify([order, said, state.ship]); this.order = order; if (key !== this.key) { this.key = key; this.write(all.map((o) => said[o.s]), state.ship && !state.eye); }
    const { position: P, aTo: Q } = this.lines.attributes; let q = 0; const piece = (a, b) => { for (let i = 0; i < 4; i++) { a.toArray(P.array, 3 * (4 * q + i)); b.toArray(Q.array, 3 * (4 * q + i)); } q++; };
    all.forEach(({ p }, i) => {
      const y = MID + ((all.length - 1) / 2 - i) * ROW; _b.copy(c.position).addScaledVector(X, side * (OUT - 0.002)).addScaledVector(Y, y); // the end at its name
      const room = side * _d.copy(p).sub(c.position).dot(X), rise = Math.abs(_d.dot(Y) - y), bend = Math.min(OUT - 0.010, Math.max(room + 0.6 * rise, 0.040)); _e.copy(c.position).addScaledVector(X, side * bend).addScaledVector(Y, y); // level from the bend on
      piece(_c.copy(p), _e); piece(_e, _b); piece(p, p);
    });
    this.lines.setDrawRange(0, q * 6); P.needsUpdate = Q.needsUpdate = true;
  }
}
