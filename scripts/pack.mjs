// Makes one small file, public/world.pack, of all that the bake found. Nothing is lost: the same corners, in another order.
// Triangles are put into parts that lie close together, so that only the parts in view are drawn, and one after the other
// so that a graphics chip can use most corners twice. The build and `npm run dev` call this (vite.config.js).
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { COLUMNS, corners, EDGES, fold, NEAR, unpack } from '../src/unpack.js';
import { HALF } from '../src/daylight.js';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const FROM = ['world.bin.gz', 'world.json', 'ground.json'].map((f) => here(`../public/${f}`)), OUT = here('../public/world.pack');
const MOST = 4000, CACHE = 16; // triangles in a part; corners that any chip remembers

/** Packs again only when something has changed. False when the bake is missing. */
export function pack(always = false) {
  if (!FROM.every(existsSync)) return existsSync(OUT);
  const old = (f) => statSync(f).mtimeMs <= statSync(OUT).mtimeMs;
  if (!always && existsSync(OUT) && [...FROM, here('./pack.mjs'), here('../src/unpack.js')].every(old)) return true;
  const raw = gunzipSync(readFileSync(FROM[0])), b = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length), [nv, all] = new Uint32Array(b, 0, 2);
  let at = 8; const take = (T, n) => { const a = new T(b, at, n); at += a.byteLength; return a; };
  const was = { pos: take(Int16Array, nv * 4), nor: take(Int8Array, nv * 4), col: take(Uint8Array, nv * 4), gi: take(Uint8Array, nv * 4) }, index = take(Uint32Array, all);
  const X = new Float64Array(nv * 3); for (let v = 0; v < nv; v++) { const k = (was.pos[v * 4 + 3] > 50 ? 2 : 1) * HALF / 32767; for (let c = 0; c < 3; c++) X[v * 3 + c] = was.pos[v * 4 + c] * k; }

  // Triangles without an area are never seen.
  const same = (p, q) => [0, 1, 2].every((c) => X[p * 3 + c] === X[q * 3 + c]), list = [];
  for (let t = 0; t < all; t += 3) if (!same(index[t], index[t + 1]) && !same(index[t + 1], index[t + 2]) && !same(index[t], index[t + 2])) list.push(t);
  const mid = (t, c) => X[index[t] * 3 + c] + X[index[t + 1] * 3 + c] + X[index[t + 2] * 3 + c], parts = [];
  const split = (l) => {
    if (l.length <= MOST) return void parts.push(l);
    const wide = [0, 1, 2].map((c) => { let [lo, hi] = [1e9, -1e9]; for (const t of l) { const m = mid(t, c); lo = Math.min(lo, m); hi = Math.max(hi, m); } return hi - lo; }), c = wide.indexOf(Math.max(...wide));
    l.sort((p, q) => mid(p, c) - mid(q, c)); split(l.slice(0, l.length >> 1)); split(l.slice(l.length >> 1));
  };
  split(list);

  const J = [], name = new Int32Array(nv).fill(-1), from = [], spheres = [];
  for (const l of parts) {
    const order = fans(l, index), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], start = J.length;
    for (const v of order) { if (name[v] < 0) { name[v] = from.length; from.push(v); } J.push(name[v]); for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], X[v * 3 + c]); hi[c] = Math.max(hi[c], X[v * 3 + c]); } }
    const m = lo.map((x, c) => (x + hi[c]) / 2); let r = 0; for (const v of order) r = Math.max(r, Math.hypot(...m.map((x, c) => x - X[v * 3 + c])));
    spheres.push([start, order.length, ...[...m, r + 0.01].map((x) => +x.toFixed(2))]);
  }

  const ops = [], ext = [];
  {
    const E = [], V = []; let next = 0;
    const edge = (p, q) => { E.unshift([p, q]); E.length = Math.min(E.length, EDGES); };
    const corner = (v) => {
      const k = V.indexOf(v); if (k >= 0) return k + 1;
      V.unshift(v); V.length = Math.min(V.length, NEAR); if (v === next) { next++; return 0; }
      let d = next - v; while (d > 127) { ext.push((d & 127) | 128); d >>>= 7; } ext.push(d); return 15;
    };
    for (let i = 0; i < J.length; i += 3) {
      const t = J.slice(i, i + 3); let hit = -1, r = 0;
      for (let e = 0; e < E.length && hit < 0; e++) for (let q = 0; q < 3; q++) if (E[e][0] === t[(q + 1) % 3] && E[e][1] === t[q]) { hit = e; r = q; break; }
      const [p, q, s] = [t[r], t[(r + 1) % 3], t[(r + 2) % 3]];
      if (hit >= 0) ops.push((hit << 4) | corner(s)); else { const k = [p, q, s].map(corner); ops.push(0xF0 | k[0], (k[1] << 4) | k[2]); edge(p, q); }
      edge(q, s); edge(s, p); [J[i], J[i + 1], J[i + 2]] = [p, q, s];
    }
  }
  const n = from.length, pairs = new Int32Array(2 * n); corners(J, n, (v, p, q) => { pairs[2 * v] = p; pairs[2 * v + 1] = q; });
  const planes = COLUMNS.flatMap(([kind, k, wide, less]) => {
    const f = (v) => was[kind][from[v] * 4 + k] - (less ? was[kind][from[v] * 4 + k - 1] : 0), lo = new Uint8Array(n), hi = new Uint8Array(n);
    for (let v = 0; v < n; v++) { const [a, c] = [pairs[2 * v], pairs[2 * v + 1]], p = c >= 0 ? (f(a) + f(c)) >> 1 : a >= 0 ? f(a) : v ? f(v - 1) : 0, s = wide ? 16 : 24, u = fold(((f(v) - p) << s) >> s); lo[v] = u; hi[v] = u >> 8; }
    return wide ? [lo, hi] : [lo];
  });
  const info = JSON.parse(readFileSync(FROM[1])), map = JSON.parse(readFileSync(FROM[2])), bytes = (t) => Uint8Array.from(Buffer.from(t, 'base64'));
  const grid = (a, W, wide) => { const lo = new Uint8Array(a.length), hi = new Uint8Array(a.length); a.forEach((h, i) => { const x = i % W, s = wide ? 16 : 24, u = fold(((h - (x ? a[i - 1] : 0) - (i >= W ? a[i - W] : 0) + (x && i >= W ? a[i - W - 1] : 0)) << s) >> s); lo[i] = u; hi[i] = u >> 8; }); return wide ? [lo, hi] : [lo]; };
  const maps = { heights: new Int16Array(bytes(map.heights).buffer), room: bytes(map.room), far: new Int16Array(bytes(map.far.heights).buffer) };
  const more = [...grid(maps.heights, map.W, true), ...grid(maps.room, map.W, false), ...grid(maps.far, map.far.W, true)];
  delete map.heights; delete map.room; delete map.far.heights;
  const head = Buffer.from(JSON.stringify({ corners: n, index: J.length, ops: ops.length, ext: ext.length, info, map, parts: spheres }));
  const file = Buffer.concat([Buffer.from(Uint32Array.of(head.length).buffer), head, ...[ops, ext, ...planes, ...more].map((a) => Buffer.from(a))]), zipped = gzipSync(file, { level: 9 });

  // Read it back before anybody else does.
  const back = unpack(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));
  for (const k in was) for (let v = 0; v < n; v++) for (let c = 0; c < 4; c++) if (back[k][v * 4 + c] !== was[k][from[v] * 4 + c]) throw new Error(`world.pack: ${k} of corner ${v} is wrong`);
  if (!J.every((v, i) => back.index[i] === v)) throw new Error('world.pack: a triangle is wrong');
  if (![[back.map.heights, maps.heights], [back.map.room, maps.room], [back.map.far.heights, maps.far]].every(([p, q]) => p.length === q.length && p.every((x, i) => x === q[i]))) throw new Error('world.pack: the map is wrong');
  writeFileSync(OUT, zipped);
  console.log(`packed the town: ${n} corners, ${J.length / 3} triangles in ${spheres.length} parts, ${(zipped.length / 1e6).toFixed(2)} MB`);
  return true;
}

