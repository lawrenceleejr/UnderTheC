// What there is to hear where one is, and from where. In air a sound goes at 340 m/s, and where light is slower than that,
// nothing can go so fast. So here all that one hears comes with the light, as by radio: as late as one sees it, from where one
// sees it, and with its pitch shifted by the same Doppler factor as the colors. Nobody is told of this; one can find out.
import { Quaternion, Vector3 } from 'three';
import * as R from './relativity.js';
import { rel, day } from './glsl.js';
import { BARN } from './barn.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
/** Half tones above the chord that is played: the clock tower; the seven clocks of the avenue; above the two sheds; far out in the country; on the barn. */
const NOTES = [-24, 0, 4, 7, 11, 14, 16, 19, -5, -1, -17, -13, -10, 23, 26];
/** How much there is of Saturn's rings, at r of its radii: as in space.js, without the fine lines. */
const ringAt = (r) => (r < 1.24 ? 0 : r < 1.53 ? 0.25 : r < 1.95 ? 1 : r < 2.02 ? 0.05 : r < 2.27 ? 0.6 : r > 2.6 && r < 4.6 ? 0.08 : 0);

export class Ears {
  s = null; dark = 1; mode = null; cents = 0;
  call = null; // one clock has struck, and the others answer
  armed = true; since = 0; bird = 4; rang = -1e9;

  constructor(game) { this.game = game; }

  /** What one walks on there. */
  floor(x, z) {
    if (Math.abs(x - BARN.x) < BARN.long / 2 + 0.2 && Math.abs(z - BARN.z) < BARN.wide / 2 + 0.2) return 'wood';
    const { track, plaza } = this.game.town.info;
    return (Math.abs(x) < 7.6 && z < 36 && z > -30) || Math.hypot(x - plaza[0], z - plaza[1]) < 24 || Math.abs(z - track) < 1.7 ? 'stone' : 'grass';
  }

  /** In the axes of the head: where something at r, from the head, is seen, for someone who moves with `beta`. */
  from(r, beta = this.game.walk.beta.toArray()) {
    const { game } = this, { headset, camera, rig, space } = game, sky = game.mode === 'fly' || game.mode === 'end';
    if (!Array.isArray(r)) r = [r.x, r.y ?? 0, r.z];
    _q.copy(headset.session ? headset.look : camera.quaternion); if (sky) _q.premultiply(space.turn); else if (headset.session) _q.premultiply(rig.quaternion);
    return _v.set(...(sky || rel.uSee.value > 0.5 ? R.seen(r, beta) : r)).normalize().applyQuaternion(_q.invert()).toArray();
  }

  /** Every frame, after all has moved. `run`: s of the game, 0 while it stands still. */
  step(run, dt) {
    const { game } = this, { sound, space, headset, ride } = game;
    sound.worn = !!headset.session;
    if (!sound.ctx) { this.mode = game.mode; this.dark = game.dark; this.s = game.s; return; }
    const darker = game.dark < this.dark; if (darker && !this.darker && game.dark > 0) sound.away((this.dark - game.dark) / dt > 2.4); this.darker = darker;
    if (game.mode === 'end' && this.mode !== 'end') sound.rest(4.5); // after the collapse
    // The slider goes past an orb.
    if (this.mode !== game.mode || ride.on || game.since < 0.4 || game.dark < 0.9) this.s = game.s;
    else if (Math.abs(game.s - this.s) > 0.96) { this.s = Math.round(game.s); sound.notch(game.s / game.most()); headset.knock(0.12, 8); }
    this.mode = game.mode; this.dark = game.dark;
    // For someone who falls from rest, light from the world behind is shifted by 1/(1 + √(rs/R)): by half at the edge.
    const cents = game.mode === 'fly' && space.inside ? -1200 * Math.log2(1 + 1 / Math.sqrt(space.inside.R)) : clamp(140 * Math.log(game.aim / game.c), -160, 160);
    if (Math.abs(cents - this.cents) > 2) sound.bend(this.cents = cents, space.inside ? 0.5 : 0.1);
    if (game.mode === 'walk' || game.mode === 'title') this.town(run); else if (game.mode === 'fly') this.sky(run); else this.call = null;
  }

