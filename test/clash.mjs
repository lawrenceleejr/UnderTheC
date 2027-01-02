// What lies on top of what: node test/clash.mjs [device …]. Goes through every screen and every step of the chapters, without
// drawing the world, and lists what overlaps or leaves the screen. Needs `npm run build`. SHOTS=1: with pictures, and the world.
import { chromium } from 'playwright';
import { preview } from 'vite';
import { fileURLToPath } from 'node:url';
const t = { hasTouch: true, isMobile: true };
export const DEVICES = {
  'iphone': { viewport: { width: 393, height: 659 }, ...t }, 'iphone-app': { viewport: { width: 393, height: 852 }, ...t, safe: { top: 59, bottom: 34 } },
  'iphone-side': { viewport: { width: 734, height: 343 }, ...t }, 'iphone-app-side': { viewport: { width: 852, height: 393 }, ...t, safe: { left: 59, right: 59, bottom: 21 } }, 'iphone-se': { viewport: { width: 375, height: 553 }, ...t },
  'ipad': { viewport: { width: 820, height: 1106 }, ...t }, 'ipad-side': { viewport: { width: 1180, height: 746 }, ...t }, 'ipad-mini': { viewport: { width: 744, height: 1026 }, ...t },
  'laptop': { viewport: { width: 1280, height: 640 } }, 'laptop-large': { viewport: { width: 1512, height: 860 } },
  'laptop-zoom': { viewport: { width: 640, height: 360 } }, 'desktop': { viewport: { width: 1920, height: 970 } }, 'tv': { viewport: { width: 3840, height: 2160 } }, // at 200 %; and where the type is larger
};
const server = await preview({ root: fileURLToPath(new URL('..', import.meta.url)), preview: { port: 4300 + Math.floor(Math.random() * 1500) }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const SHOTS = !!process.env.SHOTS, ONLY = process.env.ONLY?.split(',');
function look() { // in the page
  const W = innerWidth, H = innerHeight, out = [], items = [];
  const seen = (e) => { for (let p = e; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.05) return false; } return true; };
  const put = (name, e, box) => { if (!e || !seen(e)) return; let r; if (box) r = [e.getBoundingClientRect()]; else { const g = document.createRange(); g.selectNodeContents(e); r = [...g.getClientRects()]; } r = r.filter((q) => q.width > 1 && q.height > 1); if (r.length) items.push({ name, e, r }); };
  const all = (q, box, name) => document.querySelectorAll(q).forEach((e) => put(name?.(e) ?? q, e, box)), word = (e) => `"${e.textContent.trim().slice(0, 22)}"`;
  if (game.options) all('#options', true); else {
    all('#say > p:first-child', false, () => 'words'); all('#formula', true); all('#say button', true, (e) => `answer ${word(e)}`); all('#panels > .glass', true, (e) => `panel ${e.id}`); all('#grab', true);
    all('#ways button, #frames button', false, (e) => `way ${word(e)}`); all('#light', true); all('#launch', true); all('#names button', false, (e) => `name ${word(e)}`); all('#esc', false);
    document.querySelectorAll('.stick').forEach((e) => { if (!e.hidden && getComputedStyle(e).visibility !== 'hidden') { const q = e.getBoundingClientRect(); items.push({ name: `stick ${e.id}`, e, r: [new DOMRect(q.x - 58, q.y - 58, 116, 116)] }); } });
  }
  all('#anew', true); all('#count > p', false, () => 'speed'); all('#tools > .icon', true, (e) => `icon ${e.id.slice(2)}`); all('#card h1, #card > p:not(#start), #start button, #levels button', false, (e) => `home ${word(e)}`);
  for (const a of items) for (const q of a.r) if (!a.name.startsWith('name') && (q.left < -1 || q.top < -1 || q.right > W + 1 || q.bottom > H + 1)) { out.push(`${a.name} leaves the screen: ${[q.left, q.top, q.right, q.bottom].map(Math.round)}`); break; }
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j]; if (a.e.contains(b.e) || b.e.contains(a.e) || (a.name.startsWith('name') && b.name.startsWith('name'))) continue;
    if (game.options && !(a.e.id === 'options' && b.name.startsWith('icon'))) continue;
    let most = 0; for (const p of a.r) for (const q of b.r) { const w = Math.min(p.right, q.right) - Math.max(p.left, q.left), h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top); if (w > 1.5 && h > 1.5) most = Math.max(most, Math.min(w, h)); }
    if (most > 1.5) out.push(`${a.name} × ${b.name}: ${Math.round(most)} px`);
  }
  return out;
}
const found = new Map();
async function run(device) {
  const { safe, ...view } = DEVICES[device], page = await browser.newPage(view); page.setDefaultTimeout(40000);
  page.on('pageerror', (e) => console.log(device, e.stack)); page.on('console', (m) => { if (m.type() === 'error') console.log(device, m.text().slice(0, 400)); });
  if (safe) { const c = await page.context().newCDPSession(page); await c.send('Emulation.setSafeAreaInsetsOverride', { insets: safe }); }
  await page.goto(server.resolvedUrls.local[0]); await page.waitForFunction('window.game?.ready', null, { timeout: 180000 }); // three at once, and one of them very large, without a graphics chip
  await page.evaluate((shots) => { game.pace.level = 8; game.pace.tick = () => false; if (!shots) game.renderer.render = () => {}; const s = document.createElement('style'); s.textContent = '*, *::before { transition: none !important; } .glass { animation: none !important; }'; document.head.append(s); }, SHOTS);
  const check = async (name, wait = 260) => {
    if (ONLY && !ONLY.includes(name)) return;
    await page.waitForTimeout(SHOTS ? wait + 1500 : wait); await page.evaluate(() => { window.upTo = game.frames + 5; }); await page.waitForFunction(() => game.frames >= window.upTo); /* a slow machine has not drawn it yet */ for (const what of await page.evaluate(look)) { const k = `${device}: ${what.replace(/: [\d, -]+( px)?$/, '')}`; if (!found.has(k)) found.set(k, { what: `${device}: ${what}`, at: [] }); found.get(k).at.push(name); }
    if (SHOTS) await page.screenshot({ path: `shots/look-clash-${device}-${name}.png`, timeout: 60000 });
  };
  const js = (f, a) => page.evaluate(f, a), bare = () => js(() => { game.turning = null; game.dark = 1; });
  await js(() => game.exhibit(true)); await check('home', 600); await js(() => document.getElementById('setup').click()); await check('home-options'); await js(() => document.getElementById('close').click());
  for (const kind of ['walk', 'fly']) { // the tutorial, each step; what it asks for is shown
    await js(() => game.home()); await page.waitForFunction(() => game.mode === 'title' && game.dark > 0.3); await js((k) => document.getElementById(k).click(), kind); await page.waitForFunction((k) => game.lesson?.key === k && game.dark > 0.5, kind); await bare();
    for (let n = 0, all = await js(() => game.lesson.steps.length); n < all; n++) {
      if (n) { await js((k) => { const l = game.lesson; l.n = k - 1; l.done = 0.001; }, n); await page.waitForFunction((k) => game.lesson.n === k && !game.lesson.done, n); }
      await check(`${kind}.${n}`, 120);
    }
    await js(() => game.act('stay')); await page.waitForFunction(() => !game.lesson || (game.act('go'), !game.lesson));
  }
  await js(() => { game.home(); }); await page.waitForFunction(() => game.mode === 'title'); await bare();
  await js(() => { game.set('open', true); });
  await js(() => { game.goWalk(); game.dark = 1; }); await check('walk', 500);
  await js(() => { game.set('mesh', true); }); await check('walk-mesh'); await js(() => { game.set('watch', true); }); await check('walk-mesh-watch'); await js(() => { game.set('mesh', false); }); await check('walk-watch');
  await js(() => { game.set('watch', false); game.act('options'); }); await check('walk-options'); await js(() => game.act('options'));
  await js(() => { game.goFly(1, 8); game.dark = 1; }); await check('fly', 700); await js(() => { game.set('mesh', true); }); await check('fly-mesh'); await js(() => { game.act('launch'); }); await check('fly-mesh-clock', 900); await js(() => { game.set('watch', true); }); await check('fly-mesh-watch-clock');
  await js(() => { game.set('watch', false); game.set('mesh', false); });
  for (let l = 0, n = await js(() => game.levels.length); l < n; l++) {
    const steps = await js((q) => { game.enter(q); game.dark = 1; return game.levels[q].steps.length; }, l);
    for (let s = 0; s < steps; s++) { if (ONLY && !ONLY.includes(`${l}.${s}`)) continue; await js((q) => { const { yes, no } = game.level.steps[q]; game.guess = (yes?.length ?? 0) >= (no?.length ?? 0) /* the longer answer */; game.dark = 1; game.tour(q); }, s); await check(`${l}.${s}`); }
    if (!ONLY || ONLY.includes(`${l}.free`)) { await js(() => { game.explore(); game.dark = 1; }); await check(`${l}.free`, 400); await js(() => { if (game.mode !== 'fly') game.act('to2'); }); await page.waitForTimeout(500); await page.waitForFunction(() => game.dark > 0.98); await check(`${l}.free.mine`, 300); }
  }
  if (!ONLY || ONLY.includes('review')) { await js(() => { game.enter(9); game.tour(6); }); for (let k = 0; k < 21; k++) { await js((w) => { game.dark = 1; game.act(w, true); }, k > 1 && k < 20 && k % 2 === 0 ? 'stay' : 'go'); await check(`review.${k}`); } } // the last questions, all answered wrong
  await page.close();
}
const todo = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(DEVICES); await Promise.all([0, 1, 2].map(async () => { while (todo.length) await run(todo.shift()); }));
for (const { what, at } of found.values()) console.log(`${what}  (${at.slice(0, 7).join(' ')}${at.length > 7 ? ` and ${at.length - 7} more` : ''})`);
console.log(`${found.size} clashes`); await browser.close(); await server.close(); process.exit(found.size ? 1 : 0);
