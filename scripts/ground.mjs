// Where one can walk: how high the ground is, and how much room there is around a body, measured on
// the finished world. node scripts/ground.mjs [--if-missing]
import { BARN } from '../src/barn.js';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { BufferAttribute, BufferGeometry, DoubleSide, Ray, Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const here = (p) => fileURLToPath(new URL(p, import.meta.url)), OUT = here('../public/ground.json');
const stamp = createHash('sha1').update(['./world.mjs', './ground.mjs'].map((f) => readFileSync(here(f))).join() + JSON.stringify(BARN)).digest('hex').slice(0, 12);
if (process.argv.includes('--if-missing') && existsSync(OUT) && JSON.parse(readFileSync(OUT)).stamp === stamp) process.exit(0);
const t0 = Date.now(), world = await import('./world.mjs'), m = world.mesh();
const geometry = new BufferGeometry();
geometry.setAttribute('position', new BufferAttribute(m.position, 3));
geometry.setIndex(new BufferAttribute(m.index, 1));
const bvh = new MeshBVH(geometry), ray = new Ray(new Vector3(), new Vector3(0, -1, 0)), p = new Vector3(), found = {};

const [G, W, H, X0, Z0] = [0.25, 641, 641, -80, -92], ROOM = 0.5; // m
const heights = new Int16Array(W * H), room = new Uint8Array(W * H);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const [x, z, k] = [X0 + i * G, Z0 + j * G, j * W + i], floor = world.ground(x, z);
  ray.origin.set(x, floor + 2.0, z); // from the height of a head, so that beams overhead do not count
  const hit = bvh.raycastFirst(ray, DoubleSide), y = hit ? hit.point.y : floor;
  heights[k] = Math.round(y * 100);
  // What is higher than a step is in the way. The ground itself is further off than ROOM.
  const base = y - floor < 0.6 ? y : floor;
  let near = ROOM;
  for (const up of [0.60, 1.05, 1.55]) { const c = bvh.closestPointToPoint(p.set(x, base + up, z), found, 0, near); if (c && c.distance < near) near = c.distance; }
  room[k] = Math.round((near / ROOM) * 255);
}
// Further out: every 2 m, and what stands there as circles.
const F = { G: 2, W: 249, H: 249, X0: -248, Z0: -260 }, land = new Int16Array(F.W * F.H);
for (let j = 0; j < F.H; j++) for (let i = 0; i < F.W; i++) { const [x, z] = [F.X0 + i * F.G, F.Z0 + j * F.G]; land[j * F.W + i] = Math.round(world.ground(x, z) * 100); }
const posts = world.POSTS.filter(([x, z]) => Math.abs(x) > 78 || z < -90 || z > 66).map((p) => p.map((v) => +v.toFixed(2)));
const pack = (a) => Buffer.from(a.buffer).toString('base64');
writeFileSync(OUT, JSON.stringify({ stamp, G, W, H, X0, Z0, ROOM, heights: pack(heights), room: pack(room), far: { ...F, heights: pack(land) }, posts }));
console.log(`ground: ${((Date.now() - t0) / 1000).toFixed(0)} s, ${(100 * room.filter((r) => r < 174).length / room.length).toFixed(1)} % taken`);
