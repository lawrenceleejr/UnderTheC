// Plays a few seconds and takes pictures: node test/play.mjs [desktop|phone|wide] [out]
import { chromium } from 'playwright';
import { createServer } from 'vite';
const [kind = 'desktop', ...names] = process.argv.slice(2);
const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const shape = { desktop: { viewport: { width: 1120, height: 630 } }, phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, wide: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } }[kind];
const page = await browser.newPage({ deviceScaleFactor: +(process.env.DSF ?? 1), ...shape });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) console.log(m.text().slice(0, 1200)); });
page.on('pageerror', (e) => console.log('ERROR', e.stack.slice(0, 600)));
await page.goto(server.resolvedUrls.local[0]);
await page.waitForFunction('window.game?.ready', null, { timeout: 40000 });
await page.evaluate((l) => { game.pace.level = l; game.pace.tick = () => false; }, +(process.env.LEVEL ?? 3));
const frames = (n) => page.evaluate((n) => new Promise((r) => { const from = game.frames; const k = () => (game.frames >= from + n ? r() : setTimeout(k, 15)); k(); }), n);
const shot = async (n) => { await page.screenshot({ path: `shots/${kind}-${n}.png` }); console.log(n); };
const cdp = kind === 'desktop' ? null : await page.context().newCDPSession(page);
/** Both thumbs at once: [where on the glass, how far]. */
const thumbs = async () => {
  const { width: w, height: h } = shape.viewport, at = [[84, h - 98], [w - 84, h - 98]];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at.map(([x, y], id) => ({ x, y, id })) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: at[0][0], y: at[0][1] - 58, id: 0 }, { x: at[1][0] + 16, y: at[1][1], id: 1 }] });
};
const act = {
  title: async () => { await frames(12); },
  walk: async () => { await page.evaluate(() => { game.dark = 1; game.goWalk(); }); await frames(12); },
  run: async () => { await page.evaluate(() => { game.dark = 1; game.goWalk(); game.orbs = 20; game.c = game.aim = 6; game.walk.x.set(0, 0, 20); game.set('mesh', false); game.since = 0; }); if (kind === 'desktop') { await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW'); } else await thumbs(); await frames(22); },
  mesh: async () => { await page.evaluate(() => { game.set('mesh', true); }); await frames(10); await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft'); },
  fly: async () => { await page.evaluate(() => { game.dark = 1; game.set('mesh', false); game.goFly(0); game.space.next = 5; game.c = game.aim = 57e3; }); await frames(14); },
  sheet: async () => { await page.evaluate(() => { game.dark = 1; game.set('mesh', true); game.goFly(1); game.space.next = 4; game.c = game.aim = 16.3e3; }); await frames(14); },
  you: async () => { await page.evaluate(() => { game.dark = 1; game.set('mesh', false); game.goFly(4); game.space.next = 6; game.c = game.aim = 2.36e-4; }); await frames(14); },
  plaza: async () => { await page.evaluate(() => { game.dark = 1; game.set('mesh', false); game.goWalk(); game.orbs = 9; game.c = game.aim = 30; game.walk.x.set(-1, 0.3, -27); game.walk.yaw = 0.25; game.walk.pitch = 0.08; game.quiet?.(); }); await frames(8); },
  sun: async () => { await page.evaluate(() => { game.dark = 1; game.goWalk(); game.orbs = 12; game.c = game.aim = 14; game.walk.x.set(2.4, 0.3, 11); game.walk.yaw = 1.75; game.walk.pitch = 0.2; }); await frames(8); },
  moon: async () => { await page.evaluate(() => { game.dark = 1; game.set('mesh', false); game.goFly(2); game.space.next = 5; game.c = game.aim = 3.3e3; }); await frames(10); },
  bennu: async () => { await page.evaluate(() => { game.dark = 1; game.goFly(3); game.space.next = 2; game.c = game.aim = 0.7; game.space.x = [-1, 0.6, 3.6]; }); await frames(10); },
  late: async () => { await page.evaluate(() => { game.dark = 1; game.goFly(4); game.space.next = 8; game.c = game.aim = 2.11e-4; }); await frames(10); },
  last: async () => { await page.evaluate(() => { game.dark = 1; game.goFly(4); game.space.next = 9; game.finish = 0; game.c = game.aim = 1.96e-4; }); await page.waitForFunction(() => game.space.fallen[2] > 0.5, null, { timeout: 60000, polling: 50 }); },
  last1: async () => { await page.waitForFunction(() => game.space.fallen[2] > 0.8, null, { timeout: 60000, polling: 30 }); },
  last2: async () => { await page.waitForFunction(() => game.space.fallen[2] > 0.96, null, { timeout: 60000, polling: 30 }); },
  end: async () => { await page.waitForFunction(() => game.mode === 'end' && game.dark > 0.9, null, { timeout: 60000, polling: 30 }); },
  watch: async () => { await page.evaluate(() => { game.dark = 1; game.goWalk(); game.orbs = 20; game.c = game.aim = 6; game.walk.x.set(0, 0, 20); game.set('watch', true); game.set('mesh', false); game.walk.own = 41; game.town.time = 46; }); if (kind === 'desktop') { await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW'); } else await thumbs(); await frames(22); },
  still: async () => { await page.keyboard.up('ShiftLeft'); await page.keyboard.up('KeyW'); await cdp?.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await frames(30); await page.evaluate(() => game.act('sync')); await frames(6); },
  launch: async () => { await page.evaluate(() => { game.dark = 1; game.set('watch', false); game.set('mesh', false); game.goFly(1); game.space.next = 5; game.c = game.aim = 14e3; game.space.x = game.space.x.map((v) => v * 0.6); }); await frames(4); await page.evaluate(() => game.act('launch')); await page.waitForFunction(() => game.space.probe.mine > 0.8, null, { polling: 10 }); },
  land: async () => { await page.waitForFunction(() => game.space.probe.done, null, { polling: 10, timeout: 70000 }); await frames(3); },
  all: async () => { await page.evaluate(() => { game.set('watch', true); game.set('mesh', true); game.act('launch'); }); await frames(12); },
  ...Object.fromEntries([['edge1', 3.14, 0, 53], ['edge2', -1.57, -62, 1], ['edge3', 2.2, 48, 30], ['edge4', 0.4, 20, -72]].map(([n, yaw, x, z]) => [n, async () => { await page.evaluate(([yaw, x, z]) => { game.dark = 1; if (game.mode !== 'walk') game.goWalk(); game.set('watch', false); game.c = game.aim = 30; game.walk.w.set(0, 0, 0); game.walk.x.set(x, game.town.ground(x, z), z); game.walk.yaw = yaw; game.walk.pitch = 0; }, [yaw, x, z]); await frames(8); }])),
  done: async () => { await page.evaluate(() => { game.dark = 1; game.goWalk(); game.town.orbs.forEach((o) => { o.left = false; }); game.town.orbs[1].left = true; game.orbs = 23; const o = game.town.orbs[1]; game.walk.x.x = o.x.x; game.walk.x.z = o.x.z; }); await page.waitForSelector('#go'); await frames(10); },
  options: async () => { await page.evaluate(() => { game.act('options'); }); await page.waitForTimeout(700); },
};
for (const n of names.length ? names : Object.keys(act)) { await act[n](); await shot(n); }
await browser.close(); await server.close(); process.exit();
