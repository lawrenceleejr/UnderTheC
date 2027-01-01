// For everyone: menus with a gamepad or the keyboard alone, words for a screen reader, and larger type on a large screen.
import { metric, reading } from './hud.js';

const $ = (id) => document.getElementById(id);
const seen = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';

/** On a large screen all that one reads grows, more slowly than the screen. In its own px the room is never less than on a
 *  laptop of 1512 × 860, so nothing meets that did not meet there. */
function grow() {
  const k = Math.min(innerWidth / 1512, innerHeight / 860), z = Math.min(2, Math.max(1, Math.round((0.4 + 0.6 * k) * 20) / 20));
  document.documentElement.style.setProperty('--big', z);
}
addEventListener('resize', grow); grow();

/** While the options are up nothing behind them has the focus, and it goes back to where it was. The buttons above them still work. */
const BEHIND = ['card', 'count', 'panels', 'names', 'launch', 'say'];
export function dialog(on, home) {
  for (const id of BEHIND) $(id).inert = on;
  (on ? $('options') : home ? $('setup') : $('gl')).focus({ preventScroll: true });
}

/** The keys under the buttons, and what they are called on a gamepad. */
const PAD = { 't-home': '', 't-watch': '↑', 't-mesh': 'Y', 't-see': 'X', 't-assist': 'B', 't-full': '', 't-options': 'Start', launch: 'A', sync: '↓', light: '← →' };
let hands = null;
export function caps(now) {
  if (now === hands) return; hands = now;
  const pad = now === 'pad'; document.body.classList.toggle('pad', pad);
  for (const id in PAD) { const k = $(id).querySelector('kbd'); k.dataset.key ??= k.textContent; k.textContent = pad ? PAD[id] : k.dataset.key; }
}
/** The same for what stands on an answer. */
export const cap = (key, now, lesson) => (now === 'pad' ? { 1: 'A', 2: 'B', Enter: 'A', K: lesson ? '↓' : 'B', B: 'Back' }[key] : key);

/** A gamepad in a menu: the cross or the left stick goes from one thing to the next, A presses it, left and right move a slider.
 *  `was`: the buttons a moment ago. */
let way = '', due = 0, held = 0;
export function steer(g, was, root) {
  const now = performance.now(), on = (i) => g.buttons[i]?.pressed, hit = (i) => on(i) && !was[i], [x, y] = g.axes;
  const to = on(12) || y < -0.6 ? 'up' : on(13) || y > 0.6 ? 'down' : on(14) || x < -0.6 ? 'left' : on(15) || x > 0.6 ? 'right' : '';
  const all = [...root.querySelectorAll('button, input, select, summary, a')].filter((e) => !e.disabled && seen(e)), at = all.includes(document.activeElement) ? document.activeElement : null;
  const go = to && (to !== way || (now > due && held > 9)); held = to === way ? held + 1 : 0; if (go) due = now + (to === way ? 110 : 420); way = to;
  if (hit(0)) { if (!at) all[0]?.focus(); else if (at.tagName === 'SELECT') { at.selectedIndex = (at.selectedIndex + 1) % at.length; at.dispatchEvent(new Event('change')); } else at.click(); return; }
  if (!go) return;
  if (!at) { (root.querySelector('.here') ?? all[0])?.focus(); return; }
  if (at.type === 'range' && (to === 'left' || to === 'right')) { if (to === 'left') at.stepDown(); else at.stepUp(); at.dispatchEvent(new Event('input')); return; }
  nearest(at, all, to)?.focus();
}
/** The next thing in this direction: what stands in line comes first. */
function nearest(at, all, to) {
  const a = at.getBoundingClientRect(), flat = to === 'left' || to === 'right', sign = to === 'right' || to === 'down' ? 1 : -1; let [best, least] = [null, Infinity];
  for (const e of all) {
    const b = e.getBoundingClientRect(), [ca, cb] = flat ? [a.left + a.right, b.left + b.right] : [a.top + a.bottom, b.top + b.bottom], far = (sign * (cb - ca)) / 2; if (e === at || far < 4) continue;
    const aside = flat ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : Math.max(0, b.left - a.right, a.left - b.right), cost = far + 3 * aside + (flat ? 0 : 0.01 * Math.abs(b.left - a.left));
    if (flat && aside > 0) continue;
    if (cost < least) [best, least] = [e, cost];
  }
  return best;
}

/** The arrow keys go from one point of view to the next, as in any group of which one is chosen. */
$('frames').addEventListener('keydown', (e) => {
  const d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.code], all = [...$('frames').children], i = all.indexOf(e.target); if (!d || i < 0) return;
  e.preventDefault(); const b = all[(i + d + all.length) % all.length]; b.focus(); b.click();
});

/** What the drawings say, for who does not see them. Once a second is enough. */
const WORDS = {
  watch: (s) => `Your clock: ${reading(s.own, s.kind)}. ${s.kind === 'walk' ? 'Town' : 'Flat lab frame'}: ${reading(s.far, s.kind)}.`,
  metric: (s) => `The metric, in rows for c t, x, y and z: ${metric(s, s.plus).map((r) => r.join(', ')).join('; ')}.`,
  race: (s) => `You: ${reading(s.race.mine, s.kind)}. The launched clock: ${reading(s.race.tau, s.kind)}.`,
  fall: (s) => `Flat lab frame: ${reading(s.fall.lab * s.fall.tick, s.kind)}. You: ${reading(s.fall.own * s.fall.tick, s.kind)}.`,
  chart: () => 'Spacetime diagram. Space goes to the right and time goes up.',
};
let last = 0;
export function describe(s, on) {
  const now = performance.now(); if (now - last < 1000) return; last = now;
  for (const k in on) if (on[k]) $(k).firstElementChild.ariaLabel = WORDS[k](s);
}

/** Who asks the system for less motion gets it, and the options say so. */
export function still(calm) {
  const b = $('o-sway'), t = b.parentElement; b.disabled = calm; t.querySelector('small')?.remove();
  if (calm) { b.checked = false; t.insertAdjacentHTML('beforeend', '<small>off, because your system asks for less motion</small>'); }
}
