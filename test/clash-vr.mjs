// The same for a headset: what is in front of what, seen from the eyes, with the hands at rest, as one points, and close together:
// node test/clash-vr.mjs. Needs `npm run build`. FADE=0: as if nothing stepped aside. PART=0/3: every third chapter.
import { chromium } from 'playwright';
import { preview } from 'vite';
import { fileURLToPath } from 'node:url';
const server = await preview({ root: fileURLToPath(new URL('..', import.meta.url)), preview: { port: 4300 + Math.floor(Math.random() * 1500) }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 300, height: 300 } }); page.setDefaultTimeout(40000);
page.on('pageerror', (e) => console.log(e.stack)); page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 600)); });
await page.addInitScript({ path: fileURLToPath(new URL('../node_modules/iwer/build/iwer.min.js', import.meta.url)) });
await page.addInitScript(() => { const d = window.device = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true }); d.stereoEnabled = false; d.fovy = 1.62; d.position.set(0, 1.2, 0); });
await page.goto(server.resolvedUrls.local[0]); await page.waitForFunction('window.game?.ready', null, { timeout: 60000 }); await page.click('#vr');
await page.waitForFunction(() => game.renderer.xr.isPresenting && game.mode === 'walk' && game.dark > 0.9, null, { timeout: 60000 });
const found = await page.evaluate(async ([fade, part, of]) => {
  game.renderer.render = () => {}; game.space.render = () => {}; game.set('open', true); game.act('go'); const h = game.headset, found = {}, wait = (n) => new Promise((ok) => { const to = game.frames + n, f = () => (game.frames >= to ? ok() : setTimeout(f, 4)); f(); });
  await wait(30); h.toggle(false); if (!fade) h.giveWay = () => {};
  const HANDS = { 'at rest': [0.24, 0.72, -0.32], 'pointing': [0.22, 0.95, -0.42], 'close': [0.11, 0.98, -0.42], 'raised': [0.14, 1.08, -0.36], 'right raised': [0.10, 1.10, -0.34] };
  const look = (name) => {
    const all = { words: h.words, chart: h.chart, race: h.race, fall: h.fall, menu: h.menu, readings: h.wrist, slider: h.tab, 'light in front': h.bar, 'left names': h.hands.left.label, 'right names': h.hands.right.label, 'left tips': h.tips.left.text, 'right tips': h.tips.right.text, 'left screen': h.dash.left, 'middle screen': h.dash.mid, 'right screen': h.dash.right };
    const on = Object.entries(all).filter(([, m]) => m.visible && m.parent.visible && m.material.opacity > 0.15).map(([k, m]) => [k, game.covers(m, h.head, h.look)]).filter(([, a]) => a);
    for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) { const [[k, a], [l, b]] = [on[i], on[j]], deep = /tips/.test(k) && /screen/.test(l) ? 0 /* a hand held before the dashboard, with a dark ground behind its names */ : game.overlap(a, b); if (deep > 0.02) { const f = found[`${k} × ${l}`] ??= { deg: 0, at: [] }; f.deg = Math.max(f.deg, Math.round(57 * deep)); f.at.push(name); } }
  };
  const hands = async (name) => { for (const [pose, [x, y, z]] of Object.entries(HANDS)) { for (const [k, s] of [['left', -1], ['right', 1]]) { const c = device.controllers[k]; c.position.set(s * x, pose === 'right raised' && s < 0 ? 0.75 : y, z); c.quaternion.set(0.25, 0, 0, 0.968); } h.tuned = 9; await wait(26); look(`${name}, ${pose}`); h.tuned = 0; const up = [h.tab, h.wrist].map((m) => m.visible), ok = name.endsWith('menu') || (pose === 'raised' ? up[0] && up[1] : pose === 'right raised' ? !up[0] && up[1] : !up[0] && !up[1]); if (!ok && !h.ship) (found['panels at the wrong hands'] ??= { deg: 0, at: [] }).at.push(`${name}, ${pose}`); } };
  game.goWalk(); game.dark = 1; await wait(20); await hands('walk'); h.toggle(true); await hands('menu'); h.toggle(false);
  for (let l = part; l < game.levels.length; l += of) { game.enter(l); game.dark = 1; for (let s = 0; s < game.levels[l].steps.length; s++) { const { yes, no } = game.levels[l].steps[s]; game.guess = (yes?.length ?? 0) >= (no?.length ?? 0); game.dark = 1; game.tour(s); await wait(8); await hands(`${l}.${s}`); } game.explore(); game.dark = 1; await wait(10); await hands(`${l}.free`); }
  return found;
}, [process.env.FADE !== '0', ...(process.env.PART ?? '0/1').split('/').map(Number)]);
for (const [k, { deg, at }] of Object.entries(found)) console.log(`${k}: ${deg}°  (${at.slice(0, 5).join('; ')}${at.length > 5 ? ` and ${at.length - 5} more` : ''})`);
console.log(`${Object.keys(found).length} clashes`); await browser.close(); await server.close(); process.exit(Object.keys(found).length ? 1 : 0);
