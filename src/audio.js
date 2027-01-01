// All sound is made here as it plays; there is nothing to download. The music is a slow round of
// major ninths, as in MAIA. As light slows down it is played lower and darker.
const ROOTS = [2, 10, 5, 1, 8, 4, 11, 7]; // D B♭ F D♭ A♭ E B G
const BAR = 16;
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const between = (a, b) => a + (b - a) * Math.random();
const KEY = 'under-the-c-sound';

export class Sound {
  volume = 0.6;
  constructor() {
    try { this.volume = JSON.parse(localStorage.getItem(KEY)) ?? 0.6; } catch { /* private window */ }
    const look = () => this.hush(document.hidden);
    document.addEventListener('visibilitychange', look); addEventListener('pagehide', () => this.hush(true)); addEventListener('pageshow', look); addEventListener('focus', look);
    // An iPhone freezes the page soon after it says that it is hidden. It says sooner that it has lost the focus.
    if (/iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1)) addEventListener('blur', () => this.hush(true));
    addEventListener('pointerup', look); // and after a call it may want a touch
  }
  set(v) {
    this.volume = v;
    try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private window */ }
    if (!this.quiet) this.out?.gain.setTargetAtTime(v * v * 1.3, this.ctx.currentTime, 0.05);
  }
  /** While nobody looks there is silence. The sound fades first: stopped in the middle of a wave it clicks, or its last moment is heard again. */
  hush(on) {
    const { ctx } = this;
    if (!ctx || (on === !!this.quiet && (on || ctx.state === 'running'))) return;
    const was = this.quiet, { gain } = this.out, t = ctx.currentTime; this.quiet = on; clearTimeout(this.rest);
    if (on !== !!was) { gain.cancelScheduledValues(t); gain.setValueAtTime(gain.value, t); gain.linearRampToValueAtTime(on ? 0 : this.volume ** 2 * 1.3, t + (on ? 0.04 : 0.4)); }
    if (on) this.rest = setTimeout(() => ctx.suspend().catch(() => {}), 120); else ctx.resume().catch(() => {});
  }

  /** From a touch: browsers ask for one. */
  start() {
    if (this.ctx) { this.hush(false); return; }
    if (!window.AudioContext) return;
    const ctx = this.ctx = new AudioContext({ latencyHint: 'interactive' });
    this.out = new GainNode(ctx, { gain: this.volume ** 2 * 1.3 });
    const cut = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 38 });
    this.duck = new GainNode(ctx, { gain: 1 }); // the rest, while somebody speaks
    cut.connect(this.duck).connect(this.out).connect(new DynamicsCompressorNode(ctx, { threshold: -8, ratio: 8, attack: 0.004 })).connect(ctx.destination);
    this.mix = cut;
    const n = ctx.sampleRate * 4, hall = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: ctx.sampleRate });
    for (let c = 0; c < 2; c++) {
      const d = hall.getChannelData(c);
      let low = 0;
      for (let i = 0; i < n; i++) { const t = i / n; low += (Math.random() * 2 - 1 - low) * (0.45 * (1 - t) ** 2 + 0.03); d[i] = low * Math.exp(-5.5 * t) * Math.min(1, i / 900); }
    }
    this.wet = new GainNode(ctx, { gain: 0.9 });
    this.wet.connect(new ConvolverNode(ctx, { buffer: hall })).connect(this.mix);
    this.noise = new AudioBuffer({ length: ctx.sampleRate * 3, sampleRate: ctx.sampleRate });
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.dark = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2400, Q: 0.4 });
    this.dark.connect(this.mix); this.dark.connect(this.wet);
    // Two voices that never stop: the air, and the engine.
    this.air = this.loop('bandpass', 420, 0.7);
    this.engine = this.loop('lowpass', 110, 2.5);
    this.hum = [41, 82.6].map((f, i) => { const o = new OscillatorNode(ctx, { type: i ? 'sine' : 'triangle', frequency: f }), g = new GainNode(ctx, { gain: 0 }); o.connect(g).connect(this.mix); o.start(); return { o, g: g.gain }; });
    this.next = ctx.currentTime + 0.2;
    this.bar = 0;
    this.timer = setInterval(() => this.compose(), 1000);
    this.compose();
  }
  loop(type, frequency, Q) {
    const s = new AudioBufferSourceNode(this.ctx, { buffer: this.noise, loop: true }), f = new BiquadFilterNode(this.ctx, { type, frequency, Q }), g = new GainNode(this.ctx, { gain: 0 });
    s.connect(f).connect(g).connect(this.mix);
    s.start();
    return { f: f.frequency, g: g.gain };
  }

  /** A voice reads a line of the ride; anything it was saying stops. */
  async tell(name) {
    this.said = name; this.voice?.stop(); this.voice = null; const { ctx } = this; if (!ctx) return;
    if (!name) { this.duck.gain.setTargetAtTime(1, ctx.currentTime, 0.3); return; }
    const sound = await this.line(name); if (!sound || this.said !== name) return;
    const t = ctx.currentTime, v = this.voice = new AudioBufferSourceNode(ctx, { buffer: sound });
    v.connect(new GainNode(ctx, { gain: 1.5 })).connect(this.out); v.start(t + 0.02);
    const { gain } = this.duck; gain.cancelScheduledValues(t); gain.setTargetAtTime(0.35, t, 0.1); gain.setTargetAtTime(1, t + sound.duration, 0.5);
  }
  /** The lines come from a file each, and are there before they are needed. */
  line(name) { return (this.lines ??= {})[name] ??= fetch(`./voice/${name}.mp3`).then((r) => r.arrayBuffer()).then((b) => this.ctx.decodeAudioData(b)).catch(() => { delete this.lines[name]; return null; }); }

  /** `slow`: 0 real light … 1 as slow as it gets. */
  set mood(slow) { this.dark?.frequency.setTargetAtTime(2600 - 1900 * slow, this.ctx.currentTime, 1.5); this.low = slow; }
  compose() {
    const { ctx } = this;
    if (ctx.state !== 'running') return;
    if (this.next < ctx.currentTime) this.next = ctx.currentTime + 0.1;
    while (this.next < ctx.currentTime + 3) { this.chord(this.next); this.next += BAR; }
  }
  chord(t) {
    const root = ROOTS[this.bar++ % ROOTS.length] - ((this.low ?? 0) > 0.75 ? 5 : 0);
    [[root + 36 > 44 ? root + 24 : root + 36, 0.12, 0], [root + 48, 0.05, -0.2], [root + 52, 0.045, 0.5], [root + 55, 0.05, -0.55], [root + 59, 0.035, 0.3], [root + 62, 0.04, -0.3]].forEach(([n, loud, pan]) => {
      for (const s of [-4, 4]) this.note(t + between(0, 1.4), n, loud * 0.55, { attack: 5, hold: 7, release: 6, detune: s, pan, to: this.dark });
    });
    for (let s = t + between(5, 8); s < t + BAR; s += between(1.6, 4.5)) this.bell(s, root + [64, 67, 71, 74, 79][Math.floor(Math.random() * 5)] + 12, between(0.008, 0.024));
  }
  note(t, n, loud, { attack = 0.01, hold = 0, release = 1, detune = 0, pan = 0, to = this.mix, type = 'sine', wet = 0 } = {}) {
    const { ctx } = this, g = new GainNode(ctx, { gain: 0 }), p = new StereoPannerNode(ctx, { pan }), o = new OscillatorNode(ctx, { type, frequency: hz(n), detune });
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + attack); g.gain.setTargetAtTime(0, t + attack + hold, release / 4);
    o.connect(g).connect(p).connect(to);
    if (wet) p.connect(new GainNode(ctx, { gain: wet })).connect(this.wet);
    o.start(t); o.stop(t + attack + hold + release * 2);
    return o;
  }
  bell(t, n, loud) {
    const o = this.note(t, n, loud, { attack: 0.02, release: 4, pan: between(-0.7, 0.7), wet: 1.6 });
    this.note(t, n + 19.02, loud * 0.18, { attack: 0.01, release: 1.2, wet: 1 });
    return o;
  }

  /** An orb: a ninth that rises, lower with each one. `k` of `n`. */
  orb(k, n) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.01, r = 74 - Math.round((k / n) * 17);
    [0, 7, 11, 14, 16].forEach((d, i) => this.bell(t + i * 0.075, r + d, 0.09 - i * 0.011));
    const o = this.note(t, r - 24, 0.22, { attack: 0.02, release: 2.6, wet: 0.5 }); // and light, slowing down
    o.frequency.setValueAtTime(hz(r - 12), t); o.frequency.exponentialRampToValueAtTime(hz(r - 31), t + 1.6);
  }
  burst(loud, f0, f1, time, { Q = 1, type = 'lowpass', wet = 0.2, after = 0, pan = 0, attack = Math.min(0.02, time / 4) } = {}) {
    if (!this.ctx) return;
    const { ctx } = this, t = ctx.currentTime + after, side = new StereoPannerNode(ctx, { pan }), s = new AudioBufferSourceNode(ctx, { buffer: this.noise }), f = new BiquadFilterNode(ctx, { type, frequency: f0, Q }), g = new GainNode(ctx, { gain: 0 });
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + attack); g.gain.exponentialRampToValueAtTime(1e-4, t + time);
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + time);
    s.connect(f).connect(g).connect(side).connect(this.mix); side.connect(new GainNode(ctx, { gain: wet })).connect(this.wet);
    s.start(t, Math.random() * 2); s.stop(t + time);
  }
  step(fast) { this.burst(0.07 + 0.04 * fast, between(260, 380), 110, 0.10, { wet: 0.06 }); }
  /** A heavy door of boards, slammed: the blow, the crack of the wood, the frame that takes it, and the rattle after. */
  slam(loud = 1, pan = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, hit = { pan, attack: 0.002, type: 'bandpass' }, o = this.note(t, 38, 1.1 * loud, { attack: 0.002, release: 0.30, pan, wet: 0.2 });
    o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.12);
    this.burst(13 * loud, 640, 330, 0.55, { ...hit, Q: 1.1, wet: 0.22 }); // boards
    this.burst(11 * loud, 1500, 800, 0.24, { ...hit, Q: 0.9, wet: 0.25 }); // the crack; and small loudspeakers have only this
    this.burst(6 * loud, 3600, 2000, 0.09, { ...hit, Q: 0.7, wet: 0.3 });
    [0.085, 0.150, 0.205, 0.250].forEach((after, i) => this.burst(6.0 * loud * 0.6 ** i, between(1000, 1600), 500, 0.13, { ...hit, Q: 2, wet: 0.2, after }));
  }
  /** A thread that tears. */
  snap(loud = 1, pan = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, o = this.note(t, 88, 0.30 * loud, { attack: 0.001, release: 0.5, pan, wet: 0.8, type: 'triangle' });
    o.frequency.setValueAtTime(1500, t); o.frequency.exponentialRampToValueAtTime(170, t + 0.35);
    this.burst(9 * loud, 2600, 1300, 0.10, { type: 'bandpass', Q: 0.9, wet: 0.5, pan, attack: 0.001 });
  }
  launch() { this.burst(0.22, 2400, 300, 0.45, { type: 'bandpass', wet: 0.5 }); }
  thud() { this.burst(0.5, 160, 45, 0.5); }
  click() { if (this.ctx) this.note(this.ctx.currentTime, 84, 0.03, { release: 0.15 }); }
  /** Something falls in on itself. */
  collapse(time, mine) {
    if (!this.ctx) return;
    this.burst(mine ? 0.8 : 0.55, 60, mine ? 900 : 400, time, { Q: 3, wet: 0.8 });
    const t = this.ctx.currentTime, o = this.note(t, 45, 0.30, { attack: time * 0.7, release: 3, wet: 0.8 });
    o.frequency.setValueAtTime(hz(57), t); o.frequency.exponentialRampToValueAtTime(hz(21), t + time);
  }
  /** Every frame. */
  hear({ wind = 0, thrust = 0, ship = false }) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, to = (p, v, k = 0.15) => p.setTargetAtTime(v, t, k);
    to(this.air.g, 0.002 + 0.018 * wind * wind); to(this.air.f, 240 + 260 * wind); // a breath of air: more of it is only a hiss
    to(this.engine.g, ship ? 0.05 + 0.50 * thrust : 0); to(this.engine.f, 75 + 190 * thrust);
    this.hum.forEach((h, i) => { to(h.g, ship ? [0.030, 0.014][i] * (1 + 1.4 * thrust) : 0); to(h.o.frequency, [41, 82.6][i] * (1 + 0.22 * thrust), 0.4); });
  }
}