  /* ---------- in the town ---------- */
  /** Of something at rest at x: how far it is, the moment of the town that is heard now, the shift, and where it is heard. */
  of(x) {
    const { walk, town, c } = this.game, h = rel.uHead.value, b = walk.beta.toArray(), r = [x[0] - h.x, x[1] - h.y, x[2] - h.z], far = R.len(r), see = rel.uSee.value > 0.5;
    return { r, far, t: town.time + (see ? -far : R.dot(r, b)) / c, D: see ? R.doppler(R.unit(r), b) : 1 / walk.gamma };
  }
  /** The same for what goes along line i of the town: 0 the tram, 1 to 3 the birds. */
  on(i) {
    const { walk, town, c } = this.game, h = rel.uHead.value, l = town.lines[i], B = l.w / Math.sqrt(c * c + l.w * l.w), d = l.d.toArray(), v = R.mul(d, B), b = walk.beta.toArray();
    const now = R.add([l.x.x - h.x, l.x.y - h.y, l.x.z - h.z], d, town.way[i]), see = rel.uSee.value > 0.5;
    const r = see ? R.late(now, v) : R.add(now, v, R.dot(now, b) / (1 - R.dot(v, b))), far = R.len(r), n = R.mul(r, -1 / (far || 1)); // n: the way of the light
    const D = (walk.gamma / R.gammaOf(v)) * (see ? 1 - R.dot(n, b) : 1) / (see ? 1 - R.dot(n, v) : walk.gamma ** 2 * (1 - R.dot(v, b)));
    const way = R.dot(R.add(r, now, -1), d) + town.way[i]; // where on its line it was
    return { r, far, D, near: clamp((l.L / 2 - Math.abs(way)) / 12, 0, 1), closer: R.dot(r, v) < 0 };
  }
  get posts() {
    if (this.all) return this.all;
    const all = []; // the faces of one clock belong together
    for (const { x, r } of this.game.town.info.clocks) { const p = all.find((q) => Math.hypot(q.x[0] - x[0], q.x[2] - x[2]) < 5.2); if (p) { p.x = R.add(R.mul(p.x, p.n / (p.n + 1)), x, 1 / (p.n + 1)); p.n++; } else all.push({ x: [...x], n: 1, r }); }
    all.forEach((p, i) => { p.note = NOTES[i % NOTES.length]; p.reach = p.n > 2 ? 5 : p.r > 1 ? 3.2 : p.x[1] > 4 ? 2.2 : 1.5; });
    return (this.all = all);
  }
  town(run) {
    const { game } = this, { sound, town, walk, ride } = game, x = walk.x, home = game.mode === 'title';
    if (!town.info || !run) return;
    this.since += run;
    const tram = this.on(0), near = (tram.near * clamp(tram.D, 0.5, 1.7)) / Math.max(1, tram.far / 5);
    if (tram.far < 70) sound.voice('tram', 0.22 * near, clamp(tram.D, 0.05, 8), this.from(tram.r));
    // It rings for someone on the rails.
    if (!home && !ride.on && tram.closer && tram.far > 4 && tram.far < 32 && tram.near > 0.5 && Math.abs(x.z - town.info.track) < 1.6 && this.since - this.rang > 14) { this.rang = this.since; for (const k of [0, 0.32]) sound.strike(83, 0.20, tram.D, this.from(tram.r), k / tram.D); game.headset.knock(0.25, 40); }
    if ((this.bird -= run) < 0) {
      this.bird = 5 + 11 * Math.random(); const b = this.on(1 + Math.floor(3 * Math.random()));
      if (b.near > 0.5 && b.far < 60) sound.chirp((0.30 / Math.max(8, b.far)) * b.near, clamp(b.D, 0.1, 4), this.from(b.r));
    }
    if (home) return;
    const orb = town.orbs.reduce((a, o) => { const d = o.left ? Math.hypot(o.x.x - x.x, o.x.z - x.z) : 9; return d < a.d ? { d, o } : a; }, { d: 6 });
    if (orb.o) { const o = this.of(orb.o.x.toArray()); sound.voice('orb', 0.055 * (1 - orb.d / 6) ** 2, clamp(o.D, 0.2, 5) * this.tuned, this.from(o.r)); }
    this.clocks(town, x);
  }
  /** What an orb hums is the fifth of the chord that is played. */
  get tuned() { return 2 ** ((((this.game.sound.root ?? 2) + 7 - 9 + 18) % 12 - 6) / 12); }

