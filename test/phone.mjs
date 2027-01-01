// Space on a telephone, towards the sun, and what a frame of it costs here: node test/phone.mjs [level of pace.js] [W H]. Needs `npm run build`.
import { chromium } from 'playwright';
import { preview } from 'vite';
const [level = 5, W = 393, H = 852] = process.argv.slice(2).map(Number);
const server = await preview({ preview: { port: 4300 + Math.floor(Math.random() * 1500) }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
page.on('pageerror', (e) => console.log(e.stack)); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(m.text().slice(0, 900)); });
await page.goto(server.resolvedUrls.local[0]); await page.waitForFunction('window.game?.ready', null, { timeout: 60000 });
console.log(await page.evaluate(async (l) => {
  game.pace.level = l; game.pace.tick = () => false; game.set('open', true); game.set('hints', false); game.goFly(0, 3); game.dark = 1;
  const { space: s, renderer: r } = game, V = s.uniforms.uSun.value.constructor, wait = (n) => new Promise((ok) => { const to = game.frames + n, f = () => (game.frames >= to ? ok() : setTimeout(f, 8)); f(); });
  await wait(4); const sun = s.uniforms.uSun.value.clone(), b = s.bodies[0], off = new V(0.9, -0.5, 0.35).normalize(); // Saturn before the sun, a little to the side
  const at = sun.clone().multiplyScalar(-3.1 * b.size || -6).add(off.multiplyScalar(1.0)); s.x = [b.x[0] + at.x, b.x[1] + at.y, b.x[2] + at.z]; s.u = [0, 0, 0];
  const ahead = new V(-at.x, -at.y, -at.z).normalize(); s.turn.setFromUnitVectors(new V(0, 0, -1), ahead); game.c = game.aim; await wait(12);
  const out = {}, gl = r.getContext(), px = new Float32Array(4), view = s.uniforms.uView.value.clone(), q = game.camera.quaternion, [w, h] = [s.target.width, s.target.height];
  for (const quick of [false, true]) { s.quick = quick; const T = []; for (let i = 0; i < 4; i++) { const t = performance.now(); s.render(r, q, view, w, h, 0); const was = r.getRenderTarget(); r.setRenderTarget(s.smooth); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, px); r.setRenderTarget(was); T.push(performance.now() - t); } out[quick ? 'quick' : 'every ray'] = Math.round(T.sort((a, b) => a - b)[1]); }
  await wait(3); return JSON.stringify({ sky: `${w}x${h}`, ms: out });
}, level));
await page.screenshot({ path: 'shots/look-phone-sun.png', timeout: 60000 }); await page.evaluate(() => { game.space.quick = false; }); await page.waitForTimeout(1500); await page.screenshot({ path: 'shots/look-phone-sun-all.png', timeout: 60000 });
await browser.close(); await server.close(); process.exit();
