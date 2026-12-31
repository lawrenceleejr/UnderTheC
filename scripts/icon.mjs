// The icon, computed: a galaxy almost behind a black hole. Its light comes round the hole on every
// side and would make an Einstein ring. As it stands a little to the left, the ring opens to a c. Each
// point of the picture is a light ray around a Schwarzschild hole. npm run icons → public/icons/ (smaller ones by ImageMagick)
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';

const S = 1024, SS = 3; // px, and rays per px along each side
/* Lengths in units of GM/c². The eye is far away; what lies behind is a plane at distance D past the hole. */
const D = 30, WIDE = +(process.argv[2] ?? 21); // half the picture, as impact parameter
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Where a ray with impact parameter b ends up behind the hole: distance from the axis, or null in the hole.
 *  Light from the side or from behind the eye comes from empty night, far out.  Exact: u'' = 3u² − u. */
function trace(b) {
  if (b < Math.sqrt(27) * 1.0001) return null;
  const H = 0.002; let [u, v, a] = [1e-4, Math.sqrt(1 / (b * b) - 1e-8 + 2e-12), Math.asin(b * 1e-4)];
  const f = (x) => 3 * x * x - x;
  let was = null;
  for (let i = 0; i < 20000; i++) {
    const k1 = f(u), k2 = f(u + (v * H) / 2), k3 = f(u + (v * H) / 2 + (k1 * H * H) / 4), k4 = f(u + v * H + (k2 * H * H) / 2);
    u += H * v + ((H * H) / 6) * (k1 + k2 + k3); v += (H / 6) * (k1 + 2 * k2 + 2 * k3 + k4); a += H;
    if (u <= 1e-5) return 70;
    // Along the line of sight, and across it: the angle runs from the eye round the hole.
    const z = -Math.cos(a) / u, x = Math.sin(a) / u;
    if (was && v < 0 && z >= D && was[0] < D) { const t = (D - was[0]) / (z - was[0]); return was[1] + (x - was[1]) * t; }
    was = [z, x];
  }
  return 70;
}
const N = 6000, LO = Math.sqrt(27), HI = WIDE * 1.5, table = Array.from({ length: N }, (_, i) => trace(LO + (HI - LO) * (i / (N - 1)) ** 2 + 1e-4));
const behind = (b) => { if (b <= LO) return null; const q = Math.sqrt((b - LO) / (HI - LO)) * (N - 1), i = Math.min(N - 2, Math.floor(q)); return table[i] === null || table[i + 1] === null ? null : table[i] + (table[i + 1] - table[i]) * (q - i); };

