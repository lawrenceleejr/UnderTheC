// Hands: keyboard and mouse, two thumbs on glass, or a gamepad. All of them end up as the same few numbers.
const HELD = {
  KeyW: ['z', -1], ArrowUp: ['z', -1], KeyS: ['z', 1], ArrowDown: ['z', 1], KeyA: ['x', -1], ArrowLeft: ['x', -1], KeyD: ['x', 1], ArrowRight: ['x', 1],
  Space: ['y', 1], KeyC: ['y', -1], KeyQ: ['roll', 1], KeyE: ['roll', -1],
};
const PRESS = { KeyM: 'mesh', KeyV: 'see', KeyF: 'assist', KeyH: 'hud', Enter: 'go', KeyO: 'options', KeyP: 'photo', Backspace: 'options' };
const REACH = 56; // px a thumb goes for full speed

export class Input {
  move = { x: 0, y: 0, z: 0, roll: 0 };
  look = { x: 0, y: 0 }; // rad since the last frame
  boost = false;
  active = false; // whether the world has the pointer
  used = 'mouse';
  keys = new Set();
  stick = null; // { id, x, y, dx, dy }
  drag = null;

  constructor(canvas, act) {
    this.canvas = canvas;
    this.act = act;
    addEventListener('keydown', (e) => {
      if (e.target.closest?.('input, a') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === 'Enter' && e.target.closest?.('button')) return;
      if (HELD[e.code] || e.code.startsWith('Shift')) { this.keys.add(e.code); this.used = 'keys'; if (this.active) e.preventDefault(); }
      if (PRESS[e.code] && !e.repeat) act(PRESS[e.code]);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.stick = this.drag = null; });
    addEventListener('mousemove', (e) => {
      if (document.pointerLockElement !== canvas) return;
      // Some browsers report a jump now and then.
      const lim = (v) => Math.max(-140, Math.min(140, v));
      this.look.x += lim(e.movementX) * 0.0021; this.look.y += lim(e.movementY) * 0.0021;
    });
    document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement !== canvas) act('unlocked'); });
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    addEventListener('pointermove', (e) => this.moved(e));
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => this.up(e));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  lock() {
    if (matchMedia('(pointer: coarse)').matches || document.pointerLockElement) return;
    try { this.canvas.requestPointerLock({ unadjustedMovement: true })?.catch?.(() => { try { this.canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* it stays a drag */ } }); } catch { /* it stays a drag */ }
  }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }

  down(e) {
    if (!this.active) return;
    if (e.pointerType === 'mouse') { this.used = 'mouse'; if (!document.pointerLockElement) { this.lock(); this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; } return; }
    this.used = 'touch';
    if (e.clientX < innerWidth * 0.5 && !this.stick) this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
    else if (!this.drag) this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  }
  moved(e) {
    const { stick, drag } = this;
    if (stick?.id === e.pointerId) {
      let dx = e.clientX - stick.x, dy = e.clientY - stick.y;
      const l = Math.hypot(dx, dy), over = REACH * 1.7;
      if (l > over) { stick.x += dx * (1 - over / l); stick.y += dy * (1 - over / l); dx *= over / l; dy *= over / l; } // it follows a thumb that wanders
      stick.dx = dx / REACH; stick.dy = dy / REACH;
    } else if (drag?.id === e.pointerId && !document.pointerLockElement) {
      const k = e.pointerType === 'mouse' ? 0.003 : 0.0052;
      this.look.x += (e.clientX - drag.x) * k; this.look.y += (e.clientY - drag.y) * k;
      drag.x = e.clientX; drag.y = e.clientY;
    }
  }
  up(e) {
    if (this.stick?.id === e.pointerId) this.stick = null;
    if (this.drag?.id === e.pointerId) this.drag = null;
  }

  /** Once a frame. */
  read(dt) {
    const m = { x: 0, y: 0, z: 0, roll: 0 };
    for (const k of this.keys) if (HELD[k]) m[HELD[k][0]] += HELD[k][1];
    this.boost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    if (this.stick) {
      const { dx, dy } = this.stick, l = Math.hypot(dx, dy), k = l > 0.12 ? Math.min(1, l) / l : 0;
      m.x += dx * k; m.z += dy * k;
      if (l > 1.45) this.boost = true; // pushed past its edge
    }
    for (const g of navigator.getGamepads?.() ?? []) {
      if (!g?.connected || g.mapping !== 'standard') continue;
      const [a, b, c, d] = g.axes.map((v) => (Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86));
      const on = (i) => g.buttons[i]?.value ?? 0;
      m.x += a; m.z += b; m.y += on(7) - on(6); m.roll += on(4) - on(5);
      this.look.x += c * Math.abs(c) * 2.6 * dt; this.look.y += d * Math.abs(d) * 1.9 * dt;
      if (on(10) || on(1)) this.boost = true;
      const was = this.pad ?? [], now = g.buttons.map((x) => x.pressed);
      [[0, 'go'], [2, 'see'], [3, 'mesh'], [9, 'options']].forEach(([i, what]) => { if (now[i] && !was[i]) this.act(what); });
      this.pad = now;
      if (a || b || c || d) this.used = 'pad';
    }
    const l = Math.hypot(m.x, m.z);
    if (l > 1) { m.x /= l; m.z /= l; }
    this.move = m;
    const look = this.look;
    this.look = { x: 0, y: 0 };
    return look;
  }
  still() { this.keys.clear(); this.stick = this.drag = null; this.look = { x: 0, y: 0 }; }
}
