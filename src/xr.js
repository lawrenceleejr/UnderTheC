// In a headset: both hands, the instruments on the left wrist, and words that keep in front of you.
// No blur, no flares, no swaying of the head in here: one's own eyes and neck do that.
import { CapsuleGeometry, CylinderGeometry, Group, Matrix4, Mesh, MeshBasicMaterial, Quaternion, SphereGeometry, Vector3, Vector4 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { chart, fall, matrix, metric, paint, race, watch } from './hud.js';
import { SCREENS } from './cabin.js';
import { controller } from './controller.js';
import { hand } from './hands.js';
import { Helm, leaning } from './helm.js';
import { Tips } from './tips.js';
import { shine } from './lamps.js';
import { Tunnel } from './comfort.js';
import { Neck } from './walk.js';
import { Pinch } from './pinch.js';
import { numbers, times } from './screens.js';
import { covers, face, meets, menu, overlap, pane, sheet as plane, words as write } from './sheet.js';

/** The arrow of the whole game, in rods, along x. */
const arrow = () => mergeGeometries([[0, 0, 0.05, 0], [0.0147, 0.0115, 0.0325, -Math.PI / 4], [0.0147, -0.0115, 0.0325, Math.PI / 4]].map(([x, y, l, a]) => new CapsuleGeometry(0.0052, l, 4, 8).rotateZ(Math.PI / 2 + a).translate(x, y, 0)));
/** A dark sheet to write on. */
function back({ g, canvas }, h) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); g.fillStyle = 'rgba(14,12,11,0.84)'; g.beginPath(); g.roundRect(0, 0, canvas.width, h, 40); g.fill(); }

export class Headset {
  session = null;
  seat = new Vector3(0, 1.2, 0); // where the head is while one sits still
  head = new Vector3(); look = new Quaternion(); neck = new Neck();
  view = new Vector4(-1, 1, -1, 1);
  move = { x: 0, y: 0, z: 0, roll: 0 }; turn = { x: 0, y: 0 }; boost = false; light = 0;
  tools = new Group();
  was = {}; helm = new Helm(); aboard = false; // whether one sits in the ship, where there is a stick and a lever
  clear = false; // nothing but the speed of light
  bare = false; // nothing but words: on the ride

  constructor(renderer, act) {
    this.renderer = renderer; this.act = act;
    this.wrist = plane(0.27, 0.18, 1380, 920, 0.65); // readings, at the right hand
    this.dash = Object.fromEntries(Object.entries(SCREENS).map(([k, { w, h }]) => { const m = plane(w, h, k === 'mid' ? 1000 : 1380, Math.round(((k === 'mid' ? 1000 : 1380) * h) / w), k === 'mid' ? 0.8 : 0.62); m.material.depthTest = true; m.renderOrder = 30; m.glass = true; return [k, m]; })); // and in the ship, behind the bezels of its dashboard
    this.race = plane(1.15, 0.38, 1380, 456, 0.6); this.fall = plane(1.15, 0.61, 1380, 732, 0.6);
    this.chart = plane(0.62, 0.56, 1000, 903, 0.8);
    this.words = plane(1.5, 0.64, 1500, 640); this.words.renderOrder = 41.5; // over all that a hand holds
    this.menu = plane(1.28, 1.246, 1500, 1460); this.menu.visible = false; this.menu.renderOrder = 42;
    this.tab = plane(0.27, 0.1026, 1000, 380, 0.7); // at the left hand: the speed of light, and the menu
    this.bar = plane(0.75, 0.285, 1000, 380, 0.8); this.bar.visible = false; // on the ride: the speed of light, under the words
    this.credits = plane(1.1, 0.88, 1400, 1120, 0.9); this.credits.visible = false; this.cast = false; // at the end of the ride
    this.ray = new Mesh(new CylinderGeometry(0.0014, 0.0022, 1, 8).rotateX(-Math.PI / 2).translate(0, 0, -0.5), new MeshBasicMaterial({ color: 0xffc46b, transparent: true, opacity: 0.8, depthTest: false, toneMapped: false })); this.ray.renderOrder = 43;
    this.dot = new Mesh(new SphereGeometry(0.008, 16, 12), new MeshBasicMaterial({ color: 0xffffff, depthTest: false, toneMapped: false, transparent: true })); this.dot.renderOrder = 44;
    this.hands = { left: controller('left', 'Y  Menu', 'X  Light travel time', 'Trigger  Faster light'), right: controller('right') };
    this.tips = { left: new Tips('left', this.hands.left), right: new Tips('right', this.hands.right) };
    this.own = { left: hand('left'), right: hand('right') }; this.pinches = { left: new Pinch(), right: new Pinch() }; // without controllers: your hands
    this.tunnel = new Tunnel();
    this.words.material.opacity = 0;
    this.pointer = new Mesh(arrow(), new MeshBasicMaterial({ color: 0xffc46b, transparent: true, opacity: 0.85, depthTest: false }));
    this.pointer.renderOrder = 41;
    this.star = ['one star', 'the same star'].map((name) => { // rings around two places in the sky
      const m = plane(3, 2, 384, 256), { g } = m; g.strokeStyle = g.fillStyle = '#ffc46b'; g.lineWidth = 3; g.beginPath(); g.arc(192, 128, 48, 0, 6.2832); g.stroke(); g.font = '400 30px Inter, sans-serif'; g.textAlign = 'center'; g.fillText(name, 192, 58); m.map.needsUpdate = true; m.visible = false; return m;
    });
    this.tools.add(...this.star, this.wrist, this.words, this.race, this.fall, this.chart, this.pointer, this.menu, this.tab, this.bar, this.credits, this.ray, this.dot, this.hands.left, this.hands.right, this.hands.left.label, this.hands.right.label, this.tips.left, this.tips.right, this.own.left, this.own.right, this.tunnel, ...Object.values(this.dash));
  }

