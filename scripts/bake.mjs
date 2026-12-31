// Gathers the bounced light for every corner of the world and packs both into one file.
//   node scripts/bake.mjs [--if-missing] [--rays 256]
// Sun, sky and the lamps of the arcade, and two bounces of all of them.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { existsSync, writeFileSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { BufferGeometry, BufferAttribute, Ray, Vector3, DoubleSide } from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { SUN, KEY, LAMP, HALF, GI_MAX, heaven } from '../src/daylight.js';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const OUT = here('../public/world.bin.gz');

if (isMainThread) {
  const t0 = Date.now();
  // Bake again only when something that matters has changed.
  const stamp = createHash('sha1').update(['./world.mjs', './bake.mjs', '../src/daylight.js'].map((f) => readFileSync(here(f))).join()).digest('hex').slice(0, 12);
  const mark = here('../public/world.json');
  if (process.argv.includes('--if-missing') && existsSync(OUT) && existsSync(mark) && JSON.parse(readFileSync(mark)).stamp === stamp) process.exit(0);
  const world = await import('./world.mjs');
  const m = world.mesh();
  const nv = m.material.length;
  console.log(`world: ${nv} corners, ${m.index.length / 3} triangles`);
  const share = (a) => { const s = new a.constructor(new SharedArrayBuffer(a.byteLength)); s.set(a); return s; };
  const data = { position: share(m.position), normal: share(m.normal), color: share(m.color), index: share(m.index), gi: share(new Float32Array(nv * 3)), next: share(new Float32Array(nv * 4)), sun: share(new Float32Array(nv)), lamp: share(new Float32Array(nv)), lamps: world.LAMPS, at: share(new Int32Array(1)), rays: +(process.argv[process.argv.indexOf('--rays') + 1] || 0) || 256 };
  const n = Math.min(8, availableParallelism());
  const workers = Array.from({ length: n }, () => new Worker(fileURLToPath(import.meta.url), { workerData: data }));
  const run = (job) => { data.at[0] = 0; return Promise.all(workers.map((w) => new Promise((ok, no) => { w.once('message', ok); w.once('error', no); w.postMessage(job); }))); };
  await run('sun');
  // Neighbours share what little noise is left.
  const smooth = () => {
    const [sum, w] = [new Float32Array(nv * 4), new Float32Array(nv)];
    const { index: I, normal: N, next } = data;
    for (let i = 0; i < I.length; i += 3) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
      const [p, q] = [I[i + a], I[i + b]];
      const k = Math.max(0, N[p * 3] * N[q * 3] + N[p * 3 + 1] * N[q * 3 + 1] + N[p * 3 + 2] * N[q * 3 + 2]) ** 8 * (a === b ? 1 : 0.6);
      for (let c = 0; c < 4; c++) sum[p * 4 + c] += k * next[q * 4 + c];
      w[p] += k;
    }
    for (let v = 0; v < nv; v++) if (w[v]) for (let c = 0; c < 4; c++) next[v * 4 + c] = sum[v * 4 + c] / w[v];
  };
  for (let bounce = 1; bounce <= 2; bounce++) {
    await run('gather');
    smooth();
    for (let v = 0; v < nv; v++) for (let c = 0; c < 3; c++) data.gi[v * 3 + c] = data.next[v * 4 + c];
    console.log(`bounce ${bounce}: ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  for (const w of workers) w.terminate();

  const pos = new Int16Array(nv * 4), nor = new Int8Array(nv * 4), col = new Uint8Array(nv * 4), gi = new Uint8Array(nv * 4);
  for (let v = 0; v < nv; v++) {
    for (let c = 0; c < 3; c++) {
      pos[v * 4 + c] = Math.round((m.position[v * 3 + c] / HALF) * 32767);
      nor[v * 4 + c] = Math.round(m.normal[v * 3 + c] * 127);
      col[v * 4 + c] = Math.round(Math.sqrt(m.color[v * 4 + c]) * 255);
      gi[v * 4 + c] = Math.round(Math.sqrt(Math.min(1, (data.gi[v * 3 + c] + LAMP[c] * data.lamp[v]) / GI_MAX)) * 255);
    }
    pos[v * 4 + 3] = m.material[v];
    col[v * 4 + 3] = Math.round(m.color[v * 4 + 3] * 255);
    gi[v * 4 + 3] = Math.round(Math.min(1, data.next[v * 4 + 3]) * 255);
  }
  const head = new Uint32Array([nv, m.index.length]);
  const bytes = Buffer.concat([head, pos, nor, col, gi, m.index].map((a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength)));
  const zipped = gzipSync(bytes, { level: 9 });
  writeFileSync(OUT, zipped);
  // How high one can stand, for walking and for things that need the ground: a grid of heights.
  const G = 0.5, W = 220, H = 260, X0 = -55, Z0 = -90;
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(m.position, 3));
  geometry.setIndex(new BufferAttribute(m.index, 1));
  const bvh = new MeshBVH(geometry);
  const heights = [];
  const solid = [];
  const ray = new Ray(new Vector3(), new Vector3(0, -1, 0));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const [x, z] = [X0 + i * G, Z0 + j * G];
    ray.origin.set(x, 2.1, z); // from the height of a head, so that beams overhead do not count
    ray.direction.set(0, -1, 0);
    const hit = bvh.raycastFirst(ray, DoubleSide);
    heights.push(hit ? +hit.point.y.toFixed(2) : +world.ground(x, z).toFixed(2));
    // Something in the way between knee and head: sideways rays that hit close by.
    let near = 0;
    for (const y of [0.9, 1.5]) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      ray.origin.set(x, Math.max(world.ground(x, z), 0.2) + y, z);
      ray.direction.set(a, 0, b);
      const h = bvh.raycastFirst(ray, DoubleSide, 0, 0.32);
      if (h) near = 1;
    }
    solid.push(near);
  }
  writeFileSync(mark, JSON.stringify({ stamp, corners: nv, track: world.TRACK, triangles: m.index.length / 3, clocks: world.CLOCKS, plaza: world.PLAZA, tower: world.TOWER, grid: { G, W, H, X0, Z0, heights, solid: solid.join('') } }));
  console.log(`wrote ${(zipped.length / 1e6).toFixed(2)} MB in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  process.exit(0);
} else {
  const { position: P, normal: N, color: C, index: I, gi, next, sun, lamp, lamps, at, rays } = workerData;
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(P, 3));
  geometry.setIndex(new BufferAttribute(new Uint32Array(I), 1)); // a copy: the tree sorts it
  const bvh = new MeshBVH(geometry);
  const index = geometry.index.array;
  const ray = new Ray(new Vector3(), new Vector3());
  const nv = P.length / 3;
  const start = (v, d) => { ray.origin.set(P[v * 3] + N[v * 3] * 0.015, P[v * 3 + 1] + N[v * 3 + 1] * 0.015, P[v * 3 + 2] + N[v * 3 + 2] * 0.015); ray.direction.set(...d); };
  const jobs = {
    sun(v) {
      const k = N[v * 3] * SUN[0] + N[v * 3 + 1] * SUN[1] + N[v * 3 + 2] * SUN[2];
      // The lamps nearby, each if it is in sight.
      for (const l of lamps) {
        const d = [l[0] - P[v * 3], l[1] - P[v * 3 + 1], l[2] - P[v * 3 + 2]], r = Math.hypot(...d);
        if (r > 9 || r < 0.25) continue;
        const u = d.map((x) => x / r), f = u[0] * N[v * 3] + u[1] * N[v * 3 + 1] + u[2] * N[v * 3 + 2];
        if (f <= 0) continue;
        start(v, u);
        if (!bvh.raycastFirst(ray, DoubleSide, 0, r - 0.22)) lamp[v] += (f / (r * r + 0.05)) * (1 - r / 9);
      }
      if (k <= 0) { sun[v] = 0; return; }
      start(v, SUN);
      sun[v] = bvh.raycastFirst(ray, DoubleSide) ? 0 : k;
    },
    gather(v) {
      const n = [N[v * 3], N[v * 3 + 1], N[v * 3 + 2]];
      const s = n[2] >= 0 ? 1 : -1, a = -1 / (s + n[2]), b = n[0] * n[1] * a;
      const [T, B] = [[1 + s * n[0] * n[0] * a, s * b, -s * n[0]], [b, s + n[1] * n[1] * a, -n[1]]];
      const out = [0, 0, 0];
      let open = 0;
      const [r1, r2] = [Math.random(), Math.random()];
      for (let i = 0; i < rays; i++) {
        const u = (i + r1) / rays, f = 6.283185 * ((i * 0.6180339887 + r2) % 1);
        const [r, z] = [Math.sqrt(u), Math.sqrt(1 - u)], [x, y] = [r * Math.cos(f), r * Math.sin(f)];
        const d = [0, 1, 2].map((c) => T[c] * x + B[c] * y + n[c] * z);
        start(v, d);
        const hit = bvh.raycastFirst(ray, DoubleSide);
        if (!hit) { open++; const w = heaven(d); for (let c = 0; c < 3; c++) out[c] += w[c]; continue; }
        open += Math.min(1, hit.distance / 6);
        const h = hit.faceIndex * 3;
        // Light at the nearest corner of the face will do.
        const p = hit.point;
        let best = 0, near = Infinity;
        for (let j = 0; j < 3; j++) { const q = index[h + j] * 3; const e = (P[q] - p.x) ** 2 + (P[q + 1] - p.y) ** 2 + (P[q + 2] - p.z) ** 2; if (e < near) { near = e; best = index[h + j]; } }
        for (let c = 0; c < 3; c++) out[c] += C[best * 4 + c] * (KEY[c] * sun[best] + LAMP[c] * lamp[best] + gi[best * 3 + c]);
      }
      for (let c = 0; c < 3; c++) next[v * 4 + c] = out[c] / rays;
      next[v * 4 + 3] = open / rays;
    },
  };
  parentPort.on('message', (job) => {
    for (;;) { const from = Atomics.add(at, 0, 512); if (from >= nv) break; for (let v = from; v < Math.min(nv, from + 512); v++) jobs[job](v); }
    parentPort.postMessage('done');
  });
}
