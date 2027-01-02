// All sound is made here as it plays; there is nothing to download. The music is a slow round of
// major ninths, as in MAIA. As light slows down it is played lower and darker.
import { APPLE } from './phone.js';

const ROOTS = [2, 10, 5, 1, 8, 4, 11, 7]; // D B♭ F D♭ A♭ E B G
const BAR = 16;
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const between = (a, b) => a + (b - a) * Math.random();
const KEY = 'under-the-c-sound';
/** What is louder than half of all there is gets rounder, and never past 0.9: a slam at full volume must not crackle. */
const SOFT = Float32Array.from({ length: 1025 }, (_, i) => { const x = i / 512 - 1, a = Math.abs(x); return a < 0.5 ? x : Math.sign(x) * (0.9 - 0.4 * (2 - 2 * a) ** 1.25); });
/** Sounds that are worked out once: [s, how loud it is at t]. Played faster or slower, all of such a sound is shifted alike, as the Doppler effect does it. */
const TAU = 2 * Math.PI, RATE = 24000, A = 440;
const MADE = {
  /** A bell on A, with the partials that bell founders tune. */
  bell: [5, (t) => Math.min(1, t / 0.002) * [[0.5, 0.20, 2.0], [1, 0.42, 1.2], [1.25, 0.12, 0.9], [1.5, 0.12, 0.6], [2, 0.26, 0.5], [2.74, 0.12, 0.25], [4.07, 0.07, 0.12]].reduce((s, [f, a, d]) => s + a * Math.exp(-t / d) * Math.sin(TAU * A * f * t), 0) * Math.min(1, (5 - t) * 2)],
  /** The tram, 2 s of it that go round: its motors, its wheels, and the joints of the rails. */
  tram: [2, (t) => 0.20 * [[98, 0.5], [99, 0.4], [196, 0.55], [294, 0.35], [490, 0.22], [588, 0.14], [882, 0.06]].reduce((s, [f, a]) => s + a * Math.sin(TAU * f * t + f), 0) * (0.8 + 0.2 * Math.sin(TAU * t)) + [0.15, 0.33, 1.1, 1.28].reduce((s, at) => s + (t > at ? 0.5 * Math.exp(-(t - at) * 38) * (Math.sin(TAU * 410 * (t - at)) + 0.7 * Math.sin(TAU * 905 * (t - at))) : 0), 0)],
  /** An orb from near by, on A. */
  orb: [2, (t) => [[1, 0.30, 1], [1.0023, 0.25, 1.5], [1.5, 0.16, 2], [2, 0.13, 2.5], [3, 0.08, 3.5]].reduce((s, [f, a, slow]) => s + a * Math.sin(TAU * Math.round(A * f) * t) * (0.6 + 0.4 * Math.sin(TAU * slow * t + 9 * f)), 0)],
};