  async supported() { try { return !!(await navigator.xr?.isSessionSupported('immersive-vr')); } catch { return false; } }

  async start(ended) {
    const session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking', 'layers'] });
    this.session = session; this.fresh = true; this.was = {}; this.aims = {}; this.hand = 'right'; this.clear = false; this.helm.drop(); this.toggle(false);
    this.renderer.xr.setReferenceSpaceType('local-floor'); this.renderer.xr.setReferenceSpace(null);
    this.off = this.seen = 0; this.done = false; this.paused = false; session.addEventListener('visibilitychange', () => { const now = session.visibilityState; this.paused = now !== 'visible'; if (now === 'hidden') this.off = performance.now(); this.onlook?.(now !== 'hidden'); }); // hidden: nobody wears it; blurred: the menu of the headset itself is in front
    session.addEventListener('end', () => { this.session = null; ended(); });
    // A hand has no buttons but the pinch. It presses what the laser is on, or takes hold of a stick in the air (pinch.js); a short one of the right hand means yes.
    this.pinched = {}; for (const on of [true, false]) session.addEventListener(on ? 'selectstart' : 'selectend', (e) => {
      const { hand, handedness: k } = e.inputSource, pinch = this.pinches[k]; if (!hand || !pinch) return;
      if (on) { this.pinched[k] = !!this.hits(k) && !!this.pick(k); pinch.hold(!this.pinched[k]); } else { const tap = pinch.hold(false); if (tap && !this.pinched[k] && k === 'right') this.pick(k); this.pinched[k] = false; }
    });
    try { await this.renderer.xr.setSession(session); } catch (e) { await session.end().catch(() => {}); this.session = null; throw e; }
    // The headset has been told that ahead is somewhere else now: the seat goes there too, and one goes on looking the same way.
    this.renderer.xr.getReferenceSpace().addEventListener?.('reset', () => { if (this.session !== session) return; this.renderer.xr.setReferenceSpace(null); this.heading = this.facing; this.moving = true; });
    this.sharp = null; this.edge(0.6);
    const rates = session.supportedFrameRates;
    if (rates?.includes?.(72)) session.updateTargetFrameRate?.(72)?.catch?.(() => {});
  }