/* ---------- what is behind ---------- */
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const GAL = { x: -4.2, y: 0.5, turn: 1.75, flat: 0.72 }, size = 1.3;
const add = (o, c, k) => { o[0] += c[0] * k; o[1] += c[1] * k; o[2] += c[2] * k; };
const stars = Array.from({ length: 230 }, () => { const t = rnd(), w = rnd(); return { x: (rnd() * 2 - 1) * 44, y: (rnd() * 2 - 1) * 44, r: 0.13 + 0.16 * rnd(), k: 0.25 + 3.2 * t ** 7, c: w < 0.3 ? [1, 0.78, 0.55] : w < 0.6 ? [1, 0.96, 0.9] : [0.72, 0.84, 1] }; });
const grid = new Map();
for (const s of stars) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = `${Math.floor(s.x / 2) + i},${Math.floor(s.y / 2) + j}`; grid.set(k, [...(grid.get(k) ?? []), s]); }
function sky(x, y, o) {
  // Night, with a breath of teal and of rose.
  add(o, [0.0035, 0.0065, 0.0145], 1);
  add(o, [0.004, 0.022, 0.030], Math.exp(-((x - 16) ** 2 + (y + 13) ** 2) / 330));
  add(o, [0.024, 0.008, 0.022], Math.exp(-((x + 17) ** 2 + (y - 15) ** 2) / 300));
  for (const s of grid.get(`${Math.floor(x / 2)},${Math.floor(y / 2)}`) ?? []) { const d = ((x - s.x) ** 2 + (y - s.y) ** 2) / (s.r * s.r); if (d < 14) add(o, s.c, s.k * Math.exp(-d * 1.4)); }
  // The galaxy: a warm heart, two arms, gold going over to rose and blue.
  const [a, b] = [x - GAL.x, y - GAL.y], c = Math.cos(GAL.turn), s = Math.sin(GAL.turn), p = (a * c + b * s) / size, q = (b * c - a * s) / GAL.flat / size, r = Math.hypot(p, q);
  if (r > 20) return;
  const phi = Math.atan2(q, p), arm = 0.5 + 0.5 * Math.cos(2 * (phi - 1.9 * Math.log(r + 0.35))), disc = Math.exp(-r / 1.45);
  add(o, [1.0, 0.80, 0.50], 5.2 * Math.exp(-(r * r) / 0.42));
  add(o, [1.0, 0.56, 0.20], 1.9 * disc * (0.45 + 0.9 * arm));
  add(o, [0.35, 0.55, 1.0], 0.55 * Math.exp(-r / 2.5) * arm ** 2 * smooth(1.0, 3.2, r));
  add(o, [1.0, 0.32, 0.42], 0.35 * Math.exp(-(((r - 2.4) / 0.9) ** 2)) * arm ** 3);
}

/* ---------- the picture ---------- */
const light = new Float32Array(S * S * 3);
for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
  const o = [0, 0, 0];
  for (let m = 0; m < SS * SS; m++) {
    const x = (((i + ((m % SS) + 0.5) / SS) / S) * 2 - 1) * WIDE - 1.2, y = (1 - ((j + (Math.floor(m / SS) + 0.5) / SS) / S) * 2) * WIDE, b = Math.hypot(x, y), R = behind(b);
    if (R !== null) sky((x / b) * R, (y / b) * R, o);
  }
  for (let c = 0; c < 3; c++) light[(j * S + i) * 3 + c] = o[c] / (SS * SS);
}
/** Light that spreads in the glass: three times a box is almost a bell. */
function glow(src, r) {
  let a = Float32Array.from(src, (v) => Math.min(v, 6)), b = new Float32Array(a.length);
  for (let pass = 0; pass < 6; pass++) {
    const [dx, dy] = pass % 2 ? [S, 1] : [1, S];
    for (let l = 0; l < S; l++) for (let c = 0; c < 3; c++) { let s = 0; const at = (k) => a[(l * dy + Math.min(S - 1, Math.max(0, k)) * dx) * 3 + c]; for (let k = -r; k <= r; k++) s += at(k); for (let k = 0; k < S; k++) { b[(l * dy + k * dx) * 3 + c] = s / (2 * r + 1); s += at(k + r + 1) - at(k - r); } }
    [a, b] = [b, a];
  }
  return a;
}
const [near, far] = [glow(light, 7), glow(light, 44)], px = Buffer.alloc(S * (S * 3 + 1));
const film = (x) => { x *= 1.25; return Math.min(1, Math.max(0, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14))) ** (1 / 2.2); };
for (let j = 0; j < S; j++) for (let i = 0; i < S * 3; i++) { const k = j * S * 3 + i; px[j * (S * 3 + 1) + 1 + i] = Math.round(255 * film(light[k] * 0.80 + near[k] * 0.16 + far[k] * 0.13)); }

const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(d.length); c.writeUInt32BE(crc32(b)); return Buffer.concat([n, b, c]); };
const head = Buffer.alloc(13); head.writeUInt32BE(S, 0); head.writeUInt32BE(S, 4); head.set([8, 2, 0, 0, 0], 8);
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(px, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
mkdirSync(new URL('../public/icons/', import.meta.url), { recursive: true });
writeFileSync(new URL(`../public/icons/${process.argv[3] ?? 'icon'}-1024.png`, import.meta.url), png);
