// In a headset: both hands, the instruments on the left wrist, and words that keep in front of you.
// No blur, no flares, no swaying of the head in here: one's own eyes and neck do that.
import { CanvasTexture, ConeGeometry, Group, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3, Vector4 } from 'three';
import { chart, matrix, paint, race, watch } from './hud.js';

const plane = (w, h, px, py) => {
  const canvas = document.createElement('canvas');
  canvas.width = px; canvas.height = py;
  const map = new CanvasTexture(canvas);
  map.anisotropy = 4;
  const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  m.renderOrder = 40; m.frustumCulled = false;
  return Object.assign(m, { canvas, g: canvas.getContext('2d'), map });
};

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
    this.words = plane(1.5, 0.42, 1500, 420);
    this.words.material.opacity = 0;
    this.pointer = new Mesh(new ConeGeometry(0.018, 0.07, 4), new MeshBasicMaterial({ color: 0xffc46b, transparent: true, opacity: 0.85, depthTest: false }));
    this.pointer.geometry.rotateX(-Math.PI / 2);
    this.pointer.renderOrder = 41;
    this.tools.add(this.wrist, this.words, this.race, this.chart, this.pointer);
  }

  async supported() { try { return !!(await navigator.xr?.isSessionSupported('immersive-vr')); } catch { return false; } }

  async start(ended) {
    const session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking', 'layers'] });
    this.session = session; this.fresh = true; this.was = {};
    this.renderer.xr.setReferenceSpaceType('local-floor');
    session.addEventListener('end', () => { this.session = null; ended(); });
    // A hand has no buttons but the pinch: the right one means yes, the left one walks.
    session.addEventListener('select', (e) => { if (e.inputSource.hand && e.inputSource.handedness === 'right') this.act('go'); });
    session.addEventListener('selectstart', (e) => { if (e.inputSource.hand && e.inputSource.handedness === 'left') this.pinch = true; });
    session.addEventListener('selectend', (e) => { if (e.inputSource.handedness === 'left') this.pinch = false; });
    await this.renderer.xr.setSession(session);
    this.renderer.xr.setFoveation?.(0.6);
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
    const dead = (x = 0) => (Math.abs(x) < 0.15 ? 0 : (x - Math.sign(x) * 0.15) / 0.85);
    for (const s of this.session.inputSources) {
      const grip = s.gripSpace && frame.getPose(s.gripSpace, space);
      if (s.handedness === 'left' && grip) this.left = grip.transform;
      const pad = s.gamepad;
      if (!pad || s.hand) continue;
      const on = (i) => pad.buttons[i]?.value ?? 0, x = dead(pad.axes[2]), y = dead(pad.axes[3]);
      const press = (i, what) => { const k = `${s.handedness}${i}`, now = !!pad.buttons[i]?.pressed; if (now && !this.was[k]) this.act(what); this.was[k] = now; };
      if (s.handedness === 'left') { this.move.x += x; this.move.z += y; this.boost ||= on(0) > 0.5; this.move.y -= on(1); press(3, 'next'); press(4, 'assist'); press(5, 'sync'); }
      else { if (on(1) > 0.5) { this.move.roll -= x; this.light = y; } else { this.turn.x += x; this.turn.y += y; } press(0, 'go'); press(3, 'home'); press(4, 'mesh'); press(5, 'see'); }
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

  say(text, ...actions) {
    const { g, canvas, map } = this.words;
    g.clearRect(0, 0, canvas.width, canvas.height);
    this.words.want = text ? 1 : 0;
    if (!text) return;
    g.font = '400 46px Inter, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#f5eee6'; g.shadowColor = 'rgba(0,0,0,0.9)'; g.shadowBlur = 14;
    const rows = [''];
    for (const word of text.split(' ')) { const t = `${rows[rows.length - 1]} ${word}`.trim(); if (g.measureText(t).width > 1400) rows.push(word); else rows[rows.length - 1] = t; }
    rows.forEach((r, i) => g.fillText(r, 750, 60 + i * 62));
    g.fillStyle = '#ffc46b'; actions.filter(Boolean).forEach((a, i) => g.fillText(a, 750, 80 + (rows.length + i) * 62));
    map.needsUpdate = true;
  }

  /** The tools live in the frame of the floor one stands on, as the head does. */
  place(state, dt, aim, mesh) {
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
    words.position.copy(this.head).add(_v.set(-Math.sin(this.yaw) * 1.9, -0.50, -Math.cos(this.yaw) * 1.9));
    words.rotation.set(-0.22, this.yaw, 0, 'YXZ');
    this.chart.visible = !!state.chart; // low, to the right of the barn
    this.chart.position.copy(this.head).add(_v.set(0.80, -0.66, -1.40)); this.chart.rotation.set(-0.35, -0.55, 0, 'YXZ');
    this.race.visible = !!state.race;
    this.race.position.copy(this.head).add(_v.set(-Math.sin(this.yaw) * 1.9, 0.66, -Math.cos(this.yaw) * 1.9)); this.race.rotation.set(0.32, this.yaw, 0, 'YXZ');
    words.material.opacity += ((words.want ?? 0) - words.material.opacity) * (1 - Math.exp(-dt * 6));
    words.visible = words.material.opacity > 0.01;
    // Where the next orb is, if it is out of sight.
    pointer.visible = !!aim && _v.set(0, 0, -1).applyQuaternion(this.look).dot(aim) < 0.80;
    if (pointer.visible) {
      const f = _v.clone(); // ahead
      const side = aim.clone().addScaledVector(f, -aim.dot(f)).normalize();
      pointer.position.copy(this.head).addScaledVector(f, 0.9).addScaledVector(side, 0.24);
      pointer.quaternion.setFromUnitVectors(_v.set(0, 0, -1), side);
    }
  }
}
const _v = new Vector3();
const _m = new Matrix4();