  /** Ahead is where one looks now, and the middle is where one sits. */
  center() {
    const { xr } = this.renderer, f = _v.set(0, 0, -1).applyQuaternion(this.look), a = Math.atan2(-f.x, -f.z) / 2;
    xr.setReferenceSpace(xr.getReferenceSpace().getOffsetReferenceSpace(new XRRigidTransform({ x: this.head.x, y: 0, z: this.head.z }, { x: 0, y: Math.sin(a), z: 0, w: Math.cos(a) })));
    this.moving = true;
  }
  /** The same when somebody asks for it: where one looks is ahead from now on, and one goes on looking the same way. */
  recenter() { this.center(); this.heading = this.facing; }
  /** In a new place the cockpit, or the street, is in front of one, also if the chair has turned meanwhile. A glance to the side does not count. */
  ahead() { const f = _v.set(0, 0, -1).applyQuaternion(this.look); if (!this.moving && Math.abs(Math.atan2(-f.x, -f.z)) > 0.6) this.center(); }
  /** Poses and buttons of this frame; false while there are none. */
  read(frame) {
    const space = this.renderer.xr.getReferenceSpace(), pose = space && frame?.getViewerPose(space);
    if (!pose) return false;
    const { position: p, orientation: o } = pose.transform;
    this.head.set(p.x, p.y, p.z); this.look.set(o.x, o.y, o.z, o.w);
    if (this.moving) this.neck.forget(); this.neck.read(this.head, frame.predictedDisplayTime ?? performance.now(), pose.linearVelocity);
    if (this.moving) { this.helm.drop(); /* where it was taken is somewhere else now */ this.moving = false; this.fresh = true; this.placed = null; this.yaw = undefined; this.tunnel.before = null; if (this.menu.visible) this.toggle(true); } else this.heading = null;
    if (this.fresh) { this.seat.copy(this.head); this.fresh = false; }
    if (this.size !== this.sized) { this.sized = this.size; for (const v of pose.views) v.requestViewportScale?.(this.size); }
    // One view that holds those of both eyes, with some room to turn before it is drawn.
    const v = [0, 0, 0, 0];
    for (const { projectionMatrix: m } of pose.views) [(m[8] - 1) / m[0], (m[8] + 1) / m[0], (m[9] - 1) / m[5], (m[9] + 1) / m[5]].forEach((t, i) => { v[i] = i % 2 ? Math.max(v[i], t) : Math.min(v[i], t); });
    this.view.set(...v.map((t) => t * 1.04));
    this.move = { x: 0, y: 0, z: 0, roll: 0 }; this.turn = { x: 0, y: 0 }; this.boost = false; this.light = 0; this.left = this.right = null;
    this.grips = {}; this.busy ??= {}; this.aims = {}; this.held = false;
    const down = [...this.session.inputSources].some((s) => !s.hand && s.gamepad?.buttons.some((b) => b.pressed)); this.any = down && !this.down; this.down = down; // whether somebody has just pressed something, whatever it is; fingers that touch do not count
    const dead = (x = 0) => (Math.abs(x) < 0.15 ? 0 : (x - Math.sign(x) * 0.15) / 0.85);
    for (const k of ['left', 'right']) this.own[k].follow([...this.session.inputSources].find((s) => s.hand && s.handedness === k)?.hand, frame, space);
    for (const s of this.session.inputSources) {
      const grip = s.gripSpace && frame.getPose(s.gripSpace, space);
      if (s.handedness === 'left' && grip) this.left = grip.transform;
      if (s.handedness === 'right' && grip) this.right = grip.transform;
      if (grip && !s.hand) this.grips[s.handedness] = grip.transform;
      const aim = s.targetRaySpace && frame.getPose(s.targetRaySpace, space);
      if (aim) { const { position: a, orientation: b } = aim.transform; this.aims[s.handedness] = [new Vector3(a.x, a.y, a.z), new Vector3(0, 0, -1).applyQuaternion(_q.set(b.x, b.y, b.z, b.w))]; }
      if (s.hand) { this.grasp(s.handedness, grip?.transform.position); continue; }
      const pad = s.gamepad;
      if (!pad) continue;
      this.hands[s.handedness]?.load(s.profiles).catch(() => {}); this.hands[s.handedness]?.feel(pad);
      const on = (i) => pad.buttons[i]?.value ?? 0, x = dead(pad.axes[2]), y = dead(pad.axes[3]);
      const press = (i, what) => { const k = `${s.handedness}${i}`, now = !!pad.buttons[i]?.pressed; if (now && !this.was[k]) { if (typeof what === 'string') this.act(what); else what(); } this.was[k] = now; };
      if (s.handedness === this.hand && !this.helm.held[this.hand] && on(0) > 0.5) this.held = true;
      // The triggers are for light: the right one slows it down, the left one speeds it up. The first thing a trigger does is press what the laser is on.
      const trigger = (way) => { if (on(0) < 0.1) this.busy[s.handedness] = false; else if (!this.busy[s.handedness] && !this.menu.visible && !this.must) this.light += (way * (on(0) - 0.1)) / 0.9; };
      const k = s.handedness, { helm } = this, did = grip && helm.hand(k, this.seat, _v.copy(grip.transform.position), _q.copy(grip.transform.orientation), on(1), this.aboard && !this.bare && !this.menu.visible);
      if (did) this.knock(did === 'take' ? 0.5 : 0.2, 30, k); else if (helm.near[k] && !this.close?.[k]) this.knock(0.15, 12, k); (this.close ??= {})[k] = helm.near[k];
      const has = !!grip && helm.held[k]; if (has) { delete this.aims[k]; const a = helm.at; if (k === 'left') { this.move.z -= a.left; this.boost ||= a.left > 0.97; } else { this.turn.x += a.x; this.turn.y += a.y; } }
      if (s.handedness === 'left') {
        this.move.x += x; this.move.z += y; this.boost ||= on(1) > 0.4 && (!has || Math.hypot(x, y) > 0.3); // the grip of the hand that walks, or A
        press(0, () => { if (this.menu.visible || this.hits('left')?.run /* a slider is for the hand with the laser */) { this.busy.left = true; this.pick('left'); } }); trigger(-1);
        press(3, () => { if (this.bare) return; /* on the ride there are only words */ this.clear = !this.clear; this.tick = 1; this.knock(0.3, 20); }); press(4, 'see'); press(5, 'menu');
      } else {
        this.turn.x += x; if (this.ship) { this.turn.y += y; press(1, () => { if (!has && !helm.near.right) this.act('launch'); }); press(3, 'launch'); }
        press(0, () => { if (this.pick('right', true)) this.busy.right = true; }); trigger(1); this.boost ||= !!pad.buttons[4]?.pressed; press(5, 'mesh');
      }
    }
    for (const k of ['left', 'right']) if (!this.grips[k]) { if (this.helm.held[k]) this.helm.free(k); this.helm.near[k] = false; } // it is out of sight, or was put down
    const most = (o, ...ks) => { for (const k of ks) o[k] = Math.max(-1, Math.min(1, o[k])); }; most(this.move, 'x', 'z'); most(this.turn, 'x', 'y'); // a lever and a thumbstick together are no stronger
    for (const k of ['left', 'right']) if (this.pinches[k].held && ![...this.session.inputSources].some((s) => s.hand && s.handedness === k)) this.pinches[k].hold(false); // it has taken up a controller
    return true;
  }
  /** A pinch of a hand without a controller, which is at `p`: it drags what the laser is on, or pushes a stick. */
  grasp(k, p) {
    if (this.pinched[k] && k === this.hand) this.held = true;
    if (!p || !this.pinches[k]?.held) return;
    const f = _v.set(0, 0, -1).applyQuaternion(this.look), now = performance.now(), was = (this.stirred ??= {})[k] ?? 0, s = this.pinches[k].stick(_w.set(p.x, p.y, p.z), k === 'left' ? 0 /* ahead is the same wherever one looks */ : Math.atan2(-f.x, -f.z), now - was < 400 ? (now - was) / 1000 : 0); this.stirred[k] = now;
    this.air = s; if (k === 'left') { this.move.x += s.x; this.move.z += s.z; this.boost ||= s.fast; } else { this.turn.x += s.x; if (this.ship) this.turn.y -= s.y; }
  }
  /** What the laser of a hand would press. */
  hits(hand) { const was = [this.hand, this.on]; this.hand = hand; this.point(); const hit = this.aims[hand] ? this.on?.zone : null; [this.hand, this.on] = was; return hit; }
  /** Whether the head has come to rest at another height, as when one sits down. */
  moved(dt) {
    const y = this.head.y; this.level ??= y;
    if (Math.abs(y - this.level) > 0.05) { this.level = y; this.still = 0; } else this.still = (this.still ?? 0) + dt;
    if (this.still < 1.2 || Math.abs(y - this.seat.y) < 0.2) return false;
    this.still = 0; return true;
  }
  /** `hand`: only that one. */
  knock(k = 0.5, ms = 60, hand = null) { for (const s of this.session?.inputSources ?? []) if (!hand || s.handedness === hand) s.gamepad?.hapticActuators?.[0]?.pulse?.(k, ms)?.catch?.(() => {}); }

