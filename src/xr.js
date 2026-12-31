// In a headset: both hands, the instruments on the left wrist, and words that keep in front of you.
// No blur, no flares, no swaying of the head in here: one's own eyes and neck do that.
import { CapsuleGeometry, ConeGeometry, CylinderGeometry, Group, Matrix4, Mesh, MeshBasicMaterial, Quaternion, SphereGeometry, TorusGeometry, Vector3, Vector4 } from 'three';
import { chart, matrix, paint, race, watch } from './hud.js';
import { face, meets, menu, sheet as plane, words as write } from './sheet.js';

/** A dark sheet to write on. */
function back({ g, canvas }, h) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); g.fillStyle = 'rgba(14,12,11,0.68)'; g.beginPath(); g.roundRect(0, 0, canvas.width, h, 40); g.fill(); }

export class Headset {
  session = null;
  seat = new Vector3(0, 1.2, 0); // where the head is while one sits still
  head = new Vector3(); look = new Quaternion();
  view = new Vector4(-1, 1, -1, 1);
  move = { x: 0, y: 0, z: 0, roll: 0 }; turn = { x: 0, y: 0 }; boost = false; light = 0;
  tools = new Group();
  was = {};

  constructor(renderer, act) {
    this.renderer = renderer; this.act = act;
    this.wrist = plane(0.30, 0.165, 1380, 760);
    this.race = plane(1.15, 0.38, 1380, 456);
    this.chart = plane(0.62, 0.56, 1000, 903);
    this.words = plane(1.5, 0.64, 1500, 640);
    this.menu = plane(1.32, 1.144, 1500, 1300); this.menu.visible = false; this.menu.renderOrder = 42;
    this.tab = plane(0.13, 0.042, 420, 136); // on the wrist: opens the menu
    this.ray = new Mesh(new CylinderGeometry(0.0014, 0.0022, 1, 8).rotateX(-Math.PI / 2).translate(0, 0, -0.5), new MeshBasicMaterial({ color: 0xffc46b, transparent: true, opacity: 0.8, depthTest: false, toneMapped: false })); this.ray.renderOrder = 43;
    this.dot = new Mesh(new SphereGeometry(0.008, 16, 12), new MeshBasicMaterial({ color: 0xffffff, depthTest: false, toneMapped: false, transparent: true })); this.dot.renderOrder = 44;
    this.hands = { left: controller('Y  Clocks', 'X  Engines'), right: controller('B  Menu', 'A  Mesh') };
    this.words.material.opacity = 0;
    this.pointer = new Mesh(new ConeGeometry(0.018, 0.07, 4), new MeshBasicMaterial({ color: 0xffc46b, transparent: true, opacity: 0.85, depthTest: false }));
    this.pointer.geometry.rotateX(-Math.PI / 2);
    this.pointer.renderOrder = 41;
    this.tools.add(this.wrist, this.words, this.race, this.chart, this.pointer, this.menu, this.tab, this.ray, this.dot, this.hands.left, this.hands.right, this.hands.left.label, this.hands.right.label);
  }

  async supported() { try { return !!(await navigator.xr?.isSessionSupported('immersive-vr')); } catch { return false; } }

  async start(ended) {
    const session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking', 'layers'] });
    this.session = session; this.fresh = true; this.was = {}; this.aims = {}; this.hand = 'right'; this.up = 0; this.toggle(false);
    this.renderer.xr.setReferenceSpaceType('local-floor');
    session.addEventListener('end', () => { this.session = null; ended(); });
    // A hand has no buttons but the pinch: the right one means yes, the left one walks.
    session.addEventListener('select', (e) => { if (e.inputSource.hand && e.inputSource.handedness === 'right') this.pick('right'); });
    session.addEventListener('selectstart', (e) => { if (e.inputSource.hand && e.inputSource.handedness === 'left') { if (this.menu.visible) this.pick('left'); else this.pinch = true; } });
    session.addEventListener('selectend', (e) => { if (e.inputSource.handedness === 'left') this.pinch = false; });
    await this.renderer.xr.setSession(session);
    this.sharp = null; this.edge(0.6);
    const rates = session.supportedFrameRates;
    if (rates?.includes?.(72)) session.updateTargetFrameRate?.(72)?.catch?.(() => {});
  }

