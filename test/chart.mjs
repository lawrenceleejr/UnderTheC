// Pictures of the diagrams: node test/chart.mjs 1 4 6 (chapters). Needs `npm run build`.
import { chromium } from 'playwright';
import { preview } from 'vite';
const server = await preview({ preview: { port: 4893 + +process.argv[2] }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 900, height: 560 }, deviceScaleFactor: 2 });
page.on('pageerror', (e) => console.log(e.stack));
await page.goto(server.resolvedUrls.local[0]);
await page.waitForFunction('window.game?.ready', null, { timeout: 60000 });
await page.evaluate(() => { game.pace.level = 7; game.pace.tick = () => false; });
const until = (f) => page.waitForFunction(f, null, { timeout: 60000 });
for (const l of process.argv.slice(2).map(Number)) {
  await page.evaluate((n) => { game.dark = 1; game.enter(n); game.tour(game.level.steps.length - 1); game.explore(); }, l); await until(() => game.dark > 0.95 && Math.abs(game.aim / game.c - 1) < 1e-3); await page.waitForTimeout(3000);
  const shot = (n) => page.locator('#chart').screenshot({ path: `shots/look-chart${l}-${n}.png` });
  await shot('a'); await page.evaluate(() => game.tune(game.s - 3)); await page.waitForTimeout(1500); await shot('b'); await page.evaluate(() => game.tune(0)); await page.waitForTimeout(1500); await shot('c');
  await page.evaluate(() => { game.tune(8, true); game.act('to2'); }); await until(() => game.frame === 2 && game.dark > 0.95); await page.waitForTimeout(2700); await page.keyboard.down('KeyD'); await page.waitForTimeout(1800); await shot('d'); await page.keyboard.up('KeyD');
}
await browser.close(); await server.close(); process.exit(0);
