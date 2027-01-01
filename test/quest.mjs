// Pictures from an emulated Quest 3, one eye: node test/quest.mjs menu|options|space|grid|planet|words|hole … Needs `npm run build`.
import { chromium } from 'playwright';
import { preview } from 'vite';
import { fileURLToPath } from 'node:url';
const server = await preview({ root: fileURLToPath(new URL('..', import.meta.url)), preview: { port: 4300 + Math.floor(Math.random() * 500) }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: +(process.env.W ?? 900), height: +(process.env.W ?? 900) } });
page.on('pageerror', (e) => console.log(e.stack)); page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 900)); });
await page.addInitScript({ path: fileURLToPath(new URL('../node_modules/iwer/build/iwer.min.js', import.meta.url)) });
await page.addInitScript(() => { const d = window.device = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true }); d.stereoEnabled = false; d.fovy = 1.62; d.position.set(0, 1.2, 0); for (const [k, x] of [['left', -0.22], ['right', 0.22]]) { const c = d.controllers[k]; c.position.set(x, 0.95, -0.42); c.quaternion.set(0.25, 0, 0, 0.968); } });
await page.addInitScript(() => localStorage.setItem('under-the-c-basics', '["walk","fly","walk-xr","fly-xr"]')); await page.goto(server.resolvedUrls.local[0]);
await page.waitForFunction('window.game?.ready', null, { timeout: 40000 });
await page.evaluate((n) => { game.eyes.tick = () => {}; Object.defineProperty(game.eyes, 'now', { value: [n, 3] }); }, +(process.env.SIZE ?? 1250));
const frames = (n) => page.evaluate((k) => new Promise((r) => { const to = game.frames + k, f = () => (game.frames >= to ? r() : setTimeout(f, 8)); f(); }), n);
await page.click('#vr');
await page.waitForFunction(() => game.renderer.xr.isPresenting && game.mode === 'walk' && game.dark > 0.9, null, { timeout: 60000 });
await page.evaluate(() => { game.set('open', true); game.act('go'); }); await page.waitForFunction(() => game.headset.menu.visible && game.dark > 0.9, null, { timeout: 60000 }); await page.evaluate(() => { game.act('menu'); });
for (const what of process.argv.slice(2)) {
  await page.evaluate((w) => {
    const h = game.headset; h.toggle(false); 
    if (w === 'title') game.goWalk();
    if (['menu', 'options', 'reset', 'controls'].includes(w)) { h.toggle(true); if (w !== 'menu') h.rows()[0].buttons[w === 'controls' ? 2 : 1].run(); if (w === 'reset') h.rows().at(-2).buttons[1].run(); h.drawn = null; }
    if (['space', 'planet', 'grid', 'far'].includes(w)) { game.level = null; game.set('mesh', w === 'grid'); game.goFly(w === 'planet' ? 1 : 0, w === 'far' ? 0 : w === 'planet' ? 8 : 4); game.dark = 1; }
    h.clear = w.startsWith('clear');
    if (w === 'clearspace') { game.level = null; game.goFly(1, 8); game.dark = 1; }
    if (w === 'dash') { game.set('mesh', true); game.level = null; game.goFly(1, 8); game.dark = 1; device.controllers.left.position.set(-0.3, 0.6, -0.2); device.controllers.right.position.set(0.3, 0.6, -0.2); }
    device.quaternion.set(0, 0, 0, 1); if (['back', 'side', 'top', 'down'].includes(w)) { game.set('mesh', false); game.level = null; game.goFly(1, 8); game.dark = 1; h.clear = true; const [x, y] = { back: [0, Math.PI], side: [0, 1.25], top: [0.9, 0], down: [-0.7, 0.7] }[w]; device.quaternion.set(Math.sin(x / 2) * Math.cos(y / 2), Math.sin(y / 2) * Math.cos(x / 2), -Math.sin(x / 2) * Math.sin(y / 2), Math.cos(x / 2) * Math.cos(y / 2)); }
    if (w === 'falls') { game.level = null; game.set('open', true); game.goFly(4, 24); game.dark = 1; setTimeout(() => { game.tune(25); const i = setInterval(() => { if (game.falls) { game.space.collapse = () => []; clearInterval(i); } }, 20); }, 500); }
    if (w === 'rings') { game.enter(5); game.tour(1); game.tour(2); game.dark = 1; }
    if (w === 'lost') { game.level = null; game.goFly(2, 15); game.dark = 1; setTimeout(() => { const s = game.space; s.cross(s.bodies[0]); s.leave(); }, 1500); }
    if (/^\d+\.\d+$/.test(w)) { const [l, n] = w.split('.').map(Number); game.enter(l); for (let i = 1; i <= n; i++) { game.guess = true; game.tour(i); } game.dark = 1; } // a chapter and its step
    if (w === 'question') { game.enter(1); for (let i = 1; i <= 4; i++) game.tour(i); game.dark = 1; }
  }, what);
  await frames(what === 'words' ? 6 : 12); await page.waitForTimeout(what === 'words' ? 300 : 3500);
  if (process.env.TILES && what !== 'words') console.log(await page.evaluate(async () => { const out = []; for (let i = 0; i < 4; i++) { const { target: t, part, parts, uniforms: U } = game.space, n = 48, px = new Uint16Array(4 * n * n * 256); game.renderer.readRenderTargetPixels(t, 0, 0, 768, 768, px.length < 768 * 768 * 4 ? (window.pp = new Uint16Array(768 * 768 * 4)) : px); const p = window.pp ?? px; let s = ''; for (let y = 0; y < 5; y++) { for (let x = 0; x < 9; x++) { let q = 0; for (let k = 0; k < 256; k++) q += p[4 * ((y * 16 + (k >> 4)) * 768 + x * 16 + (k & 15)) + 3]; s += q ? '#' : '.'; } s += ' '; } out.push([part, parts, JSON.stringify(U.uPart.value), s].join(' ')); await new Promise((r) => setTimeout(r, 200)); } return out.join('\n'); }));
  if (what === 'falls') { await page.waitForFunction(() => game.falls, null, { timeout: 60000 }); await frames(20); }
  if (what === 'lost') { await page.waitForFunction(() => game.space.shuttle.visible, null, { timeout: 60000 }); await page.evaluate(() => { const w = game.space.watch; w.t = 4; w.lab = 5; }); await frames(6); }
  await page.screenshot({ path: `shots/look-quest-${what}.png`, timeout: 60000 }); console.log(what, await page.evaluate(() => `${game.mode} ${game.space.target.width}x${game.space.target.height}`));
}
await browser.close(); await server.close(); process.exit();
