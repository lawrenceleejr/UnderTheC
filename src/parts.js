// What is not in view is not drawn. Light cones bend straight lines, but the edges of the picture can still be taken back to
// the world exactly. A thing at r from my eye (world frame) is seen at q = r + β (A r·β + B |r|), see `boost` in glsl.js. It is
// inside of an edge with the normal n if n·q = m·r + b |r| ≥ 0, where m = n + A (n·β) β and b = B n·β. For all of a
// ball around r₀ with the radius ρ that is at most m·r₀ + |m| ρ + b |r₀| + |b| ρ: below 0, nothing of it can be seen.
import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three';
import { rel } from './glsl.js';

/** In a headset every picture is drawn twice and has to be there in time: whether one wears it, and how much of the grass and the leaves is drawn then, 0 to 1. */
export const sight = { worn: false, green: 1 };
const eye = new Vector3(), _n = new Vector3(), edges = new Float64Array(20); // of each: m, |m| + |b|, b
let who = null, when = -1;
/** Gets ready for the picture of this camera. Each eye of a headset has its own. */
function look(camera, { info }) {
  if (camera === who && info.render.frame === when) return;
  who = camera; when = info.render.frame;
  const e = camera.projectionMatrix.elements, B = rel.uBeta.value, g = rel.uGamma.value, see = rel.uSee.value, k = g / (g + 1), A = k * (g * see - (1 - see));
  eye.setFromMatrixPosition(camera.matrixWorld); _n.copy(eye).sub(rel.uHead.value); eye.addScaledVector(B, _n.dot(B) * g * k);
  for (let i = 0; i < 4; i++) {
    const s = i % 2 ? -1 : 1, n = i < 2 ? _n.set(s * e[0], 0, s * e[8] - 1) : _n.set(0, s * e[5], s * e[9] - 1);
    n.normalize().transformDirection(camera.matrixWorld);
    const t = n.dot(B), b = g * see * t; n.addScaledVector(B, A * t);
    edges[5 * i] = n.x; edges[5 * i + 1] = n.y; edges[5 * i + 2] = n.z; edges[5 * i + 3] = n.length() + Math.abs(b); edges[5 * i + 4] = b;
  }
}
/** Writes into out[i] how far away the nearest point of ball i is, at least, or −1e9 if none of it is in view. In arrays, so that nothing is thrown away in a frame. */
function measure(balls, i, out) {
  const x = balls[4 * i] - eye.x, y = balls[4 * i + 1] - eye.y, z = balls[4 * i + 2] - eye.z, r = balls[4 * i + 3], l = Math.sqrt(x * x + y * y + z * z);
  out[i] = l - r;
  for (let k = 0; k < 20; k += 5) if (edges[k] * x + edges[k + 1] * y + edges[k + 2] * z + edges[k + 3] * r + edges[k + 4] * l < 0) { out[i] = -1e9; return; }
}

