// The thrown clock on a phone at several speeds of light, and how bright its face is: node test/thrown.mjs level... Needs `npm run build`.
import { chromium, devices } from 'playwright';
import { preview } from 'vite';
const server = await preview({ preview: { port: 4300 + Math.floor(Math.random() * 500) }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ ...devices['iPhone 14'], defaultBrowserType: undefined })).newPage();
page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 1200)); }); page.on('pageerror', (e) => console.log(e.stack));
await page.goto(server.resolvedUrls.local[0]); await page.waitForFunction('window.game?.ready || document.getElementById("error").textContent', null, { timeout: 60000 });
const frames = (n) => page.evaluate((k) => new Promise((r) => { const to = game.frames + k, f = () => (game.frames >= to ? r() : setTimeout(f, 8)); f(); }), n);
const stop = +(process.env.STOP ?? 1);
for (const level of process.argv.slice(2)) {
  await page.evaluate(([l, s]) => { game.pace.level = 3; game.pace.tick = () => false; game.set('hints', false); game.set('open', true); game.goFly(s, l); game.dark = 1; }, [+level, stop]); await frames(4);
  await page.evaluate(() => game.act('launch', true));
  await page.waitForFunction(() => game.space.probe.seen?.tau > 0, null, { timeout: 20000 }); await frames(3);
  if (process.env.HOLE) { await page.evaluate((late) => { const s = game.space, p = s.probe; for (let i = 0; i < 4000 && !p.done; i++) p.step(0.02, 0, s.felt, s.speed, s.x); if (!late) p.seen = p.path.at(-9); }, process.env.HOLE > 1); await frames(2); }
  if (process.env.MORE) await page.waitForTimeout(1000 * process.env.MORE);
  const U = await page.evaluate(() => { const s = game.space, u = Object.values(s).map((m) => m?.uniforms ?? m?.material?.uniforms).find((q) => q?.uDial); return u && { dial: u.uDial.value.toArray(), rate: u.uDialRate.value, v: u.uDialV.value.toArray(), hand: u.uDialHand.value.toArray(), rs: s.bodies[0].rs, mine: s.probe.mine, end: s.probe.end?.why }; });
  await page.screenshot({ path: `shots/look-thrown${stop}-${level}.png` }); console.log(level, JSON.stringify(U));
}
await browser.close(); await server.close(); process.exit();
