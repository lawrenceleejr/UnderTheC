// What a slam sounds like, in numbers, and as a file to listen to: node test/slam.mjs [out.wav]
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';
const server = await createServer({ server: { port: 0 }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined }), page = await browser.newPage();
await page.route('**/blank', (r) => r.fulfill({ contentType: 'text/html', body: '<p>' })); await page.goto(`${server.resolvedUrls.local[0]}blank`);
const { peak, rms, pcm } = await page.evaluate(async () => {
  const { Sound } = await import('/src/audio.js');
  let ctx; window.AudioContext = function () { ctx = new OfflineAudioContext(2, 44100 * 1.6, 44100); return ctx; };
  const s = new Sound(); s.volume = 0.6; s.start(); clearInterval(s.timer); s.slam(1, 0);
  const d = (await ctx.startRendering()).getChannelData(0), ms = (a, b) => Math.sqrt(d.slice(a * 44.1, b * 44.1).reduce((t, x) => t + x * x, 0) / ((b - a) * 44.1));
  return { peak: Math.max(...d.map(Math.abs)), rms: [[0, 30], [30, 100], [100, 250], [250, 600], [600, 1500]].map(([a, b]) => `${a}–${b} ms ${ms(a, b).toFixed(3)}`), pcm: [...d].map((x) => Math.round(Math.max(-1, Math.min(1, x)) * 32767)) };
});
console.log(`peak ${peak.toFixed(2)}`, rms.join(', '));
if (process.argv[2]) { const h = Buffer.alloc(44), n = pcm.length * 2; h.write('RIFF'); h.writeUInt32LE(36 + n, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(88200, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(n, 40); writeFileSync(process.argv[2], Buffer.concat([h, Buffer.from(Int16Array.from(pcm).buffer)])); }
await browser.close(); await server.close(); process.exit(peak > 0.3 ? 0 : 1);