  /** Poses and buttons of this frame; false while there are none. */
  read(frame) {
    const space = this.renderer.xr.getReferenceSpace(), pose = space && frame?.getViewerPose(space);
    if (!pose) return false;
    const { position: p, orientation: o } = pose.transform;
    this.head.set(p.x, p.y, p.z); this.look.set(o.x, o.y, o.z, o.w);
    if (this.fresh) { this.seat.copy(this.head); this.fresh = false; }
    // One view that holds those of both eyes, with some room to turn before it is drawn.
    const v = [0, 0, 0, 0];
    for (const { projectionMatrix: m } of pose.views) [(m[8] - 1) / m[0], (m[8] + 1) / m[0], (m[9] - 1) / m[5], (m[9] + 1) / m[5]].forEach((t, i) => { v[i] = i % 2 ? Math.max(v[i], t) : Math.min(v[i], t); });
    this.view.set(...v.map((t) => t * 1.04));
    this.move = { x: 0, y: 0, z: this.pinch ? -1 : 0, roll: 0 }; this.turn = { x: 0, y: 0 }; this.boost = false; this.light = 0; this.left = null;
    this.grips = {}; this.aims = {}; this.held = false;
    const dead = (x = 0) => (Math.abs(x) < 0.15 ? 0 : (x - Math.sign(x) * 0.15) / 0.85);
    for (const s of this.session.inputSources) {
      const grip = s.gripSpace && frame.getPose(s.gripSpace, space);
      if (s.handedness === 'left' && grip) this.left = grip.transform;
      if (grip && !s.hand) this.grips[s.handedness] = grip.transform;
      const aim = s.targetRaySpace && frame.getPose(s.targetRaySpace, space);
      if (aim) { const { position: a, orientation: b } = aim.transform; this.aims[s.handedness] = [new Vector3(a.x, a.y, a.z), new Vector3(0, 0, -1).applyQuaternion(_q.set(b.x, b.y, b.z, b.w))]; }
      const pad = s.gamepad;
      if (!pad || s.hand) continue;
      const on = (i) => pad.buttons[i]?.value ?? 0, x = dead(pad.axes[2]), y = dead(pad.axes[3]);
      const press = (i, what) => { const k = `${s.handedness}${i}`, now = !!pad.buttons[i]?.pressed; if (now && !this.was[k]) { if (typeof what === 'string') this.act(what); else what(); } this.was[k] = now; };
      if (s.handedness === this.hand && on(0) > 0.5) this.held = true;
      if (s.handedness === 'left') { if (this.menu.visible) press(0, () => this.pick('left')); this.move.x += x; this.move.z += y; this.boost ||= on(0) > 0.5; this.move.y -= on(1); press(3, 'next'); press(4, 'assist'); press(5, 'sync'); }
      else { if (on(1) > 0.5) { this.move.roll -= x; this.light = y; } else { this.turn.x += x; this.turn.y += y; } press(0, () => this.pick('right')); press(3, 'see'); press(4, 'mesh'); press(5, 'menu'); }
    }
    return true;
  }
  /** Whether the head has come to rest at another height, as when one sits down. */
  moved(dt) {
    const y = this.head.y; this.level ??= y;
    if (Math.abs(y - this.level) > 0.05) { this.level = y; this.still = 0; } else this.still = (this.still ?? 0) + dt;
    if (this.still < 1.2 || Math.abs(y - this.seat.y) < 0.2) return false;
    this.still = 0; return true;
  }
  knock(k = 0.5, ms = 60) { for (const s of this.session?.inputSources ?? []) s.gamepad?.hapticActuators?.[0]?.pulse?.(k, ms)?.catch?.(() => {}); }

  /** Words, and what one can answer: { label, run }. */
  say(text, actions = [], must = false) { this.text = text; this.actions = actions; this.must = must; this.words.want = text ? 1 : 0; if (text) write(this.words, text, actions, this.over); else this.words.zones = []; }

  /** How coarse the edge of the view may be, 0 to 1. In space the picture is cheap to show, so all of it can be fine. */
  edge(f) { if (f !== this.sharp) { this.sharp = f; this.renderer.xr.setFoveation?.(f); } }

