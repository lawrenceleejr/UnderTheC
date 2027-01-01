// Pictures of the levels: node test/look.mjs desktop|phone|wide out.png level.step[@seconds] … ; "home" is the title. Needs `npm run build`.
import { chromium } from 'playwright';
import { preview } from 'vite';
const [size, ...names] = process.argv.slice(2);
const view = { desktop: { viewport: { width: 1000, height: 600 } }, phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, wide: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } }[size];
const server = await preview({ preview: { port: 4300 + Math.floor(Math.random() * 500) }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ deviceScaleFactor: +(process.env.DSF ?? 1), ...view });
page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 700)); }); page.on('pageerror', (e) => console.log(e.stack));
await page.addInitScript(() => localStorage.setItem('under-the-c-basics', '["walk","fly","walk-xr","fly-xr"]')); await page.goto(server.resolvedUrls.local[0]);
await page.waitForFunction('window.game?.ready || document.getElementById("error").textContent', null, { timeout: 60000 });
await page.evaluate((l) => { game.pace.level = l; game.pace.tick = () => false; }, +(process.env.LEVEL ?? 5));
const wait = (f, a) => page.waitForFunction(f, a, { timeout: 60000, polling: 50 });
for (const name of names) {
  const [what, at] = name.split('@');
  if (what === 'options') { await page.evaluate(() => { game.options = false; document.getElementById(document.body.classList.contains('title') ? 'setup' : 't-options').click(); document.querySelector('details')?.setAttribute('open', ''); }); await page.waitForTimeout(700); await page.evaluate(() => document.querySelector('details').scrollIntoView()); }
  else if (what !== 'home') {
    const [l, s, f] = what.split('.').map(Number);
    await page.evaluate(([l, s, f]) => { game.dark = 1; game.enter(l); for (let i = 1; i <= s; i++) { game.guess = true; game.tour(i); } if (f !== undefined) { game.explore(); game.act(`to${f}`); } game.c = game.aim; }, [l, s, f]);
    if (at !== undefined) { // stop the clock there
      const frames = (n) => page.evaluate((k) => new Promise((r) => { const to = game.frames + k, f = () => (game.frames >= to ? r() : setTimeout(f, 8)); f(); }), n);
      await wait(() => game.dark > 0.98 && Math.abs(Math.log(game.aim / game.c)) < 1e-3); await frames(3);
      await page.evaluate((t) => { const s = game.mode === 'barn' ? game.town.ladder : game.town.train; s.way = s.now.v * t; }, +at);
      await frames(1); await page.evaluate(() => { game.options = true; }); await frames(6); await page.waitForTimeout(300);
    }
    else await wait(() => game.dark > 0.98);
  }
  if (at === undefined) await page.waitForTimeout(what === 'home' ? 2500 : 4500);
  await page.screenshot({ path: `shots/look-${size}-${name}.png`, timeout: 60000 });
  await page.evaluate(() => { game.options = false; });
  console.log(name, await page.evaluate(() => `${game.mode} ${game.step} ${game.c.toFixed(2)}`));
}
await browser.close(); await server.close(); process.exit(0);
