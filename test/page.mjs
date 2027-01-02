// Plays the built game in a browser, faster than a person would: node test/page.mjs [name …]
// Needs `npm run build`. Tests that run side by side have a browser each.
import { chromium, devices } from 'playwright';
import { preview } from 'vite';
import assert from 'node:assert/strict';
import { AsyncLocalStorage } from 'node:async_hooks';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chaos } from './chaos.mjs';

const server = await preview({ root: fileURLToPath(new URL('..', import.meta.url)), preview: { port: 4179, strictPort: false }, logLevel: 'error' });
const url = server.resolvedUrls.local[0];
const IWER = fileURLToPath(new URL('../node_modules/iwer/build/iwer.min.js', import.meta.url));
const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

/** The browsers of each test, so that none is left when it fails: one that goes on drawing would slow down all the others. */
const opened = new AsyncLocalStorage();
/** In the page, as soon as the game is loaded, and again each time it loads again: coarse pictures, and only one in `every` is drawn.
 *  A processor draws them here. One of the town takes it 0.2 s and one for two eyes more than 1 s, while the rest of the game needs 1 ms.
 *  Between them everything else goes on as always. What is drawn outside of the loop of the game is always drawn. */
function plain(every) {
  window.every = every; // a test can change it on the way
  const ready = (game) => {
    game.pace.level = 8; game.pace.tick = () => false; game.eyes.tick = () => {}; Object.defineProperty(game.eyes, 'now', { value: [260, 3] });
    const { renderer, space, lens, loop } = game, scenes = [game.town.group.parent, space.dome.parent]; let blind = false;
    for (const [o, k, of] of [[renderer, 'render', (s) => scenes.includes(s)], [space, 'render'], [space, 'renderWide'], [lens, 'render']]) { const f = o[k]; o[k] = function (...a) { if (!blind || (of && !of(a[0]))) return f.apply(this, a); }; }
    let n = 0; game.loop = (...a) => { blind = !window.every || n++ % window.every > 0; try { loop(...a); } finally { blind = false; } };
    renderer.setAnimationLoop(game.loop); if (!every) space.warm = () => {}; // no programs for pictures that are not drawn
  };
  // From its first picture on, and not only when the sky is there: on a slow machine that is long after.
  let game; Object.defineProperty(window, 'game', { configurable: true, get: () => game, set(g) { let is = false, done = false; const once = () => { if (!done) { done = true; ready(g); } }; game = g; const early = setInterval(() => { if (g.loop) { clearInterval(early); once(); } }, 5); Object.defineProperty(g, 'ready', { configurable: true, get: () => is, set(v) { if (v && !is) once(); is = v; } }); } });
}
/** As somebody who knows how to walk, unless `new` is set. `every`: see above; 1 is for who looks at what the game itself has drawn, and 0 draws nothing. */
async function open({ new: fresh, every = 12, ...options }, before) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args });
  opened.getStore()?.push(browser);
  const page = browser.page = await browser.newPage(options);
  page.bad = [];
  page.setDefaultTimeout(60000); // ms: longer than it takes on any machine, also on a busy one; what hangs is found all the same
  page.on('console', (m) => { if (m.type() === 'error') page.bad.push(m.text().slice(0, 900)); });
  page.on('pageerror', (e) => page.bad.push(e.stack));
  await page.addInitScript(plain, every);
  if (!fresh) await page.addInitScript(() => localStorage.setItem('under-the-c-basics', '["walk","fly","walk-xr","fly-xr"]'));
  if (before) await before(page);
  await page.goto(url);
  await page.waitForFunction('window.game?.ready || document.getElementById("error").textContent', null, { timeout: 180000 });
  page.frames = (n) => page.evaluate((k) => new Promise((r, no) => { const from = game.frames, late = performance.now() + 120000, f = () => (game.frames >= from + k ? r() : performance.now() > late ? no(new Error(`${game.frames - from} of ${k} pictures in 2 minutes`)) : setTimeout(f, 8)); f(); }), n);
  return page;
}
/** Into VR, also for the second time: the emulator puts the canvas back above the buttons, and a mouse would hit that. */
const enter = (vr) => vr.evaluate(() => document.getElementById('vr').click());
const until = (page, f, arg) => page.waitForFunction(f, arg, { timeout: 180000, polling: 60 });
const small = { viewport: { width: 480, height: 270 } };
/** The mouse turns the head until the tutorial has seen it, however long a picture takes. */
const turnHead = (page) => page.evaluate(async () => { const { n, steps } = game.lesson; if (steps[n].of !== 'turned') throw new Error(`asks for ${steps[n].of}`); while (game.lesson?.n === n && !game.lesson.done) { game.input.look.x += 0.2; await new Promise((r) => setTimeout(r, 60)); } });
/** With a headset, and somebody who sits. To build all programs for it takes a processor 20 s, so only the tests draw something that are about it. */
const headset = async (p) => { await p.addInitScript({ path: IWER }); await p.addInitScript(() => { const d = window.device = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true }); d.position.set(0, 1.18, 0); }); };

/** What must have been seen at some steps, before one goes on. */
const shown = { '4.1': () => game.breaks >= 1, '6.2': () => game.tears >= 1, '9.1': () => game.space.bodies[0].gone };
/** What one has to do oneself, and how: light to some place on the slider, a launch, or some way to the side. */
const does = { cone: 9, short: 9, close: 2, slow: 10, fits: 6, curve: 3, rings: 2, landed: 'KeyL', thrown: 'KeyL', ring: 'side' };
const attempt = (page, how) => (how === 'KeyL' ? page.keyboard.press(how) : page.evaluate((h) => {
  if (h !== 'side') { const i = document.querySelector('#light input'); i.value = h; i.dispatchEvent(new Event('input')); return; }
  const s = game.space, to = s.bodies[0].x, far = Math.hypot(...to.map((v, k) => v - s.x[k])); s.x = to.map((v, k) => v - far * s.lamp[k]); // where the star is right behind it
}, how));
/** Through level n, always with the first button. */
const go = async (page, n) => {
  await until(page, (q) => game.level === game.levels[q], n);
  const steps = await page.evaluate(() => game.level.steps.length);
  for (let k = 0; k < steps; k++) {
    await until(page, (q) => game.step === q && game.dark > 0.9, k); await page.frames(2);
    assert((await page.textContent('#say p')).length > 5);
    const task = await page.evaluate(() => game.level.steps[game.step].try);
    if (task) { assert(await page.isHidden('#go'), 'one has to do it'); await page.frames(12); assert.equal(await page.evaluate(() => game.step), k, `${n}.${k} is not done by itself`); await attempt(page, does[task]); continue; }
    if (shown[`${n}.${k}`]) await until(page, shown[`${n}.${k}`]);
    await page.keyboard.press((await page.textContent('#go')).match(/^[12]/)?.[0] ?? 'Enter');
  }
  await until(page, (q) => game.step === null && game.path.done.length === q + 1, n);
};