  /** The menu, in front of you and then where it is. `rows()` tells what is on it. */
  toggle(on = !this.menu.visible) {
    this.menu.visible = on; this.drawn = null; if (!on) return;
    _v.set(0, 0, -1).applyQuaternion(this.look); _v.y = 0; if (_v.lengthSq() < 1e-4) _v.set(0, 0, -1); _v.normalize();
    this.menu.position.copy(this.head).addScaledVector(_v, 1.25); this.menu.position.y -= 0.08; face(this.menu, this.head);
  }
  /** A trigger: what the laser is on, or else what a trigger does. */
  pick(hand) {
    this.hand = hand; this.point(); const zone = this.on?.zone;
    if (zone?.run) { this.knock(0.3, 20); zone.run(); this.drawn = null; } else if (!zone && !this.menu.visible && !this.must) this.act('go');
  }
  /** Follows the laser. */
  point() {
    const aim = this.aims[this.hand] ?? this.aims.right ?? this.aims.left; this.on = null; if (!aim) return;
    for (const m of this.menu.visible ? [this.menu] : [this.words, this.tab]) { if (!m.zones.length) continue; const h = meets(m, ...aim); if (h && (!this.on || h.d < this.on.d)) this.on = h; }
    return aim;
  }
  /** Lasers, buttons, controllers. */
  show(dt) {
    const aim = this.point(), over = this.on?.zone?.id ?? null, open = this.menu.visible; this.up += dt;
    if (open && this.held && this.on?.zone?.drag) { this.on.zone.drag(this.on.u); this.drawn = null; }
    if (over !== this.over) { this.over = over; this.drawn = null; if (over) this.knock(0.12, 10); if (this.text) write(this.words, this.text, this.actions, over); this.tabbed = false; }
    this.since = (this.since ?? 0) + dt;
    if (open && (this.drawn === null || this.since > 0.5)) { this.drawn = 1; this.since = 0; menu(this.menu, this.rows(), over); }
    if (!this.tabbed) { this.tabbed = true; menu(this.tab, [], null); const { g, canvas } = this.tab; g.clearRect(0, 0, canvas.width, canvas.height); g.fillStyle = over === 'tab' ? 'rgba(120,88,40,0.92)' : 'rgba(16,13,12,0.80)'; g.beginPath(); g.roundRect(4, 4, 412, 128, 40); g.fill(); g.fillStyle = '#f5eee6'; g.font = '400 62px Inter, sans-serif'; g.textAlign = 'center'; g.fillText('Menu', 210, 90); this.tab.zones = [{ id: 'tab', x: 0, y: 0, w: 420, h: 136, run: () => this.toggle(true) }]; }
    this.tab.visible = !open && !!this.left; if (this.tab.visible) { this.tab.position.copy(this.wrist.position).add(_v.set(0, 0.113, 0)); this.tab.quaternion.copy(this.wrist.quaternion); }
    const lit = !!aim && (open || !!this.on);
    this.ray.visible = lit; this.dot.visible = lit && !!this.on;
    if (lit) { this.ray.position.copy(aim[0]); this.ray.quaternion.setFromUnitVectors(_v.set(0, 0, -1), aim[1]); this.ray.scale.set(1, 1, this.on?.d ?? 2.5); if (this.on) this.dot.position.copy(aim[0]).addScaledVector(aim[1], this.on.d); }
    for (const k of ['left', 'right']) { const h = this.hands[k], t = this.grips[k]; h.visible = !!t; if (!t) { h.label.visible = false; continue; } h.position.copy(t.position); h.quaternion.copy(t.orientation); h.label.visible = open || this.up < 40; h.label.position.copy(h.position).add(_v.set(0, k === 'left' ? -0.115 : 0.085, -0.03)); face(h.label, this.head); }
  }

