// Pictures of the clocks: node test/clock.mjs town|probe [seconds after launch]. Needs `npm run build`.
import { chromium } from 'playwright';
import { preview } from 'vite';
const server = await preview({ preview: { port: 4300 + Math.floor(Math.random() * 500) }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 900, height: 560 }, deviceScaleFactor: +(process.env.DSF ?? 1) });
page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 1200)); }); page.on('pageerror', (e) => console.log(e.stack));
await page.goto(server.resolvedUrls.local[0]); await page.waitForFunction('window.game?.ready || document.getElementById("error").textContent', null, { timeout: 60000 });
await page.evaluate((l) => { game.pace.level = l; game.pace.tick = () => false; game.dark = 1; game.set('hints', false); }, +(process.env.LEVEL ?? 4));
const frames = (n) => page.evaluate((k) => new Promise((r) => { const to = game.frames + k, f = () => (game.frames >= to ? r() : setTimeout(f, 8)); f(); }), n);
for (const what of process.argv.slice(2)) {
  if (what === 'town') { await page.evaluate(() => { game.goWalk(); game.dark = 1; }); await frames(4); await page.evaluate(() => { let c; game.town.group.traverse((m) => { c ??= m.geometry?.attributes.iClock; }); const near = [...Array(c.count)].map((_, i) => [0, 1, 2, 3].map((k) => c.array[4 * i + k])).filter((q) => q[1] < 5)[0]; const [x, y, z, a] = near; game.walk.x.x = x + 2.6 * Math.sin(a) + 0.7 * Math.cos(a); game.walk.x.z = z + 2.6 * Math.cos(a) - 0.7 * Math.sin(a); game.walk.yaw = a + 0.26; game.walk.pitch = 0.42; window.near = near; }); await frames(12); }
  else { await page.evaluate(() => { game.set('open', true); game.goFly(1, 2); game.dark = 1; }); await frames(6); await page.evaluate(() => game.act('launch', true)); await page.waitForFunction((t) => (game.space.probe.seen?.tau ?? 0) > 0 && (window.t0 ??= performance.now()) + t * 1000 < performance.now(), +what); await page.evaluate(() => { game.options = true; }); await frames(6); }
  await page.waitForTimeout(500); await page.screenshot({ path: `shots/look-clock-${what}.png` }); console.log(what, await page.evaluate(() => JSON.stringify([window.near, game.walk.x.toArray(), game.space.probe.scale])));
}
await browser.close(); await server.close(); process.exit();
