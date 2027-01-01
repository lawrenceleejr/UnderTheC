// Pictures of who has the mouse: node test/mouse.mjs. Needs `npm run build`.
import { chromium } from 'playwright';
import { preview } from 'vite';
const server = await preview({ preview: { port: 4891 }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on('pageerror', (e) => console.log(e.stack));
await page.addInitScript(() => localStorage.setItem('under-the-c-basics', '["walk","fly","walk-xr","fly-xr"]')); await page.goto(server.resolvedUrls.local[0]);
await page.waitForFunction('window.game?.ready', null, { timeout: 60000 });
await page.evaluate(() => { game.pace.level = 4; game.pace.tick = () => false; });
const until = (f) => page.waitForFunction(f, null, { timeout: 60000 }), shot = (n) => page.screenshot({ path: `shots/look-mouse-${n}.png` });
await page.waitForTimeout(500); await shot('title');
await page.click('#walk'); await until(() => game.input.held && game.mode === 'walk' && game.dark > 0.9); await shot('held');
await page.evaluate(() => document.exitPointerLock()); await until(() => game.options); await page.waitForTimeout(700); await shot('options');
await page.evaluate(() => { game.input.lock = () => {}; }); await page.keyboard.press('KeyO'); await until(() => !document.getElementById('grab').hidden); await page.waitForTimeout(700); await shot('free');
await browser.close(); await server.close(); process.exit(0);
