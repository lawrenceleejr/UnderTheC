// Pictures of the end: node test/end.mjs. Needs `npm run build`.
import { chromium } from 'playwright';
import { preview } from 'vite';
const server = await preview({ preview: { port: 4890 }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
page.on('pageerror', (e) => console.log(e.stack));
await page.goto(server.resolvedUrls.local[0]);
await page.waitForFunction('window.game?.ready', null, { timeout: 60000 });
await page.evaluate(() => { game.pace.level = 6; game.pace.tick = () => false; game.dark = 1; game.set('open', true); game.goFly(4, 24); game.tune(25, true); game.space.fallen.me = 0.97; });
await page.waitForFunction(() => game.mode === 'end', null, { timeout: 60000 });
for (const [n, t] of [[0, 3000], [1, 10000], [2, 26000]]) { await page.waitForTimeout(t); await page.screenshot({ path: `shots/look-end-${n}.png` }); }
await browser.close(); await server.close(); process.exit(0);
