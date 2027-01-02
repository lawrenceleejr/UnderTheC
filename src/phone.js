// What a telephone or a tablet needs besides the two sticks: buttons that work while a thumb is on a stick, a slider that can be
// taken hold of anywhere, no gestures of the browser in the middle of the game, a screen that stays on, and a way back after
// the graphics were lost. Nothing in here knows the game; main.js says what to do.
const UA = navigator.userAgent, HEADSET = /Quest|OculusBrowser|Pico| VR /.test(UA);
export const APPLE = /iP(hone|ad|od)/.test(UA) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
/** One that is held in the hands. */
export const HANDHELD = !HEADSET && (/iP(hone|ad|od)|Android/.test(UA) || (APPLE && !navigator.xr)); // a Vision Pro says that it is a Mac with a touch screen, but it has WebXR
/** And never shows a picture in a headset, for all we know. */
export const FLAT = HANDHELD && (APPLE || /Mobile/.test(UA));

const PLAYS = 'button, a, input, select, label, summary, #options, #end'; // what wants its touches as they are

/** No gestures of the browser: no zoom with two fingers, no selected text, and no swipe from the edge that leaves the page. */
export function still() {
  for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  document.addEventListener('touchstart', (e) => { if (e.cancelable && !e.target.closest?.(PLAYS)) e.preventDefault(); }, { passive: false }); // Safari goes back a page on a swipe from the edge, unless its first touch is taken
}

/** Browsers make a click only from a finger that is alone on the glass. With a thumb on a stick no button would work, so here the second finger clicks, too. */
export function fingers() {
  const down = new Map(); let made = null;
  addEventListener('pointerdown', (e) => { const b = e.pointerType === 'touch' && !e.isPrimary && e.target.closest?.('button, label, a, summary'); if (b) down.set(e.pointerId, b); }, true);
  addEventListener('pointercancel', (e) => down.delete(e.pointerId), true);
  addEventListener('pointerup', (e) => {
    const b = down.get(e.pointerId); down.delete(e.pointerId); if (!b || b.disabled) return;
    const r = b.getBoundingClientRect(); if (e.clientX < r.left - 12 || e.clientX > r.right + 12 || e.clientY < r.top - 12 || e.clientY > r.bottom + 12) return; // it slid off
    made = { b, at: performance.now() }; b.click();
  }, true);
  addEventListener('click', (e) => { if (e.isTrusted && made && performance.now() - made.at < 500 && made.b.contains(e.target)) { made = null; e.stopImmediatePropagation(); e.preventDefault(); } }, true); // and if the browser makes one as well, one is enough
}

/** A slider for a thumb: it may land beside the knob and still take hold of it, without a jump; farther away the knob comes to it.
 *  Safari moves a slider only from its knob, and no browser moves it well while another finger is down. */
export function thumbed(slider, { edge = 20, grab = 34 } = {}) { // px: from the end of the box to where the knob stands at the end; and how far beside it one may miss it
  let held = null;
  const place = () => { const r = slider.getBoundingClientRect(); return [r.left + edge, r.width - 2 * edge]; }, { min, max } = { min: () => +slider.min, max: () => +slider.max };
  const put = (x) => { const [from, wide] = place(), v = min() + Math.max(0, Math.min(1, (x - from) / wide)) * (max() - min()); slider.value = v; slider.dispatchEvent(new Event('input', { bubbles: true })); };
  slider.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false }); // it is moved here, and not by the browser as well
  slider.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || held) return;
    const [from, wide] = place(), knob = from + ((slider.value - min()) / (max() - min() || 1)) * wide, off = e.clientX - knob, near = Math.abs(off) < grab;
    held = { id: e.pointerId, off: near ? off : 0 }; if (!near) put(e.clientX);
  });
  addEventListener('pointermove', (e) => { if (held?.id === e.pointerId) put(e.clientX - held.off); });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { if (held?.id === e.pointerId) held = null; });
  addEventListener('blur', () => { held = null; });
}

/** px that the edges of the screen take on the left and on the right: the round corners, and the camera of a phone on its side. */
export function insets(tell) {
  const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:0 env(safe-area-inset-right,0px) 0 env(safe-area-inset-left,0px)'; document.body.append(probe);
  const read = () => { const s = getComputedStyle(probe); tell([parseFloat(s.paddingLeft) || 0, parseFloat(s.paddingRight) || 0]); };
  read(); for (const t of ['resize', 'orientationchange', 'pageshow']) addEventListener(t, () => { read(); setTimeout(read, 400); }); // some phones know it only after they have turned
}

