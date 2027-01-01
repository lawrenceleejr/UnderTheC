// Hands: keyboard and mouse, two thumbs on glass, or a gamepad. All of them end up as the same few numbers.
const HELD = {
  KeyW: ['z', -1], ArrowUp: ['z', -1], KeyS: ['z', 1], ArrowDown: ['z', 1], KeyA: ['x', -1], KeyD: ['x', 1],
  Space: ['y', 1], KeyC: ['y', -1], KeyQ: ['roll', 1], KeyE: ['roll', -1],
};
const TURN = { ArrowLeft: ['x', -1], ArrowRight: ['x', 1], PageUp: ['y', -1], PageDown: ['y', 1] }; // to look around without a mouse
const PRESS = { Home: 'home', Backspace: 'anew', KeyM: 'mesh', KeyV: 'see', KeyF: 'assist', KeyT: 'watch', KeyR: 'sync', KeyL: 'launch', KeyK: 'stay', KeyH: 'home', KeyU: 'hud', Slash: 'how', Enter: 'go', KeyN: 'next', KeyB: 'back', Digit1: 'to0', Digit2: 'to1', Digit3: 'to2', Digit4: 'to3', Digit5: 'to4', KeyO: 'options', KeyG: 'full' };
const LIGHT = { BracketLeft: -1, Minus: -1, BracketRight: 1, Equal: 1 };
/** A page inside of another page may not be allowed to ask. */
const pads = () => { try { return navigator.getGamepads?.() ?? []; } catch { return []; } };
export const STICK = 58; // px, how far a stick goes

export class Input {
  move = { x: 0, y: 0, z: 0, roll: 0 };
  look = { x: 0, y: 0 }; // rad since the last frame
  boost = false;
  light = 0; // how far to move the slider of light, in orbs, since the last frame
  active = false; // whether the world has the pointer
  free = false; // the mouse is not held all the same: on the ride, where it drags the view
  stirred = -Infinity; // ms, when somebody last touched a gamepad
  used = 'mouse';
  keys = new Set();
  sticks = [null, null]; // under the left and the right thumb: { id, x, y, dx, dy }, −1..1
  drag = null;
  stick = 1; // the same for a thumb
  inset = [0, 0]; // px: what the edges of a phone take on the left and on the right
  mouse = 1.6; // how far the head turns with it: 1 is 0.12° for each pixel
  wanted = false; // whether we want the mouse held
  since = Infinity; // ms, when it was last given to us
  turning = 0; // how long a key has turned the view: slowly at first, to aim
  menu = null; // (pad, its buttons before): whether a menu is up, and takes them
  refused = false; tries = 0; raw = true; // without the acceleration of the system, where a browser can