/** Draws of a mesh only the `parts` in view, each [start, count, x, y, z, radius]: the nearest first, as what is behind them then costs nothing. */
export function inParts(mesh, parts) {
  const n = parts.length, balls = Float64Array.from(parts.flatMap((p) => p.slice(2))), from = Int32Array.from(parts, (p) => p[0]), size = Int32Array.from(parts, (p) => p[1]);
  const away = new Float64Array(n), order = new Int32Array(n), starts = new Int32Array(n), counts = new Int32Array(n), range = mesh.geometry.drawRange;
  let many, seen = 0;
  mesh.onBeforeRender = (renderer, scene, camera) => {
    look(camera, renderer); seen = 0;
    for (let i = 0; i < n; i++) { measure(balls, i, away); if (away[i] > -1e8) { let j = seen++; while (j && away[order[j - 1]] > away[i]) { order[j] = order[j - 1]; j--; } order[j] = i; } }
    range.start = seen ? from[order[0]] : 0; range.count = seen ? size[order[0]] : 0;
  };
  // All is set up for the first one; the others follow in one go.
  mesh.onAfterRender = (renderer) => {
    const gl = renderer.getContext(); let sum = 0; range.start = 0; range.count = Infinity;
    for (let i = 1; i < seen; i++) { starts[i - 1] = 4 * from[order[i]]; sum += counts[i - 1] = size[order[i]]; }
    many ??= gl.getExtension('WEBGL_multi_draw') ?? false;
    if (seen < 2) return;
    if (many) many.multiDrawElementsWEBGL(gl.TRIANGLES, counts, 0, gl.UNSIGNED_INT, starts, 0, seen - 1); else for (let i = 0; i < seen - 1; i++) gl.drawElements(gl.TRIANGLES, counts[i], gl.UNSIGNED_INT, starts[i]);
    renderer.info.update(sum, gl.TRIANGLES, 1);
  };
}
/** Draws a mesh only if its ball is in view, and further off than `plain` m only its indices from `cut` on. */
export function inView(mesh, [x, y, z, r], cut, plain) {
  const g = mesh.geometry, all = g.index.count, many = g.instanceCount, ball = Float64Array.of(x, y, z, r), away = new Float64Array(1); g.boundingSphere = new Sphere(new Vector3(x, y, z), r); // what is near is drawn first
  mesh.onBeforeRender = (renderer, scene, camera) => { look(camera, renderer); measure(ball, 0, away); const less = away[0] > plain; g.instanceCount = away[0] < -1e8 ? 0 : sight.worn ? Math.ceil(many * sight.green) : many; g.drawRange.start = less ? cut : 0; g.drawRange.count = less ? all - cut : cut; };
}
/** The same for a thing that moves: in the world it is at `at` when my eye sees it, goes with b (over c), and is no larger than r. What I see is where it was: at p − b l,
 *  where l is how far away that is, and that maps any two of its points at most 1/(1 − |b|) as far from each other.
 *  `from`, `to`: m, only when it is as far away as this; in a headset, where a coarser one stands for it further off. */
export function inViewMoving(mesh, at, b, r, from = -1e8, to = 1e9) {
  const range = mesh.geometry.drawRange, ball = new Float64Array(4), away = new Float64Array(1);
  mesh.onBeforeRender = (renderer, scene, camera) => {
    look(camera, renderer); if (rel.uSee.value !== 1) { if (from > 0) range.count = 0; return; } // what rulers find is somewhere else
    _n.copy(at).sub(eye); const t = _n.dot(b), a = 1 - b.dot(b), l = (Math.sqrt(t * t + a * _n.dot(_n)) - t) / a;
    ball[0] = at.x - b.x * l; ball[1] = at.y - b.y * l; ball[2] = at.z - b.z * l; ball[3] = r / (1 - b.length());
    measure(ball, 0, away); if (away[0] < from || (sight.worn && away[0] >= to)) range.count = 0;
  };
  mesh.onAfterRender = () => { range.count = Infinity; }; // others draw the same shape
}
/** The same shape with fewer triangles, for far away: corners in the same cube of `cell` m that look the same way and have the same color become one. */
export function coarser(g, cell) {
  const names = ['position', 'normal', 'aCol'], from = names.map((k) => g.attributes[k]), to = [[], [], []], known = new Map(), places = new Map(), index = [], at = new Int32Array(from[0].count), where = new Int32Array(from[0].count), x = new Vector3();
  for (let i = 0; i < at.length; i++) {
    const cube = [0, 1, 2].reduce((s, k) => s * 4096 + Math.round(from[0].getComponent(i, k) / cell) + 2048, 0); if (!places.has(cube)) places.set(cube, i); where[i] = places.get(cube);
    const look = `${where[i]} ${[0, 1, 2].map((k) => Math.round(from[1].getComponent(i, k) * 1.5))} ${[0, 1, 2, 3].map((k) => Math.round(from[2].getComponent(i, k) * 12))}`; let n = known.get(look);
    if (n === undefined) { known.set(look, n = known.size); to[0].push(...x.fromBufferAttribute(from[0], where[i])); to[1].push(...x.fromBufferAttribute(from[1], i)); for (let k = 0; k < 4; k++) to[2].push(from[2].getComponent(i, k)); }
    at[i] = n;
  }
  const { array, count } = g.index; for (let i = 0; i < count; i += 3) { const [a, b, c] = [array[i], array[i + 1], array[i + 2]]; if (where[a] !== where[b] && where[b] !== where[c] && where[c] !== where[a]) index.push(at[a], at[b], at[c]); }
  const out = new BufferGeometry(); names.forEach((k, i) => out.setAttribute(k, new BufferAttribute(new Float32Array(to[i]), i < 2 ? 3 : 4))); out.setIndex(index); return out;
}
