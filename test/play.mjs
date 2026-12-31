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
const fly = (i, s, k = 1, mesh = 0) => page.evaluate(([i, s, k, mesh]) => { game.dark = 1; game.set('open', true); game.set('mesh', !!mesh); game.goFly(i, s); const at = game.space.bodies[0].x; game.space.x = game.space.x.map((v, j) => at[j] + (v - at[j]) * k); }, [i, s, k, mesh]);
const act = {
  title: async () => { await frames(12); },
  walk: async () => { await page.evaluate(() => { game.dark = 1; game.goWalk(); }); await frames(12); },
  run: async () => { await page.evaluate(() => { game.dark = 1; game.goWalk(); game.orbs = 20; game.got = 20; game.tune(20); game.tune(17.2, true); document.getElementById('light').style.setProperty('--k', 20); game.walk.x.set(0, 0, 20); game.set('mesh', false); game.since = 0; }); if (kind === 'desktop') { await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW'); } else await thumbs(); await frames(22); },
  mesh: async () => { await page.evaluate(() => { game.set('mesh', true); }); await frames(10); await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft'); },
  // Things in space, with the slider at some place: [thing, slider, how close, mesh].
  ...Object.fromEntries(Object.entries({ space: [0, 0], fly: [0, 3.6], rings: [0, 4], sheet: [1, 9.2, 1, 1], moon: [2, 14.2], bennu: [3, 18.5, 0.8], hole: [3, 20], ball: [4, 20], you: [4, 23, 0.8], late: [4, 24.3, 0.8] }).map(([n, [i, s, k = 1, mesh = 0]]) => [n, async () => { await fly(i, s, k, mesh); await frames(12); }])),
  // On the way to the Earth, and there. The engines run faster than the picture, which is slow here.
  ...Object.fromEntries([['way', 9], ['way2', 0]].map(([n, far], i) => [n, async () => { if (!i) { await fly(0, 4); await page.evaluate(() => { game.space.left[0].fill(false); game.act('to1'); }); await frames(1); } await page.evaluate((far) => { const { space, fly } = game; for (let i = 0; i < 4000 && fly.course !== null && !(space.near > far && far); i++) { space.pace(space.c, true); fly.step(1 / 60, { x: 0, y: 0 }, { x: 0, y: 0, z: 0, roll: 0 }, false); } }, far); await frames(6); }])),
  map: async () => { await fly(0, 4); await page.evaluate(() => { const s = game.space; s.x = [-14, 7, 24]; s.turn.setFromAxisAngle(game.camera.position.clone().set(0, 1, 0), -0.95); }); await frames(8); },
  plaza: async () => { await page.evaluate(() => { game.dark = 1; game.set('mesh', false); game.goWalk(); game.orbs = 9; game.c = game.aim = 30; game.walk.x.set(-1, 0.3, -27); game.walk.yaw = 0.25; game.walk.pitch = 0.08; game.quiet?.(); }); await frames(8); },
  sun: async () => { await page.evaluate(() => { game.dark = 1; game.goWalk(); game.orbs = 12; game.c = game.aim = 14; game.walk.x.set(2.4, 0.3, 11); game.walk.yaw = 1.75; game.walk.pitch = 0.2; }); await frames(8); },
  last: async () => { await fly(4, 25); await page.waitForFunction(() => game.space.fallen.me > 0.5, null, { timeout: 60000, polling: 50 }); },
  last1: async () => { await page.waitForFunction(() => game.space.fallen.me > 0.8, null, { timeout: 60000, polling: 30 }); },
  last2: async () => { await page.waitForFunction(() => game.space.fallen.me > 0.96, null, { timeout: 60000, polling: 30 }); },
  end: async () => { await page.waitForFunction(() => game.mode === 'end' && game.dark > 0.9, null, { timeout: 60000, polling: 30 }); },
  watch: async () => { await page.evaluate(() => { game.dark = 1; game.goWalk(); game.set('open', true); game.tune(20.7, true); game.walk.x.set(0, 0, 20); game.set('watch', true); game.set('mesh', false); game.walk.own = 41; game.town.time = 46; }); if (kind === 'desktop') { await page.keyboard.down('ShiftLeft'); await page.keyboard.down('KeyW'); } else await thumbs(); await frames(22); },
  still: async () => { await page.keyboard.up('ShiftLeft'); await page.keyboard.up('KeyW'); await cdp?.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await frames(30); await page.evaluate(() => game.act('sync')); await frames(6); },
  launch: async () => { await page.evaluate(() => { game.dark = 1; game.set('watch', false); game.set('mesh', false); }); await fly(1, 9.6, 0.6); await frames(4); await page.evaluate(() => game.act('launch')); await page.waitForFunction(() => game.space.probe.mine > 0.8, null, { polling: 10 }); },
  land: async () => { await page.waitForFunction(() => game.space.probe.done, null, { polling: 10, timeout: 70000 }); await frames(3); },
  all: async () => { await page.evaluate(() => { game.set('watch', true); game.set('mesh', true); game.act('launch'); }); await frames(12); },
  ...Object.fromEntries([['edge1', 3.6, 6, 62], ['edge2', -1.2, -96, 30], ['edge3', 0.0, 20, 125], ['edge4', 1.0, 84, -80], ['edge5', 2.6, 47, 74], ['edge6', -0.75, 128, 40]].map(([n, yaw, x, z]) => [n, async () => { await page.evaluate(([yaw, x, z]) => { game.dark = 1; if (game.mode !== 'walk') game.goWalk(); game.set('watch', false); game.set("open", true); game.tune(8.2, true); game.walk.w.set(0, 0, 0); game.walk.x.set(x, game.town.ground(x, z), z); game.walk.yaw = yaw; game.walk.pitch = 0; }, [yaw, x, z]); await frames(8); }])),
  // The barn: [frame, light, where the ladder is, seen by light].
  ...Object.fromEntries(Object.entries({ barn: [0, 9, 0.3], barn0: [0, 9, -8], barn1: [1, 9, 0.3], barnA: [1, 9, 'A'], barnB: [1, 9, 'B'], barnlong: [0, 4, 0.3], barnsee: [0, 9, 'S', 1], barnslam: [0, 9, 'X'], barnyou: [2, 9, 0.3] }).map(([n, [f, s, at, see = 0]]) => [n, async () => {
    await page.evaluate(([f, s, see]) => { game.dark = 1; game.goBarn(); game.dark = 1; game.frames; game.act(`to${f}`); game.tune(s, true); game.set('see', !!see); }, [f, s, see]);
    await page.waitForFunction((f) => game.frame === f && game.dark > 0.95, f, { polling: 10 });
    await page.evaluate(([at]) => { const S = game.town.ladder, L = S.now; S.way = at === 'A' ? -10 * L.g * L.b * 6 / game.c + 0.3 : at === 'B' ? 10 * L.g * L.b * 6 / game.c + 0.3 : at === 'X' ? 0 : at === 'S' ? 0.3 + L.v * 17 / game.c : at; }, [at]);
    if (at === 'X') { await page.waitForFunction(() => Math.abs(game.town.ladder.way) < 1.5, null, { polling: 5 }); await page.evaluate(() => { const S = game.town.ladder; game.town.update(-S.way / S.now.v, game.c); S.update = () => {}; game.input.active = true; game.town.update = () => {}; }); }
    await frames(2);
  }])),
  // Bell's thread: [step of the walk, or free, frame, c, share of the way].
  ...Object.fromEntries(Object.entries({ bell0: [0, 0, 8, 0], bell1: [1, 0, 8, 0], bell2: [2, 0, 8, 0.72], bell4: [4, 0, 8, 0.5], bell5: [5, 0, 8, 0.57], bell6: [6, 1, 8, 0.75], bellyou: [null, 2, 8, 0.6], bellfast: [null, 0, 5, 0.8], bellsee: [6, 1, 8, 0.6, 1] }).map(([n, [step, f, s, k, see = 0]]) => [n, async () => {
    await page.evaluate(([step, f, s, see]) => { game.dark = 1; game.enter(6); game.guess = false; game.tune(s, true); if (step === null) { game.explore(); game.act(`to${f}`); } else { if (f) { game.tour(5); game.act('go'); } else game.tour(step); } game.set('see', !!see); }, [step, f, s, see]);
    await page.waitForFunction((f) => game.frame === f && game.dark > 0.95, f, { polling: 10 });
    await page.evaluate(([k, f]) => { const r = game.town.rockets, end = Math.sqrt((game.c ** 2 + 14.4) ** 2 - game.c ** 4) * k; if (!k) return; r.rear = end; if (f !== 1) r.at = game.town.time - end / game.c; }, [k, f]);
    await frames(2);
  }])),
  station: async () => { await page.evaluate(() => { game.dark = 1; game.goWalk(); game.walk.x.set(40, 0.3, 9.4); game.walk.yaw = -1.45; game.walk.pitch = 0.12; }); await frames(6); },
  station2: async () => { await page.evaluate(() => { game.dark = 1; game.goWalk(); game.walk.x.set(2, 0.3, 8); game.walk.yaw = 1.55; game.walk.pitch = 0.05; }); await frames(6); },
  done: async () => { await page.evaluate(() => { game.dark = 1; game.goWalk(); game.town.orbs.forEach((o) => { o.left = false; }); game.town.orbs[1].left = true; game.orbs = 23; const o = game.town.orbs[1]; game.walk.x.x = o.x.x; game.walk.x.z = o.x.z; }); await page.waitForSelector('#go'); await frames(10); },
  options: async () => { await page.evaluate(() => { game.act('options'); }); await page.waitForTimeout(700); },
};
for (const n of names.length ? names : Object.keys(act)) { await act[n](); await shot(n); }
await browser.close(); await server.close(); process.exit();