const tests = {
  async 'the basics, with keys'() {
    const page = await open({ ...small, new: true }), step = (n) => until(page, (k) => game.lesson?.n === k && !game.lesson.done, n), { keyboard: k } = page;
const hold = async (n, ...keys) => { for (const q of keys) await k.down(q); await until(page, (m) => game.lesson.n === m || game.lesson.done, n); for (const q of keys) await k.up(q); await step(n); };
    await page.evaluate(() => { window.every = 0; }); // what is drawn is for others to see
    await page.click('#walk'); await until(page, () => game.lesson && game.dark > 0.9); assert.match(await page.textContent('#say p'), /mouse to look/); assert(await page.isVisible('#stay')); assert(await page.isHidden('#go'));
    await turnHead(page); await step(1);
    await hold(2, 'KeyW'); await k.press('Escape'); await until(page, () => game.options); await page.waitForTimeout(400); await k.press('Escape'); await until(page, () => game.lesson?.n === 3);
    await k.press('Enter'); await until(page, () => !game.lesson); assert.equal(await page.evaluate(() => `${localStorage['under-the-c-basics']} ${game.mode} ${document.querySelectorAll('.teach').length}`), '["walk"] walk 0'); assert.match(await page.textContent('#say p'), /orb|light/i);
    // The rest is told by the orbs, and what they speak of lights up until it is used.
    const lit = (n) => page.evaluate(async (m) => { const o = game.town.orbs.find((q) => q.left); game.orbs = m - 1; game.walk.x.x = o.x.x; game.walk.x.z = o.x.z; while (game.orbs < m) await new Promise((r) => setTimeout(r, 10)); return document.querySelector('.teach')?.id; }, n);
    for (const [n, id, key] of [[3, 'light', 'BracketLeft'], [8, 't-watch', 'KeyT'], [13, 't-see', 'KeyV'], [16, 't-mesh', 'KeyM'], [22, undefined]]) { assert.equal(await lit(n), id, `orb ${n}`); if (key) { await k.down(key); await page.frames(3); await k.up(key); assert.equal(await page.evaluate(() => document.querySelectorAll('.teach').length), 0, `${key} is found`); } }
    await page.evaluate(() => { game.home(); }); await until(page, () => game.mode === 'title' && game.dark > 0.9); await page.click('#fly'); await until(page, () => game.lesson?.key === 'fly' && game.dark > 0.9);
    await turnHead(page); await step(1);
    await hold(2, 'KeyW'); await hold(3, 'KeyW', 'ShiftLeft'); await hold(4, 'Space'); await k.down('KeyQ'); await until(page, () => !game.lesson); await k.up('KeyQ'); assert.equal(await page.evaluate(() => document.querySelector('.teach')?.id), 'ways'); await k.press('Digit3'); await page.frames(3); assert.equal(await page.evaluate(() => document.querySelectorAll('.teach').length), 0);
    return page;
  },
  async 'the full tutorial, for who asks again'() {
    const page = await open(small), { keyboard: k } = page, step = (of) => until(page, (o) => game.lesson && !game.lesson.done && (game.lesson.steps[game.lesson.n].of ?? 'end') === o, of);
    await page.evaluate(() => { window.every = 0; });
    const look = () => turnHead(page);
    const hold = async (of, ...keys) => { await step(of); for (const q of keys) await k.down(q); await until(page, (o) => game.lesson.done || game.lesson.steps[game.lesson.n].of !== o, of); for (const q of keys) await k.up(q); };
    const again = async (kind) => { await until(page, () => !game.lesson && game.dark > 0.9); await page.evaluate(() => document.getElementById('o-teach').click()); await until(page, (q) => game.lesson?.key === q && game.lesson.all && game.dark > 0.9, kind); };
    const was = () => page.evaluate(() => ['see', 'mesh', 'watch', 'assist'].map((q) => document.getElementById(`o-${q}`).checked).join()), before = await was();
    await again('walk'); await look(); await hold('gone', 'KeyW'); await hold('ran', 'KeyW', 'ShiftLeft'); if (await page.evaluate(() => game.lesson.steps.some((s) => s.of === 'orbs'))) { await step('orbs').catch(() => {}); await page.evaluate(() => { const o = game.town.orbs.find((q) => q.left); game.walk.x.x = o.x.x; game.walk.x.z = o.x.z; }); }
    await hold('light', 'BracketLeft'); await hold('watch', 'KeyT'); await hold('sync', 'KeyR'); await hold('see', 'KeyV'); await hold('mesh', 'KeyM'); await step('menu'); await k.press('Escape'); await until(page, () => game.options); await page.waitForTimeout(400); await k.press('Escape'); await step('end'); await k.press('Enter'); await until(page, () => !game.lesson); assert.equal(await was(), before, 'all is switched as before');
    await page.evaluate(() => { game.goFly(0, 3); game.dark = 1; }); await again('fly'); await look(); await hold('gone', 'KeyW'); await hold('ran', 'KeyW', 'ShiftLeft'); await hold('rose', 'Space'); await hold('rolled', 'KeyQ'); await hold('sailed', 'Digit3'); await hold('launched', 'KeyL');
    if (await page.evaluate(() => game.got > 0)) await hold('light', 'BracketLeft'); await hold('watch', 'KeyT'); await hold('mesh', 'KeyM'); await hold('assist', 'KeyF'); await step('end'); await k.press('Enter'); await until(page, () => !game.lesson); assert.equal(await was(), before, 'and here');
    return page;
  },
  async 'the basics, skipped and called again'() {
    const page = await open({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true, new: true });
    await page.tap('#levels button'); await until(page, () => game.lesson && game.dark > 0.9); assert.match(await page.textContent('#say p'), /right stick/);
    await page.tap('#stay'); await until(page, () => !game.lesson && game.level === game.levels[0] && game.dark > 0.9); // the chapter one chose
    await page.evaluate(() => game.home()); await until(page, () => game.mode === 'title' && game.dark > 0.9); await page.tap('#walk'); await until(page, () => game.mode === 'walk' && game.dark > 0.9); assert(!(await page.evaluate(() => !!game.lesson)), 'only once');
    await page.tap('#t-options'); await page.tap('#o-teach'); await until(page, () => game.lesson && game.dark > 0.9);
    return page;
  },
  async 'a walk through all orbs'() {
    const page = await open(small);
    await page.click('#walk');
    await until(page, () => game.mode === 'walk' && game.dark > 0.9);
    const from = await page.evaluate(() => game.walk.x.z);
    await page.keyboard.down('KeyW'); await page.frames(20); await page.keyboard.up('KeyW');
    assert(await page.evaluate(() => game.walk.x.z) < from - 0.5, 'W walks ahead');
    await page.evaluate(() => { game.input.look.x += 0.4; }); await page.frames(10);
    assert(await page.evaluate(() => game.walk.yaw) < -0.3, 'the mouse turns the head');
    const got = await page.evaluate(async () => {
      const wait = (n) => new Promise((r) => { const to = game.frames + n, f = () => (game.frames >= to ? r() : setTimeout(f, 8)); f(); }), aims = [];
      for (const o of game.town.orbs) if (o.left) { game.walk.x.x = o.x.x; game.walk.x.z = o.x.z; await wait(2); aims.push(game.aim); }
      return { aims, orbs: game.orbs, blocked: game.town.orbs.filter((o) => game.town.blocked(o.x.x, o.x.z)).length };
    });
    assert.equal(got.orbs, 24); assert.equal(got.blocked, 0);
    assert(got.aims.every((c, i) => !i || c < got.aims[i - 1]), 'each orb slows down light');
    assert(Math.abs(got.aims.at(-1) - 3.6) < 1e-6);
    // Run, with light at 3.6 m/s.
    await until(page, () => game.c < 3.7);
    const run = await page.evaluate(async () => {
      game.walk.x.set(0, 0, 30); game.walk.yaw = 0; game.input.keys.add('KeyW'); game.input.keys.add('ShiftLeft');
      const wait = (n) => new Promise((r) => { const to = game.frames + n, f = () => (game.frames >= to ? r() : setTimeout(f, 8)); f(); });
      await wait(45);
      const [a, b] = [game.town.time, game.walk.own]; await wait(5);
      const out = { beta: game.walk.beta.length(), gamma: game.walk.gamma, rate: (game.town.time - a) / (game.walk.own - b) };
      game.input.keys.clear();
      return out;
    });
    assert(run.beta > 0.85 && run.beta < 1, `β = ${run.beta}`);
    assert(Math.abs(run.rate / run.gamma - 1) < 0.03, 'my clock runs slow by γ');
    await page.keyboard.press('KeyV'); await page.keyboard.press('KeyM'); await page.frames(4);
    // One may stay, and go later.
    assert(await page.isVisible('#stay')); await page.keyboard.press('KeyK'); await page.frames(3);
    assert(!(await page.isVisible('#go')) && await page.evaluate(() => game.mode === 'walk'));
    await page.evaluate(() => { game.town.reset(); game.orbs = 23; const o = game.town.orbs[3]; game.walk.x.x = o.x.x; game.walk.x.z = o.x.z; });
    await page.waitForSelector('#go'); await page.keyboard.press('Enter');
    await until(page, () => game.mode === 'fly' && game.space.place.id === 'saturn');
    return page;
  },

  async 'orbs are seen where the Lorentz transform puts them'() {
    const page = await open(small);
    await page.evaluate(() => { game.goWalk(); game.dark = 1; }); await page.frames(3);
    const off = await page.evaluate(async () => {
      const { town, walk, camera, renderer, lens, rel } = game, out = [];
      lens.setSize(1280, 720);
      renderer.setAnimationLoop(null);
      const { width: w, height: h } = lens.sharp, px = new Uint16Array(w * h * 4);
      const half = (x) => { const e = (x >> 10) & 31, m = x & 1023; return e ? 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24; };
      for (const c of town.group.children) c.visible = c === town.orbMesh;
      town.orbs.forEach((o, i) => { if (i !== 7) town.show(i, 0); });
      const o = town.orbs[7].x;
      for (const b of [0, 0.5, 0.8, 0.88]) {
        camera.position.set(o.x + 4, o.y + 0.6, o.z + 9); camera.rotation.set(0, 0, 0); camera.updateMatrixWorld();
        const v = [0.6 * b, 0, -0.8 * b], g = 1 / Math.sqrt(1 - b * b);
        rel.uHead.value.copy(camera.position); rel.uBeta.value.set(...v); rel.uGamma.value = g; rel.uSee.value = 1; rel.uC.value = 5; rel.uNow.value = 50;
        const r = [o.x - camera.position.x, o.y - camera.position.y, o.z - camera.position.z], l = Math.hypot(...r);
        r[1] += 0.10 * Math.sin(1.3 * (50 - l / 5) + o.x * 3); // it bobs, and is seen late
        const l2 = Math.hypot(...r), k = (g * g / (g + 1)) * (r[0] * v[0] + r[2] * v[2]) + g * l2, q = r.map((x, i) => x + v[i] * k);
        const t = Math.tan((camera.fov * Math.PI) / 360), want = [(0.5 + (0.5 * q[0]) / -q[2] / t / camera.aspect) * w, (0.5 + (0.5 * q[1]) / -q[2] / t) * h];
        renderer.setClearColor(0, 0); rel.uPost.value = 1; renderer.setRenderTarget(lens.sharp); renderer.clear(); renderer.render(town.group.parent, camera);
        renderer.readRenderTargetPixels(lens.sharp, 0, 0, w, h, px);
        let [s, x, y] = [0, 0, 0];
        for (let i = 0; i < w * h; i++) if (half(px[i * 4]) > 1e-3) { s++; x += (i % w) + 0.5; y += Math.floor(i / w) + 0.5; }
        out.push([b, s, x / s - want[0], y / s - want[1]]);
      }
      return out;
    });
    for (const [b, n, dx, dy] of off) assert(n > 0 && Math.hypot(dx, dy) < 1.6, `at β = ${b}: ${n} px, off by ${dx}, ${dy}`);
    return page;
  },

  async 'walls are smooth, and the world ends gently'() {
    const page = await open(small);
    const got = await page.evaluate(() => {
      const { walk, town } = game, dir = walk.w.clone();
      /** Walk for s seconds toward `a`; how far, the slowest it got after the start, and the least room. */
      const go = (x, z, a, s, fast = false) => {
        walk.x.set(x, town.ground(x, z), z); walk.w.set(0, 0, 0);
        let [slow, room, jump] = [9, 9, 0];
        for (let i = 0; i < s * 60; i++) {
          const [px, pz] = [walk.x.x, walk.x.z];
          walk.step(1 / 60, dir.set(Math.sin(a), 0, -Math.cos(a)), fast, 6);
          const v = Math.hypot(walk.x.x - px, walk.x.z - pz) * 60;
          if (i > 60) { slow = Math.min(slow, v); } jump = Math.max(jump, v); room = Math.min(room, town.room(walk.x.x, walk.x.z));
        }
        return { x: walk.x.x, z: walk.x.z, r: Math.hypot(walk.x.x, walk.x.z + 12), slow, room, jump };
      };
      const out = { back: go(0, 34, Math.PI, 5), far: [], hits: [] };
      for (let k = 0; k < 16; k++) out.far.push(go(0, 34, Math.PI * 0.6 + k * 0.05 * Math.PI, 40, true).r);
      for (let k = 0; k < 24; k++) out.hits.push(go(0, -42, (k / 24) * 2 * Math.PI, 8, true));
      // Into a wall at a slant one glides on.
      const o = go(0, -42, 0.9, 8, true); out.along = o;
      return out;
    });
    assert(got.back.z > 48, `the way back from the start is open: ${got.back.z}`);
    for (const r of got.far) assert(r < 178, `the world holds one: ${r}`);
    assert(got.far.filter((r) => r > 130).length > 10, `and one gets far: ${got.far.map(Math.round)}`);
    for (const h of got.hits) { assert(h.room > 0.25, `never inside a wall: ${h.room}`); assert(h.jump < 9.5, `no jumps: ${h.jump} m/s`); }
    return page;
  },

  async 'the mesh weighs nothing'() {
    const page = await open(small); await page.evaluate(() => { game.dark = 1; game.set('open', true); game.goFly(1, 9); }); await page.frames(2);
    const all = await page.evaluate(() => {
      const { space, renderer } = game, W = 200, H = 120, view = space.uniforms.uView.value.clone().set(-1, 1, -0.6, 0.6), look = space.turn.clone().identity(), out = []; game.options = true; renderer.setAnimationLoop(null);
      const half = (h) => { const e = (h >> 10) & 31, m = h & 1023; return e ? 2 ** (e - 15) * (1 + m / 1024) : (m / 1024) * 2 ** -14; };
      const shot = (ink) => { space.grid = space.uniforms.uGrid.value = ink; space.render(renderer, look, view, W, H, 0.016); const px = new Uint16Array(W * H * 4); renderer.readRenderTargetPixels(space.target, 0, 0, W, H, px); return px; };
      for (const [i, s] of [[0, 3], [0, 6], [1, 5], [1, 9], [2, 14]]) for (const quick of [false, true]) for (const steps of [64, 105]) {
        game.goFly(i, s); game.c = game.aim; space.arrive(i, game.c); space.quick = quick; space.uniforms.uSteps.value = steps; space.uniforms.uOrb.value.forEach((o) => (o.w = 0));
        const a = shot(0), b = shot(1e-6); let n = 0; // the same mesh, without its color
        for (let k = 0; k < W * H; k++) { const [p, q] = [a, b].map((x) => half(x[4 * k]) + half(x[4 * k + 1]) + half(x[4 * k + 2])); if (Math.abs(p - q) > 0.1 * (p + q) + 0.002) n++; }
        out.push([i, s, quick, steps, n / (W * H)]);
      }
      space.quick = true; return out;
    });
    for (const [i, s, quick, steps, part] of all) assert(part < (quick ? 0.03 : 0.002), `${part} of the picture changes with the mesh: ${[i, s, quick, steps]}`);
    return page;
  },
  async 'the shadow of a hole has the size it should'() {
    const page = await open(small);
    await page.evaluate(() => { game.dark = 1; game.set('open', true); game.goFly(3, 20); }); await page.frames(2);
    const all = await page.evaluate(() => {
      const { space, renderer, camera, rel } = game, out = [];
      renderer.setAnimationLoop(null); rel.uPost.value = 0;
      space.uniforms.uSteps.value = 400; space.uniforms.uStride.value = 0.1; space.left.forEach((l) => l.fill(false)); const at = space.bodies[0].x;
      const look = camera.quaternion.clone().identity(), view = space.uniforms.uView.value.clone();
      for (const spins of [false, true]) for (const [R, t] of [[4, 1.2], [7, 0.6], [12, 0.35]]) {
        space.fallen.bennu = 1; space.measure(space.c); const rs = space.bodies[0].rs, m = rs / 4, r = 0.5 * (R * rs - 2 * m + Math.sqrt(R * rs * (R * rs - 4 * m)));
        space.x = [at[0], at[1], at[2] + r]; space.u = [0, 0, 0]; space.turn.identity(); space.measure(space.c);
        const spin = space.bodies[0].spin; if (!spins) for (const b of [...space.bodies, ...space.felt, ...space.feltAll]) b.spin = null;
        const W = 401; space.render(renderer, look, view.set(-t, t, -t, t), W, W, 0);
        const px = new Uint16Array(W * 4); renderer.readRenderTargetPixels(space.target, 0, (W - 1) / 2, W, 1, px);
        // It spins, so its shadow is a little off to one side.
        const dark = (i) => !px[i * 4] && !px[i * 4 + 1] && !px[i * 4 + 2], mid = (W - 1) / 2; let lo = mid, hi = mid; while (dark(lo - 1)) lo--; while (dark(hi + 1)) hi++; const n = hi - lo + 1;
        const a = Math.hypot(...spin) / (8 * m * m), at_ = (i) => Math.sin(Math.atan(((2 * i + 1) / W - 1) * t)) * R * 2 / Math.sqrt(1 - 1 / R), by = (s) => 6 * Math.cos(Math.acos(-s * a) / 3) - s * a;
        out.push({ R, spins, a, sides: [-at_(lo - 0.5), at_(hi + 0.5)].sort((p, q) => p - q), kerr: [by(1), by(-1)], got: Math.atan((n / W) * t), want: Math.asin((Math.sqrt(27) / 2 / R) * Math.sqrt(1 - 1 / R)) });
      }
      return out;
    });
    for (const { R, spins, a, sides, kerr, got, want } of all) {
      if (!spins) assert(Math.abs(got / want - 1) < 0.03, `from ${R} Schwarzschild radii: ${got} rad for ${want}`);
      else assert(sides.every((b, i) => Math.abs(b / kerr[i] - 1) < 0.10), `from ${R}, spin ${a}: edges at ${sides} GM/c² for ${kerr}`); // to first order in the spin
    }
    return page;
  },

  async 'a flight: Saturn falls in, and the way to all the others'() {
    const page = await open(small);
    await page.click('#fly');
    await until(page, () => game.mode === 'fly' && game.dark > 0.9);
    const from = await page.evaluate(() => [...game.space.x]);
    await page.keyboard.down('KeyW'); await page.frames(60); await page.keyboard.up('KeyW');
    assert(await page.evaluate((a) => Math.hypot(...game.space.x.map((v, i) => v - a[i])), from) > 0.3, 'W flies ahead');
    await page.evaluate(async () => { const s = game.space; for (let o; s.place.id === 'saturn' && (o = s.orbs()[0]);) { s.x = o.x; await new Promise((r) => setTimeout(r, 20)); } });
    assert.equal(await page.evaluate(() => game.space.got), 5);
    await until(page, () => game.space.bodies[0].gone);
    // Faster light, and it stands again.
    await page.evaluate(() => game.tune(3)); await until(page, () => game.space.bodies[0].u < 8 / 9); await page.frames(1); assert.equal(await page.evaluate(() => game.space.fallen.saturn), 0, 'Saturn is back at once');
    await page.evaluate(() => game.tune(9)); assert.equal(await page.evaluate(() => game.s), 5, 'not further than the orbs go');
    // The way to the next.
    await page.keyboard.press('KeyN');
    assert.equal(await page.evaluate(() => game.fly.course), 1);
    await until(page, () => game.fly.course === null);
    assert(await page.evaluate(() => game.space.place.id === 'earth' && game.space.near < 7), 'it brings one to the Earth');
    assert(await page.evaluate(() => { const s = game.space, d = s.bodies[0].x.map((v, i) => v - s.x[i]), f = game.camera.position.clone().set(0, 0, -1).applyQuaternion(s.turn), l = Math.hypot(...d); return (f.x * d[0] + f.y * d[1] + f.z * d[2]) / l; }) > 0.95, 'and looks at it');
    // From any thing to any other, without running into something.
    const trips = await page.evaluate(async () => {
      const { space, fly } = game, still = { x: 0, y: 0, z: 0, roll: 0 }, out = [];
      game.renderer.setAnimationLoop(null);
      for (const c of [2e5, 4e4, 2.3e-4]) for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) if (a !== b) {
        space.arrive(a, c); space.arrive(a, c); fly.course = b; let t = 0, bad = '';
        while (fly.course !== null && t < 90) { space.pace(c, true); const e = fly.step(1 / 40, { x: 0, y: 0 }, still, false); if (e) bad = e; t += 1 / 40; }
        space.measure(c); out.push([c, a, b, +t.toFixed(1), bad, space.order[0] === b]);
      }
      game.goFly(1); game.renderer.setAnimationLoop(game.loop);
      return out;
    });
    for (const t of trips) assert(t[3] < 45 && !t[4] && t[5], `a trip: ${t}`);
    console.log(`      trips take ${Math.min(...trips.map((t) => t[3]))} to ${Math.max(...trips.map((t) => t[3]))} s`);
    // Without engines one falls.
    const fell = await page.evaluate(async () => {
      const far = () => Math.hypot(...game.space.bodies[0].x.map((v, i) => v - game.space.x[i])); game.c = game.aim = 14e3; game.act('assist'); const r0 = far(), to = game.frames + 25;
      await new Promise((r) => { const f = () => (game.frames >= to ? r() : setTimeout(f, 8)); f(); });
      return r0 - far();
    });
    assert(fell > 0.001, `fell by ${fell}`);
    return page;
  },

  async 'a launched clock, and clocks synchronized'() {
    const page = await open(small);
    await page.evaluate(() => { game.dark = 1; game.goFly(1); game.c = game.aim = 13e3; const at = game.space.bodies[0].x; game.space.x = game.space.x.map((v, i) => at[i] + (v - at[i]) * 0.6); }); await page.frames(3);
    await page.keyboard.press('KeyL'); await page.frames(10);
    assert(await page.isVisible('#race'), 'both times are on the screen');
    const [mine, seen, now] = await page.evaluate(() => { const p = game.space.probe; return [p.mine, p.seen.tau, p.now.tau]; });
    assert(seen < now && now < mine, `seen ${seen} < clock ${now} < mine ${mine}`);
    await until(page, () => game.space.probe.done);
    const end = await page.evaluate(() => { const p = game.space.probe; return [p.done.why, p.done.name, p.mine, p.done.mine, p.after]; });
    assert.equal(end[0], 'ground'); assert.equal(end[1], 'Earth'); assert(end[2] > end[3], 'it is seen to hit after it has hit');
    assert(await page.isVisible('#race'), 'it stays for a moment'); await until(page, () => !game.space.probe.on); await page.frames(6);
    assert(!(await page.isVisible('#race')));
    // Slow light: it flees so fast that its light is infrared, and still its face is not black.
    const red = await page.evaluate(async () => {
      window.every = 1; game.set('open', true); game.goFly(1, 10); game.dark = 1; game.act('launch', true); const { space, renderer } = game; await new Promise((r) => { const f = () => (space.probe.seen?.tau > 0 ? r() : setTimeout(f, 8)); f(); });
      const U = space.uniforms, p = space.probe.seen, { width: w, height: h } = space.target, px = new Uint16Array(4 * w * h); await new Promise((r) => { const to = game.frames + 2, f = () => (game.frames >= to ? r() : setTimeout(f, 8)); f(); });
      renderer.readRenderTargetPixels(space.target, 0, 0, w, h, px); let n = 0; // half floats: 0x3000 is 0.125
      for (let i = 0; i < px.length; i += 4) if (px[i] > 0x3000 && px[i] < 0x7c00 && px[i + 2] < 0.6 * px[i]) n++;
      window.every = 12; return { part: n / (w * h), rate: U.uDialRate.value, seen: !!p };
    });
    assert(red.seen && red.rate < 0.6 && red.part > 0.004, JSON.stringify(red));
    // Clocks: only at rest.
    await page.evaluate(() => { game.goWalk(); }); await page.keyboard.press('KeyT'); await page.frames(6);
    assert(await page.isVisible('#watch'));
    await page.evaluate(() => game.walk.w.set(0, 0, -3)); await page.keyboard.press('KeyR');
    assert.equal(await page.evaluate(() => game.zero.own), 0, 'not while you walk');
    await page.evaluate(() => { game.walk.own -= 1; game.walk.w.set(0, 0, 0); }); await page.frames(3); await page.keyboard.press('KeyR');
    const day = await page.evaluate(async () => { let best = 99; for (let i = 0; i < 12; i++) { const d = new Date(), t = (game.town.time + game.rel.uDay.value) % 60; best = Math.min(best, Math.abs(((t - d.getSeconds() - d.getMilliseconds() / 1000 + 90) % 60) - 30)); await new Promise((r) => setTimeout(r, 40)); } return best; }); // the last picture may be old, so the best of some looks counts
    assert(day < 1, `the clocks of the town tell the real time, but for ${day} s`);
    const s = await page.evaluate(() => { const s = game.state(); return [s.own, s.far, game.rel.uZero.value.x > 0]; });
    assert(Math.abs(s[0] - s[1]) < 0.02 && s[2], `both are alike again: ${s}`);
    // Signs of the metric.
    await page.keyboard.press('KeyM'); await page.frames(3); assert(await page.isVisible('#metric'));
    assert.equal(await page.evaluate(() => game.state().plus), true, 'time counts as + unless you ask');
    return page;
  },

  async 'into a hole, and the magic way out'() {
    const page = await open(small);
    await page.evaluate(() => { game.dark = 1; game.set('open', true); game.goFly(2, 15); });
    await until(page, () => game.space.bodies[0].gone && game.dark > 0.9);
    // By hand: straight ahead, faster and faster.
    await page.keyboard.down('KeyW'); await page.keyboard.down('ShiftLeft');
    await until(page, () => game.space.inside); await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft');
    const [a, light] = await page.evaluate(() => [game.space.inside.R, game.c]); assert(a <= 1.001 && a > 0.9, `at ${a}`);
    await page.evaluate(() => { game.set('mesh', true); game.tune(3); }); await page.frames(5);
    assert(await page.evaluate((c) => game.space.bodies[0].gone && Math.abs(game.aim / c - 1) < 0.01, light), 'light cannot be changed in there');
    await until(page, () => /no way out/.test(document.querySelector('#say p').textContent)); assert(!(await page.isVisible('#go')), 'nothing is offered yet');
    assert(await page.evaluate(() => game.space.inside.R < 0.6 && game.space.lab === Infinity && !document.getElementById('fall').hidden), 'by lab clocks it took forever'); assert.doesNotMatch(await page.textContent('#say p'), /minute/);
    // The metric in there is that of someone who falls: the number for time has changed its sign, and time and space mix. One can read about it in peace.
    const m = await page.evaluate(() => game.metric(game.state())); assert(m[0][0].startsWith('−') && m[1][1] === '−1' && m[1][2] === '0' && [1, 2, 3].some((i) => m[0][i] !== '0' && m[0][i] === m[i][0]), JSON.stringify(m));
    await page.keyboard.press('Slash'); assert.match(await page.textContent('#say p'), /someone who falls in/); await page.evaluate(() => { game.space.inside.t = 20; }); await page.frames(6); assert(await page.evaluate(() => !!game.space.inside && !!game.lit)); 
    await page.evaluate(() => { game.space.inside.t = 6; }); for (let i = 0; i < 4; i++) { await page.keyboard.press('Enter'); await page.frames(2); } assert(await page.evaluate(() => !game.lit));
    const deep = await page.evaluate(() => { game.space.inside.R = 0.02; return game.space.inside.R; }); await page.frames(10); assert(await page.evaluate(() => game.space.inside.R) < deep, 'and it goes on');
    await until(page, () => game.space.watch && /stretches you/.test(document.querySelector('#say p').textContent)); const q = await page.evaluate(() => game.space.watch.gap); await page.frames(6); assert(await page.evaluate(() => game.space.watch.gap) < q, 'seen from outside, one falls'); await until(page, () => game.space.shuttle.visible);
    const f = await page.evaluate(() => game.space.fall); assert(f.lab > f.own && f.own > 0 && f.own < f.edge && f.slower > 1, JSON.stringify(f)); assert(await page.isVisible('#fall'));
    await page.evaluate(() => { const w = game.space.watch; w.t = Math.max(w.t, 7.5); }); // a slow machine would take minutes
    await page.waitForSelector('#say.up #go', { timeout: 180000 }); assert.equal((await page.textContent('#go')).slice(-13), 'Magic Way Out');
    // One can fly around what falls forever.
    const was = await page.evaluate(() => [...game.space.x]); await page.keyboard.down('KeyD'); await page.frames(25); await page.keyboard.up('KeyD');
    assert(await page.evaluate((a) => Math.hypot(...game.space.x.map((v, i) => v - a[i])) > 0.1 * game.space.watch.b.rs && game.space.shuttle.visible, was), 'one can move'); assert(await page.evaluate(() => !game.fly.cabin.visible && !game.fly.board.visible), 'without a cockpit'); assert(await page.evaluate(() => game.space.fall.own < game.space.fall.edge), 'never past the edge');
    await page.keyboard.press('Enter'); await until(page, () => !game.space.lost && game.dark > 0.9);
    assert(await page.evaluate(() => game.space.place.id === 'moon' && game.space.near > 6 && game.space.bodies[0].gone), 'back outside, with the hole in view');
    return page;
  },

  async 'the end: you'() {
    const page = await open(small);
    await page.evaluate(() => { game.dark = 1; game.set('open', true); game.goFly(4, 24); }); await page.frames(2);
    const rate = await page.evaluate(() => game.space.here().alpha);
    await page.evaluate(() => game.tune(25));
    await until(page, () => game.space.fallen.me > 0.3);
    assert(await page.evaluate(() => game.space.here().alpha) < rate * 0.8, 'your own clock runs slow in your own field');
    // Once with the button that undoes it, and once to the end.
    assert.match(await page.textContent('#say p'), /collapsing into a black hole/); await page.keyboard.press('Enter'); await until(page, () => game.space.fallen.me === 0 && !game.falls);
    assert.equal(await page.evaluate(() => game.s), 24); await page.evaluate(() => game.tune(25)); await until(page, () => game.falls && document.getElementById('say').classList.contains('up') && game.space.fallen.me > 0.05); assert(!(await page.isVisible('#stay')), 'left alone, it goes on');
    await until(page, () => game.mode === 'end'); assert(!(await page.isVisible('#say.up')));
    assert.match(await page.textContent('#end p'), /black hole about 50 cm across/); assert(!(await page.isVisible('#tools')));
    await page.waitForSelector('#end.late'); assert(await page.isVisible('#cast #nsf')); await page.click('#e-home');
    await until(page, () => game.mode === 'title');
    return page;
  },

  async 'a phone, with two thumbs'() {
    const page = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await page.tap('#walk');
    await until(page, () => game.mode === 'walk' && game.dark > 0.9);
    assert(await page.isVisible('.stick#left i') && await page.isVisible('.stick#right i'), 'both sticks are there');
    const cdp = await page.context().newCDPSession(page), at = (dy, dx) => [{ x: 84, y: 746 + dy, id: 0 }, { x: 306 + dx, y: 746, id: 1 }];
    const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const was = await page.evaluate(() => [game.walk.x.z, game.walk.yaw]);
    await send('touchStart', at(0, 0)); await send('touchMove', at(-30, 45)); await page.frames(18);
    const now = await page.evaluate(() => [game.walk.x.z, game.walk.yaw]);
    assert(now[0] < was[0] - 0.3, 'the left stick walks'); assert(now[1] < was[1] - 0.2, 'the right stick turns');
    await send('touchEnd', []); await page.frames(3);
    assert.equal(await page.evaluate(() => game.input.sticks.filter(Boolean).length), 0);
    // The slider of light: as far as the orbs go.
    await page.evaluate(() => { for (let i = 0; i < 12; i++) game.town.orbs[i].left = false; game.orbs = 11; const o = game.town.orbs[12].x; game.walk.x.x = o.x; game.walk.x.z = o.z; });
    await until(page, () => game.orbs === 12 && game.s === 12);
    const box = await page.locator('#light input').boundingBox(), y = box.y + box.height / 2, X = (s) => box.x + 10 + (s / 24) * (box.width - 20);
    assert(box.height >= 44 && box.width > 300, 'large enough for a thumb');
    const slide = async (a, b) => { const p = (x) => [{ x, y, id: 0 }]; await send('touchStart', p(X(a))); await send('touchMove', p(X((a + b) / 2))); await send('touchMove', p(X(b))); await send('touchEnd', []); await page.frames(2); };
    const c = await page.evaluate(() => game.aim);
    await slide(12, 5); const back = await page.evaluate(() => [game.s, game.aim]);
    assert(Math.abs(back[0] - 5) < 0.7 && back[1] > 2 * c, `light is faster again: ${back}`);
    await slide(back[0], 22); assert.equal(await page.evaluate(() => game.s), 12, 'locked beyond');
    await slide(12, 6); await page.evaluate(() => { const o = game.town.orbs[13].x; game.walk.x.x = o.x; game.walk.x.z = o.z; }); await until(page, () => game.orbs === 13);
    const stay = await page.evaluate(() => [game.s, game.got]); assert.deepEqual(stay, [13, 13], "an orb takes the slider to its end");
    await page.tap('#t-options'); await page.waitForTimeout(500); await page.tap('#close');
    assert(!(await page.evaluate(() => game.options)));
    return page;
  },

  async 'the barn: slams at once, or one after the other'() {
    const page = await open(small);
    await page.evaluate(() => game.cut(game.goBarn));
    await until(page, () => game.mode === 'barn' && game.dark > 0.9);
    assert.equal(await page.evaluate(() => game.c), 6); assert.equal(await page.getAttribute('#frames button', 'aria-checked'), 'true');
    assert(await page.evaluate(() => !document.getElementById("o-see").checked && game.rel.uSee.value < 1), 'rulers first');
    const slams = async (from) => { // s of mine between the two
      await page.evaluate((x) => { game.town.ladder.way = x; game.town.ladder.told = [false, false]; game.heard = []; }, from);
      await until(page, () => game.heard.length > 1);
      return page.evaluate(() => [game.heard[1][1] - game.heard[0][1], game.heard[0][0]]);
    };
    const both = await slams(-3); assert(Math.abs(both[0]) < 0.06, `${both[0]} s apart at the barn`);
    await page.keyboard.press('Digit2'); await until(page, () => game.frame === 1 && game.dark > 0.9);
    const late = await slams(-22), want = await page.evaluate(() => (10 * 12) / game.c ** 2);
    assert(Math.abs(late[0] - want) < 0.12, `${late[0]} s apart for the ladder, not ${want}`); assert.equal(late[1], 1, 'the far door first');
    assert(Math.abs(await page.evaluate(() => game.walk.gamma) - Math.hypot(1, 10 / 6)) < 1e-6);
    // Light may go as fast as it likes: then the doors stay open.
    await page.evaluate(() => { game.tune(3, true); }); await page.frames(3);
    assert(await page.evaluate(() => !game.town.ladder.now.fits)); await page.evaluate(() => game.tune(9, true));
    await page.keyboard.press('Digit3'); await until(page, () => game.frame === 2 && game.dark > 0.9);
    const z = await page.evaluate(() => game.walk.x.z); await page.keyboard.down('KeyW'); await page.frames(20); await page.keyboard.up('KeyW');
    assert(await page.evaluate(() => game.walk.x.z) < z - 0.5, 'one walks');
    await page.keyboard.press('KeyV'); await page.frames(3);
    await page.evaluate(() => game.goWalk()); await page.frames(3);
    assert(await page.evaluate(() => document.getElementById("o-see").checked && game.town.orbMesh.visible && game.town.orbs[0].left), 'the town is as it was');
    return page;
  },

  async 'Bell’s thread: the question, and the way through it'() {
    const page = await open(small);
    await page.evaluate(() => game.set('open', true)); await page.evaluate(() => game.cut(() => game.enter(6)));
    await until(page, () => game.mode === 'bell' && game.dark > 0.9 && game.step === 0);
    const says = () => page.textContent('#say p');
    await page.keyboard.press('Enter'); assert.match(await says(), /break\?/); await page.keyboard.press('Enter'); assert.match(await says(), /break\?/, 'Enter would give it away'); assert(!(await page.isVisible('#chart')), 'nothing is given away');
    await page.keyboard.press((await page.textContent('#stay'))[0]); assert.match(await says(), /CERN/); // no, it holds
    assert(await page.evaluate(() => game.town.rockets.run && !game.town.rockets.told));
    await until(page, () => game.tears > 0); // it tears, when γ is 1.4
    assert(await page.evaluate(() => { const r = game.town.rockets; return Math.hypot(1, game.town.time - r.at, 0) > 1 && Math.abs((game.town.time - r.at) * 1 / game.c - Math.sqrt(1.4 ** 2 - 1)) < 0.05; }), 'at the right moment');
    for (const n of [3, 4, 5, 6]) { await page.keyboard.press('Enter'); await until(page, (k) => game.step === k && game.dark > 0.9, n); }
    const ship = await page.evaluate(async () => { const r = game.town.rockets; r.rear = 14; const to = game.frames + 3; while (game.frames < to) await new Promise((d) => setTimeout(d, 20)); return { frame: game.frame, g: game.walk.gamma, want: Math.hypot(1, r.rear / 16) }; });
    assert.equal(ship.frame, 1); assert(Math.abs(ship.g - ship.want) < 0.02, `γ ${ship.g}, not ${ship.want}`);
    await page.keyboard.press('Enter'); await until(page, () => game.step === 7 && game.frame === 0 && game.dark > 0.9);
    await page.keyboard.press('Enter'); await until(page, () => game.step === null); assert(await page.isVisible('#frames'));
    await page.keyboard.press('Digit3'); await until(page, () => game.frame === 2 && game.dark > 0.9); await page.frames(3);
    await page.evaluate(() => game.goBarn()); await page.frames(3);
    assert(await page.evaluate(() => !game.town.rockets.group.visible && game.town.ladder.group.visible)); assert.equal(await page.textContent('#frames button'), '1Barn');
    return page;
  },

  async 'home, and all levels from end to end'() {
    const page = await open(small);
    const rows = () => page.$$eval('#levels button', (l) => l.map((b) => [b.disabled, b.lastChild.textContent]));
    let list = await rows(); assert.equal(list.length, 10); assert(!list[0][0] && list[1][0] && list[9][0], 'only the first is open');
    await page.click('#levels li:first-child button'); await until(page, () => game.mode === 'lab' && game.dark > 0.9 && game.step === 0);
    await go(page, 0);
    assert(await page.evaluate(() => { const i = document.querySelector('#light input'); i.value = 4; i.dispatchEvent(new Event('input')); return game.s === 4; }), 'the slider works');
    assert.match(await page.textContent('#say p'), /4 more orbs/); // the next one waits for them
    await page.keyboard.press('Enter'); await until(page, () => game.mode === 'walk' && game.dark > 0.9);
    for (let i = 0; i < 4; i++) { await page.evaluate((k) => { const o = game.town.orbs[k]; game.walk.x.set(o.x.x, 0, o.x.z); }, i); await until(page, (k) => game.orbs === k, i + 1); }
    assert.equal(await page.evaluate(() => game.s), 4); assert.match(await page.textContent('#say p'), /chapter 1/);
    await page.keyboard.press('Enter'); await until(page, () => game.mode === 'lab' && game.dark > 0.9);
    assert.equal(await page.textContent('#where span'), 'From the last chapter'); await page.keyboard.press('Digit2'); assert.match(await page.textContent('#say p'), /^Right\. Nothing/); await page.keyboard.press('Enter'); // asked again
    assert.equal(await page.textContent('#where span'), '1 of 8'); assert(await page.isHidden('#back')); await page.keyboard.press('Enter'); await page.keyboard.press('KeyB'); assert.equal(await page.evaluate(() => game.step), 0, 'and back');
    await go(page, 1);
    await page.keyboard.press('KeyK'); await page.keyboard.press('KeyH'); await until(page, () => game.mode === 'title' && game.dark > 0.9);
    list = await rows(); assert.deepEqual(list.slice(0, 4), [[false, '✓'], [false, '✓'], [false, '3 more orbs'], [true, '']]);
    await page.click('#walk'); await until(page, () => game.mode === 'walk' && game.dark > 0.9); assert.equal(await page.evaluate(() => game.orbs), 4, 'orbs are kept');
    return page;
  },

  async 'who has the mouse'() {
    const page = await open(small), held = () => !!document.pointerLockElement, shown = () => !document.getElementById('grab').hidden;
    assert(await page.isHidden('#t-home')); // there is no way home from home
    await page.click('#walk'); await until(page, held); await page.waitForSelector('#esc'); assert(await page.isHidden('#grab'));
    await page.waitForTimeout(600); // sooner than after 400 ms it counts as a browser that took it back, not as you
    await page.evaluate(() => document.exitPointerLock()); // as a browser does at Esc
    await until(page, () => game.options); assert(await page.isVisible('#o-home')); assert(await page.isHidden('#grab'));
    await page.waitForTimeout(400); await page.keyboard.press('Escape'); await until(page, () => !game.options);
    await until(page, (s) => new Function(`return (${s[0]})() || (${s[1]})()`)(), [`${held}`, `${shown}`]); // held again, or it says how
    if (!(await page.evaluate(held))) { await page.mouse.click(90, 60); await until(page, held); }
    await until(page, () => document.getElementById('grab').hidden);
    await page.keyboard.press('Escape'); await until(page, () => game.options && !document.pointerLockElement); await page.waitForTimeout(400);
    await page.click('#o-full'); await until(page, () => !!document.fullscreenElement && document.body.classList.contains('full'));
    await page.click('#close'); await until(page, held); // in the full screen too
    await page.keyboard.press('KeyG'); await until(page, () => !document.fullscreenElement); assert(await page.evaluate(() => !game.options), 'one left it with the button');
    await page.keyboard.press('Backspace'); await until(page, () => game.mode === 'title' && game.dark > 0.9); assert(!(await page.evaluate(held)));
    await page.click('#levels li:first-child button'); await until(page, () => game.mode === 'lab' && game.dark > 0.9); await until(page, held); // in a level as well
    await page.keyboard.press('KeyO'); await until(page, () => game.options && !document.pointerLockElement); await page.click('#t-mesh'); assert(await page.evaluate(() => game.options), 'what stands above the options can be clicked');
    await page.click('#close'); await until(page, held);
    return page;
  },

  async 'keys alone, and what has the focus'() {
    const page = await open(small), { keyboard: k } = page, focus = () => page.evaluate(() => document.activeElement.id);
    await k.press('Tab'); assert.equal(await focus(), 'walk'); await k.press('Enter'); await until(page, () => game.mode === 'walk' && game.dark > 0.9); assert.equal(await focus(), 'gl');
    const yaw = await page.evaluate(() => game.walk.yaw); await k.down('ArrowRight'); await until(page, (y) => game.walk.yaw < y - 0.3, yaw); await k.up('ArrowRight');
    const z = await page.evaluate(() => game.walk.x.z); await k.down('ArrowUp'); await until(page, (q) => Math.abs(game.walk.x.z - q) > 0.5, z); await k.up('ArrowUp');
    // All that the focus comes to can be seen and has a name.
    await page.evaluate(() => { game.set('watch', true); game.set('mesh', true); }); await page.frames(8);
    for (let i = 0; i < 12 && (await focus()) !== 't-options'; i++) { await k.press('Tab'); const [ok, what] = await page.evaluate(() => { const e = document.activeElement, r = e.getBoundingClientRect(), s = getComputedStyle(e); return [e === document.body || (r.width > 0 && s.visibility === 'visible' && !e.inert && !!(e.ariaLabel || e.textContent.trim())), e.outerHTML.slice(0, 120)]; }); assert(ok, what); } // one more would leave the page, which frees the mouse
    await page.focus('#t-see'); const was = await page.getAttribute('#t-see', 'aria-pressed'); await k.press('Space'); assert.notEqual(await page.getAttribute('#t-see', 'aria-pressed'), was, 'the space bar presses what has the focus');
    await page.focus('#light input'); const s = await page.evaluate(() => { game.set('open', true); return game.s; }); await k.press('ArrowRight'); await k.press('ArrowRight'); assert.deepEqual(await page.evaluate(() => [game.s, document.activeElement.type]), [s + 2, 'range'], 'the slider keeps the focus'); assert.match(await page.getAttribute('#light input', 'aria-valuetext'), /m\/s/);
    await k.press('Tab'); await page.evaluate(() => document.getElementById('gl').focus()); await k.press('KeyO'); await until(page, () => game.options); assert.equal(await focus(), 'options'); await k.press('Tab'); assert.equal(await focus(), 'close');
    await page.focus('#o-sign'); await k.press('ArrowDown'); assert.equal(await page.inputValue('#o-sign'), '-'); await page.waitForTimeout(400); await k.press('Escape'); await until(page, () => !game.options); assert.equal(await focus(), 'gl');
    // The answers have the order that one sees.
    for (const n of [1, 2, 7]) assert(await page.evaluate((l) => { game.enter(l); game.dark = 1; game.tour(game.levels[l].steps.findIndex((q) => q.ask)); const x = [...document.querySelectorAll('#say button')].filter((e) => !e.hidden).map((e) => [e.getBoundingClientRect().top, e.getBoundingClientRect().left]); return x.every((a, i) => !i || a[0] > x[i - 1][0] + 4 || a[1] > x[i - 1][1]); }, n), `chapter ${n}`);
    return page;
  },

  async 'a gamepad alone'() {
    const page = await open(small, (p) => p.addInitScript(() => { const b = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: b }; navigator.getGamepads = () => [window.pad = pad]; })), focus = () => page.evaluate(() => document.activeElement.id);
    const press = async (i) => { await page.evaluate((n) => { pad.buttons[n].pressed = true; pad.buttons[n].value = 1; }, i); await page.frames(2); await page.evaluate((n) => { pad.buttons[n].pressed = false; pad.buttons[n].value = 0; }, i); await page.frames(2); };
    await press(12); await page.focus('#walk'); await press(15); assert.equal(await focus(), 'fly'); await press(14); assert.equal(await focus(), 'walk'); await press(0); await until(page, () => game.mode === 'walk' && game.dark > 0.9); await page.frames(3);
    assert.equal(await page.textContent('#t-options kbd'), 'Start'); await press(9); await until(page, () => game.options); await press(13); await page.focus('#o-hints'); await press(0); assert.equal(await page.isChecked('#o-hints'), false); await press(13); assert.equal(await focus(), 'o-open');
    const v = await page.inputValue('#o-volume'); await page.focus('#o-volume'); await press(15); assert(+(await page.inputValue('#o-volume')) > +v); await press(1); await until(page, () => !game.options);
    for (const l of [1, 2]) { await page.evaluate((q) => { game.enter(q); game.dark = 1; game.guess = null; game.tour(game.levels[q].steps.findIndex((s) => s.ask)); }, l); const right = await page.evaluate(() => (game.level.steps[game.step].second ? 1 : 0)); assert.equal(await page.textContent('#go b'), right ? 'B' : 'A'); await press(right); await until(page, () => game.guess !== null); assert.equal(await page.evaluate(() => game.guess), true); }
    return page;
  },

  async 'levels 2 to 4'() {
    const page = await open(small);
    for (let n = 2; n <= 4; n++) { await page.evaluate((k) => { game.path.done = game.levels.slice(0, k).map((l) => l.id); game.cut(() => game.enter(k)); }, n); await go(page, n); }
    return page;
  },

  async 'levels 5 to 6'() {
    const page = await open(small);
    for (let n = 5; n <= 6; n++) { await page.evaluate((k) => { game.path.done = game.levels.slice(0, k).map((l) => l.id); game.cut(() => game.enter(k)); }, n); await go(page, n); }
    return page;
  },

  async 'levels 7 to 9'() {
    const page = await open(small);
    for (let n = 7; n <= 9; n++) { await page.evaluate((k) => { game.path.done = game.levels.slice(0, k).map((l) => l.id); game.cut(() => game.enter(k)); }, n); await go(page, n); }
    await page.reload(); await page.waitForFunction('window.game?.ready'); assert.equal(await page.$$eval('#levels .done', (l) => l.length), 10);
    return page;
  },

  async 'a link to a chapter, how to read its diagram, and the last questions'() {
    const page = await open(small), says = () => page.textContent('#say p'), { keyboard: k } = page;
    await page.goto(`${url}?chapter=4`); await page.waitForFunction('window.game?.ready'); await until(page, () => game.level?.id === 'barn' && game.step === 0);
    await page.evaluate(() => { game.pace.level = 6; game.pace.tick = () => false; game.tour(4); }); await until(page, () => game.dark > 0.9); assert(await page.evaluate(() => !game.state().chart.fits), 'the diagram does not give the answer away');
    await page.evaluate(() => { game.tour(6); game.explore(); game.tune(7); }); await page.frames(3); 
    await page.click('#learn', { force: true }).catch(() => {}); if (!(await page.evaluate(() => game.level.id === 'diagram'))) await k.press('Slash'); await until(page, () => game.level.id === 'diagram' && game.step === 0 && game.dark > 0.9);
    await page.evaluate(() => game.tour(game.level.steps.length - 1)); await k.press('Enter'); await until(page, () => game.level.id === 'barn' && game.step === null && game.dark > 0.9); assert.equal(await page.evaluate(() => game.s), 7, 'back to where one was'); assert(await page.isVisible('#frames'));
    await page.evaluate(() => { game.enter(9); game.tour(6); }); await until(page, () => game.step === 6 && game.dark > 0.9); await k.press('Enter'); assert.match(await says(), /nine short questions/); await k.press('Enter');
    for (let i = 0; i < 9; i++) { assert.equal(await page.textContent('#where span'), `${i + 1} of 9`); await k.press('Digit1'); assert.match(await says(), /^(Right\.|The answer is)/); await k.press('Enter'); }
    assert.match(await says(), /You knew 6 of 9\. Chapters to look at again are 1, 4 and 6/); await k.press('Enter'); assert.match(await says(), /the same speed of light/); await k.press('Enter'); await until(page, () => /orbs/.test(document.querySelector('#say p').textContent));
    return page;
  },

  async 'the ring, and the credits'() {
    const page = await open(small), { keyboard: k } = page;
    await page.evaluate(() => { game.set('open', true); game.cut(() => { game.enter(8); game.tour(5); }); }); await until(page, () => game.step === 5 && game.dark > 0.9);
    await k.down('KeyA'); const t = Date.now(); await until(page, () => game.step === 6); await k.up('KeyA'); assert(Date.now() - t > 500); // to the side is enough
    await page.evaluate(() => game.end()); await until(page, () => document.getElementById('end').classList.contains('late')); const top = () => page.evaluate(() => document.getElementById('end').scrollTop);
    await until(page, () => document.getElementById('end').scrollTop > 20); assert(await page.evaluate(() => { const e = document.getElementById('end'); return getComputedStyle(e).scrollbarWidth === 'none' && e.offsetWidth === e.clientWidth; }), 'no bar');
    await page.mouse.move(200, 100); await page.mouse.wheel(0, 300); await page.waitForTimeout(500); const at = await top(); assert(at > 250); await page.waitForTimeout(600); assert(Math.abs(await top() - at) < 2, 'it is yours now');
    await page.mouse.wheel(0, -200); await page.waitForTimeout(400); assert(await top() < at - 100); await page.click('#e-home'); await until(page, () => game.mode === 'title');
    return page;
  },

  async 'silence while nobody looks'() {
    const page = await open(small); await page.click('#walk'); await until(page, () => game.mode === 'walk' && game.sound.ctx?.state === 'running');
    const look = (away) => page.evaluate((h) => { Object.defineProperty(document, 'hidden', { value: h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, away), loud = () => page.evaluate(() => game.sound.out.gain.value);
    await until(page, () => game.sound.out.gain.value > 0.4); await look(true);
    await until(page, () => game.sound.ctx.state === 'suspended'); assert(await loud() < 1e-6, 'it faded before it stopped');
    await look(false); await until(page, () => game.sound.ctx.state === 'running' && game.sound.out.gain.value > 0.46); // 1.3 · 0.6²
    await look(true); await look(false); await page.waitForTimeout(700); await until(page, () => game.sound.out.gain.value > 0.46 && game.sound.ctx.state === 'running'); // away and back at once
    await page.evaluate(() => { game.sound.ctx.suspend(); }); await until(page, () => game.sound.ctx.state === 'suspended'); await page.mouse.click(200, 130); await until(page, () => game.sound.ctx.state === 'running');
    return page;
  },
  async 'sounds for who explores'() {
    const page = await open(small); assert(!await page.evaluate(() => game.sound.ctx), 'no sound before the first touch');
    await page.evaluate(() => { window.every = 0; window.heard = new Set(); for (const k of ['strike', 'tick', 'notch', 'ice', 'thud', 'pauseMusic', 'answer']) { const f = game.sound[k]; game.sound[k] = function (...a) { heard.add(k); return f.apply(this, a); }; } });
    const hears = (k) => until(page, (q) => heard.has(q), k);
    await page.click('#walk'); await until(page, () => game.mode === 'walk' && game.dark > 0.9 && game.sound.ctx); await page.evaluate(() => { game.set('open', true); game.tune(12, true); game.walk.x.x = -3.9; game.walk.x.z = 27.1; });
    await hears('strike'); await hears('tick'); assert.equal(await page.evaluate(() => game.calls), 1); await page.evaluate(() => { game.since = 1; game.tune(5); }); await hears('notch');
    await page.evaluate(() => game.goFly(0, 0)); await page.frames(3); await page.evaluate(() => { game.space.x = [1.7, 0.05, 0]; }); await page.frames(2); await page.evaluate(() => { game.space.x = [1.7, -0.05, 0]; }); await hears('ice');
    await page.evaluate(() => { game.goFly(4, 0); const s = game.space; s.launch({ applyQuaternion: () => ({ toArray: () => s.bodies[0].x.map((v, k) => v - s.x[k]) }) }); }); await hears('thud'); await page.evaluate(() => game.tune(25)); await hears('pauseMusic');
    assert(await page.evaluate(() => Object.keys(game.sound.voices).length === 0), 'nothing goes on sounding at the end');
    return page;
  },
  async 'the whole game is reset'() {
    const kept = (page) => page.evaluate(() => [...game.path.done, ...game.path.town, ...['under-the-c-way', 'under-the-c-sound'].filter((k) => localStorage.getItem(k))].length);
    const play = (page) => page.evaluate(() => { localStorage.setItem('of another page', 1); game.path.done.push(game.levels[0].id); game.path.town.push(1); game.keep(); game.set('flare', false); game.sound.set(0.1); window.old = true; });
    const fresh = async (page) => {
      await page.waitForFunction(() => !window.old && window.game?.ready, null, { timeout: 180000 });
      assert.equal(await kept(page), 0, 'nothing is left'); assert(await page.evaluate(() => game.mode === 'title' && document.getElementById('o-flare').checked && game.sound.volume === 0.6 && localStorage.getItem('of another page') === '1'), 'settings are as at first');
    };
    const page = await open(small); await play(page);
    await page.click('#setup'); await until(page, () => /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/.test(getComputedStyle(document.getElementById('options')).transform)); /* it has come to rest */ const at = await page.evaluate(() => { const b = document.getElementById('o-reset').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }); await page.click('#o-reset'); assert(await page.isVisible('#o-clear') && await page.isHidden('#o-see') && /Nothing has been reset yet/.test(await page.textContent('#sure')), 'there is only the question');
    assert(await page.evaluate(([x, y]) => !document.elementFromPoint(x, y).closest('button'), at), 'a second click does no harm'); await page.click('#o-keep'); assert(await kept(page) === 4 && await page.isVisible('#o-reset'), 'one can think again');
    await page.click('#o-reset'); await page.click('#o-clear'); await fresh(page); assert.deepEqual(page.bad, []); await page.context().browser().close();
    const vr = await open({ ...small, every: 0 }, headset);
    await play(vr); await vr.click('#vr'); await until(vr, () => game.renderer.xr.isPresenting);
    const press = (label) => vr.evaluate((l) => { game.headset.rows().flatMap((r) => r.buttons ?? []).filter((b) => b.label === l).at(-1).run(); }, label);
    await press('Options'); await press('Reset game'); await press('Cancel'); assert(await kept(vr) === 4); await press('Reset game'); await press('Yes, reset everything'); await fresh(vr);
    return vr;
  },
  async 'a phone: two fingers, the back button, silence when one leaves, and graphics that were lost'() {
    const page = await open({ ...devices['iPhone 14'], deviceScaleFactor: 1 }, (p) => p.addInitScript(() => { window.locks = 0; Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { locks++; return Object.assign(new EventTarget(), { released: false, async release() { this.released = true; locks--; } }); } } }); }));
    const js = (f, a) => page.evaluate(f, a), cdp = await page.context().newCDPSession(page), finger = (type, ...at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y, id]) => ({ x, y, id })) }), box = (q) => js((k) => { const b = document.querySelector(k).getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; }, q);
    await page.tap('#walk'); await until(page, () => game.mode === 'walk' && game.dark > 0.9 && game.sound.ctx?.state === 'running'); await js(() => { game.set('open', true); game.renderer.render = () => {}; }); // what is drawn is for others to see
    const [w, h] = await js(() => [innerWidth, innerHeight]), thumb = [84, h - 150, 1], [x, y, bw, bh] = await box('#t-mesh'), two = [x + bw / 2, y + bh / 2, 2];
    await finger('touchStart', [84, h - 98, 1]); await finger('touchMove', thumb); await until(page, () => game.input.move.z < -0.9);
    await finger('touchStart', thumb, two); await finger('touchEnd', two); await page.frames(3); assert(await js(() => document.getElementById('t-mesh').ariaPressed === 'true' && game.input.move.z < -0.9), 'a button works while a thumb is on the stick, and only once');
    const [lx, ly, lw, lh] = await box('#light input'), knob = [lx + 20 + 12, ly + lh / 2, 3]; assert.equal(await js(() => game.s), 0);
    await finger('touchStart', thumb, knob); await page.frames(2); assert.equal(await js(() => game.s), 0, 'beside the knob nothing jumps'); await finger('touchMove', thumb, [knob[0] + (lw - 40) / 2, knob[1], 3]); await until(page, () => Math.abs(game.s - 12) < 0.1); await finger('touchEnd', [knob[0] + (lw - 40) / 2, knob[1], 3]); await finger('touchEnd', thumb); await until(page, () => !game.input.sticks[0]);
    await js(() => { game.input.sticks[1] = { id: 99, x: 0, y: 0, dx: 1, dy: 0 }; }); await finger('touchStart', [84, h - 98, 1]); assert.equal(await js(() => game.input.sticks[1]), null, 'a thumb that was lost lets go'); await finger('touchEnd', [84, h - 98, 1]); assert.equal(await js(() => locks), 1, 'the screen stays on');
    await js(() => game.act('options')); await until(page, () => game.options && history.state?.inside); await js(() => history.back()); await until(page, () => !game.options); assert.equal(await js(() => game.mode), 'walk'); await until(page, () => history.state?.inside === 2); await js(() => history.back()); await until(page, () => history.state?.inside === 1 && !document.getElementById('again').hidden); assert.equal(await js(() => game.mode), 'walk', 'once may be an accident'); await js(() => history.back()); await until(page, () => game.mode === 'title' && game.dark > 0.9 && !history.state?.inside);
    // On the way out a page can be seen for a moment, and the swipe ends: that is no reason to sound.
    await js(() => { window.sounds = []; game.sound.ctx.addEventListener('statechange', () => sounds.push(game.sound.ctx.state)); window.away = (v) => { Object.defineProperty(document, 'hidden', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }; dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' })); setTimeout(() => away(true), 20); });
    await until(page, () => game.sound.ctx.state === 'suspended'); await js(() => { away(false); dispatchEvent(new PointerEvent('pointerup', { pointerType: 'touch' })); away(true); }); await page.waitForTimeout(600); assert.equal(await js(() => sounds.join()), 'suspended'); await js(() => away(false)); await until(page, () => game.sound.ctx.state === 'running' && game.sound.out.gain.value > 0.4);
    const lose = () => js(() => { window.old = true; game.renderer.getContext().getExtension('WEBGL_lose_context').loseContext(); });
    await js(() => { game.goFly(2, 7); game.dark = 1; }); await page.frames(3); await lose(); await until(page, () => !window.old && window.game?.ready && game.mode === 'fly'); assert(await js(() => game.space.place.id === 'moon' && game.s === 7), 'it goes on where it was');
    await js(() => { game.goFly(1, 3); game.dark = 1; }); await page.waitForFunction(() => sessionStorage.getItem('under-the-c-here'));
    await page.reload(); await page.waitForFunction('window.game?.ready'); await page.frames(3); assert.equal(await js(() => game.mode), 'title', 'who loads the page again begins again'); await js(() => { addEventListener('pagehide', () => sessionStorage.setItem('under-the-c-here', JSON.stringify({ at: Date.now(), away: true, place: { mode: 'fly', level: null, step: null, s: 3, at: 1, open: true } }))); }); // put away by the browser, to save room
    await page.reload(); await page.waitForFunction('window.game?.ready'); await until(page, () => game.mode === 'fly' && game.space.place.id === 'earth' && game.s === 3);
    await js(() => { game.pace.level = 8; }); await lose(); await until(page, () => /stopped working/.test(document.getElementById('error').textContent)); page.bad = page.bad.filter((t) => !/context/i.test(t)); // twice in a minute: it says so
    return page;
  },
  async 'before the sky is there, and without it'() {
    const page = await open(small), js = (f) => page.evaluate(f); let hold = true; const held = [];
    await page.route('**/sky/**', (r) => { if (hold) held.push(r); else r.continue(); }); await page.reload(); await page.click('#walk');
    const at = (m) => until(page, (q) => game.mode === q && game.dark > 0.9, m); await at('walk'); assert(await js(() => !game.ready), 'one can walk already'); await js(() => game.home()); await at('title'); // and go home
    await js(() => { game.set('open', true); document.querySelector('#levels li:nth-child(2) button').click(); }); await until(page, () => game.level && game.dark > 0.9); await js(() => game.goWalk()); await js(() => { game.act('home'); }); await at('title');
    await page.click('#fly'); await until(page, () => game.dark === 0); await page.waitForTimeout(300); assert(await js(() => game.mode === 'title' && !document.getElementById('load').hidden), 'space waits, and one sees that'); hold = false; for (const r of held) r.continue(); await at('fly');
    await page.unroute('**/sky/**'); await page.route('**/sky/**', (r) => r.abort()); await page.goto(page.url().replace(/[?#].*/, '') + '?chapter=7'); await page.waitForFunction('window.game?.failed'); await at('title'); assert(/did not load/.test(await page.textContent('#error')));
    await page.click('#tour'); await page.frames(3); assert(await js(() => !game.ride.on), 'no ride without a sky'); await page.click('#walk'); await at('walk'); await js(() => game.cut(Object.assign(() => game.goFly(0), { sky: true }))); await until(page, () => /Space did not load/.test(document.querySelector('#say p').textContent)); await at('walk'); await js(() => game.home()); await at('title');
    page.bad = page.bad.filter((e) => !/net::ERR_FAILED|Failed to fetch|not be decoded|did not load/i.test(e)); return page; // what was held back, and nothing else
  },
  async 'it starts without the net, and a new version is taken at once'() {
    // A small server that can be down, or have another version: of the page, and of its style, whose address changes with it.
    const { createServer } = await import('node:http'), dist = new URL('../dist/', import.meta.url); let [down, version, asked] = [false, '', []];
    const web = createServer(async (q, r) => {
      if (down) return q.socket.destroy();
      const path = q.url.split('?')[0].slice(1) || 'index.html'; asked.push(path); let body;
      try { body = await readFile(new URL(path.endsWith('.css') ? `assets/${(await readdir(new URL('assets/', dist))).find((f) => f.endsWith('.css'))}` : path, dist)); } catch { r.writeHead(404); return r.end(); }
      if (path === 'index.html') body = body.toString().replace(/<!-- Cloudflare.*?End Cloudflare Web Analytics -->/s, '').replace(/(assets\/index-[\w-]{8})(\.css)/, (_, a, b) => (version ? a.slice(0, -version.length) + version + b : a + b)).replace('<title>', `<title>${version}`);
      const type = { html: 'text/html', js: 'text/javascript', css: 'text/css' }[path.split('.').pop()] ?? 'application/octet-stream'; r.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'max-age=600' }); r.end(body);
    }).listen(0); await new Promise((r) => web.once('listening', r));
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args }), page = await browser.newPage(small); page.bad = []; page.on('pageerror', (e) => page.bad.push(e.stack)); page.setDefaultTimeout(60000);
    const ready = async () => { await page.waitForFunction('window.game?.ready'); await page.evaluate(() => { game.renderer.render = () => {}; }); }, kept = () => page.evaluate(async () => (await (await caches.open('under-the-c')).keys()).map((k) => k.url.replace(location.origin, '')));
    const wait = async (f, arg, what) => { for (let i = 0; !(await page.evaluate(f, arg)); i++) { assert(i < 200, what); await page.waitForTimeout(100); } }, title = (t) => wait(async (v) => (await (await caches.match(new URL('./', location).href))?.text())?.includes(`<title>${v}Under`), t, `the page is kept: ${t}`);
    await page.goto(`http://localhost:${web.address().port}/?keep`); await ready(); await title('');
    const first = await kept(); for (const f of ['world.pack', 'sky/earth.jpg', 'fonts/inter-latin', 'assets/three']) assert(first.some((u) => u.includes(f)), `${f} is kept`);
    down = true; await page.reload(); await ready(); assert.equal(await page.isVisible('#walk'), true, 'without the net');
    down = false; asked = []; await page.reload(); await ready(); assert(asked.includes('index.html') && !asked.includes('world.pack') && !asked.some((u) => u.startsWith('assets/')), `only the page is asked for again: ${asked}`);
    for (version of ['NEWER111', 'NEWER222', 'NEWER333']) { await page.reload(); assert.equal(await page.title(), `${version}Under the c`, 'the new one, at once'); await ready(); await title(version); }
    await wait(async () => (await (await caches.open('under-the-c')).keys()).filter((k) => k.url.endsWith('.css')).length === 2, null, 'old files go'); assert((await kept()).some((u) => u.includes('NEWER333')), 'the newest stay'); web.close(); web.closeAllConnections();
    return page;
  },
  async 'kiosk mode, on a screen'() {
    const used = (page) => page.evaluate(() => { game.path.done.push(game.levels[0].id); game.path.town.push(1, 2); game.keep(); game.set('flare', true); game.set('mesh', true); game.sound.set(0.1); localStorage.setItem('under-the-c-basics', '["walk","walk-xr"]'); });
    const fresh = (page) => page.evaluate(() => game.path.done.length + game.path.town.length === 0 && !document.getElementById('o-flare').checked && !document.getElementById('o-mesh').checked && game.sound.volume === 0.3 && !localStorage.getItem('under-the-c-basics') && game.orbs === 0);
    const page = await open(small); assert(await page.isHidden('#anew')); await page.evaluate(() => { window.old = true; });
    const again = async () => { await page.waitForFunction(() => !window.old && window.game?.ready && game.mode === 'title' && game.dark > 0.9, null, { timeout: 180000 }); await page.evaluate(() => { window.old = true; }); }; // the page has loaded again
    await page.evaluate(() => { game.set('flare', false); game.sound.set(0.3); document.getElementById('o-kiosk').click(); }); await used(page);
    await page.evaluate(() => { game.cut(() => game.goFly(1, 3)); }); await until(page, () => game.mode === 'fly' && game.dark > 0.9); assert(!(await fresh(page)));
    await page.keyboard.press('KeyO'); await until(page, () => game.options); await page.waitForTimeout(400); // the mouse is free while the options are up
    await page.click('#anew'); await page.waitForTimeout(200); assert(await page.evaluate(() => game.mode === 'fly') && /Press again/.test(await page.textContent('#anew')), 'once is not enough');
    await page.click('#anew'); await again(); assert(await fresh(page), 'nothing of the last visitor is left');
    await page.click('#walk'); await until(page, () => game.lesson && game.dark > 0.9); // the tutorial again
    await used(page); await page.keyboard.press('Backspace'); await page.keyboard.press('Backspace'); await again(); assert(await fresh(page));
    await page.click('#walk'); await until(page, () => game.mode === 'walk' && game.dark > 0.9); await used(page); page.bad.length = 0; await page.context().setOffline(true); await page.evaluate(() => game.anew()); await until(page, () => game.mode === 'title' && game.dark > 0.9);
    assert(await fresh(page) && await page.evaluate(() => window.old), 'without a net: in place'); await page.context().setOffline(false); page.bad.length = 0;
    await used(page); await page.reload(); await page.waitForFunction('window.game?.ready'); assert(await fresh(page), 'nor after loading again'); assert(await page.isVisible('#anew'));
    return page;
  },
  async 'kiosk mode, in a headset'() {
    const used = (page) => page.evaluate(() => { game.path.done.push(game.levels[0].id); game.path.town.push(1, 2); game.keep(); game.set('flare', true); game.set('mesh', true); game.sound.set(0.1); localStorage.setItem('under-the-c-basics', '["walk","walk-xr"]'); });
    const fresh = (page) => page.evaluate(() => game.path.done.length + game.path.town.length === 0 && !document.getElementById('o-flare').checked && !document.getElementById('o-mesh').checked && game.sound.volume === 0.3 && !localStorage.getItem('under-the-c-basics') && game.orbs === 0);
    const vr = await open({ ...small, every: 0 }, headset);
    await vr.evaluate(() => { game.set('flare', false); game.sound.set(0.3); game.exhibit(true); }); await vr.click('#vr'); await until(vr, () => game.renderer.xr.isPresenting && /sit down/.test(game.headset.text) && game.dark > 0.9); await used(vr);
    await vr.evaluate(() => { game.cut(() => game.goFly(1, 3)); }); await until(vr, () => game.mode === 'fly' && game.dark > 0.9);
    const wear = (on) => vr.evaluate((w) => { device.updateVisibilityState(w ? 'visible' : 'hidden'); }, on); // IWER: as when one takes it off
    await wear(false); await vr.waitForTimeout(900); await wear(true); await vr.waitForTimeout(600); assert(await vr.evaluate(() => game.mode === 'fly'), 'only shifted on the head');
    await wear(false); await vr.waitForFunction(() => game.headset.done, null, { polling: 100 }); await wear(true); await until(vr, () => game.mode === 'walk' && game.dark > 0.9 && /sit down/.test(game.headset.text));
    assert(await fresh(vr) && await vr.evaluate(() => game.renderer.xr.isPresenting), 'ready for the next one, still in VR'); await vr.evaluate(() => game.act('go', true)); await until(vr, () => game.lesson);
    await used(vr); const before = await vr.evaluate(() => { const s = game.headset.session; window.ask = s.requestAnimationFrame; s.requestAnimationFrame = (f) => { window.held = f; return 0; }; return performance.now(); }); // a headset that says nothing: it only asks for no more pictures
    await vr.waitForFunction(() => game.headset.done, null, { polling: 100 }); assert(await vr.evaluate((t) => performance.now() - t, before) > 1900, 'not sooner'); await vr.evaluate(() => { const s = game.headset.session; s.requestAnimationFrame = window.ask; s.requestAnimationFrame(window.held); });
    await until(vr, () => game.mode === 'walk' && !game.lesson && game.dark > 0.9 && /sit down/.test(game.headset.text)); assert(await fresh(vr), 'and then, too');
    return vr;
  },
  async 'the ride, on a screen'() {
    const page = await open(small), ride = (f) => page.evaluate(f); await ride(() => { game.exhibit(true, true); }); await page.reload(); await page.waitForFunction('window.game?.ready');
    await until(page, () => game.ride.on && game.ride.here); // by itself
    await ride(() => { const s = game.sound, k = s.read; window.heard = []; s.read = (...a) => { heard.push(game.ride.n); k.apply(s, a); }; }); const kept = await ride(() => localStorage.getItem('under-the-c')), to = (n, t) => ride(`{ const r = game.ride; if (r.n !== ${n}) r.to(${n}); ${t ? `r.t = ${t};` : ''} }`);
    assert(await ride(() => { const b = document.getElementById('light').getBoundingClientRect(), s = document.getElementById('say').getBoundingClientRect(); return Math.abs(b.left + b.width / 2 - innerWidth / 2) < 12 && b.top > innerHeight / 2 && b.bottom <= innerHeight && s.bottom <= document.getElementById('count').getBoundingClientRect().top; }), 'the speed of light is in the middle, under the words');
    await to(0, 4.9); await until(page, () => game.ride.ball > 0.5 && game.orbs === 0); await ride(() => { game.ride.since = 0; }); await page.mouse.click(300, 120); await page.mouse.click(300, 120); /* twice, as one does */ await until(page, () => game.orbs === 1 && game.s === 17); await until(page, () => document.getElementById('say').classList.contains('up')); assert(await ride(() => getComputedStyle(document.getElementById('count')).visibility === 'visible'), 'the slider is there while there is something to read'); assert(await ride(() => game.ride.on && !game.ride.quit && !/again/.test(document.getElementById('again').textContent)), 'a click is for the gold ball, and does not stop the ride');
    await until(page, () => game.walk.w.length() > 1.5); // then it moves, and the next orb slows light more
    await ride(() => { game.walk.x.z = 19; }); await until(page, () => game.orbs === 2 && game.s === 21); await to(1); await until(page, () => game.ride.n === 1 && game.ride.here && game.mode === 'fly' && game.ride.t > 1.1);
    await ride(() => { game.tune(4, true); }); await to(2, 2.9); await until(page, () => game.space.dark); await to(2, 7); await until(page, () => game.headset.twins.length === 2); await to(3); await until(page, () => !game.space.dark); await to(3, 3.9); await until(page, () => game.space.bodies[0].gone); await to(4); await until(page, () => game.space.inside); await until(page, () => game.ride.n === 5 && game.ride.t > 2.6);
    await to(5, 14.9); await until(page, () => game.ride.n === 6 && game.ride.here && !game.space.inside && !game.space.watch && game.ride.t > 1.1); await to(6, 19.9); await until(page, () => game.space.bodies[0].gone && game.space.bodies[0].id === 'earth'); await to(7); await until(page, () => game.ride.here && game.ride.t > 1.1); await to(7, 8.4); await until(page, () => game.space.fallen.me > 0); await ride(() => { game.space.fallen.me = 0.97; }); await until(page, () => game.ride.n === 8 && game.ride.t > 1.1);
    await until(page, () => game.ride.n === 9 && game.ride.here && game.mode === 'walk' && game.s === 0); await to(9, 5.9); await until(page, () => game.ride.t > 6.1); assert(await page.isVisible('#quick img')); await to(9, 27.8); await until(page, () => !game.ride.on && game.mode === 'title' && game.dark > 0.9); assert(await page.isHidden('#quick'));
    assert(await ride(() => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].every((n) => heard.includes(n)) && heard.length < 32), `a knock for each line: ${await ride(() => heard.join())}`); assert.equal(await ride(() => localStorage.getItem('under-the-c')) ?? kept, kept, 'the settings are as they were'); assert(await ride(() => game.path.town.length + game.path.sky.length === 0 && game.town.orbs.every((o) => o.left)), 'and nothing is collected');
    await until(page, () => game.ride.on && game.ride.here); await ride(() => { game.ride.since = 0; }); /* a click just after it began would not count */ await page.mouse.click(300, 120); await until(page, () => !game.ride.on && game.mode === 'title'); // somebody wants to play
    return page;
  },
  async 'a ride for whoever wants one'() {
    const page = await open(small), ride = (f) => page.evaluate(f);
    await page.click('#tour'); await until(page, () => game.ride.on && game.ride.here && game.mode === 'walk'); assert(await ride(() => !document.body.classList.contains('kiosk') && document.getElementById('anew').hidden), 'without kiosk mode');
    await ride(() => { game.ride.since = 0; }); await page.mouse.click(300, 120); await page.frames(3); assert(await ride(() => game.ride.on && !game.input.wanted && /Press again/.test(document.getElementById('again').textContent)), 'one click is an accident'); await page.mouse.click(300, 120); await until(page, () => !game.ride.on && game.mode === 'title' && game.dark > 0.9); await page.frames(40); assert(await ride(() => !game.ride.on), 'and it does not start again by itself');
    await page.goto(page.url().replace(/[?#].*/, '') + '?ride=earth'); await page.waitForFunction('window.game?.ready'); await until(page, () => game.ride.on && game.ride.n === 6 && game.ride.here && game.mode === 'fly'); // straight to one scene
    await ride(() => { game.ride.to(9); }); await until(page, () => game.ride.here && game.mode === 'walk' && game.ride.n === 9); await ride(() => { game.ride.t = 27.8; }); await until(page, () => !game.ride.on && game.mode === 'title' && game.dark > 0.9); return page;
  },
  async 'a ride from the menu, in VR'() {
    const vr = await open({ ...small, every: 0 }, headset);
    await vr.click('#vr'); await until(vr, () => game.renderer.xr.isPresenting && game.mode === 'walk' && game.dark > 0.9); assert(await vr.evaluate(() => !game.ride.on));
    await vr.evaluate(() => { const h = game.headset; h.toggle(true); h.rows().flatMap((r) => r.buttons ?? []).find((b) => b.label === 'Auto ride').run(); }); await until(vr, () => game.ride.on && game.ride.here && game.mode === 'walk' && game.headset.bare && !game.headset.menu.visible);
    await vr.evaluate(() => { game.ride.to(9); }); await until(vr, () => game.ride.here && game.mode === 'walk' && game.ride.n === 9); await vr.evaluate(() => { game.ride.t = 27.8; }); await until(vr, () => !game.ride.on && game.mode === 'walk' && game.headset.menu.visible && game.dark > 0.9); // then the menu, and not the ride again
    // With a ride for each visitor: who picks a place to play in stays there.
    const pick = (label) => vr.evaluate((l) => { const h = game.headset; h.toggle(true); h.rows().flatMap((r) => r.buttons ?? []).find((b) => b.label === l).run(); }, label), stays = async () => { await vr.evaluate(() => { window.t0 = performance.now(); }); await until(vr, () => performance.now() - t0 > 5000); };
    await vr.evaluate(() => { game.exhibit(true, true); game.ride.free = false; }); await pick('Fly in space'); await until(vr, () => game.mode === 'fly' && game.dark > 0.9); await stays(); assert(await vr.evaluate(() => game.mode === 'fly' && !game.ride.on), 'in space');
    await pick('Walk around town'); await until(vr, () => game.mode === 'walk' && game.dark > 0.9); await stays(); assert(await vr.evaluate(() => !game.ride.on), 'and in the town'); await vr.evaluate(() => { game.exhibit(false); });
    await vr.evaluate(() => { game.goFly(0, 25); game.end(); }); await pick('Walk around town'); await until(vr, () => game.mode === 'walk' && game.dark > 0.9); await pick('Fly in space'); await until(vr, () => game.mode === 'fly' && game.dark > 0.9); assert(await vr.evaluate(() => game.s === 0), 'who has collapsed does not fall in again at once');
    return vr;
  },
  async 'the ride, on a phone'() {
    const page = await open({ ...devices['iPhone 14'], deviceScaleFactor: 1 }), ride = (f) => page.evaluate(f); await ride(() => { game.exhibit(true); }); // it was used for something else before
    await page.goto(page.url().replace(/[?#].*/, '') + '?kiosk=ride'); await page.waitForFunction('window.game?.ready');
    await until(page, () => game.ride.on && game.ride.here); await ride(() => { game.ride.since = 0; }); await page.touchscreen.tap(200, 300); await page.frames(3); assert(await ride(() => game.ride.on && !document.getElementById('again').hidden), 'the first touch brings the sound');
    await page.touchscreen.tap(200, 300); await until(page, () => !game.ride.on && game.mode === 'title' && game.dark > 0.9); assert(await ride(() => document.getElementById('again').hidden), 'the second one ends the ride');
    await ride(() => { game.exhibit(false); game.cut(() => game.goWalk()); }); await until(page, () => game.mode === 'walk' && game.dark > 0.9); await ride(() => { document.getElementById('t-options').click(); document.getElementById('o-tour').click(); }); await page.frames(3); assert(await ride(() => !game.ride.on)); await ride(() => document.getElementById('t-options').click()); await until(page, () => game.ride.on && game.ride.here); // turned on in the options, it starts when they close
    await ride(() => { game.ride.quit = true; }); await until(page, () => !game.ride.on && game.mode === 'title' && game.dark > 0.9); await ride(() => { const b = document.getElementById('o-tour'); document.getElementById('t-options').click(); b.click(); b.click(); }); await until(page, () => game.ride.on && game.ride.here && !game.options); // and also when one only waits
    return page;
  },
  async 'auto ride on a phone with Android, which says that it can do VR'() {
    const page = await open({ ...devices['Pixel 7'], deviceScaleFactor: 1 }, (p) => p.addInitScript(() => Object.defineProperty(navigator, 'xr', { value: { isSessionSupported: async () => true, addEventListener() {} } })));
    await page.tap('#tour'); await until(page, () => game.ride.on && game.ride.here && game.ride.t > 1); await page.evaluate(() => { game.ride.quit = true; }); await until(page, () => !game.ride.on && game.mode === 'title' && game.dark > 0.9); // from the button
    await page.goto(page.url().replace(/[?#].*/, '') + '?ride'); await page.waitForFunction('window.game?.ready'); await until(page, () => game.ride.on && game.ride.here && game.ride.t > 1); // and from a link, without a touch
    return page;
  },
  async 'the ride, on a phone that also knows headsets'() {
    const page = await open({ new: true, ...devices['Pixel 7'], deviceScaleFactor: 1 }, (p) => p.addInitScript(() => { Object.defineProperty(navigator, 'xr', { value: { isSessionSupported: async () => true, addEventListener() {} } }); })), js = (f, a) => page.evaluate(f, a), plain = () => js(() => { game.pace.level = 8; game.pace.tick = () => false; });
    await page.goto(page.url().replace(/[?#].*/, '') + '?ride'); await page.waitForFunction('window.game?.ready'); await plain(); await until(page, () => game.ride.on && game.ride.here); // it does not wait for a headset
    const cdp = await page.context().newCDPSession(page), finger = (type, ...at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y, id]) => ({ x, y, id })) });
    await js(() => { game.ride.since = 0; }); for (let k = 0; k < 2; k++) { await finger('touchStart', [100, 300, 1]); await finger('touchMove', [150, 300, 1]); await finger('touchMove', [220, 302, 1]); await until(page, () => game.walk.yaw > 0.1); await finger('touchEnd'); }
    assert(await js(() => game.ride.on && !game.ride.quit && !/again/.test(document.getElementById('again').textContent)), 'who drags looks around, and does not stop it');
    await finger('touchStart', [100, 300, 1]); await finger('touchStart', [100, 300, 1], [200, 400, 2]); await finger('touchEnd'); await page.frames(2); assert(await js(() => game.ride.on && !game.ride.quit), 'nor does who pinches');
    await js(() => { game.ride.to(9); }); await until(page, () => game.ride.here && game.mode === 'walk' && game.ride.n === 9); await js(() => { game.ride.t = 13.9; }); await until(page, () => game.ride.offer); await page.touchscreen.tap(200, 200); await until(page, () => !game.ride.on && game.mode === 'walk' && game.dark > 0.9 && game.lesson); return page; // and who touches it at the end plays at once
  },
  async 'the ride, in a headset'() {
    const vr = await open({ new: true, ...small }, async (p) => { await p.addInitScript({ path: IWER }); await p.addInitScript(() => { const d = window.device = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true }); d.position.set(0.3, 1.18, 0.2); d.quaternion.set(0, Math.sin(0.5), 0, Math.cos(0.5)); }); });
    await vr.evaluate(() => { game.exhibit(true, true); game.ride.pause = 0; const { headset: h } = game, say = h.say; window.said = []; h.say = function (t, ...a) { if (t) said.push([Math.round(performance.now()), t]); return say.call(this, t, ...a); }; }); await vr.click('#vr');
    await until(vr, () => game.renderer.xr.isPresenting); await until(vr, () => game.ride.on); assert(await vr.evaluate(() => said.some(([, t]) => /starts in a moment/.test(t))), 'the welcome'); // it may be gone again before a slow machine looks
    if (process.env.SHOW) console.log(await vr.evaluate(() => JSON.stringify([said, performance.now()]))); await until(vr, () => game.ride.here && game.ride.t > 1.2); // 120 pictures in all, at 2 a second where three browsers share a processor
    assert(await vr.evaluate(() => said.some(([, t]) => /Hello/.test(t)) && Math.abs(game.headset.look.y) < 0.05 && Math.hypot(game.headset.head.x, game.headset.head.z) < 0.05 && Math.abs(game.camera.getWorldPosition(game.walk.x.clone()).x) < 0.2), 'ahead is where the visitor looks, and the words are there'); assert(await vr.evaluate(() => game.headset.bar.visible), 'and the speed of light');
    const wear = (on) => vr.evaluate((w) => { device.updateVisibilityState(w ? 'visible' : 'hidden'); }, on);
    await vr.evaluate(() => { device.primaryInputMode = 'hand'; }); await until(vr, () => Object.values(game.headset.own).every((h) => h.visible) && !Object.values(game.headset.hands).some((h) => h.visible)); await vr.evaluate(() => { device.primaryInputMode = 'controller'; }); await until(vr, () => !Object.values(game.headset.own).some((h) => h.visible)); // without controllers: one's own hands
    await vr.evaluate(() => { game.ride.to(0); }); await until(vr, () => game.ride.here && game.ride.n === 0 && game.ride.t > 0.1 && game.orbs === 0); await vr.evaluate(() => { for (const k of ['left', 'right']) device.controllers[k].position.set(0.3, 0.6, 0.3); /* in the lap */ game.ride.t = 4.9; }); await until(vr, () => game.ride.ball > 0.9); assert(await vr.evaluate(() => { const o = game.town.orbs[0].x, h = game.headset.head, x = o.clone(); game.headset.tools.parent.worldToLocal(x); const to = x.clone().sub(h).applyQuaternion(game.headset.look.clone().set(device.quaternion.x, device.quaternion.y, device.quaternion.z, device.quaternion.w)).add(device.position); /* in the room, where the visitor looks another way */ device.controllers.right.position.set(to.x, to.y, to.z); return Math.hypot(x.x - h.x, x.y - h.y, x.z - h.z) < 0.6 && !game.orbs; }), 'the first ball is within reach'); await until(vr, () => game.orbs === 1 && game.ride.touched); // and a hand sets it off
    await vr.evaluate(() => { game.ride.t = 5.9; device.controllers.left.updateAxes('thumbstick', 1, 0); }); await until(vr, () => game.walk.w.length() > 1.5); assert(await vr.evaluate(() => Math.abs(game.walk.w.x) < 0.3), 'the sticks do nothing'); await vr.evaluate(() => device.controllers.left.updateAxes('thumbstick', 0, 0));
    await vr.evaluate(() => device.controllers.left.updateButtonValue('y-button', 1)); await until(vr, () => game.headset.menu.visible && !game.headset.bare); await vr.evaluate(() => device.controllers.left.updateButtonValue('y-button', 0)); { const t = await vr.evaluate(() => game.ride.t); await vr.frames(6); assert.equal(await vr.evaluate(() => game.ride.t), t, 'Y brings the menu, and the ride waits'); } assert(await vr.evaluate(() => JSON.stringify(game.headset.rows().map((r) => r.buttons?.map((b) => b.label))).includes('Stop the ride'))); await vr.evaluate(() => game.act('menu')); await until(vr, () => !game.headset.menu.visible && game.headset.bare);
    await wear(false); await vr.waitForFunction(() => game.headset.done, null, { polling: 100 }); await wear(true); await until(vr, () => !game.ride.on && game.mode === 'walk'); await until(vr, () => game.ride.on && game.ride.n === 0 && game.ride.here); // for the next one
    await vr.evaluate(() => { game.ride.to(9); }); await until(vr, () => game.ride.here && game.mode === 'walk' && game.ride.n === 9 && !game.headset.dash.mid.visible); await vr.evaluate(() => { game.ride.t = 5.9; }); await until(vr, () => game.headset.credits.visible); await vr.evaluate(() => { game.ride.t = 27.8; }); await until(vr, () => !game.ride.on && game.mode === 'walk'); await until(vr, () => game.ride.on && game.ride.here); // again, for who does nothing
    await vr.evaluate(() => { game.ride.to(9); }); await until(vr, () => game.ride.here && game.mode === 'walk' && game.ride.n === 9); await vr.evaluate(() => { game.ride.t = 13.9; }); await until(vr, () => game.ride.offer); await vr.evaluate(() => device.controllers.left.updateButtonValue('trigger', 1)); await vr.frames(3); await vr.evaluate(() => device.controllers.left.updateButtonValue('trigger', 0));
    await until(vr, () => !game.ride.on && game.mode === 'walk' && game.dark > 0.9 && game.lesson); assert(await vr.evaluate(() => game.ride.free && !game.headset.bare && game.renderer.xr.isPresenting), 'and who pulls a trigger plays, from the tutorial on');
    return vr;
  },
  // SEED=1,2,3 tries others; STEPS is how much of it.
  async 'anything, in any order'() {
    const page = await open({ ...small, every: 40 });
    for (const seed of (process.env.SEED ?? '1,2,3').split(',')) { const bad = await page.evaluate(chaos, { seed: +seed, steps: +(process.env.STEPS ?? 150) }); if (bad) assert.fail(JSON.stringify(bad, null, 1)); assert.deepEqual(page.bad, [], `seed ${seed}`); }
    return page;
  },
  async 'anything, in any order, in a headset'() {
    const vr = await open({ ...small, every: 0 }, headset);
    for (const seed of (process.env.SEED ?? '1,2,3').split(',')) { await enter(vr); await until(vr, () => game.renderer.xr.isPresenting && game.dark > 0.9); const bad = await vr.evaluate(chaos, { seed: +seed, steps: +(process.env.STEPS ?? 150), vr: true }); if (bad) assert.fail(JSON.stringify(bad, null, 1)); assert.deepEqual(vr.bad, [], `seed ${seed}`); }
    return vr;
  },
  async 'a browser that gives little: no WebGL 2, nothing kept, a mistake in one picture'() {
    const old = await open(small, (p) => p.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : get.call(this, k, ...a); }; }));
    assert.match(await old.textContent('#error'), /needs WebGL 2/); assert(await old.isHidden('#load')); await old.context().browser().close();
    const page = await open(small, (p) => p.addInitScript(() => { for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { get() { throw new DOMException('not allowed', 'SecurityError'); } }); }));
    await page.evaluate(() => { game.set('open', true); game.keep(); game.exhibit(true); game.exhibit(false); }); await page.click('#walk'); await until(page, () => game.mode === 'walk' && game.dark > 0.9); assert.deepEqual(page.bad, []);
    await page.evaluate(() => { const { step } = game.walk; let n = 0; game.walk.step = function (...a) { if (n++ < 3) throw new Error('a mistake'); return step.apply(this, a); }; }); await page.frames(12); // it goes on after it
    assert(page.bad.length === 1 && /a mistake/.test(page.bad[0]), `said once: ${page.bad}`); page.bad.length = 0;
    await page.evaluate(() => { game.walk.step = () => { throw new Error('always'); }; }); await until(page, () => game.mode === 'title' && game.dark > 0.9); assert(await page.isVisible('#walk'), 'home, where it works'); assert.match(await page.textContent('#error'), /went wrong there: always/); page.bad.length = 0;
    return page;
  },
  async 'out of VR at the end, and in the tutorial'() {
    const vr = await open({ ...small, every: 0 }, headset), leave = async () => { await vr.evaluate(() => game.headset.session.end()); await until(vr, () => !game.headset.session && game.dark > 0.9); };
    await enter(vr); await until(vr, () => game.renderer.xr.isPresenting && game.mode === 'walk' && /sit down/.test(game.headset.text)); await leave();
    assert(await vr.evaluate(() => game.options && !document.getElementById('say').classList.contains('up')), 'nobody has to sit down here'); await vr.click('#o-home'); await until(vr, () => game.mode === 'title' && game.dark > 0.9);
    await enter(vr); await until(vr, () => game.renderer.xr.isPresenting && game.mode === 'walk' && game.dark > 0.9); await vr.evaluate(() => { game.cut(() => { game.goFly(4, 20); game.end(); }); }); await until(vr, () => game.mode === 'end' && game.dark > 0.9); await leave();
    assert(await vr.isVisible('#end') && await vr.isVisible('#e-home'), 'the end has a way home'); await vr.click('#e-home'); await until(vr, () => game.mode === 'title' && game.dark > 0.9);
    return vr;
  },
  async 'comfort in a headset, and bare hands'() {
    const old = await open(small, (p) => p.addInitScript(() => localStorage.setItem('under-the-c', JSON.stringify({ head: false, steps: true, tunnel: false })))); assert(await old.evaluate(() => document.getElementById('o-neck').checked && !document.getElementById('o-snap').checked && !document.getElementById('o-tunnel').checked), 'what was kept before these two were changed'); await old.context().browser().close();
    const page = await open({ ...small, every: 0 }, async (p) => { await p.addInitScript({ path: IWER }); await p.addInitScript(() => { const d = window.device = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true }); d.stereoEnabled = false; d.position.set(0.4, 1.18, 0.3); d.quaternion.set(0, Math.sin(0.5), 0, Math.cos(0.5)); }); });
    await page.click('#vr'); await until(page, () => game.renderer.xr.isPresenting && game.mode === 'walk' && game.dark > 0.9 && /sit down/.test(game.headset.text));
    await page.evaluate(() => { game.act('go', true); }); await until(page, () => game.headset.menu.visible && game.dark > 0.9);
    assert(await page.evaluate(() => Math.abs(game.headset.look.y) < 0.02 && Math.hypot(game.headset.head.x, game.headset.head.z) < 0.02), 'ahead is where one looked as one said that one is ready');
    await page.evaluate(() => { game.headset.toggle(false); game.headset.say(''); }); const left = (x, y, grip = 0) => page.evaluate(([x, y, g]) => { device.controllers.left.updateAxes('thumbstick', x, y); device.controllers.left.updateButtonValue('squeeze', g); }, [x, y, grip]), right = (x) => page.evaluate((x) => device.controllers.right.updateAxes('thumbstick', x, 0), x);
    // The edges go dark while one runs or turns, and only then.
    const k = () => page.evaluate(() => game.headset.tunnel.k); assert(await k() < 0.02, 'all of the view while one stands'); await left(0, -1, 1); await until(page, () => game.headset.tunnel.k > 0.45 && game.headset.tunnel.visible); await left(0, 0); await until(page, () => !game.headset.tunnel.visible); await right(1); await until(page, () => game.headset.tunnel.k > 0.5); await page.evaluate(() => game.set('tunnel', false)); await until(page, () => !game.headset.tunnel.visible); await right(0); await page.evaluate(() => game.set('tunnel', true));
    // Ahead is set anew by the headset: one stays where one is, and looks the same way.
    const at = () => page.evaluate(() => { const { look: q, tools, head } = game.headset, f = head.clone().set(0, 0, -1).applyQuaternion(q); /* the camera itself is only set where a picture is drawn */ return [Math.atan2(-f.x, -f.z) + tools.parent.rotation.y, game.rel.uHead.value.x, game.rel.uHead.value.z]; });
    await page.evaluate(() => { device.position.set(0.25, 1.18, -0.2); device.quaternion.set(0, Math.sin(-0.35), 0, Math.cos(-0.35)); }); await page.frames(4); const was = await at(); await page.evaluate(() => device.recenter()); await page.frames(4);
    (await at()).forEach((v, i) => assert(Math.abs(((v - was[i] + 9.42478) % 6.28319) - 3.14159) < 0.03, `recentered: ${v}, was ${was[i]}`)); assert(await page.evaluate(() => Math.abs(game.headset.look.y) < 0.02 && Math.abs(game.headset.seat.x) < 0.02), 'and the seat is there, too');
    // While the menu of the headset is in front, time stands still.
    await page.evaluate(() => device.updateVisibilityState('visible-blurred')); await until(page, () => game.headset.paused); const time = await page.evaluate(() => game.town.time); await page.waitForTimeout(300); assert.equal(await page.evaluate(() => game.town.time), time); await page.evaluate(() => device.updateVisibilityState('visible')); await until(page, (t) => game.town.time > t, time);
    const raise = (up, who = 'controllers') => page.evaluate(([u, w]) => { const { head } = game.headset; for (const [k, s] of [['left', -1], ['right', 1]]) device[w][k].position.set(head.x + 0.14 * s, head.y - (u ? 0.12 : 0.45), head.z - 0.36); }, [up, who]);
    // Without controllers: a pinch is a stick in the air, or a finger on a button.
    const pinch = (side, v) => page.evaluate(([s, v]) => device.hands[s].updatePinchValue(v), [side, v]), move = (side, x, y, z) => page.evaluate(([s, x, y, z]) => { const p = device.hands[s].position; p.set(p.x + x, p.y + y, p.z + z); }, [side, x, y, z]);
    await page.evaluate(() => { device.primaryInputMode = 'hand'; game.set('open', true); }); await raise(false, 'hands'); await until(page, () => Object.values(game.headset.own).every((m) => m.visible) && !game.headset.hands.left.visible);
    const z = await page.evaluate(() => game.walk.x.z); await pinch('left', 1); await page.frames(3); assert(await page.evaluate((z) => Math.abs(game.walk.x.z - z) < 0.01, z), 'a pinch alone does nothing'); await move('left', 0, 0, -0.1); await until(page, () => game.headset.move.z < -0.7 && game.walk.w.length() > 1); await pinch('left', 0); await until(page, () => game.walk.w.length() < 0.05);
    await pinch('right', 1); await page.frames(3); await move('right', 0.1, 0, 0); await until(page, () => game.headset.turn.x > 0.7); await move('right', -0.1, 0, 0); await pinch('right', 0); await page.frames(3);
    await page.evaluate(() => game.goFly(1, 2)); await until(page, () => game.mode === 'fly' && game.dark > 0.9); await page.evaluate(() => game.headset.say('')); await pinch('right', 1); await page.frames(2); await pinch('right', 0); await until(page, () => game.space.probe.on);
    await page.evaluate(() => { const { dash: { mid: m }, aims } = game.headset, z = m.zones.find((v) => v.drag), V = m.position.constructor, h = device.hands.right, to = new V(((z.x + 0.7 * z.w) / m.canvas.width - 0.5) * m.wide, (0.5 - (z.y + z.h / 2) / m.canvas.height) * m.high, 0).applyQuaternion(m.quaternion).add(m.position), from = new V(0.15, 1, -0.3), q = m.quaternion.clone().setFromUnitVectors(new V(0, 0, -1), to.sub(from).normalize()); h.position.set(from.x, from.y, from.z); h.quaternion.set(q.x, q.y, q.z, q.w); });
    await until(page, () => game.headset.on?.zone?.drag); await pinch('right', 1); await until(page, () => game.s > 10); await pinch('right', 0);
    return page;
  },
  async 'the stick and the lever of the ship, in a headset'() {
    const page = await open({ ...small, every: 0 }, async (p) => { await p.addInitScript({ path: IWER }); await p.addInitScript(() => { const d = window.device = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true }); d.stereoEnabled = false; d.position.set(0, 1.2, 0); }); });
    await page.click('#vr'); await until(page, () => game.renderer.xr.isPresenting && game.mode === 'walk' && game.dark > 0.9); await page.evaluate(() => { game.headset.say(''); game.goFly(4, 0); }); await until(page, () => game.mode === 'fly' && game.dark > 0.9 && game.headset.aboard);
    const put = (k, [x, y, z], forward, side, grip) => page.evaluate(([k, x, y, z, a, b, g]) => { const c = device.controllers[k], s = game.headset.seat, { head, look } = game.headset, q = look.clone().setFromAxisAngle(head.clone().set(1, 0, 0), -a).multiply(look.clone().setFromAxisAngle(head.clone().set(0, 0, 1), -b)); c.position.set(s.x + x, s.y + y, s.z + z); c.quaternion.set(q.x, q.y, q.z, q.w); c.updateButtonValue('squeeze', g); }, [k, x, y, z, forward, side, grip]);
    const L = [-0.30, -0.47, -0.16], R = [0.30, -0.47, -0.14], held = (on) => until(page, (on) => ['left', 'right'].every((k) => game.headset.helm.held[k] === on && game.headset.own[k].visible === on && game.headset.hands[k].visible === !on), on);
    await put('left', L, 0, 0, 0); await put('right', R, 0, 0, 0); await until(page, () => game.headset.helm.near.left && game.headset.helm.near.right && game.headset.hands.left.ring.visible && game.headset.own.left.model);
    await put('right', R, 0, 0, 0.3); await page.frames(3); assert(await page.evaluate(() => !game.space.probe.now && !game.headset.helm.held.right), 'a slow squeeze throws nothing'); await put('left', L, 0, 0, 1); await put('right', R, 0, 0, 1); await held(true); await page.frames(4); assert(await page.evaluate(() => !game.space.probe.now && !game.headset.boost && game.fly.spin.length() < 0.02 && game.headset.move.z === 0), 'nothing happens as one takes them');
    await put('right', R, 0, 0.3, 1); await until(page, () => game.fly.spin.y < -0.2); assert(await page.evaluate(() => Math.abs(game.fly.spin.x) < 0.02), 'to the right'); await put('right', R, 0.3, 0, 1); await until(page, () => game.fly.spin.x < -0.2); // and down
    await put('right', R, 0, 0, 1); await put('left', L, 0.25, 0, 1); await until(page, () => game.fly.push.z < -0.4 && !game.headset.boost); await put('left', L, 0.5, 0, 1); await until(page, () => game.headset.boost); await put('left', L, -0.3, 0, 1); await until(page, () => game.fly.push.z > 0.2);
    await put('left', L, 0, 0, 0); await put('right', R, 0, 0, 0); await held(false); await until(page, () => Math.abs(game.fly.push.z) < 0.05);
    await put('left', L, 0, 0, 1); await until(page, () => game.headset.helm.held.left); await put('left', L, 0.5, 0, 1); await page.evaluate(() => device.controllers.left.updateAxes('thumbstick', 0, -1)); await until(page, () => game.headset.move.z < -0.9); assert(await page.evaluate(() => game.headset.move.z >= -1), 'both together are no stronger'); await page.evaluate(() => { device.controllers.left.updateAxes('thumbstick', 0, 0); device.primaryInputMode = 'hand'; }); await until(page, () => !game.headset.helm.held.left && game.headset.helm.at.left === 0); await page.evaluate(() => { device.primaryInputMode = 'controller'; }); // who puts the controllers down lets go
    await put('left', L, 0, 0, 0); await put('right', [0.2, -0.2, -0.4], 0, 0, 0); await page.frames(3); await put('right', [0.2, -0.2, -0.4], 0, 0, 1); await until(page, () => !!game.space.probe.now); // anywhere else it throws a clock
    return page;
  },
  async 'a headset'() {
    const page = await open({ viewport: { width: 640, height: 360 } }, async (p) => {
      await p.addInitScript({ path: IWER });
      await p.addInitScript(() => { const d = window.device = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true }); d.stereoEnabled = true; d.position.set(0, 1.18, 0); });
    });
    assert(await page.isVisible('#vr'), 'the button is there');
    await page.click('#vr');
    await until(page, () => game.renderer.xr.isPresenting && game.mode === 'walk' && game.dark > 0.9);
    assert.match(await page.textContent('#say p'), /sit down/);
    await page.evaluate(() => { device.controllers.right.updateButtonValue('trigger', 1); }); await page.frames(3); await page.evaluate(() => { device.controllers.right.updateButtonValue('trigger', 0); });
    const hitY = async () => { await page.evaluate(() => device.controllers.left.updateButtonValue('y-button', 1)); await page.frames(3); await page.evaluate(() => device.controllers.left.updateButtonValue('y-button', 0)); await page.frames(2); };
    await until(page, () => game.headset.menu.visible && game.dark > 0.9); await hitY();
    assert(await page.evaluate(() => !game.headset.menu.visible), 'Y closes the menu');
    await until(page, () => /Hit Y/.test(document.querySelector('#say p').textContent) && game.dark > 0.9);
    const was = await page.evaluate(() => [game.walk.x.z, game.rig.rotation.y]);
    { // who walks and looks to the side goes straight on
      const go = (a) => page.evaluate((q) => { device.quaternion.set(0, Math.sin(q / 2), 0, Math.cos(q / 2)); device.controllers.left.updateAxes('thumbstick', 0, -1); }, a), way = () => page.evaluate(() => { const { w, yaw } = game.walk, r = game.rig.rotation.y, v = Math.hypot(w.x, w.z); return [v, (-w.x * Math.sin(r) - w.z * Math.cos(r)) / v, Math.cos(yaw - r)]; });
      for (const a of [1.2, -1.2]) { await go(a); await until(page, () => Math.hypot(game.walk.w.x, game.walk.w.z) > 2 && Math.abs(Math.cos(game.walk.yaw - game.rig.rotation.y)) < 0.45); await page.frames(4); const [v, on, look] = await way(); assert(v > 1 && on > 0.97 && look < 0.45, `forward is ahead of the seat: ${[v, on, look]}`); }
      await page.evaluate(() => { device.quaternion.set(0, 0, 0, 1); }); await page.frames(3);
    }
    await page.evaluate(() => { device.controllers.left.updateAxes('thumbstick', 0, -1); }); await page.frames(18);
    await page.evaluate(() => { device.controllers.left.updateAxes('thumbstick', 0, 0); device.controllers.right.updateAxes('thumbstick', 1, 0); }); await page.frames(4);
    const now = await page.evaluate(() => [game.walk.x.z, game.rig.rotation.y, game.rel.uHead.value.y]);
    assert(now[0] < was[0] - 0.3, 'the left stick walks'); assert(now[1] < -0.02, 'the right stick turns');
    const eye = () => page.evaluate(() => game.rel.uHead.value.y - game.walk.x.y); assert(Math.abs(await eye() - 1.65) < 0.05, `eyes at ${await eye()} m, sitting`);
    await page.evaluate(() => { device.controllers.right.updateAxes('thumbstick', 0, 0); device.position.set(0, 1.66, 0); }); await until(page, () => Math.abs(game.headset.seat.y - 1.66) < 0.02 && game.dark > 0.9); assert(Math.abs(await eye() - 1.65) < 0.05, 'and standing');
    await page.evaluate(() => { game.set('snap', true); device.controllers.right.updateAxes('thumbstick', 0, 0); }); await page.frames(3); const from = await page.evaluate(() => game.rig.rotation.y);
    await page.evaluate(() => { device.controllers.right.updateAxes('thumbstick', 1, 0); }); await page.frames(6); assert(Math.abs(await page.evaluate(() => game.rig.rotation.y) - from + Math.PI / 6) < 1e-6, 'or in steps of 30°');
    await page.evaluate(() => { game.set('snap', false); device.controllers.right.updateAxes('thumbstick', 0, 0); }); await page.frames(2); await hitY();
    const press = async (id) => { // with the laser
      await until(page, (q) => game.headset.menu.visible && game.headset.menu.zones.some((z) => z.id === q), id);
      await page.evaluate((q) => { const { menu: m } = game.headset, z = m.zones.find((v) => v.id === q), c = device.controllers.right, V = m.position.constructor, from = new V(0.2, 1.2, -0.3), to = new V(((z.x + z.w / 2) / m.canvas.width - 0.5) * m.wide, (0.5 - (z.y + z.h / 2) / m.canvas.height) * m.high, 0).applyQuaternion(m.quaternion).add(m.position); const t = m.quaternion.clone().setFromUnitVectors(new V(0, 0, -1), to.sub(from).normalize()); c.position.set(from.x, from.y, from.z); c.quaternion.set(t.x, t.y, t.z, t.w); }, id);
      await until(page, (q) => game.headset.on?.zone?.id === q, id); await page.evaluate(() => device.controllers.right.updateButtonValue('trigger', 1)); await page.frames(3); await page.evaluate(() => device.controllers.right.updateButtonValue('trigger', 0)); await page.frames(2);
    };
    assert(await page.evaluate(() => game.headset.menu.zones.some((z) => z.drag)), 'the slider of light');
    const time = await page.evaluate(() => game.town.time); await page.frames(4); assert.equal(await page.evaluate(() => game.town.time), time, 'the menu stops the time');
    await press('bOptions'); await press('bDoppler shift of colors'); assert(await page.evaluate(() => !document.getElementById('o-color').checked), 'an option is switched'); await press('bHome'); await press('bWalk around town'); await until(page, () => !game.headset.menu.visible && game.mode === 'walk' && game.dark > 0.9);
    const hands = async (up) => { await page.evaluate((u) => { const { head } = game.headset; for (const [k, s] of [['left', -1], ['right', 1]]) device.controllers[k].position.set(head.x + 0.14 * s, head.y - (u ? 0.12 : 0.45), head.z - 0.36); }, up); await until(page, (u) => game.headset.wrist.visible === u && game.headset.tab.visible === u, up); };
    await hands(false); await hands(true); // the panels are there only at raised hands
    await until(page, () => ['left', 'right'].every((k) => game.headset.tips[k].visible && game.headset.tips[k].on > 0.9)); // and then a line goes from each button to its name
    assert(await page.evaluate(() => ['left', 'right'].every((k) => { // from the button, level at the end, outside of the hand, and no line crosses another
      const t = game.headset.tips[k], h = game.headset.hands[k], n = t.order.split(',').length, P = t.lines.attributes.position, Q = t.lines.attributes.aTo, x = (a, i) => h.position.clone().fromBufferAttribute(a, 4 * i).sub(h.position).applyQuaternion(h.quaternion.clone().invert()), up = (a, i) => a.getY(4 * i);
      return n === (k === 'left' ? 5 : 4) && t.order.split(',').every((s, i) => x(P, 3 * i).distanceTo(h.spots[s].mid) < 1e-3 && (x(Q, 3 * i + 1).x < 0) === (k === 'left')) && Array.from({ length: n - 1 }, (_, i) => up(Q, 3 * i + 1) > up(Q, 3 * i + 4)).every(Boolean);
    })), 'the names at the buttons');
    await page.evaluate(() => { game.act('stay'); game.set('open', true); game.tune(0); device.controllers.right.updateButtonValue('trigger', 1); }); await page.frames(12); const slow = await page.evaluate(() => game.s); assert(slow > 0.3, 'right trigger: slower light'); await hands(false); await until(page, () => game.headset.bar.visible && game.headset.bar.material.opacity > 0.9); await hands(true); /* the slider, and where one is on it */ assert(await page.evaluate(() => game.headset.tab.visible && game.headset.wrist.visible && game.headset.tab.zones.some((z) => z.drag)), 'both panels at the hands');
    const most = await page.evaluate(() => { device.controllers.right.updateButtonValue('trigger', 0); device.controllers.left.updateButtonValue('trigger', 1); return game.s; }); await page.frames(6); assert(await page.evaluate(() => game.s) < most, 'left: faster'); await page.evaluate(() => { game.set('mesh', false); device.controllers.right.updateButtonValue('a-button', 1); device.controllers.right.updateButtonValue('b-button', 1); }); await page.frames(3); assert(await page.evaluate(() => game.headset.boost && document.getElementById('o-mesh').checked), 'A runs while it is held, B is the mesh'); await page.evaluate(() => { device.controllers.right.updateButtonValue('a-button', 0); device.controllers.right.updateButtonValue('b-button', 0); game.set('mesh', false); }); await page.frames(3); assert(await page.evaluate(() => !game.headset.boost)); await page.evaluate(() => { device.controllers.left.updateButtonValue('trigger', 0); game.set('open', false); });
    const click = async () => { await page.evaluate(() => device.controllers.left.updateButtonValue('thumbstick', 1)); await page.frames(3); await page.evaluate(() => device.controllers.left.updateButtonValue('thumbstick', 0)); await page.frames(3); };
    await click(); assert(await page.evaluate(() => game.headset.tab.visible && game.headset.tab.zones.length === 1 && !game.headset.wrist.visible && !game.headset.hands.left.visible), 'the clear view'); await click(); assert(await page.evaluate(() => game.headset.wrist.visible), 'and back'); await hands(false);
    await page.evaluate(() => { game.goBarn(); game.act('to1'); }); await until(page, () => game.frame === 1 && game.dark > 0.9); await page.frames(4);
    assert(await page.evaluate(() => game.headset.tools.visible && Math.abs(game.rel.uHead.value.z - 111) < 1.5), 'beside the barn');
    await page.evaluate(() => { window.every = 1; game.goFly(1); }); await until(page, () => game.headset.view.y > 0.5 && game.space.target.width > 200 && !!game.space.shown); /* a wide picture of space */ await page.evaluate(() => { window.every = 12; }); assert(await page.evaluate(() => game.headset.dash.right.visible && !game.headset.wrist.visible && !game.headset.tab.visible), 'readings on the dashboard');
    assert(await page.evaluate(() => game.space.mapped), 'most rays are not followed');
    const light = await page.evaluate(() => { // of the pod, worked out as the headset came on
      const { pod, board } = game.fly, t = pod.light.to, d = new Uint16Array(4 * t.width * t.height); game.renderer.readRenderTargetPixels(t, 0, 0, t.width, t.height, d);
      const n = pod.geometry.attributes.position.count, green = []; for (let i = 0; i < n; i++) green.push(d[4 * i + 1]); // half floats: in order, as bits
      return { seen: pod.visible && !!board.material.uniforms.uLight.value, bad: green.filter((x) => x >= 0x7c00).length, lit: green.filter((x) => x > 0x0800).length / n };
    });
    assert(light.seen && light.bad === 0 && light.lit > 0.3, `the pod is lit, if dimly: ${JSON.stringify(light)}`);
    await page.evaluate(() => { game.set('open', true); device.controllers.right.updateAxes('thumbstick', 0, 1); }); await page.frames(6); assert(await page.evaluate(() => game.s === 0 && game.headset.turn.y > 0.5), 'in space the stick steers'); await page.evaluate(() => device.controllers.right.updateAxes('thumbstick', 0, 0));
    await page.evaluate(() => game.headset.session.end()); await until(page, () => !game.headset.session); await page.frames(3);
    return page;
  },
};