/** The triangles of a part in an order in which corners come again soon (Sander, Nehab and Barczak 2007). */
function fans(list, index) {
  const at = new Map(); for (const t of list) for (let k = 0; k < 3; k++) { const v = index[t + k]; (at.get(v) ?? at.set(v, []).get(v)).push(t); }
  const left = new Map([...at].map(([v, l]) => [v, l.length])), done = new Set(), seen = new Map(), out = [], dead = [], all = [...at.keys()];
  let [time, next, v] = [CACHE + 1, 0, all[0]];
  while (v !== undefined) {
    const near = new Set();
    for (const t of at.get(v)) if (!done.has(t)) { done.add(t); for (let k = 0; k < 3; k++) { const q = index[t + k]; out.push(q); dead.push(q); near.add(q); left.set(q, left.get(q) - 1); if (time - (seen.get(q) ?? -99) > CACHE) seen.set(q, time++); } }
    let best = -1; v = undefined;
    for (const q of near) if (left.get(q) > 0) { const age = time - seen.get(q), p = age + 2 * left.get(q) <= CACHE ? age : 0; if (p > best) { best = p; v = q; } }
    while (v === undefined && dead.length) { const q = dead.pop(); if (left.get(q) > 0) v = q; }
    while (v === undefined && next < all.length) { const q = all[next++]; if (left.get(q) > 0) v = q; }
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) pack(true);
