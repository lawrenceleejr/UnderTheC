// The quick way to draw space for a headset, beside a ray for every pixel: time, and how far apart they are.
// node test/quick.mjs [size] name='{"stop":0,"u":0.5,"grid":0}' … Writes shots/quick-name.png: every ray, quick, difference ×4.
import { chromium } from 'playwright';
import { createServer } from 'vite';
const server = await createServer({ server: { port: 0 }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const size = +process.argv[2] || 700, page = await browser.newPage({ viewport: { width: size * 1.5, height: size / 2 } });
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(m.text().slice(0, 1500)); }); page.on('pageerror', (e) => console.log(e.stack));
await page.goto(`${server.resolvedUrls.local[0]}test/space.html?w=64&h=64`); await page.waitForFunction('window.ready', null, { timeout: 60000 });
for (const a of process.argv.slice(3)) {
  const name = a.slice(0, a.indexOf('=')), o = JSON.parse(a.slice(a.indexOf('=') + 1));
  const said = await page.evaluate(([p, n]) => both(p, n), [o, size]);
  await page.screenshot({ path: `shots/quick-${name}.png` }); console.log(name.padEnd(12), said);
}
await browser.close(); await server.close(); process.exit();
