// What the ship of a headset costs to draw, in ms of this machine, beside the sky of the same run: node test/podcost.mjs. Needs `npm run build`.
import { chromium } from 'playwright';
import { preview } from 'vite';
const server = await preview({ preview: { port: 4300 + Math.floor(Math.random() * 500) }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 300, height: 200 } }); page.on('pageerror', (e) => console.log(e.stack)); page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 900)); });
await page.goto(server.resolvedUrls.local[0]); await page.waitForFunction('window.game?.ready', null, { timeout: 60000 });
console.log(await page.evaluate(() => {
  const { renderer, camera, fly, space } = game, gl = renderer.getContext(), px = new Uint8Array(4), sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); renderer.setAnimationLoop(null); renderer.setPixelRatio(1); fly.jobs = null;
  const t0 = performance.now(); fly.light(renderer, true); sync(); const made = Math.round(performance.now() - t0), Scene = camera.parent.constructor, S = new Scene(), D = new Scene(), cam = camera.clone(), out = { made }; S.add(fly.board, fly.pod); D.add(space.dome);
  cam.position.set(0, 0, 0); cam.fov = 97; cam.aspect = 1; cam.updateProjectionMatrix();
  for (const [name, x, y] of [['ahead', -0.12, 0], ['down', -0.8, 0], ['side', -0.1, 1.2], ['back', 0, 3.14]]) for (const n of [800, 200]) { // the small picture tells what the corners cost
    renderer.setSize(n, n, false); cam.rotation.set(x, y, 0, 'YXZ'); cam.updateMatrixWorld(); const T = { sky: [], board: [], pod: [], ship: [] };
    for (let r = 0; r < 9; r++) for (const k in T) { fly.board.visible = k !== 'pod'; fly.pod.visible = k !== 'board'; const t = performance.now(); renderer.render(k === 'sky' ? D : S, cam); sync(); T[k].push(performance.now() - t); }
    out[`${name} ${n}`] = Object.entries(T).map(([k, t]) => `${k} ${t.sort((a, b) => a - b)[2].toFixed(1)}`).join(', ');
  }
  return JSON.stringify({ ...out, triangles: [fly.board, fly.pod].map((m) => m.geometry.index.count / 3) }, null, 1);
}));
await browser.close(); await server.close(); process.exit();
