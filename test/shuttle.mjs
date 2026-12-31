// Pictures of the ship that falls in: node test/shuttle.mjs [t …], t: how long it falls, in rs/c of the lab. NEAR=0.4: closer, in
// front of nothing, so that it is quick; SIDE=1: turned about it, in radians. Needs `npm run build`.
import { chromium } from 'playwright';
import { preview } from 'vite';
const qs = process.argv.slice(2).map(Number); if (!qs.length) qs.push(1, 6, 14);
const server = await preview({ preview: { port: 4960 + Math.floor(Math.random() * 900) }, logLevel: 'error' }), t0 = Date.now(), say = (...x) => console.log(((Date.now() - t0) / 1000).toFixed(1), ...x);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ ...(process.env.PHONE ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 720 } }), deviceScaleFactor: +(process.env.DSF ?? 1) });
page.on('pageerror', (e) => say(e.stack)); page.on('console', (m) => { if (m.type() === 'error') say(m.text().slice(0, 1500)); });
await page.goto(server.resolvedUrls.local[0]); await page.waitForFunction('window.game?.ready', null, { timeout: 60000 }); say('ready');
await page.evaluate(() => { game.pace.level = 8; game.pace.tick = () => false; game.dark = 1; game.set('open', true); game.goFly(0, 5); game.set('mesh', false); });
await page.waitForFunction('game.space.bodies[0].gone', null, { timeout: 60000 }); say('a hole');
await page.evaluate(([near, side]) => { const s = game.space; s.cross(s.bodies[0]); s.leave(); game.sunk = true; window.t0 = performance.now();
  if (!near) return;
  const was = s.outside.bind(s), V = (a) => s.shuttle.position.clone().set(...a); s.render = () => { s.dome.visible = false; };
  s.outside = (...a) => { was(...a); const w = s.watch, at = V(w.n).multiplyScalar((w.q ** (2 / 3) + w.tail ** (2 / 3)) / 2 * w.b.rs * 0.9).sub(V([0, 0, 0])), e = V(s.x.map((v, i) => v - w.b.x[i])).sub(at).multiplyScalar(near).applyAxisAngle(V(w.n), side); s.x = e.clone().add(at).toArray().map((v, i) => v + w.b.x[i]); s.turn.setFromRotationMatrix(s.shuttle.matrixWorld.clone().lookAt(e, V([0, 0, 0]), V(w.n))); };
}, [+(process.env.NEAR ?? 0), +(process.env.SIDE ?? 0)]);
await page.waitForFunction('game.space.shuttle.done', null, { timeout: 30000 }).catch(() => say('not done')); say('built in ms', await page.evaluate(() => performance.now() - window.t0), 'triangles', await page.evaluate(() => (game.space.shuttle.geometry.index?.count ?? 0) / 3));
for (const q of qs) {
  const f = await page.evaluate((v) => { const w = game.space.watch; w.lab = v[0]; w.t = v[1] || v[0] / 1.25; game.pace.level = v[2]; game.options = false; return game.frames; }, [q, +(process.env.T ?? 0), +(process.env.LEVEL ?? 5)]);
  if (process.env.FLY) { const [x, y, z, n] = process.env.FLY.split(',').map(Number); await page.evaluate(([x, y, z, n]) => { game.space.watch.free = true; for (let i = 0; i < n; i++) game.space.roam(0.05, { x, y, z }); }, [x, y, z, n]); }
  await page.waitForFunction((n) => game.frames > n + 2, f); await page.evaluate((o) => { game.options = o; }, !process.env.CLOCKS); const g = await page.evaluate(() => game.frames); await page.waitForFunction((n) => game.frames > n + 5, g);
  await page.addStyleTag({ content: '#options { opacity: 0 !important }' }); await page.screenshot({ path: `shots/look-ship${process.env.NAME ?? ''}${q}.png` }); say('picture', q);
}
await browser.close(); await server.close(); process.exit(0);
