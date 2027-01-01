// Reads the town as scripts/pack.mjs wrote it: as small as it gets without losing a bit, and in parts that can be left out
// where nobody looks (parts.js). Both sides of every number code are in here, so that they cannot drift apart.

/** Small numbers of either sign as small numbers, and back. */
export const fold = (d) => ((d << 1) ^ (d >> 31)) >>> 0;
const open = (u) => (u >>> 1) ^ -(u & 1);
export const EDGES = 15, NEAR = 13; // how many edges and corners are remembered

/** Calls see(v, a, b) for every corner when it is first used, in order; a and b are corners of the same triangle that are known already, or −1. */
export function corners(index, count, see) {
  const known = new Uint8Array(count);
  for (let i = 0; i < index.length; i += 3) for (let k = 0; k < 3; k++) {
    const v = index[i + k]; if (known[v]) continue;
    known[v] = 1;
    const p = index[i + ((k + 1) % 3)], q = index[i + ((k + 2) % 3)], P = known[p] && p !== v, Q = known[q] && q !== v;
    see(v, P ? p : Q ? q : -1, P && Q && p !== q ? q : -1);
  }
}

/** Triangles: each shares an edge with one of the last, if it can, and brings one corner. */
function triangles(ops, ext, count) {
  const index = new Uint32Array(count), E = new Uint32Array(2 * (EDGES + 1)), V = new Uint32Array(NEAR + 1);
  let [o, x, next, e, v] = [0, 0, 0, 0, 0]; // e, v: where the last one is in its ring
  const edge = (a, b) => { e = (e + 1) % EDGES; E[2 * e] = a; E[2 * e + 1] = b; };
  const corner = (k) => {
    if (k && k < 15) return V[(v - k + 1 + NEAR) % NEAR];
    let c = next;
    if (!k) next++; else { let d = 0, s = 0, b; do { b = ext[x++]; d |= (b & 127) << s; s += 7; } while (b & 128); c = next - d; }
    v = (v + 1) % NEAR; V[v] = c; return c;
  };
  for (let i = 0; i < count; i += 3) {
    const op = ops[o++]; let a, b, c;
    if (op < 0xF0) { const k = (e - (op >> 4) + EDGES) % EDGES; b = E[2 * k]; a = E[2 * k + 1]; c = corner(op & 15); } else { const more = ops[o++]; a = corner(op & 15); b = corner(more >> 4); c = corner(more & 15); edge(a, b); }
    edge(b, c); edge(c, a);
    index[i] = a; index[i + 1] = b; index[i + 2] = c;
  }
  return index;
}

/** One number of each corner, as the step from what its neighbors say; in green and blue from that of the color before. */
function column(to, k, planes, pairs, wide, less) {
  const [lo, hi] = planes, n = lo.length, j = k - 1; let last = 0;
  for (let i = 0; i < n; i++) {
    const a = 4 * pairs[2 * i], b = 4 * pairs[2 * i + 1], v = 4 * i;
    let p = a >= 0 ? to[a + k] : last; if (less && a >= 0) p -= to[a + j];
    if (b >= 0) p = (p + to[b + k] - (less ? to[b + j] : 0)) >> 1;
    const u = wide ? lo[i] | (hi[i] << 8) : lo[i], x = p + ((u >>> 1) ^ -(u & 1)) + (less ? to[v + j] : 0);
    to[v + k] = x; last = less ? to[v + k] - to[v + j] : to[v + k];
  }
}
/** The same columns for the other side: [kind of number, name, which of 4, whether it is wide, whether it is a difference]. */
export const COLUMNS = [['pos', 0, 1, 0], ['pos', 1, 1, 0], ['pos', 2, 1, 0], ['pos', 3, 1, 0], ...[0, 1, 2, 3].map((k) => ['nor', k, 0, 0]), ...['col', 'gi'].flatMap((n) => [0, 1, 2, 3].map((k) => [n, k, 0, k === 1 || k === 2 ? 1 : 0]))];

/** Everything in the file: { info, map, parts, index, pos, nor, col, gi }. */
export function unpack(data) {
  const size = new Uint32Array(data, 0, 1)[0], head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size)));
  let at = 4 + size; const take = (n) => { const a = new Uint8Array(data, at, n); at += n; return a; };
  const { corners: n, index: ni, ops, ext, map } = head, index = triangles(take(ops), take(ext), ni), pairs = new Int32Array(2 * n);
  corners(index, n, (v, a, b) => { pairs[2 * v] = a; pairs[2 * v + 1] = b; });
  const out = { pos: new Int16Array(4 * n), nor: new Int8Array(4 * n), col: new Uint8Array(4 * n), gi: new Uint8Array(4 * n) };
  for (const [name, k, wide, less] of COLUMNS) column(out[name], k, wide ? [take(n), take(n)] : [take(n)], pairs, wide, less);
  // The maps, as steps along their rows, and those as steps from the row before.
  const grid = (W, H, wide) => {
    const lo = take(W * H), hi = wide && take(W * H), a = new (wide ? Int16Array : Uint8Array)(W * H);
    for (let i = 0; i < W * H; i++) { const x = i % W, l = x ? a[i - 1] : 0, u = i >= W ? a[i - W] : 0, c = x && i >= W ? a[i - W - 1] : 0; a[i] = l + u - c + open(wide ? lo[i] | (hi[i] << 8) : lo[i]); }
    return a;
  };
  map.heights = grid(map.W, map.H, true); map.room = grid(map.W, map.H, false); map.far.heights = grid(map.far.W, map.far.H, true);
  return { info: head.info, map, parts: head.parts, index, ...out };
}
