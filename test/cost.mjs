// What each frame of the headset's sky costs, in ms of this machine: node test/cost.mjs [size] [parts]. Needs `npm run build`.
import { chromium } from 'playwright';
import { preview } from 'vite';
const server = await preview({ preview: { port: 4300 + Math.floor(Math.random() * 500) }, logLevel: 'error' });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 320, height: 200 } });
page.on('pageerror', (e) => console.log(e.stack)); page.on('console', (m) => { if (m.type() === 'error') console.log(m.text().slice(0, 900)); });
await page.goto(server.resolvedUrls.local[0]); await page.waitForFunction('window.game?.ready', null, { timeout: 40000 });
for (const [stop, s] of [[1, 0], [1, 6], [1, 9], [2, 12], [0, 3]]) console.log(stop, s, await page.evaluate(([i, l, size, parts]) => {
  const { space, renderer, camera } = game, gl = renderer.getContext(), px = new Uint8Array(4), out = [];
  game.set('open', true); game.goFly(i, l); renderer.setAnimationLoop(null); space.uniforms.uSteps.value = 64; space.uniforms.uStride.value = 0.19;
  const v = space.uniforms.uView.value.clone().set(-1.38, 1.38, -1.2, 1.0), one = space.draw.bind(space), log = [];
  const wait = (t) => { gl.finish(); const T = renderer.getRenderTarget(); renderer.setRenderTarget(t); const f = gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_FORMAT), type = gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE); gl.readPixels(0, 0, 1, 1, f, type, type === gl.FLOAT ? new Float32Array(4) : type === gl.HALF_FLOAT ? new Uint16Array(4) : type === gl.UNSIGNED_BYTE ? new Uint8Array(4) : new Uint32Array(4)); renderer.setRenderTarget(T); };
  space.draw = (r, scene, to) => { const t = performance.now(); one(r, scene, to); wait(to); log.push([scene === space.first[0] ? 'map' : scene === space.first[1] ? 'cells' : scene === space.edges ? 'edges' : 'pixels', Math.round(performance.now() - t)]); };
  const once = () => { do space.renderWide(renderer, camera.quaternion, v, size, parts, 0.014); while (space.part); }; space.part = 0; once(); log.length = 0; once();
  const { width: mw, height: mh } = space.cells, C = new Uint32Array(4 * mw * mh); renderer.setRenderTarget(space.cells); gl.readPixels(0, 0, mw, mh, gl.RGBA_INTEGER, gl.UNSIGNED_INT, C); renderer.setRenderTarget(null); let zero = 0; for (let i = 0; i < C.length; i += 4) zero += !C[i];
  space.draw = one; return `map ${mw}x${mh}, ${(100 * zero / (mw * mh)).toFixed(1)}% traced; ${space.target.width}x${space.target.height}: ${log.map((q) => q.join(' ')).join(', ')}`;
}, [stop, s, +(process.argv[2] ?? 1250), +(process.argv[3] ?? 3)]));
await browser.close(); await server.close(); process.exit();
