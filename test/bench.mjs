// Pictures from the bench: node test/bench.mjs name='{"stop":0,"u":0.5}' …
import { chromium } from 'playwright';
import { createServer } from 'vite';
const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: +(process.env.W || 960), height: +(process.env.H || 540) } });
page.on('console', (m) => { if (m.type() !== 'debug') console.log(m.text().slice(0, 1500)); });
page.on('pageerror', (e) => console.log('ERROR', e.message));
await page.goto(`${url}test/space.html?w=${process.env.W || 960}&h=${process.env.H || 540}`);
await page.waitForFunction('window.ready', null, { timeout: 15000 });
for (const a of process.argv.slice(2)) {
  const [name, json] = [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)];
  const t = Date.now();
  await page.evaluate((o) => (o.x !== undefined && o.z !== undefined ? walk(o) : draw(o)), JSON.parse(json));
  await page.screenshot({ path: `shots/${name}.png` });
  console.log(name, Date.now() - t, 'ms');
}
await browser.close(); await server.close(); process.exit();