/** The screen stays on while `wanted()`. A phone goes dark after half a minute without a touch, which is less than the ride or a page of text takes. */
export function awake(wanted) {
  if (!navigator.wakeLock) return;
  let lock = null, asks = false, touched = false;
  const look = async () => {
    if (asks || document.hidden) return;
    const want = wanted();
    if (!want && !touched) { lock?.release().catch(() => {}); lock = null; return; }
    if (lock && !lock.released) { touched = false; return; }
    asks = true; touched = false;
    try { lock = await navigator.wakeLock.request('screen'); } catch { lock = null; /* Safari wants a touch first, and a phone that saves power may say no */ }
    asks = false;
  };
  addEventListener('pointerup', function first() { removeEventListener('pointerup', first); touched = true; look(); }); // whoever had it once from a touch gets it again without one
  addEventListener('pointerup', () => { if (!lock || lock.released) look(); });
  document.addEventListener('visibilitychange', look); setInterval(look, 5000);
}

/** The back button of a phone, and a swipe from the edge: one step back in the game, and not out of it. Call what it returns with each picture: `inside` is whether there is something to go back from.
 *  There are two entries for that, so that one can go back twice. Browsers skip those that were made without a touch, so the second waits for one. `step(left)`: how many are left. */
export function backs(step) {
  let deep = 0;
  const go = (n) => { try { if (n < 0) history.go(n); else history.pushState({ inside: n }, ''); return true; } catch { return false; /* not allowed here */ } };
  if (history.state?.inside) go(-history.state.inside);
  addEventListener('popstate', () => { const at = +(history.state?.inside ?? 0), was = deep; deep = at; if (at < was) step(at); });
  return (inside) => {
    if (!inside) { if (deep) { const n = deep; deep = 0; go(-n); } return; }
    if (deep < 2 && navigator.userActivation?.isActive !== false || !deep) { deep++; go(deep); }
  };
}

/** When a phone is short of memory it takes the graphics away, or ends the page and loads it again without a word. Then the game goes on
 *  where it was, and draws less. `where()`: what to remember. `sorry()`: it happened twice in a short time. Returns what was remembered, or nothing. */
const LOST = 'under-the-c-lost', HERE = 'under-the-c-here';
export function survive(canvas, where, sorry) {
  const note = (k, v) => { try { if (v) sessionStorage.setItem(k, JSON.stringify(v)); else sessionStorage.removeItem(k); } catch { /* private window */ } };
  let was = null, here = null; try { was = JSON.parse(sessionStorage.getItem(LOST)); here = JSON.parse(sessionStorage.getItem(HERE)); } catch { /* private window */ }
  // A page that ends as it should takes this note away. One that finds it was ended by the browser.
  let over = false;
  const write = (away = false) => { if (over) return; const place = where(); note(HERE, place && { at: Date.now(), place, away }); };
  note(HERE); setInterval(() => { if (!document.hidden) write(); }, 1000); addEventListener('pagehide', () => { over = true; note(HERE); }); addEventListener('pageshow', () => { over = false; }); document.addEventListener('visibilitychange', () => write(document.hidden));
  const back = here?.away && Date.now() - here.at < 1800000 ? here.place : null; // nobody looked at it, and it was put away to save room
  if (here && !here.away) { const again = was && here.at - was.at < 60000; was = { at: here.at, place: again ? null : here.place }; note(LOST, was); if (again) was.twice = true; }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    const now = Date.now(); let kept = false;
    if (!(was && now - was.at < 60000)) try { sessionStorage.setItem(LOST, JSON.stringify({ at: now, place: where() })); kept = true; } catch { /* private window */ }
    if (!kept) return sorry();
    const again = () => { if (!document.hidden) location.reload(); };
    document.addEventListener('visibilitychange', again); setTimeout(again, 600);
  });
  if (!was) return back && { place: back, lean: false };
  const { place, twice } = was; if (place) { was = { ...was, place: null }; try { sessionStorage.setItem(LOST, JSON.stringify(was)); } catch { /* private window */ } } // the place once; that it happened, for as long as the page is open
  return { place: place ?? back, twice, lean: true };
}

/** Whether this chip can draw into `target`. Older ones (an iPad with an A10) have no room for four pictures of 32-bit numbers at a time. */
export function draws(renderer, target) {
  const was = renderer.getRenderTarget(), gl = renderer.getContext(); renderer.setRenderTarget(target);
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; renderer.setRenderTarget(was); return ok || gl.isContextLost();
}
