// Who watches the ride on a screen: it stays lit, a finger or the mouse looks around, and only a tap asks it to stop.

/** Keeps the screen lit while `on()`. A phone that nobody touches locks itself after half a minute. A browser lets go of the
 *  screen when the page is hidden, and some grant it only just after a touch; so we ask again. Returns what asks at once. */
export function awake(on) {
  let lock = null, asks = false;
  const look = async () => {
    if (!navigator.wakeLock || asks) return;
    if (!on() || document.hidden) { const was = lock; lock = null; was?.release().catch(() => {}); return; }
    if (lock && !lock.released) return;
    asks = true; try { lock = await navigator.wakeLock.request('screen'); } catch { lock = null; /* the battery is low, or it wants a touch first */ } asks = false;
  };
  for (const t of ['pointerup', 'visibilitychange']) document.addEventListener(t, look);
  setInterval(look, 2500);
  return look;
}

const FAR = [0.75, 0.42]; // rad, how far to the side and up or down
const STILL = 9, LONG = 600; // px and ms: more than that is no tap

/** Looks around while the ride goes on, and a few seconds later ahead again. */
export class Peek {
  yaw = 0; pitch = 0; // rad, to the left and up
  want = [0, 0]; rest = 0; held = new Map(); moved = false;
  /** A finger or a button goes down. */
  down(e) { if (!this.held.size) { this.moved = false; this.at = e.timeStamp; } else this.moved = true; /* two fingers */ this.held.set(e.pointerId, [e.clientX, e.clientY, e.clientX, e.clientY]); }
  /** `k`: rad for each pixel, so that what one holds stays under the finger. */
  move(e, k) {
    const p = this.held.get(e.pointerId); if (!p) return;
    const [dx, dy] = [e.clientX - p[0], e.clientY - p[1]]; if (!this.moved && Math.hypot(e.clientX - p[2], e.clientY - p[3]) < STILL) return;
    this.moved = true; this.rest = 2.5; p[0] = e.clientX; p[1] = e.clientY; if (this.held.size > 1) return;
    [dx, dy].forEach((d, i) => { this.want[i] = Math.max(-FAR[i], Math.min(FAR[i], this.want[i] + d * k)); });
  }
  /** It goes up again: true if that was a tap. */
  up(e) { const had = this.held.delete(e.pointerId); return had && e.type === 'pointerup' && !this.moved && e.timeStamp - this.at < LONG; }
  step(dt) {
    if (!this.held.size && (this.rest -= dt) < 0) for (const i of [0, 1]) this.want[i] *= Math.exp(-dt * 1.1);
    const k = 1 - Math.exp(-dt * (this.held.size ? 22 : 7)); this.yaw += (this.want[0] - this.yaw) * k; this.pitch += (this.want[1] - this.pitch) * k;
  }
  clear() { this.yaw = this.pitch = this.rest = 0; this.want = [0, 0]; this.held.clear(); }
}