export class Sound {
  volume = 0.6;
  constructor() {
    try { this.volume = JSON.parse(localStorage.getItem(KEY)) ?? 0.6; } catch { /* private window */ }
    const look = () => this.hush(document.hidden);
    document.addEventListener('visibilitychange', look); addEventListener('pagehide', () => this.hush(true)); document.addEventListener('freeze', () => this.hush(true)); addEventListener('pageshow', look); addEventListener('focus', look);
    if (APPLE) {
      addEventListener('blur', () => this.hush(true));
      // A thumb that the system takes away from the picture: most likely it is on its way to the home screen, and the page hears of that too late.
      addEventListener('pointercancel', (e) => { if (e.pointerType === 'touch' && e.target.id === 'gl') { this.hush(true); this.hush(document.hidden, 900); } });
    }
    // After a call it may want a touch. One that began before the silence is the swipe that leaves the game.
    let down = 0; addEventListener('pointerdown', () => { down = performance.now(); }, true);
    for (const t of ['pointerup', 'touchend']) addEventListener(t, () => { if (!document.hidden && !(this.quiet && down < this.quiet)) this.wake(); });
  }
  set(v) {
    this.volume = v;
    try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private window */ }
    if (!this.quiet) this.out?.gain.setTargetAtTime(v * v * 1.3, this.ctx.currentTime, 0.05);
  }
  /** While nobody looks there is silence. An iPhone that stops a page while it still sounds plays the last moment of it again, as a short
   *  note (WebKit, RemoteAudioDestination: until 2026 it left the old samples in the buffer). So the sound is gone within 12 ms, and only then it stops.
   *  It comes back once the page has been in view for a while, `after` ms: on the way out it can be seen and unseen again. */
  hush(on, after = 200) {
    const { ctx } = this; clearTimeout(this.back);
    if (!ctx) return;
    if (!on) { if (this.quiet || ctx.state !== 'running') this.back = setTimeout(() => { if (!document.hidden) this.wake(); }, after); return; }
    if (this.quiet) return;
    this.quiet = performance.now(); this.ramp(0, 0.012);
    // The clock of the sound says when; the timers of a page that is not seen run late.
    const end = new ConstantSourceNode(ctx, { offset: 0 }), stop = () => { if (this.quiet && this.ctx === ctx) ctx.suspend().catch(() => {}); };
    end.onended = stop; end.connect(ctx.destination); end.start(); end.stop(ctx.currentTime + 0.05); clearTimeout(this.rest); this.rest = setTimeout(stop, 150);
  }
  ramp(to, time) { const { gain } = this.out, t = this.ctx.currentTime, now = gain.value; gain.cancelScheduledValues(0); gain.setValueAtTime(to ? 0 : now, t); gain.linearRampToValueAtTime(to, t + time); }
  /** Sound again, from nothing. */
  wake() {
    const { ctx } = this; clearTimeout(this.back); if (!ctx) return;
    if (this.stuck) { this.stuck = false; clearInterval(this.timer); clearTimeout(this.rest); ctx.close().catch(() => {}); this.ctx = null; this.quiet = 0; return this.start(); } // it says that it runs, but its clock stands still: a new one
    if (!this.quiet && ctx.state === 'running') return;
    if (this.quiet) { this.quiet = 0; clearTimeout(this.rest); this.ramp(this.volume ** 2 * 1.3, 0.4); }
    ctx.resume().catch(() => {}); // also when it still says that it runs: it may be about to stop
  }

  /** From a touch: browsers ask for one. */
  start() {
    if (this.ctx) { this.wake(); return; }
    if (!window.AudioContext) return;
    let ctx; try { ctx = this.ctx = new AudioContext({ latencyHint: 'interactive' }); } catch { return; } // no sound here, but the button that called this still works
    ctx.onstatechange = () => { if (ctx.state === 'interrupted' && this.ctx === ctx) { this.quiet ||= performance.now(); ctx.suspend().catch(() => {}); } }; // a call: it must not start again by itself, in the middle of a wave
    this.out = new GainNode(ctx, { gain: this.volume ** 2 * 1.3 });
    const cut = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 38 });
    cut.connect(this.out).connect(new DynamicsCompressorNode(ctx, { threshold: -8, ratio: 8, attack: 0.004 })).connect(new WaveShaperNode(ctx, { curve: SOFT })).connect(ctx.destination);
    this.mix = cut;
    const n = Math.round(ctx.sampleRate * 2.6), hall = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: ctx.sampleRate });
    for (let c = 0; c < 2; c++) {
      const d = hall.getChannelData(c);
      let low = 0;
      for (let i = 0; i < n; i++) { const t = (0.65 * i) / n; low += (Math.random() * 2 - 1 - low) * (0.45 * (1 - t) ** 2 + 0.03); d[i] = low * Math.exp(-5.5 * t) * Math.min(1, i / 900, (n - i) / 30000); }
    }
    this.wet = new GainNode(ctx, { gain: 0.9 });
    this.wet.connect(new ConvolverNode(ctx, { buffer: hall })).connect(this.mix);
    this.noise = new AudioBuffer({ length: ctx.sampleRate * 3, sampleRate: ctx.sampleRate });
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.made = {}; this.voices = {}; this.music = null;
    this.bent = new ConstantSourceNode(ctx, { offset: 0 }); this.bent.start(); // cents by which all music is shifted
    this.band();
    // Two voices that never stop: the air, and the engine.
    this.air = this.loop('bandpass', 420, 0.7);
    this.engine = this.loop('lowpass', 110, 2.5);
    this.hum = [41, 82.6, 247].map((f, i) => { const o = new OscillatorNode(ctx, { type: i ? 'sine' : 'triangle', frequency: f }), g = new GainNode(ctx, { gain: 0 }); o.connect(g).connect(this.mix); o.start(); return { o, g: g.gain }; });
    this.next = ctx.currentTime + 0.2;
    this.bar = 0;
    this.timer = setInterval(() => this.compose(), 1000);
    this.compose();
  }
  /** What the music goes through. A new one leaves behind all that was going to be played. */
  band() {
    const { ctx } = this, old = this.music;
    if (old) { old.gain.setTargetAtTime(0, ctx.currentTime, 0.5); setTimeout(() => old.disconnect(), 4000); }
    this.dark = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2600 - 1900 * (this.low ?? 0), Q: 0.4 }); this.music = new GainNode(ctx, { gain: 1 });
    this.dark.connect(this.music); this.music.connect(this.mix); this.music.connect(this.wet);
  }
  /** One of those above, made when it is first needed. */
  sample(name) {
    if (this.made[name]) return this.made[name];
    const [long, f] = MADE[name], b = new AudioBuffer({ length: long * RATE, sampleRate: RATE }), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = f(i / RATE);
    return (this.made[name] = b);
  }
  /** Where a sound comes from: −1 left … 1 right, or a direction as the head has it, x to the right and z to the back. In a headset that is heard all round. */
  side(at, to) {
    const all = Array.isArray(at), p = all && this.worn ? new PannerNode(this.ctx, { panningModel: 'HRTF', rolloffFactor: 0, positionX: at[0], positionY: at[1], positionZ: at[2] }) : new StereoPannerNode(this.ctx, { pan: all ? 0.85 * at[0] : at });
    p.connect(to); return p;
  }
  loop(type, frequency, Q) {
    const s = new AudioBufferSourceNode(this.ctx, { buffer: this.noise, loop: true }), f = new BiquadFilterNode(this.ctx, { type, frequency, Q }), g = new GainNode(this.ctx, { gain: 0 });
    s.connect(f).connect(g).connect(this.mix);
    s.start();
    return { f: f.frequency, g: g.gain };
  }

  /** `slow`: 0 real light … 1 as slow as it gets. */
  set mood(slow) { this.dark?.frequency.setTargetAtTime(2600 - 1900 * slow, this.ctx.currentTime, 1.5); this.low = slow; }
  compose() {
    const { ctx } = this;
    if (ctx.state !== 'running' || document.hidden) { this.was = -1; return; }
    const now = performance.now(); if (ctx.currentTime !== this.was) { this.was = ctx.currentTime; this.moved = now; } this.stuck = now - this.moved > 2500; if (this.stuck) return;
    if (this.next < ctx.currentTime) this.next = ctx.currentTime + 0.1;
    while (this.next < ctx.currentTime + 3) { this.chord(this.next); this.next += BAR; }
  }
  chord(t) {
    const root = this.root = ROOTS[this.bar++ % ROOTS.length] - ((this.low ?? 0) > 0.75 ? 5 : 0);
    [[root + 36 > 44 ? root + 24 : root + 36, 0.12, 0], [root + 48, 0.05, -0.2], [root + 52, 0.045, 0.5], [root + 55, 0.05, -0.55], [root + 59, 0.035, 0.3], [root + 62, 0.04, -0.3]].forEach(([n, loud, pan]) => {
      for (const s of [-4, 4]) this.note(t + between(0, 1.4), n, loud * 0.55, { attack: 5, hold: 7, release: 6, detune: s, pan, to: this.dark });
    });
    for (let s = t + between(5, 8); s < t + BAR; s += between(1.6, 4.5)) this.bell(s, root + [64, 67, 71, 74, 79][Math.floor(Math.random() * 5)] + 12, between(0.012, 0.034), this.music);
  }
  note(t, n, loud, { attack = 0.01, hold = 0, release = 1, detune = 0, pan = 0, to = this.mix, type = 'sine', wet = 0 } = {}) {
    const { ctx } = this, g = new GainNode(ctx, { gain: 0 }), p = this.side(pan, to), o = new OscillatorNode(ctx, { type, frequency: hz(n), detune });
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + attack); g.gain.setTargetAtTime(0, t + attack + hold, release / 4);
    o.connect(g).connect(p); if (to === this.dark || to === this.music) this.bent.connect(o.detune);
    if (wet) p.connect(new GainNode(ctx, { gain: wet })).connect(this.wet);
    o.start(t); o.stop(t + attack + hold + release * 2);
    return o;
  }
  bell(t, n, loud, to = this.mix) {
    const own = to === this.music ? 0.6 : 1, o = this.note(t, n, loud, { attack: 0.02, release: 4, pan: between(-0.7, 0.7), wet: 1.6 * own, to });
    this.note(t, n + 19.02, loud * 0.18, { attack: 0.01, release: 1.2, wet: own, to });
    return o;
  }
  /** All music higher or lower by `cents`: as light slows down it dips a little, and for someone who falls into a hole the world outside sinks for good. */
  bend(cents, time = 0.12) { this.bent?.offset.setTargetAtTime(cents, this.ctx.currentTime, time); }
  /** Silence for `time` s, and then the music from its beginning. */
  pauseMusic(time) {
    if (!this.ctx) return;
    this.low = 0.2; this.band(); this.bar = 0; this.next = this.ctx.currentTime + time; this.bend(0);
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
    const { ctx } = this, t = ctx.currentTime + after, side = this.side(pan, this.mix), s = new AudioBufferSourceNode(ctx, { buffer: this.noise, loop: true }), f = new BiquadFilterNode(ctx, { type, frequency: f0, Q }), g = new GainNode(ctx, { gain: 0 });
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + attack); g.gain.exponentialRampToValueAtTime(1e-4, t + time);
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + time);
    s.connect(f).connect(g).connect(side); side.connect(new GainNode(ctx, { gain: wet })).connect(this.wet);
    s.start(t, Math.random() * 2); s.stop(t + time);
  }
  /** A foot comes down, the left one and then the right one: on `stone`, `grass` or `wood`. */
  step(fast, on = 'stone') {
    const pan = (this.foot = -(this.foot ?? 0.12)), k = (on === 'grass' ? 0.22 : 0.38) * (0.8 + 0.5 * fast) * between(0.8, 1.15) /* soft: one hears hundreds of them */, d = between(0.9, 1.12);
    if (on === 'grass') { this.burst(0.28 * k, 1500 * d, 520, 0.17, { type: 'bandpass', Q: 0.7, attack: 0.035, wet: 0.02, pan }); this.burst(0.5 * k, 210, 90, 0.10, { wet: 0, pan }); return; }
    if (on === 'wood') { this.burst(3.2 * k, 240 * d, 190, 0.16, { type: 'bandpass', Q: 5, attack: 0.003, wet: 0.16, pan }); this.burst(0.55 * k, 1300 * d, 700, 0.04, { type: 'bandpass', attack: 0.002, wet: 0.1, pan }); return; }
    this.burst(1.1 * k, 430 * d, 130, 0.09, { attack: 0.003, wet: 0.10, pan }); this.burst(0.28 * k, 2300 * d, 1100, 0.045, { type: 'bandpass', Q: 0.8, attack: 0.002, after: 0.012, wet: 0.12, pan });
  }
  /** A heavy door of boards, slammed: the blow, the crack of the wood, the frame that takes it, and the rattle after. */
  slam(loud = 1, pan = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, hit = { pan, attack: 0.002, type: 'bandpass' }, o = this.note(t, 38, 0.7 * loud, { attack: 0.002, release: 0.30, pan, wet: 0.2 });
    o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.12);
    this.burst(5.4 * loud, 640, 330, 0.55, { ...hit, Q: 1.1, wet: 0.22 }); // boards
    this.burst(4.0 * loud, 1500, 800, 0.24, { ...hit, Q: 0.9, wet: 0.25 }); // the crack; and small loudspeakers have only this
    this.burst(2.2 * loud, 3600, 2000, 0.09, { ...hit, Q: 0.7, wet: 0.3 });
    [0.085, 0.150, 0.205, 0.250].forEach((after, i) => this.burst(3.6 * loud * 0.6 ** i, between(1000, 1600), 500, 0.13, { ...hit, Q: 2, wet: 0.2, after }));
  }
  /** A thread that tears. */
  snap(loud = 1, pan = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, o = this.note(t, 88, 0.30 * loud, { attack: 0.001, release: 0.5, pan, wet: 0.8, type: 'triangle' });
    o.frequency.setValueAtTime(1500, t); o.frequency.exponentialRampToValueAtTime(170, t + 0.35);
    this.burst(4.2 * loud, 2600, 1300, 0.10, { type: 'bandpass', Q: 0.9, wet: 0.5, pan, attack: 0.001 });
  }
  launch() { this.burst(0.8, 2400, 300, 0.45, { type: 'bandpass', wet: 0.5 }); this.burst(0.9, 180, 60, 0.16, { attack: 0.003 }); }
  thud() { this.burst(2.6, 160, 45, 0.5); this.burst(0.9, 620, 180, 0.18, { attack: 0.003 }); }
  /** A new line to read: the knock of the ride through MAIA (foley.js there), and as loud. No two of its tones are in a simple ratio, so it is no note of the music. */
  read(loud = 0.46) {
    const { ctx } = this; if (!ctx) return;
    if (this.knock?.sampleRate !== ctx.sampleRate) {
      const rate = ctx.sampleRate, d = (this.knock = new AudioBuffer({ length: Math.round(0.2 * rate), sampleRate: rate })).getChannelData(0);
      for (let i = 0; i < d.length; i++) { const t = i / rate; for (const [f, a, fade] of [[1180, 0.55, 48], [1990, 0.3, 90], [590, 0.45, 32], [3350, 0.2, 500]]) d[i] += a * Math.sin(2 * Math.PI * f * t) * Math.exp(-fade * t); d[i] *= Math.min(1, i / (0.0003 * rate)); }
    }
    const s = new AudioBufferSourceNode(ctx, { buffer: this.knock }); s.connect(new GainNode(ctx, { gain: loud })).connect(this.out); s.start(ctx.currentTime + 0.005);
  }
  click() { if (this.ctx) this.note(this.ctx.currentTime, 84, 0.13, { attack: 0.004, release: 0.15 }); }
  /** Light goes past an orb of the slider: `k`, 0 real light … 1 as slow as it gets. */
  notch(k) { if (this.ctx) this.note(this.ctx.currentTime, 98 - 36 * k, 0.09 + 0.08 * k, { attack: 0.003, release: 0.09, type: 'triangle' }); }
  /** What one expected was right, or it was something else. It never scolds. */
  answer(right) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.05, r = (this.root ?? 2) + 60;
    if (right) { this.bell(t, r + 7, 0.07); this.bell(t + 0.11, r + 14, 0.08); } else this.note(t, r - 5, 0.13, { attack: 0.02, release: 0.5, wet: 0.5 });
  }
  /** Something is done: the chord that is played just now, upward. `all`: a whole chapter. */
  well(all = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.05, r = (this.root ?? 2) + 60;
    (all ? [0, 7, 11, 14, 19, 23, 26] : [7, 11, 14, 19]).forEach((d, i) => this.bell(t + i * (all ? 0.13 : 0.09), r + d, 0.085));
    if (all) for (const d of [-24, -12, -5]) this.note(t + 0.1, r + d, 0.10, { attack: 0.5, hold: 0.8, release: 3, wet: 0.6 });
  }
  /** The chord that is played just now, all at once, and it fades: `up` half tones higher. */
  swell(up) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.02, r = (this.root ?? 2) + 60 + up; [0, 7, 11, 14].forEach((d, i) => this.note(t + 0.05 * i, r + d, up < 0 ? 0.13 : 0.07, { attack: 0.35, hold: 0.6, release: 3.5, pan: [0, -0.4, 0.4, 0][i], wet: 0.7 }));
  }
  /** The dark between two places: a breath in, and out on the other side. `short`: only to another point of view. */
  away(short) { this.burst(short ? 0.22 : 0.35, 260, 620, short ? 1.1 : 1.9, { type: 'bandpass', Q: 0.8, attack: short ? 0.33 : 0.55, wet: 0.7 }); }
  /** A sound that is made already, `rate` times as fast. */
  play(name, loud, rate = 1, at = 0, { after = 0, wet = 0.5 } = {}) {
    if (!this.ctx) return;
    const { ctx } = this, t = ctx.currentTime + after, s = new AudioBufferSourceNode(ctx, { buffer: this.sample(name), playbackRate: rate }), g = new GainNode(ctx, { gain: loud }), p = this.side(at, this.mix);
    s.connect(g).connect(p); p.connect(new GainNode(ctx, { gain: wet })).connect(this.wet); s.start(t);
  }
  /** A clock strikes the note `n`. */
  strike(n, loud, rate = 1, at = 0, after = 0) { this.play('bell', loud, (rate * hz(n)) / A, at, { after, wet: 0.7 }); }
  /** The works of a clock, near by; and of one that was thrown, `rate` times as fast as mine: lower, and less often. */
  tick(loud, rate = 1, at = 0) { if (this.ctx) this.note(this.ctx.currentTime, 88 + 12 * Math.log2(rate), 0.20 * loud, { attack: 0.002, release: 0.07, pan: at, wet: 0.25 }); }
  /** A bird, high up. */
  chirp(loud, rate = 1, at = 0) {
    if (!this.ctx) return;
    const { ctx } = this, t = ctx.currentTime + 0.02, n = 2 + Math.floor(Math.random() * 4), f = between(2500, 3300) * rate, o = new OscillatorNode(ctx, { frequency: f }), g = new GainNode(ctx, { gain: 0 }), p = this.side(at, this.mix);
    o.connect(g).connect(p); p.connect(new GainNode(ctx, { gain: 0.5 })).connect(this.wet); o.start(t); o.stop(t + n * 0.17 / rate + 0.2);
    for (let i = 0; i < n; i++) { const a = t + (i * between(0.13, 0.17)) / rate, l = 0.085 / rate; o.frequency.setValueAtTime(f * between(1.0, 1.15), a); o.frequency.exponentialRampToValueAtTime(f * between(1.25, 1.5), a + l * 0.5); o.frequency.exponentialRampToValueAtTime(f * 0.95, a + l); g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(loud, a + l * 0.3); g.gain.linearRampToValueAtTime(0, a + l); }
  }
  /** Grains of ice on the hull. */
  ice(loud, n = 1) { for (let i = 0; i < n; i++) { const f = between(2600, 7000); this.burst(loud * between(0.4, 1), f, f * 0.8, between(0.02, 0.05), { type: 'bandpass', Q: 7, attack: 0.001, wet: 0.5, pan: between(-0.9, 0.9), after: Math.random() * 0.06 * n }); } }
  /** Something falls in on itself. */
  collapse(time, mine) {
    if (!this.ctx) return;
    this.burst(mine ? 0.8 : 0.55, 60, mine ? 900 : 400, time, { Q: 3, wet: 0.8 });
    const t = this.ctx.currentTime, o = this.note(t, 45, 0.30, { attack: time * 0.7, release: 3, wet: 0.8 });
    o.frequency.setValueAtTime(hz(57), t); o.frequency.exponentialRampToValueAtTime(hz(21), t + time);
    for (const d of [-9, 9]) { const q = this.note(t, 76, 0.05, { attack: time * 0.6, release: 3, wet: 1, detune: d }); q.frequency.setValueAtTime(hz(81), t); q.frequency.exponentialRampToValueAtTime(hz(52), t + time); } // for small loudspeakers, which have nothing of that
  }
  /** Something that goes on sounding while it is near, and has to be told of in every frame. Far away it costs nothing. */
  voice(name, loud, rate = 1, at = 0) {
    if (!this.ctx || !(loud >= 1e-3) || ![rate].concat(at).every(Number.isFinite)) return;
    const { ctx } = this, t = ctx.currentTime; let v = this.voices[name];
    if (v && v.worn !== this.worn) { this.end(v); v = null; }
    if (!v) { const s = new AudioBufferSourceNode(ctx, { buffer: this.sample(name), loop: true, playbackRate: rate }), g = new GainNode(ctx, { gain: 0 }), p = this.side(at, this.mix); s.connect(g).connect(p); s.start(); v = this.voices[name] = { s, g, p, worn: this.worn }; }
    v.kept = true; v.g.gain.setTargetAtTime(loud, t, 0.08); v.s.playbackRate.setTargetAtTime(rate, t, 0.04);
    if (v.p.pan) v.p.pan.setTargetAtTime(Array.isArray(at) ? 0.85 * at[0] : at, t, 0.05); else ['X', 'Y', 'Z'].forEach((k, i) => v.p[`position${k}`].setTargetAtTime(at[i], t, 0.05));
  }
  end(v) { const t = this.ctx.currentTime; v.g.gain.setTargetAtTime(0, t, 0.12); v.s.stop(t + 0.8); }
  /** Every frame. */
  hear({ wind = 0, thrust = 0, ship = false, idle = true, shift = 1 }) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, to = (p, v, k = 0.15) => p.setTargetAtTime(v, t, k), on = ship ? (idle ? 1 : 0.25) : 0;
    to(this.air.g, ship ? 0.03 * on + 0.18 * thrust : 0.002 + 0.018 * wind * wind); to(this.air.f, ship ? 480 + 420 * thrust : 240 + 260 * wind); // a breath of air: more of it is only a hiss
    to(this.engine.g, 0.09 * on + (ship ? 0.62 * thrust : 0)); to(this.engine.f, 85 + 230 * thrust);
    this.hum.forEach((h, i) => { to(h.g, [0.050, 0.028, 0.016][i] * (on + (ship ? 1.4 * thrust : 0)), 0.35); to(h.o.frequency, [41, 82.6, 247][i] * (1 + 0.22 * thrust) * shift, 0.4); });
    for (const k in this.voices) { const v = this.voices[k]; if (v.kept) v.kept = false; else { this.end(v); delete this.voices[k]; } }
  }
}