  /** The tools live in the frame of the floor one stands on, as the head does. */
  place(state, dt, aim, mesh) {
    this.show(dt);
    const { wrist, words, pointer } = this;
    this.tick = (this.tick ?? 0) + dt;
    if (this.left) {
      const { position: p } = this.left;
      wrist.position.set(p.x, p.y + 0.12, p.z);
      wrist.quaternion.setFromRotationMatrix(_m.lookAt(this.head, wrist.position, _v.set(0, 1, 0))); // it turns to you, however you hold it
    } else { // no controller: at the waist
      wrist.position.copy(this.head).add(_v.set(0, -0.52, -0.62)); wrist.quaternion.setFromAxisAngle(_v.set(1, 0, 0), -0.75);
    }
    if (this.tick > 0.12) {
      this.tick = 0;
      back(wrist, mesh ? wrist.canvas.height : 460);
      paint(wrist.g, watch, state, 3, 60, 40, false);
      if (mesh) paint(wrist.g, matrix, state, 3, 60, 460, false);
      if (state.race) { back(this.race, 456); paint(this.race.g, race, state, 3, 60, 48, false); }
      if (state.chart) { back(this.chart, 903); paint(this.chart.g, chart, state, 2.9, 65, 56, false); this.chart.map.needsUpdate = true; }
      this.race.map.needsUpdate = !!state.race;
      wrist.map.needsUpdate = true;
    }
    // Words follow the head, but late, and stay level.
    _v.set(0, 0, -1).applyQuaternion(this.look); _v.y = 0;
    const yaw = Math.atan2(-_v.x, -_v.z);
    this.yaw ??= yaw;
    let d = yaw - this.yaw; d -= Math.round(d / 6.2831853) * 6.2831853;
    this.yaw += d * (1 - Math.exp(-dt * (Math.abs(d) > 0.5 ? 3 : 0.6)));
    words.position.copy(this.head).add(_v.set(-Math.sin(this.yaw) * 1.6, -0.56, -Math.cos(this.yaw) * 1.6));
    words.rotation.set(-0.22, this.yaw, 0, 'YXZ');
    this.chart.visible = !!state.chart && !this.menu.visible; // low, to the right of the barn
    this.chart.position.copy(this.head).add(_v.set(0.80, -0.66, -1.40)); this.chart.rotation.set(-0.35, -0.55, 0, 'YXZ');
    this.race.visible = !!state.race && !this.menu.visible;
    this.race.position.copy(this.head).add(_v.set(-Math.sin(this.yaw) * 1.9, 0.66, -Math.cos(this.yaw) * 1.9)); this.race.rotation.set(0.32, this.yaw, 0, 'YXZ');
    words.material.opacity += ((words.want ?? 0) - words.material.opacity) * (1 - Math.exp(-dt * 6));
    words.visible = words.material.opacity > 0.01 && !this.menu.visible;
    // Where the next orb is, if it is out of sight.
    pointer.visible = !!aim && !this.menu.visible && _v.set(0, 0, -1).applyQuaternion(this.look).dot(aim) < 0.80;
    if (pointer.visible) {
      const f = _v.clone(); // ahead
      const side = aim.clone().addScaledVector(f, -aim.dot(f)).normalize();
      pointer.position.copy(this.head).addScaledVector(f, 0.9).addScaledVector(side, 0.24);
      pointer.quaternion.setFromUnitVectors(_v.set(0, 0, -1), side);
    }
  }
}
/** A controller, plainly, with the names of its two buttons beside it. */
function controller(...names) {
  const c = new Group(), [dark, pale] = [0x1d1a19, 0x8f867c].map((color) => new MeshBasicMaterial({ color, toneMapped: false })), put = (g, m, x, y, z) => { const p = new Mesh(g, m); p.position.set(x, y, z); p.frustumCulled = false; c.add(p); return p; };
  put(new CapsuleGeometry(0.0165, 0.075, 6, 16).rotateX(1.25), dark, 0, -0.004, 0.02); put(new CylinderGeometry(0.026, 0.024, 0.016, 24), dark, 0, 0.014, -0.026); put(new TorusGeometry(0.026, 0.0016, 8, 28).rotateX(Math.PI / 2), pale, 0, 0.022, -0.026);
  put(new CylinderGeometry(0.0075, 0.009, 0.012, 16), pale, 0, 0.028, -0.032); for (const x of [-0.011, 0.009]) put(new CylinderGeometry(0.0048, 0.0048, 0.005, 14), pale, x, 0.023, -0.012 - x * 0.3);
  const label = c.label = plane(0.10, 0.052, 400, 208), { g } = label; g.fillStyle = 'rgba(16,13,12,0.72)'; g.beginPath(); g.roundRect(0, 0, 400, 208, 36); g.fill(); g.fillStyle = '#f5eee6'; g.font = '400 58px Inter, sans-serif'; names.forEach((t, i) => g.fillText(t, 44, 84 + 78 * i)); label.map.needsUpdate = true;
  return c;
}
const _v = new Vector3(), _q = new Quaternion();
const _m = new Matrix4();