const want = process.argv.slice(2), list = Object.entries(tests).filter(([n]) => !want.length || want.some((w) => (w in tests ? n === w : n.includes(w)))).filter((_, i) => !process.env.PART || i % +process.env.PART.split('/')[1] === process.env.PART.split('/')[0] - 1);
let failed = 0;
/** What was going on when a test failed. */
const scene = () => { const g = window.game; return g && { mode: g.mode, chapter: g.level?.id, step: g.step, tutorial: g.lesson?.n, ride: g.ride?.on && g.ride.n, dark: g.dark, frames: g.frames, options: g.options, light: g.s, orbs: g.orbs, said: document.querySelector('#say p').textContent, vr: !!g.headset?.session, seconds: Math.round(performance.now() / 1000) }; };
const run = ([name, f]) => opened.run([], async () => {
  const t = Date.now(), took = () => `${((Date.now() - t) / 1000).toFixed(0)} s`, mine = opened.getStore();
  let late; // a page that no longer answers would never let go of a call into it
  try { const page = await Promise.race([f(), new Promise((_, no) => { late = setTimeout(no, 420000, new Error('not done after 7 minutes')); })]); assert.deepEqual(page.bad, []); console.log(`ok    ${name} (${took()})`); } catch (e) {
    failed++; console.log(`FAIL  ${name} (${took()})\n${e.stack}`);
    for (const { page } of mine) if (page && !page.isClosed()) console.log('     ', JSON.stringify(await Promise.race([page.evaluate(scene), new Promise((r) => setTimeout(r, 15000, 'no answer'))]).catch((x) => x.message)), page.bad.slice(0, 5).join('\n      '));
  }
  clearTimeout(late); await Promise.all(mine.map((b) => b.close().catch(() => {})));
});
// As many at a time as there are processors for.
const queue = [...list], lanes = +process.env.LANES || Math.max(1, Math.min(4, Math.floor((await import('node:os')).availableParallelism() / 2)));
await Promise.all(Array.from({ length: lanes }, async () => { while (queue.length) await run(queue.shift()); }));
await server.close();
process.exit(failed ? 1 : 0);
