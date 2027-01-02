// What each part of the town costs in a headset, in ms of this machine: node test/town.mjs [size] ["x,z,yaw,pitch,c,speed" …]. Needs `npm run build`; DIST is another build, to compare.
import { chromium } from 'playwright';
import { preview } from 'vite';
const server = await preview({ build: { outDir: process.env.DIST || 'dist' }, preview: { port: 4300 + Math.floor(Math.random() * 500) }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 320, height: 200 } });
page.on('pageerror', (e) => console.log(e.stack)); page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 900)); });
await page.goto(server.resolvedUrls.local[0]); await page.waitForFunction('window.game?.ready', null, { timeout: 90000 });
const size = +(process.argv[2] ?? 700), views = process.argv.slice(3);
for (const view of views.length ? views : ['0,29,0,0,6,4', '0,10,0.5,-0.35,6,4', '-2,-34,2.6,0.12,6,4', '9,20,-0.9,0.1,1e8,0']) console.log(view, await page.evaluate(([at, size]) => {
  const { town, walk, renderer, camera, rel } = game, [x, z, yaw, pitch, c, v] = at.split(',').map(Number), gl = renderer.getContext(), scene = town.group.parent; renderer.setAnimationLoop(null);
  const u = town.solid.material.uniforms; u.uShafts.value = 0; u.uFine.value = 0; rel.uPost.value = 0; rel.uExposure.value = 0.7; town.warm?.(renderer); town.wear?.(true);
  const t = game.target ??= (() => { const a = town.solid.material, A = renderer.getRenderTarget.constructor; return new lensTarget(size, size); function lensTarget(w, h) { const q = game.lens.sharp.clone(); q.depthTexture = null; q.texture.type = 1009; q.samples = 4; q.setSize(w, h); return q; } })();
  camera.aspect = 1; camera.fov = 96; camera.updateProjectionMatrix(); camera.position.set(x, town.ground(x, z) + 1.65, z); camera.rotation.set(pitch, yaw, 0, 'YXZ'); town.time = 20;
  walk.w.set(-Math.sin(yaw) * v, 0, -Math.cos(yaw) * v); walk.gamma = Math.sqrt(1 + (v / c) ** 2); walk.beta.copy(walk.w).divideScalar(c * walk.gamma); walk.tell(camera.position, c); town.update(1e-4, c); town.setScreen(size, size);
  const s = town.solid.material, name = (m) => (m === town.solid ? 'solid' : m === town.dome ? 'sky' : m.renderOrder === -1 ? 'leaves' : m.geometry.attributes.iShape ? 'grass' : m.geometry.attributes.aShare ? 'leaves' : 'others'), all = []; scene.traverseVisible((m) => { if (m.material && m.type !== 'Group') all.push(m); });
  const px = new Uint8Array(4), once = () => { renderer.setRenderTarget(t); renderer.clear(); const T = performance.now(); renderer.render(scene, camera); renderer.readRenderTargetPixels(t, 0, 0, 1, 1, px); return performance.now() - T; }, best = () => { let b = 1e9; for (let i = 0; i < 7; i++) b = Math.min(b, once()); return b; };
  once(); const full = best(), { calls, triangles } = renderer.info.render, out = [`all ${full.toFixed(0)} ms, ${calls} calls, ${(triangles / 1000).toFixed(0)}k triangles`];
  for (const n of ['solid', 'sky', 'leaves', 'grass', 'others']) { const l = all.filter((m) => name(m) === n && m.visible); for (const m of l) m.visible = false; out.push(`without ${n} ${(full - best()).toFixed(0)} less, ${((triangles - renderer.info.render.triangles) / 1000).toFixed(0)}k`); for (const m of l) m.visible = true; }
  return out.join('; ');
}, [view, size]));
await browser.close(); await server.close(); process.exit();