  constructor(canvas, act) {
    this.canvas = canvas;
    this.act = act;
    addEventListener('keydown', (e) => {
      const at = (q) => !!e.target.closest?.(q); // what has the focus hears its own keys first
      if (at('input, select, summary, a') || e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.code === 'Enter' || e.code === 'Space') && at('button')) return;
      if (at('#options') ? HELD[e.code] || TURN[e.code] || /^(Enter|Digit|Key[BKLNR])/.test(e.code) : TURN[e.code] && at('[role=radio]')) return;
      if (LIGHT[e.code]) this.keys.add(e.code);
      if (HELD[e.code] || TURN[e.code] || e.code.startsWith('Shift')) { this.keys.add(e.code); this.used = 'keys'; if (this.active) e.preventDefault(); }
      if (PRESS[e.code] && !e.repeat) act(PRESS[e.code]);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    const drop = () => { this.keys.clear(); this.sticks = [null, null]; this.drag = null; };
    addEventListener('blur', drop); document.addEventListener('visibilitychange', drop);
    let side = innerWidth > innerHeight; addEventListener('resize', () => { if (side !== (side = innerWidth > innerHeight)) drop(); }); // the phone was turned: the sticks are somewhere else now
    addEventListener('mousemove', (e) => {
      if (document.pointerLockElement !== canvas) return;
      // Some browsers report a jump now and then.
      const lim = (v) => Math.max(-140, Math.min(140, v));
      this.look.x += lim(e.movementX) * 0.0021 * this.mouse; this.look.y += lim(e.movementY) * 0.0021 * this.mouse;
    });
    document.addEventListener('pointerlockchange', () => {
      if (this.held) { this.since = performance.now(); this.refused = false; if (!this.wanted) document.exitPointerLock(); return; }
      const had = performance.now() - this.since > 400; this.since = Infinity;
      if (!this.wanted) return;
      if (had) { this.tries = 0; this.wanted = false; act('freed'); } else this.again(); // by Esc, or by another window; a slow browser can also take it back at once, and then we ask again
    });
    // For a second after Esc a browser does not give the mouse again. Until it does, ask.
    document.addEventListener('pointerlockerror', () => { if (this.wanted && !this.held) this.again(); });
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    addEventListener('pointermove', (e) => this.moved(e));
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => this.up(e));
    addEventListener('wheel', (e) => { if (this.active && !e.target.closest?.('#options')) this.light += Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode ? 30 : 1))) * 0.004; }, { passive: true });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Whether the mouse is held: then there is no cursor, and it turns the head. */
  get held() { return document.pointerLockElement === this.canvas; }
  lock() {
    if (!this.active || this.free || this.held || matchMedia('(pointer: coarse)').matches) return;
    this.wanted = true; this.tries = 0; this.ask();
  }
  ask() {
    if (!this.wanted || this.held) return;
    try { this.canvas.requestPointerLock(this.raw ? { unadjustedMovement: true } : undefined)?.catch?.((e) => { if (e.name === 'NotSupportedError' && this.raw) { this.raw = false; this.ask(); } }); } catch { /* it stays a drag */ }
  }
  again() { if (++this.tries < 8) setTimeout(() => this.ask(), 250); else { this.wanted = false; this.refused = true; this.tries = 0; } }
  unlock() { this.wanted = false; this.tries = 0; if (document.pointerLockElement) document.exitPointerLock(); }

  /** Where the sticks rest, in px: 0 on the left, 1 on the right. */
  home(k) { const r = STICK + 26; return [k ? innerWidth - r - this.inset[1] : r + this.inset[0], innerHeight - r - 14]; }

  down(e) {
    if (!this.active) return;
    if (e.pointerType === 'mouse') { this.used = 'mouse'; if (this.held) this.act('click');
      else { this.lock(); this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; } return; }
    this.used = 'touch'; if (e.isPrimary) this.sticks = [null, null]; // no other finger is down, whatever became of the last ones
    const k = e.clientX < innerWidth / 2 ? 0 : 1;
    if (this.sticks[k]) return;
    // A thumb that lands on the stick takes hold of it there; anywhere else on its side the stick comes to the thumb.
    let [x, y] = this.home(k);
    if (Math.hypot(e.clientX - x, e.clientY - y) > STICK) [x, y] = [e.clientX, e.clientY];
    this.sticks[k] = { id: e.pointerId, x, y, dx: 0, dy: 0 };
    this.moved(e);
  }
  moved(e) {
    const stick = this.sticks.find((s) => s?.id === e.pointerId), { drag } = this;
    if (stick) {
      const dx = (e.clientX - stick.x) / STICK, dy = (e.clientY - stick.y) / STICK, l = Math.max(1, Math.hypot(dx, dy));
      stick.dx = dx / l; stick.dy = dy / l;
    } else if (drag?.id === e.pointerId && !document.pointerLockElement) {
      this.look.x += (e.clientX - drag.x) * 0.003 * this.mouse; this.look.y += (e.clientY - drag.y) * 0.003 * this.mouse;
      drag.x = e.clientX; drag.y = e.clientY;
    }
  }
  up(e) {
    this.sticks = this.sticks.map((s) => (s?.id === e.pointerId ? null : s));
    if (this.drag?.id === e.pointerId) this.drag = null;
  }

  /** Once a frame. */
  read(dt) {
    const m = { x: 0, y: 0, z: 0, roll: 0 };
    for (const k of this.keys) if (HELD[k]) m[HELD[k][0]] += HELD[k][1];
    for (const k of this.keys) if (LIGHT[k]) this.light += LIGHT[k] * dt * 3;
    this.boost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const ways = [...this.keys].filter((k) => TURN[k]); this.turning = ways.length ? Math.min(1, this.turning + dt * 2) : 0;
    for (const k of ways) this.look[TURN[k][0]] += TURN[k][1] * (0.4 + 1.5 * this.turning) * dt * this.stick;
    const [go, turn] = this.sticks;
    if (go) {
      const l = Math.hypot(go.dx, go.dy), k = l > 0.12 ? Math.min(1, (l - 0.12) / 0.63) / l : 0;
      m.x += go.dx * k; m.z += go.dy * k;
      if (l > 0.94) this.boost = true; // at its edge
    }
    if (turn) {
      const l = Math.hypot(turn.dx, turn.dy), k = l > 0.10 ? ((l - 0.10) / 0.90) ** 1.6 / l : 0; // fine near the middle
      this.look.x += turn.dx * k * 2.5 * dt * this.stick; this.look.y += turn.dy * k * 1.7 * dt * this.stick;
    }
    for (const g of pads()) {
      if (!g?.connected || g.mapping !== 'standard') continue;
      const was = this.pad ?? [], now = g.buttons.map((x) => x.pressed); this.pad = now;
      if (now.some(Boolean) || g.axes.some((v) => Math.abs(v) > 0.3)) this.stirred = performance.now();
      if (now.some((x, i) => x && !was[i])) this.used = 'pad';
      if (this.menu?.(g, was)) { m.x = m.y = m.z = m.roll = 0; continue; }
      const [a, b, c, d] = g.axes.map((v) => (Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86));
      const on = (i) => g.buttons[i]?.value ?? 0;
      m.x += a; m.z += b; m.y += on(7) - on(6); m.roll += on(4) - on(5);
      this.look.x += c * Math.abs(c) * 2.6 * dt * this.stick; this.look.y += d * Math.abs(d) * 1.9 * dt * this.stick;
      if (on(10)) this.boost = true;
      this.light += (on(15) - on(14)) * dt * 3;
      [[0, 'go'], [2, 'see'], [3, 'mesh'], [1, 'assist'], [8, 'next'], [9, 'options'], [12, 'watch'], [13, 'sync']].forEach(([i, what]) => { if (now[i] && !was[i]) this.act(what); });
      if (a || b || c || d) this.used = 'pad';
    }
    const l = Math.hypot(m.x, m.z);
    if (l > 1) { m.x /= l; m.z /= l; }
    this.move = m;
    const look = this.look;
    this.look = { x: 0, y: 0 };
    return look;
  }
  still() { this.keys.clear(); this.sticks = [null, null]; this.drag = null; this.look = { x: 0, y: 0 }; }
}
