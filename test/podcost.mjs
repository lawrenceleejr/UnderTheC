// What the pod of a headset costs to draw, in ms of this machine, looking back: node test/podcost.mjs. Needs `npm run build`.
import { chromium } from 'playwright';
import { preview } from 'vite';
const server = await preview({ preview: { port: 4300 + Math.floor(Math.random() * 500) }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 1000 } }); page.on('pageerror', (e) => console.log(e.stack)); page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 900)); });
await page.goto(server.resolvedUrls.local[0]); await page.waitForFunction('window.game?.ready', null, { timeout: 40000 });
console.log(await page.evaluate(() => {
  const { renderer, camera, fly } = game, gl = renderer.getContext(), px = new Uint8Array(4); renderer.setAnimationLoop(null); renderer.setPixelRatio(1); renderer.setSize(1000, 1000, false);
  const t0 = performance.now(); fly.pod?.light(renderer, [fly.board]); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const built = performance.now() - t0, pod = fly.pod ?? fly.cabin.children.at(-1);
  pod.visible = true; const S = new camera.parent.constructor(), cam = camera.clone(); cam.position.set(0, 0, 0); cam.fov = 95; cam.aspect = 1; cam.updateProjectionMatrix();
  const scene = Object.assign(pod, { parent: null }), out = [];
  for (const yaw of [Math.PI, 1.3]) { cam.rotation.set(0, yaw, 0); cam.updateMatrixWorld(); const T = []; for (let i = 0; i < 9; i++) { const t = performance.now(); renderer.render(scene, cam); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); T.push(performance.now() - t); } out.push(Math.round(T.sort((a, b) => a - b)[4])); }
  return JSON.stringify({ ms: out, triangles: renderer.info.render.triangles, built: Math.round(built) });
}));
await browser.close(); await server.close(); process.exit();
