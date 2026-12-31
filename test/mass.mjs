// Where masses are shown: node test/mass.mjs. Needs `npm run build`.
import { chromium, devices } from 'playwright';
import { preview } from 'vite';
const server = await preview({ preview: { port: 4300 + Math.floor(Math.random() * 500) }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ ...devices['iPhone 14'], deviceScaleFactor: 1, defaultBrowserType: undefined })).newPage(); page.on('pageerror', (e) => console.log(e.stack));
await page.goto(server.resolvedUrls.local[0]); await page.waitForFunction('window.game?.ready', null, { timeout: 60000 });
const frames = (n) => page.evaluate((k) => new Promise((r) => { const to = game.frames + k, f = () => (game.frames >= to ? r() : setTimeout(f, 8)); f(); }), n);
await page.evaluate(() => { game.pace.level = 5; game.pace.tick = () => false; game.set('open', true); });
if (!process.argv[2]) {
await page.evaluate(() => { game.goFly(4, 0); game.dark = 1; }); await frames(6); await page.waitForTimeout(1500);
await page.screenshot({ path: 'shots/look-mass-ball.png' });
await page.evaluate(() => { const s = game.space; s.x = [10, 6, 14]; s.u = [0, 0, 0]; }); await frames(10); await page.waitForTimeout(1500); await page.screenshot({ path: 'shots/look-mass-far.png' });
} else { // how to read the metric, step by step
  await page.evaluate(() => { game.goFly(1, 6); game.dark = 1; }); await frames(4); await page.evaluate(() => game.set('mesh', true)); await frames(8); await page.evaluate(() => document.getElementById('read').click());
  for (let i = 0; i < 6; i++) { await page.waitForTimeout(900); await frames(3); await page.screenshot({ path: `shots/look-read${i}.png` }); await page.evaluate(() => document.getElementById('go').click()); }
}
if (!process.argv[2]) await page.evaluate(() => { document.getElementById('t-options').click(); for (const d of document.querySelectorAll('details')) d.open = true; [...document.querySelectorAll('td')].find((t) => t.textContent.includes('10²⁷')).scrollIntoView({ block: 'center' }); }); await frames(3); await page.waitForTimeout(800); await page.screenshot({ path: `shots/look-mass-options${process.argv[2] ?? ''}.png` });
await browser.close(); await server.close(); process.exit();