  /** Clocks tick for who is beside them, and the tower strikes the quarters and the hour. Walk right up to one and it strikes, and a flash goes out
   *  from it; each of the others answers when the light of that has got there, and one hears it when the light of that is back. So the slower light is, the longer the tune. */
  clocks(town, x) {
    const { game, posts } = this, { sound, c } = game, heard = posts.map((p) => this.of(p.x)), T = (t) => (t + rel.uDay.value + (t < rel.uZero.value.x ? rel.uZero.value.y : 0) + 86400) % 43200;
    const strike = (i, loud) => { const o = heard[i]; sound.strike((sound.root ?? 2) + 60 + posts[i].note, (loud * clamp(o.D, 0.4, 1.6)) / (1 + o.far / 14), clamp(o.D, 0.06, 8), this.from(o.r)); };
    const at = heard.reduce((a, o, i) => (o.far < heard[a].far ? i : a), 0), now = [T(heard[0].t), T(heard[at].t)], [tower, tick] = now.map((b, k) => { const a = this.last?.[k] ?? b; return b < a - 40000 ? [a - 43200, b] : [a, b]; });
    if (this.at === at && tick[1] > tick[0] && tick[1] - tick[0] < 1 && Math.floor(tick[1]) > Math.floor(tick[0]) && heard[at].far < 5) sound.tick(0.34 * (1 - heard[at].far / 5), clamp(heard[at].D, 0.2, 4), this.from(heard[at].r));
    if (tower[1] > tower[0] && tower[1] - tower[0] < 1 && !game.ride.on) {
      const q = Math.floor(tower[1] / 900), n = q % 4 || (q / 4) % 12 || 12, gap = q % 4 ? 1.1 : 1.8, k = tower.map((t) => Math.floor((t - q * 900) / gap));
      if (k[1] > k[0] && k[1] < n) strike(0, 0.5);
    }
    this.last = now; this.at = at;
    const near = posts.findIndex((p) => Math.hypot(p.x[0] - x.x, p.x[2] - x.z) < p.reach);
    if (near < 0) { if (this.since - (this.struck ?? -99) > 12) this.armed = true; } else if (this.armed && !this.call && !game.ride.on && !game.lesson) {
      this.armed = false; this.struck = this.since; this.call = { near, t: town.time, told: new Set() }; game.calls = (game.calls ?? 0) + 1;
      town.flash({ x: posts[near].x[0], y: posts[near].x[1], z: posts[near].x[2] }, town.time);
    }
    if (!this.call) return;
    const { near: i, t, told } = this.call;
    posts.forEach((p, k) => { if (told.has(k) || heard[k].t < t + R.len(R.add(p.x, posts[i].x, -1)) / c) return; told.add(k); strike(k, k === i ? 0.30 : 0.42); if (k === i) game.headset.knock(0.3, 40); });
    if (told.size === posts.length || town.time < t) this.call = null;
  }

  /* ---------- in space ---------- */
  sky(run) {
    const { game } = this, { sound, space: s, headset } = game; if (!run || !s.bodies) return;
    const here = s.here(), b = R.mul(s.u, 1 / here.g), off = s.watch || s.inside || s.heavy;
    // The clock one has thrown, and one's own ship as others see it fall: both tick slower and lower, and there is a last tick, but nobody can say that it is the last.
    const { probe } = s, p = probe.seen && !probe.done && !off ? probe.seen : null, w = s.watch ? s.fall : null;
    const tau = p ? 2 * p.tau : w ? 3 * w.own : null;
    if (tau !== null && this.tau !== null && tau > this.tau && tau - this.tau < 1) {
      const rate = w ? 1 / w.slower : (tau - this.tau) / 2 / run, k = 1 - Math.exp(-run * 8); this.rate = this.rate ? this.rate + (rate - this.rate) * k : rate;
      if (Math.floor(tau) > Math.floor(this.tau) && this.rate > 0.03) { const r = p ? R.add(p.x, s.x, -1) : R.add(s.watch.b.x, s.x, -1); sound.tick(p ? 0.9 / (1 + 0.12 * R.len(r)) : 0.6, clamp(this.rate, 0.03, 4), this.from(r, b)); }
    } else if (tau === null) this.rate = 0;
    this.tau = tau;
    if (off) { this.side = 0; return; }
    const o = s.dark ? null : s.orbs()[0];
    if (o) { const r = R.add(o.x, s.x, -1), d = R.len(r); if (d < 4) sound.voice('orb', 0.055 * (1 - d / 4) ** 2, clamp(R.doppler(R.unit(r), b), 0.2, 5) * this.tuned, this.from(r, b)); }
    // Through the rings of Saturn: their ice on the hull.
    const saturn = s.bodies.find((q) => q.kind === 0), d = saturn && !s.dark ? R.add(s.x, saturn.x, -1) : [0, 9, 0], far = Math.hypot(d[0], d[2]), ring = saturn && far > 2.9 * saturn.rs ? ringAt(far) : 0, side = Math.sign(d[1]);
    if (ring && this.side && side !== this.side && Math.abs(d[1]) < 0.5) { sound.ice(1.5, Math.ceil(16 * ring)); headset.knock(0.2 * ring, 120); game.iced = (game.iced ?? 0) + 1; } else if (ring && Math.abs(d[1]) < 0.06 && Math.random() < 22 * ring * run) sound.ice(0.8);
    this.side = side;
  }
  /** The thrown clock has hit something. */
  hit({ name }) { const { sound, headset } = this.game; if (/bowling/.test(name)) { sound.pins(); headset.knock(0.6, 60); } else sound.thud(); }
}
const _q = new Quaternion(), _v = new Vector3();