  /** Words, and what one can answer: { label, run }. */
  say(text, actions = [], must = false, formula = false) { this.formula = formula; this.text = text; this.actions = actions; this.must = must; this.words.want = text ? 1 : 0; if (text) write(this.words, text, actions, this.over, formula); else this.words.zones = []; }

  /** At a hand, and turned to you. */
  at(m, hand, side, up) {
    m.position.copy(hand.position); face(m, this.head);
    m.position.add(_v.set(side, up, 0.02).applyQuaternion(m.quaternion)); face(m, this.head); // right and up as you see it
  }
  /** Whether a hand is held up to the face, as one looks at a watch. It has to go down some way before that is over. */
  raise(dt) {
    this.up ??= { left: 0, right: 0 }; // s
    for (const k of ['left', 'right']) {
      const t = this[k]; if (!t) { this.up[k] = 0; continue; }
      _v.copy(t.position).sub(this.head); const on = this.up[k] > 0, near = _v.length() < (on ? 0.66 : 0.56) && _v.y > (on ? -0.24 : -0.18) && _v.y < 0.3;
      this.up[k] = near ? this.up[k] + dt : 0;
    }
  }
  /** What one reads goes first: the names at a hand fade until they are out of its way. But what a raised hand shows one wants to see, and then the words wait. */
  giveWay(dt) {
    const { words, chart, race, fall, menu: open, wrist, tab, hands } = this, seen = (m) => covers(m, this.head, this.look), ease = 1 - Math.exp(-dt * 9);
    const shown = [[wrist, this.up.right], [tab, this.up.left]].filter(([m]) => m.visible).map(([m, up]) => { m.material.opacity += ((up ? 1 : 0) - m.material.opacity) * ease; return up ? seen(m) : null; }).filter(Boolean);
    for (const k of ['left', 'right']) if (this.tips[k].visible && this.up[k]) shown.push(seen(this.tips[k].text));
    const said = words.want ? seen(words) : null; words.aside = !!said && shown.some((a) => overlap(a, said) > (words.aside ? -0.05 : 0));
    for (const m of [chart, race, fall]) if (m.visible) { const b = seen(m), off = !!b && shown.some((a) => overlap(a, b) > 0); m.material.opacity += ((off ? 0.08 : 1) - m.material.opacity) * ease; }
    const first = [...[chart, race, fall, open].filter((m) => m.visible).map(seen), words.visible && !words.aside ? said : null, ...shown].filter(Boolean);
    for (const m of [hands.left.label, hands.right.label]) {
      if (!m.visible) continue;
      { const h = m === hands.left.label ? hands.left : hands.right; h.told ||= this.tips[h === hands.left ? 'left' : 'right'].on > 0.9; if (h.told) { m.visible = false; m.material.opacity = 0; continue; } } // each name stands at its button, as soon as one holds the hand up; who has seen that once knows where to look
      const a = seen(m), gap = m.away ? 0.05 : 0; // rad: it does not flicker at the edge
      m.away = !!a && first.some((b) => overlap(a, b) > -gap);
      m.material.opacity += ((m.away ? 0 : 1) - m.material.opacity) * ease; m.visible = m.material.opacity > 0.03;
    }
  }

