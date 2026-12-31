// Pictures of a fall into a hole: node test/hole.mjs [stop, 0: Saturn] [desktop|phone]. Needs `npm run build`.
import { chromium } from 'playwright';
import { preview } from 'vite';
const [stop = '0', size = 'desktop'] = process.argv.slice(2), phone = size === 'phone';
const server = await preview({ preview: { port: 4900 + +stop + (phone ? 10 : 0) }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(process.env.CLOSE ? { viewport: { width: 960, height: 540 }, deviceScaleFactor: 2 } : phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 960, height: 540 } });
page.on('pageerror', (e) => console.log(e.stack));
await page.goto(server.resolvedUrls.local[0]);
await page.waitForFunction('window.game?.ready', null, { timeout: 60000 });
await page.evaluate((i) => { game.pace.level = 5; game.pace.tick = () => false; game.dark = 1; game.set('open', true); game.goFly(i, i * 5 + 5); game.set('mesh', false); }, +stop);
const until = (f, a) => page.waitForFunction(f, a, { timeout: 60000 }), frames = (n) => page.evaluate((k) => new Promise((r) => { const to = game.frames + k, f = () => (game.frames >= to ? r() : setTimeout(f, 8)); f(); }), n);
const shot = async (n) => { await page.evaluate(() => { game.options = true; }); await frames(14); await page.screenshot({ path: `shots/look-hole${stop}-${size}-${n}.png` }); await page.evaluate(() => { game.options = false; }); };
await until(() => game.space.bodies[0].gone);
if (process.env.CLOSE) { await page.evaluate(() => { game.pace.level = 4; }); await page.evaluate(() => { const s = game.space; s.cross(s.bodies[0]); s.leave(); game.sunk = true; }); for (const [n, t] of [['h', 0.1], ['i', 2.5], ['j', 5], ['k', 9]]) { await page.evaluate((q) => { const s = game.space; s.leave.call(Object.assign(s, { inside: s.inside ?? { b: s.watch.b, n: s.watch.n, since: s.edge } })); for (let t = 0; t < q; t += 0.02) s.outside(0.02); }, t); await shot(n); } process.exit(); }
if (process.env.INSIDE) { await page.evaluate(() => { const s = game.space; s.cross(s.bodies[0]); game.sunk = true; game.set('mesh', true); }); await until(() => game.space.inside.t > 3); await shot('m'); await page.keyboard.press('Slash'); for (const n of ['n', 'o']) { await page.keyboard.press('Enter'); await shot(n); } process.exit(); }
// Two points just outside, on the way there: the ship's own ray tracer, and then the exact view.
for (const [n, r] of [['a', 1.2], ['b', 0.36], ['c', 0.28]]) { await page.evaluate((q) => { const s = game.space, b = s.bodies[0], d = s.x.map((v, i) => v - b.x[i]), l = Math.hypot(...d); s.x = b.x.map((v, i) => v + (d[i] * q) / l); s.u = d.map((v) => (-0.6 * v) / l); }, r); await shot(n); }
await page.evaluate(() => { const s = game.space, b = s.bodies[0]; s.x = b.x.map((v, i) => v + (s.x[i] - v) * 0.95); });
await until(() => game.space.inside); await shot('d');
for (const [n, t] of [['e', 2], ['f', 5.5], ['g', 10]]) { await until((q) => game.space.inside.t > q, t); await shot(n); }
for (const [n, t] of [['h', 0.4], ['i', 2.5], ['j', 5], ['k', 8.5]]) { await until((q) => game.space.watch?.t > q, t); await shot(n); }
await browser.close(); await server.close(); process.exit(0);
