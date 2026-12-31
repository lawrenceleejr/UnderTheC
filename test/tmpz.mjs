import { chromium } from 'playwright';
import { preview } from 'vite';
const server = await preview({ preview: { port: 4977 }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 2 });
page.on('pageerror', (e) => console.log(e.stack));
await page.goto(server.resolvedUrls.local[0]); await page.waitForFunction('window.game?.ready', null, { timeout: 60000 });
const lv = +(process.argv[2] ?? 4);
await page.evaluate((l) => { game.pace.level = l; game.pace.tick = () => false; game.dark = 1; game.set('open', true); game.goFly(2, 15); game.set('mesh', false); }, lv);
await page.waitForFunction(() => game.space.bodies[0].gone);
await page.evaluate(() => { const s = game.space; s.cross(s.bodies[0]); s.leave(); game.sunk = true; for (let t = 0; t < 0.1; t += 0.02) s.outside(0.02); s.outside = () => {}; game.dark = 1; });
for (const q of [true]) {
  await page.evaluate((q) => { if (!q) { game.space.withShip[1] = game.space.withShip[0]; } }, q);
  const a = await page.evaluate(() => game.frames); await page.waitForFunction((a) => game.frames > a + 12, a, { timeout: 90000 });
  console.log(q, await page.evaluate(() => [document.getElementById('gl').width, document.getElementById('gl').height, game.space.mapped]));
  await page.screenshot({ path: `shots/look-z${lv}-${q ? 'quick' : 'full'}.png` });
}
process.exit();