  /** A gold ring round the thing on a controller that one is to use: [hand, 'stick', 'low', 'high', 'trigger' or 'grip'], or null. The hand can be 'both'. */
  ringAt(at) { this.ringed = at; for (const k of ['left', 'right']) this.hands[k].point(at?.[0] === k || at?.[0] === 'both' ? at[1] : this.helm.near[k] ? 'grip' : null); }

  /** How coarse the edge of the view may be, 0 to 1; and how long each side of the pictures is, beside the usual.
   *  The cockpit costs the most, and much of it is at the edge. */
  edge(f, size = 1) { this.size = size; if (f !== this.sharp) { this.sharp = f; this.renderer.xr.setFoveation?.(f); } }

  /** The menu, in front of you and then where it is. `rows()` tells what is on it. */
  toggle(on = !this.menu.visible) {
    this.menu.visible = on; this.drawn = null; if (!on) return;
    _v.set(0, 0, -1).applyQuaternion(this.look); _v.y = 0; if (_v.lengthSq() < 1e-4) _v.set(0, 0, -1); _v.normalize();
    this.menu.position.copy(this.head).addScaledVector(_v, 1.25); this.menu.position.y -= 0.08; face(this.menu, this.head);
  }
  /** A trigger: what the laser is on, or else what a trigger does. */
  pick(hand, pad = false) {
    this.hand = hand; this.point(); const zone = this.helm.held[hand] ? null : this.on?.zone; // what the other hand points at is not for this one
    if (zone?.run) { this.knock(0.3, 20, hand); zone.run(); this.drawn = null; return true; }
    if (zone) return true;
    if (!this.menu.visible && !this.must && !this.actions?.some((z) => z.leaves) && (!pad || this.actions?.some((z) => z.yes))) { this.act('go'); return true; } // with one way on, one need not aim
  }
  /** Follows the laser. */
  point() {
    const aim = this.aims[this.hand] ?? this.aims.right ?? this.aims.left; this.on = null; if (!aim || this.bare) return;
    for (const m of this.menu.visible ? [this.menu] : [this.words, this.tab, ...(this.ship ? [this.dash.mid] : [])]) { if (!m.zones.length) continue; const h = meets(m, ...aim); if (h && (!this.on || h.d < this.on.d)) this.on = h; }
    return aim;
  }
  /** The speed of light, and the way to the menu. */
  /** What the left hand's panel, or the middle screen of the ship, offers. With controllers Y is the one way to the menu; bare hands need a button. */
  lever(slider) {
    const keys = !!this.grips.left, menu = keys ? { title: 'Hit Y for a menu' } : { cols: this.ship ? 2 : 1, high: 92, buttons: [{ label: 'Menu', run: () => this.act('menu') }, ...(this.ship ? [{ label: 'Launch a clock', run: () => this.act('launch') }] : [])] };
    if (this.bare) return [...(this.ship && this.beside && !this.eye ? [{ title: this.beside }] : []), { slider }];
    return [...(this.ship && this.beside ? [{ title: this.beside }] : []), { slider }, ...(keys && !this.clear ? [{ title: 'Left trigger: faster. Right: slower.' }] : []), ...(this.clear ? [{ title: 'Click the left stick to show everything again' }] : []), ...(this.ship || !this.clear || !keys ? [menu] : [])];
  }
  /** Lasers, buttons, controllers. */
  show(dt) {
    const aim = this.point(), over = this.on?.zone?.id ?? null, open = this.menu.visible;
    if (this.held && this.on?.zone?.drag) { this.on.zone.drag(this.on.u); this.drawn = null; this.tick = 1; }
    if (over !== this.over) { this.over = over; this.drawn = null; if (over) this.knock(0.12, 10, this.hand); if (this.text) write(this.words, this.text, this.actions, over, this.formula); this.tick = 1; }
    this.since = (this.since ?? 0) + dt;
    if (open && (this.drawn === null || this.since > 0.5)) { this.drawn = 1; this.since = 0; menu(this.menu, this.rows(), over); }
    this.raise(dt); const up = (m, t, k) => !open && !this.ship && !this.bare && !!t && (this.up[k] > 0 || (m.visible && m.material.opacity > 0.03));
    this.tab.visible = up(this.tab, this.left, 'left'); this.wrist.visible = !this.clear && up(this.wrist, this.right, 'right'); // only at a raised hand; the ship has a dashboard
    if (this.tab.visible) this.at(this.tab, this.left, -0.03, this.grips.left ? 0.12 : 0.19); else this.tab.material.opacity = 0;
    if (this.wrist.visible) this.at(this.wrist, this.right, 0.03, this.grips.right ? 0.155 : 0.225); else this.wrist.material.opacity = 0;
    const lit = !!aim && (open || !!this.on);
    this.ray.visible = lit; this.dot.visible = lit && !!this.on;
    if (lit) { this.ray.position.copy(aim[0]); this.ray.quaternion.setFromUnitVectors(_v.set(0, 0, -1), aim[1]); this.ray.scale.set(1, 1, this.on?.d ?? 2.5); if (this.on) this.dot.position.copy(aim[0]).addScaledVector(aim[1], this.on.d); }
    const { helm } = this, near = `${helm.near.left}${helm.near.right}`; if (near !== this.nears) { this.nears = near; this.ringAt(this.ringed); }
    for (const k of ['left', 'right']) {
      const h = this.hands[k], t = this.grips[k], has = helm.held[k] && !!t; if (has) this.own[k].hold(helm.foot(k, this.seat, _v), leaning(k, shine.uHelm.value, _q)); else if (t && !this.own[k].on) this.own[k].seen = false;
      if (this.ship && t) this.own[k].load(); h.visible = !!t && !(has && this.own[k].model) && (!this.clear || open); this.own[k].show(dt, (!t || has) && !(this.gone > 0.5), this.around ?? [1, 1, 1]); if (!h.visible || this.bare) { h.label.visible = false; continue; } h.position.copy(t.position); h.quaternion.copy(t.orientation); h.label.visible = true; this.at(h.label, t, 0, -0.10);
    }
    for (const k of ['left', 'right']) this.tips[k].show(dt, this.up[k] > 0 && !open && !helm.held[k] && (!this.bare || k === 'left'), this.head, { ship: this.ship, eye: this.eye, ride: this.bare });
    if (this.air && !lit && !this.bare) { // the stick in the air
      const { from, to } = this.air, l = from.distanceTo(to); this.ray.visible = this.dot.visible = true; this.dot.position.copy(from); this.ray.position.copy(from); this.ray.quaternion.setFromUnitVectors(_v.set(0, 0, -1), _w.copy(to).sub(from).divideScalar(l || 1)); this.ray.scale.set(1, 1, Math.max(0.001, l));
    }
    this.air = null;
    const a = this.ship ? 'A  Fly faster' : 'A  Run'; if (this.named !== a) { this.named = a; this.hands.right.write(a, 'B  Mesh', 'Trigger  Slower light'); }
  }

