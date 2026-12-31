// Pictures of the trolley: node test/tram.mjs name=x,y,z,yaw,pitch[,s[,lamp]] … (m from its middle; rad). Needs `npm run build`.
import { chromium } from 'playwright';
import { preview } from 'vite';
const server = await preview({ preview: { port: 4300 + Math.floor(Math.random() * 500) }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1100, height: 620 }, deviceScaleFactor: +(process.env.DSF ?? 1) });
page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 1500)); }); page.on('pageerror', (e) => console.log(e.stack));
await page.goto(server.resolvedUrls.local[0]);
await page.waitForFunction('window.game?.ready || document.getElementById("error").textContent', null, { timeout: 60000 });
await page.evaluate((l) => { game.pace.level = l; game.pace.tick = () => false; game.dark = 1; game.enter(1); document.querySelectorAll('#say,#panels,#tools,#count,#esc,#grab').forEach((e) => { e.style.visibility = 'hidden'; }); }, +(process.env.LEVEL ?? 6));
const frames = (n) => page.evaluate((k) => new Promise((r) => { const to = game.frames + k, f = () => (game.frames >= to ? r() : setTimeout(f, 8)); f(); }), n);
for (const a of process.argv.slice(2)) {
  const [name, v] = a.split('='), q = v.split(',').map(Number);
  await page.evaluate(([, , , , , s = 0]) => { game.options = false; game.tour(1); game.tune(s, true); game.c = game.aim; game.explore(); game.act('to2'); }, q); await page.waitForFunction(() => game.frame === 2 && game.dark > 0.98);
  await page.evaluate(([x, y, z, yaw, pitch]) => {
    game.options = true; const t = game.town.train; t.way = 0; t.has = { car: true, strikes: false, clocks: false, lamp: false }; t.update(0, game.c, game.town.time);
    game.walk.x.set(-45 + x, game.town.ground(-45 + x, 108 + z) + y, 108 + z); game.walk.yaw = yaw; game.walk.pitch = pitch;
  }, q);
  await frames(8); await page.waitForTimeout(400);
  await page.screenshot({ path: `shots/look-tram-${name}.png`, timeout: 60000 }); console.log(name);
}
await browser.close(); await server.close(); process.exit(0);
