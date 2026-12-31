// Pictures of the levels: node test/look.mjs desktop|phone|wide out.png level.step[@seconds] … ; "home" is the title. Needs `npm run build`.
import { chromium } from 'playwright';
import { preview } from 'vite';
const [size, ...names] = process.argv.slice(2);
const view = { desktop: { viewport: { width: 1000, height: 600 } }, phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, wide: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } }[size];
const server = await preview({ preview: { port: 4300 + Math.floor(Math.random() * 500) }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage(view);
page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 700)); }); page.on('pageerror', (e) => console.log(e.stack));
await page.goto(server.resolvedUrls.local[0]);
await page.waitForFunction('window.game?.ready || document.getElementById("error").textContent', null, { timeout: 60000 });
await page.evaluate((l) => { game.pace.level = l; game.pace.tick = () => false; }, +(process.env.LEVEL ?? 5));
const wait = (f, a) => page.waitForFunction(f, a, { timeout: 60000, polling: 50 });
for (const name of names) {
  const [what, at] = name.split('@');
  if (what !== 'home') {
    const [l, s, f] = what.split('.').map(Number);
    await page.evaluate(([l, s, f]) => { game.dark = 1; game.enter(l); for (let i = 1; i <= s; i++) { game.guess = true; game.tour(i); } if (f !== undefined) { game.explore(); game.act(`to${f}`); } game.c = game.aim; }, [l, s, f]);
    if (at !== undefined) await wait((t) => { const s = game.mode === 'barn' ? game.town.ladder : game.town.train; return game.dark > 0.98 && Math.abs(game.town.time - s.at - t) < 0.12; }, +at);
    else await wait(() => game.dark > 0.98);
  }
  if (at === undefined) await page.waitForTimeout(what === 'home' ? 2500 : 4500);
  await page.screenshot({ path: `shots/look-${size}-${name}.png`, timeout: 60000 });
  console.log(name, await page.evaluate(() => `${game.mode} ${game.step} ${game.c.toFixed(2)}`));
}
await browser.close(); await server.close(); process.exit(0);