  /** The sheets that change. Each has its own pace, only one of them is drawn in a frame, and none that would look the same. */
  redraw(state, ship, dt) {
    const { wrist, dash: { left, mid, right }, tab } = this, light = this.lamp(), rows = () => this.lever(light);
    const buttons = () => JSON.stringify([light.text, light.v, light.max, this.over, rows().map((r) => r.title ?? r.buttons?.length)]), table = () => JSON.stringify([metric(state, state.plus), state.lit, !!state.inside]);
    const all = [
      [tab, 0.1, tab.visible, buttons, () => menu(tab, rows(), this.over)],
      [this.bar, 0.1, this.bar.visible, buttons, () => menu(this.bar, [{ slider: light }], null)],
      [mid, 0.1, ship && mid.visible, buttons, () => menu(mid, rows(), this.over)],
      [this.race, 0.12, !!state.race, null, () => { back(this.race, 456); paint(this.race.g, race, state, 3, 60, 48, false); }],
      [this.fall, 0.12, !!state.fall, null, () => { back(this.fall, 732); paint(this.fall.g, fall, state, 3, 60, 48, false); }],
      [this.chart, 0.12, !!state.chart, null, () => { back(this.chart, 903); paint(this.chart.g, chart, state, 2.9, 65, 56, false); }],
      [left, 0.25, ship && left.visible, null, () => { pane(left); times(left.g, state); }],
      [right, 0.2, ship && right.visible, table, () => { pane(right); numbers(right.g, state); }],
      [wrist, 0.25 /* each time a whole sheet goes to the graphics */, wrist.visible, null, () => {
        const { g } = wrist;
        back(wrist, 920); g.font = '400 40px Inter, sans-serif'; g.textAlign = 'left'; g.fillStyle = '#ffc46b'; g.fillText('speed of light', 60, 84); g.textAlign = 'right'; g.font = '400 54px "IBM Plex Mono", monospace'; g.fillText(light.text, 1320, 88);
        paint(g, watch, state, 3, 60, 150, false); paint(g, matrix, state, 3.14, 60, 565, false);
      }],
    ];
    let next = null, most = 1;
    for (const one of all) { const [m, every, on] = one; if (!on) { m.shows = null; m.age = 1; continue; } m.age = (this.tick >= 1 && every <= 0.1 ? 1 : m.age ?? 1) + dt; if (m.age / every >= most) { most = m.age / every; next = one; } }
    this.tick = 0;
    if (!next) return;
    const [m, , , key, draw] = next, now = key?.() ?? null; m.age = 0;
    if (now !== null && now === m.shows) return;
    m.shows = now; draw(); m.map.needsUpdate = true;
  }

