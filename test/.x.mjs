import { chromium, devices } from 'playwright'; import { preview } from 'vite';
const tag = process.argv[2], level = +(process.argv[3] ?? 4);
const server = await preview({ preview: { port: 4300 + Math.floor(Math.random() * 500) }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ ...devices['iPhone 14'], defaultBrowserType: undefined })).newPage(); page.on('pageerror', (e) => console.log(e.stack));
await page.goto(server.resolvedUrls.local[0]); await page.waitForFunction('window.game?.ready', null, { timeout: 60000 });
await page.evaluate((l) => { game.pace.level = l; game.pace.tick = () => false; game.set('hints', false); game.goWalk(); game.dark = 1; }, level);
const frames = (n) => page.evaluate((k) => new Promise((r) => { const to = game.frames + k, f = () => (game.frames >= to ? r() : setTimeout(f, 8)); f(); }), n);
await frames(3);
for (const [name, off] of [['mid', 0], ['edge', 0.2]]) {
  await page.evaluate((off) => { let c; game.town.group.traverse((m) => { c ??= m.geometry?.attributes.iClock; }); const near = [...Array(c.count)].map((_, i) => [0, 1, 2, 3].map((k) => c.array[4 * i + k])).filter((q) => q[1] < 5)[0]; const [x, y, z, a] = near; const d = +(3.4); game.walk.x.x = x + d * Math.sin(a); game.walk.x.z = z + d * Math.cos(a); game.walk.yaw = a + off; game.walk.pitch = Math.atan2(y - 1.65, d); }, off);
  await frames(25); await page.screenshot({ path: `shots/look-f-${tag}-${name}.png` });
  console.log(name, await page.evaluate(() => JSON.stringify([game.renderer.domElement.width, game.renderer.domElement.height, innerWidth, devicePixelRatio])));
}
await browser.close(); await server.close(); process.exit();
