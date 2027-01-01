// Pictures of the tutorial, and a walk through it in a headset: node test/basics.mjs phone|laptop|headset|"headset fly". Needs `npm run build`.
import { chromium } from 'playwright';
import { preview } from 'vite';
import { fileURLToPath } from 'node:url';
const what = process.argv[2] ?? 'phone', xr = what === 'headset';
const server = await preview({ preview: { port: 4300 + Math.floor(Math.random() * 1500) }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(what === 'phone' ? { viewport: { width: 393, height: 659 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: xr ? { width: 900, height: 900 } : { width: 1280, height: 700 } });
page.setDefaultTimeout(40000); page.on('pageerror', (e) => console.log(e.stack)); page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 400)); });
if (xr) { await page.addInitScript({ path: fileURLToPath(new URL('../node_modules/iwer/build/iwer.min.js', import.meta.url)) }); await page.addInitScript(() => { const d = window.device = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true }); d.stereoEnabled = false; d.fovy = 1.62; d.position.set(0, 1.2, 0); }); }
await page.goto(server.resolvedUrls.local[0]); await page.waitForFunction('window.game?.ready', null, { timeout: 60000 });
await page.evaluate((x) => { game.pace.level = x ? 8 : 3; game.pace.tick = () => false; game.eyes.tick = () => {}; Object.defineProperty(game.eyes, 'now', { value: [420, 3] }); }, xr);
const shot = (n) => page.screenshot({ path: `shots/look-basics-${what}-${n}.png`, timeout: 60000 }), to = (n) => page.evaluate((k) => { const l = game.lesson; l.done = 0.01; l.n = k - 1; }, n).then(() => page.waitForFunction((k) => game.lesson.n === k && !game.lesson.done, n)).then(() => page.waitForTimeout(700));
if (!xr) {
  await page.evaluate(() => document.getElementById('walk').click()); await page.waitForFunction(() => game.lesson && game.dark > 0.98);
  for (const n of what === 'phone' ? [0, 1, 3, 5, 8] : [0, 3, 5]) { if (n) await to(n); await shot(n); }
} else {
  await page.click('#vr'); await page.waitForFunction(() => game.renderer.xr.isPresenting && game.mode === 'walk' && game.dark > 0.9, null, { timeout: 60000 });
  await page.evaluate(() => { for (const [k, s] of [['left', -1], ['right', 1]]) { const c = device.controllers[k]; c.position.set(s * 0.22, 0.95, -0.42); c.quaternion.set(0.25, 0, 0, 0.968); } });
  await page.waitForTimeout(500); await page.evaluate(() => game.act('go', true)); await page.waitForFunction(() => game.lesson && game.dark > 0.95);
  const at = () => page.evaluate(() => [game.lesson?.n, game.headset.text]), next = async (n) => { try { await page.waitForFunction((k) => !game.lesson || (game.lesson.n === k && !game.lesson.done), n, { timeout: 9000 }); } catch { console.log('STUCK', JSON.stringify(await page.evaluate(() => [game.lesson?.sum, game.lesson?.done, game.headset.clear, game.headset.menu.visible, game.headset.was, !!game.space.probe.now, !!game.space.probe.on, game.frames, game.mode, game.space.lost, game.headset.on?.zone?.id, game.headset.must, log.slice(-6)]))); } console.log(...await at()); };
  const c = (hand, f, ...a) => page.evaluate(([h, g, b]) => device.controllers[h][g](...b), [hand, f, a]), press = async (hand, b) => { await c(hand, 'updateButtonValue', b, 1); await frames(4); await c(hand, 'updateButtonValue', b, 0); await frames(4); }, frames = (k) => page.evaluate((m) => new Promise((ok) => { const to = game.frames + m, f = () => (game.frames >= to ? ok() : setTimeout(f, 8)); f(); }), k);
  const draw = game => page.evaluate((on) => { const r = window.game.renderer, sp = window.game.space; r.was ??= r.render; r.render = on ? r.was : () => {}; }, game), pic = async (n) => { await draw(true); await page.waitForTimeout(900); await shot(n); await draw(false); }; await draw(false);
  await page.evaluate(() => { window.log = []; const a = game.headset.act; game.headset.act = (w) => { log.push([w, game.frames]); a(w); }; const t = game.headset.toggle; game.headset.toggle = function (o) { log.push(['menu', o, game.frames]); t.call(this, o); }; });
  if (process.argv[3] !== 'fly') {
  console.log(...await at()); await page.evaluate(() => { let a = 0; const t = setInterval(() => { a += 0.12; device.quaternion.set(0, Math.sin(Math.sin(a) * 0.5), 0, Math.cos(Math.sin(a) * 0.5)); if (a > 6.28) { clearInterval(t); device.quaternion.set(0, 0, 0, 1); } }, 40); }); await next(1);
  await c('right', 'updateAxes', 'thumbstick', 1, 0); await next(2); await c('right', 'updateAxes', 'thumbstick', 0, 0); await page.waitForTimeout(300); await pic(2);
  await c('left', 'updateAxes', 'thumbstick', 0, -1); await next(3); await c('left', 'updateButtonValue', 'trigger', 1); await next(4); await c('left', 'updateButtonValue', 'trigger', 0); await c('left', 'updateAxes', 'thumbstick', 0, 0);
  await pic(4); await page.evaluate(() => { const o = game.town.orbs.find((q) => q.left); game.walk.x.x = o.x.x; game.walk.x.z = o.x.z; game.headset.placed = null; }); await next(5);
  await c('right', 'updateAxes', 'thumbstick', 0, -1); await next(6); await c('right', 'updateAxes', 'thumbstick', 0, 0); const hand = (h, x, y, z) => page.evaluate(([q, ...p]) => device.controllers[q].position.set(...p), [h, x, y, z]);
  await hand('left', -0.1, 1.08, -0.36); await page.waitForTimeout(500); await pic(6); await next(7); await hand('left', -0.22, 0.95, -0.42); await hand('right', 0.1, 1.08, -0.36); await page.waitForTimeout(500); await pic(7); await next(8); await hand('right', 0.22, 0.95, -0.42);
  await press('right', 'b-button'); await next(9); await press('right', 'a-button'); await next(10); await press('left', 'thumbstick'); await press('left', 'thumbstick'); await next(11); await press('left', 'y-button'); await press('left', 'y-button'); await next(12); await pic(12);
  await page.evaluate(() => { game.act('go', true); game.act('menu'); game.headset.rows().flatMap((r) => r.buttons ?? []).find((b) => b.label === 'Controls')?.run(); }); await pic('controls');
  } else {
  await page.evaluate(() => { game.act('stay'); game.space.render = () => {}; }); await page.waitForFunction(() => !game.lesson); await page.evaluate(() => { game.headset.rows().flatMap((r) => r.buttons ?? []).find((b) => b.label === 'Fly in space').run(); }); await page.waitForFunction(() => game.lesson?.key === 'fly-xr' && game.dark > 0.95);
  console.log(...await at()); await c('right', 'updateAxes', 'thumbstick', 1, 0); await next(1); await c('right', 'updateAxes', 'thumbstick', 0, 0); await c('left', 'updateAxes', 'thumbstick', 0, -1); await next(2); await c('left', 'updateButtonValue', 'trigger', 1); await next(3);
  await c('left', 'updateButtonValue', 'trigger', 0); await c('left', 'updateAxes', 'thumbstick', 0, 0); await c('right', 'updateButtonValue', 'squeeze', 1); await next(4); await c('right', 'updateButtonValue', 'squeeze', 0);
  await page.evaluate(() => { game.headset.rows().filter((r) => r.cols === 5)[0].buttons[1].run(); }); await next(5); await press('right', 'trigger'); await next(6); await press('right', 'b-button'); await next(7); console.log(await page.evaluate(() => localStorage['under-the-c-basics']));
  }
}
await browser.close(); await server.close(); process.exit(0);
