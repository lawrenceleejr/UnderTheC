// What is made ready while one already looks at the title, or plays: nothing of it may stop a picture.
// A program belongs to what it draws into: three.js makes another one for the screen, or a headset, than for the picture that
// the lens works on. So each is made for where it will be used. Otherwise all of them are made twice, and the second time in the middle of a frame.
import { Group } from 'three';

/** What three.js draws with. On a flat screen all that ends up in the canvas itself is one finished picture, so the canvas needs no
 *  smooth edges of its own: on a phone they took some 100 MB. A headset asks what the canvas has, and does need them. */
export function context(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: true, stencil: false, powerPreference: 'high-performance' }); if (!gl) return null;
  const have = { ...gl.getContextAttributes(), alpha: false, antialias: true }; gl.getContextAttributes = () => have; return gl;
}

const wait = new Set(), breath = (ms = 0) => new Promise((r) => setTimeout(r, ms));
let began = 0, tries = 0, slow = 0;
/** True when a picture of the title is better left out. A slow machine would have no time left for what is made ready behind it, so there
 *  the title stands still until then. How long a picture takes one knows only once a pixel of it can be read. */
export function crowded(gl) {
  if (slow > 1) return true;
  if (began && tries++ < 6) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); slow = performance.now() - began > 150 ? slow + 1 : 0; } // one hitch is nothing
  began = performance.now(); return slow > 1;
}
/** Programs for these objects, as they will be needed for drawing into `target`. Few at a time, as the picture goes on beside it. */
async function programs(renderer, target, objects, camera, scene, few = objects.length) {
  for (let i = 0; i < objects.length; i += few) {
    while (target && renderer.xr.isPresenting) await breath(500); // not needed now, and nothing may hold up a headset
    const was = renderer.getRenderTarget(); renderer.setRenderTarget(target);
    const all = objects.slice(i, i + few).map((o) => renderer.compileAsync(o, camera, scene)); renderer.setRenderTarget(was);
    await Promise.all(all);
    // Where programs are not built side by side this waits for them, so there is a pause after each.
    for (const o of objects.slice(i, i + few)) o.traverse((m) => { const p = renderer.properties.get(m.material).currentProgram; if (p) wait.add(p); });
    let t = performance.now(); for (const p of wait) { wait.delete(p); p.getUniforms(); if (performance.now() - t > 8) { await breath(); t = performance.now(); } }
  }
}
const parts = (scene) => { const all = []; scene.traverse((o) => { if (o.material) all.push(o); }); return all; };
/** The same thing as it is drawn in a headset (piazza.js, make). */
const donned = (o) => (o.material.twin ? Object.create(o, { material: { value: o.material.twin } }) : o);
const alone = (o) => Object.assign(new Group(), { traverse: (f) => f(o) }); // without what hangs on it

/** For the first picture: what stands in the town, and the lens. */
export function firstPicture({ renderer, lens, camera }, scene) {
  const seen = []; scene.traverseVisible((o) => { if (o.material) seen.push(alone(o)); });
  const passes = Object.entries(lens.pass).map(([name, material]) => ({ name, o: alone(Object.assign(lens.quad.clone(), { material })) }));
  return Promise.all([programs(renderer, lens.sharp, seen, camera, scene), programs(renderer, lens.sharp, passes.filter((p) => p.name !== 'print').map((p) => p.o), lens.camera, lens.scene), programs(renderer, null, passes.filter((p) => p.name === 'print').map((p) => p.o), lens.camera, lens.scene)]);
}

/** Everything else. `worn`: there is a headset, and its pictures come first; the others then may take their time. */
export async function everything({ renderer, lens, camera, space }, scenes, worn, progress) {
  for (let left = 3; ; await breath(1500)) try { await space.load(); break; } catch (e) { if (!--left) throw e; } // a bad net gets another chance
  progress(0.5); const all = [scenes.walk, scenes.fly].map((s) => [s, parts(s)]), into = async (target) => { for (const [s, l] of all) await programs(renderer, target, l.map((o) => alone(target ? o : donned(o))), camera, s, 6); };
  for (const t of space.pictures) { renderer.initTexture(t); await breath(30); }
  await into(worn ? null : lens.sharp); progress(0.8); await space.build(renderer);
  if (worn) return () => into(lens.sharp);
}

/** Keeps the game in the browser for the next time (public/sw.js). `?keep` tries this without HTTPS. */
export function keepGame() {
  if (!import.meta.env.PROD || !navigator.serviceWorker || !(location.protocol === 'https:' || /[?&]keep\b/.test(location.search))) return;
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
}