  /** Whether a hand is at x, in the world, or `r` m from it. Two hands with fingers, or two controllers. */
  reaches(x, r) {
    const rig = this.tools.parent; rig.worldToLocal(x);
    return ['left', 'right'].some((k) => { const t = this[k], tip = this.own[k].seen && this.own[k].model?.getObjectByName('index-finger-tip'); return (tip && rig.worldToLocal(tip.getWorldPosition(_w)).distanceTo(x) < r + 0.05) || (t && _w.copy(t.position).distanceTo(x) < r + (this.grips[k] ? 0.14 : 0.11)); });
  }
  /** Who made it, straight ahead. */
  names(dt) {
    const { credits: m, cast } = this; m.visible = cast && !this.menu.visible; if (!m.visible) { m.drawn = false; return; }
    m.position.copy(this.head).add(_v.set(-Math.sin(this.yaw) * 1.9, 0.20, -Math.cos(this.yaw) * 1.9)); m.rotation.set(0, this.yaw, 0, 'YXZ');
    m.material.opacity = m.drawn ? Math.min(1, m.material.opacity + dt / 1.2) : 0; if (m.drawn) return; m.drawn = true;
    const { g, map } = m, line = (t, y, size, color = '#f5eee6', face = '400') => { g.font = `${face} ${size}px Inter, sans-serif`; g.fillStyle = color; g.fillText(t, 700, y); };
    const draw = () => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 1400, 1120); g.fillStyle = 'rgba(14,12,11,0.84)'; g.beginPath(); g.roundRect(150, 0, 1100, 980, 40); g.fill(); g.textAlign = 'center'; line('Under the c', 130, 104, '#ffc46b', '500'); line('Made by Lawrence Lee', 270, 52); line('Professor of Physics & Astronomy, UTK', 336, 40, '#c9bfb2'); line('Inspired by A Slower Speed of Light', 454, 44); line('from the MIT Game Lab', 514, 40, '#c9bfb2'); line('Written with Claude, drawn with three.js', 620, 44); if (logo.complete && logo.naturalWidth) g.drawImage(logo, 595, 700, 210, 210); map.needsUpdate = true; };
    const logo = this.logo ??= Object.assign(new Image(), { src: './logos/nsf.png' }); draw(); if (!logo.complete) logo.onload = draw;
  }
  /** The tools live in the frame of the floor one stands on, as the head does. */
  place(state, dt, aim) {
    const rig = this.tools.parent, { move: m, turn: q } = this; this.tunnel.tick(dt, rig, this.head, state.eye ? 0.7 * Math.min(1, Math.max(Math.hypot(m.x, m.z), Math.hypot(q.x, q.y))) : 0);
    { const f = _v.set(0, 0, -1).applyQuaternion(this.look); this.facing = Math.atan2(-f.x, -f.z) + rig.rotation.y; }
    this.show(dt);
    const { words, pointer, dash, menu: { visible: open } } = this;
    this.tick = (this.tick ?? 0) + dt;
    const ship = this.ship = state.kind === 'fly'; this.beside = state.beside; this.eye = state.eye; this.gone = state.gone ?? 0;
    const bare = open || this.clear || this.bare;
    this.star.forEach((m, i) => { const d = this.twins?.[i]; m.visible = !!d && ship && !open && !this.clear; if (m.visible) { m.position.copy(this.head).addScaledVector(d, 12); face(m, this.head); } });
    for (const k in dash) { const m = dash[k], { x, y, z, yaw, tilt, roll } = SCREENS[k]; m.visible = ship && !state.eye && !(this.bare && state.gone > { left: 0.12, right: 0.25, mid: 0.4 }[k]) /* they go out one after the other */; m.position.copy(this.seat).add(_v.set(x, y, z)); m.rotation.set(tilt, yaw, roll, 'YXZ'); }
    // The slider of light, in front of you: all the time on the ride, where the dashboard has none, and for a moment when a trigger moves it. Not twice, though.
    this.tuned = Math.max(0, (this.tuned ?? 0) - dt); const pops = !this.bare && this.tuned > 0 && !(this.tab.visible && this.up?.left) && !(ship && !state.eye && words.want), still = this.bare && (!ship || !!state.eye) && !(ship && state.gone > 0) && !this.actions?.length;
    const { material: glass } = this.bar; glass.opacity = still ? 1 : Math.max(0, Math.min(1, glass.opacity + (pops ? dt / 0.12 : -dt / 0.35))); this.bar.visible = !open && (still || pops || (!this.bare && glass.opacity > 0.02)); if (!this.bar.visible) glass.opacity = 0;
    this.names(dt);
    this.redraw(state, ship, dt);
    // Words follow the head, but late, and stay level.
    _v.set(0, 0, -1).applyQuaternion(this.look); _v.y = 0;
    const yaw = Math.atan2(-_v.x, -_v.z);
    this.yaw ??= yaw;
    let d = yaw - this.yaw; d -= Math.round(d / 6.2831853) * 6.2831853;
    this.yaw += d * (1 - Math.exp(-dt * (Math.abs(d) > 0.5 ? 3 : 0.6)));
    words.position.copy(this.head).add(_v.set(-Math.sin(this.yaw) * 1.6, ship ? Math.max(-0.62, 0.64 * (words.used?.[1] ?? 0) - 0.95) : -0.56, -Math.cos(this.yaw) * 1.6) /* in the ship, above its dashboard */);
    words.rotation.set(-0.22, this.yaw, 0, 'YXZ');
    this.bar.position.copy(this.head).add(_v.set(-Math.sin(this.yaw) * 1.6, ship && !state.eye ? -0.46 : words.want && !this.bare ? Math.min(-0.63, words.position.y - this.head.y + 0.32 - 0.64 * (words.used?.[1] ?? 0.3) - 0.17) : -0.63, -Math.cos(this.yaw) * 1.6)); this.bar.rotation.copy(words.rotation);
    this.chart.visible = !!state.chart && !bare; // to the right, clear of the words and of what a hand holds
    { const a = this.yaw - 0.59; this.chart.position.copy(this.head).add(_v.set(-Math.sin(a) * 1.6, -0.16, -Math.cos(a) * 1.6)); this.chart.rotation.set(-0.10, a, 0, 'YXZ'); } // it turns with you, as the words do: who follows a rocket with the eyes must not lose it
    this.race.visible = !!state.race && !bare;
    this.fall.visible = !!state.fall && !bare;
    for (const [m, y, off] of [[this.race, 0.66, 0], [this.fall, 0.62, 0.44]]) { const a = this.yaw - off; m.position.copy(this.head).add(_v.set(-Math.sin(a) * 1.9, y, -Math.cos(a) * 1.9)); m.rotation.set(0.32, a, 0, 'YXZ'); } // the second not in front of what one watches
    words.material.opacity += ((words.aside ? 0 : words.want ?? 0) - words.material.opacity) * (1 - Math.exp(-dt * 6));
    words.visible = words.material.opacity > 0.01 && !open && (!this.clear || this.actions?.length > 0); // a question still has to be answered
    this.giveWay(dt);
    // Where the next orb is, if it is out of sight.
    pointer.visible = !!aim && !bare && _v.set(0, 0, -1).applyQuaternion(this.look).dot(aim) < 0.80;
    if (pointer.visible) {
      const f = _v.clone(); // ahead
      const side = aim.clone().addScaledVector(f, -aim.dot(f)).normalize();
      pointer.position.copy(this.head).addScaledVector(f, 0.9).addScaledVector(side, 0.24);
      const back = f.multiplyScalar(-1); pointer.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(side, back.clone().cross(side), back));
    }
  }
}
const _v = new Vector3(), _w = new Vector3(), _q = new Quaternion();
