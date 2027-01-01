// Bell's thread: J. S. Bell, "How to teach special relativity" (1976), after Dewan and Beran (1959).
// Two ships at rest with a thread between them start at one instant and speed up alike. What the sizes
// are, where every point is at each instant of the frame they started in, and who finds what when.
export const BELL = { x: -45, y: 1.75, z: 108, apart: 6, a: 1, go: 14.4, tears: 1.4 }; // m; m/s² felt aboard; m of the way; the stretch at which it tears
export const BELL_LIGHT = [299792458, 100, 30, 15, 10, 8, 6, 5, 4, 3.5, 3]; // m/s
export const [REAR, FRONT] = [-(BELL.go + BELL.apart) / 2, (BELL.apart - BELL.go) / 2]; // m from the middle: where they start

/** m: c²/a. The world line of a ship is a hyperbola of this radius. */
export const radius = (c) => (c * c) / BELL.a;
/** ct at which the thread tears; Infinity if it does not on this way. */
export function tear(c) { const r = radius(c), ct = r * Math.sqrt(BELL.tears ** 2 - 1); return r * (BELL.tears - 1) < BELL.go ? ct : Infinity; }
/** ct at which the ships have come to the end of the way. */
export function last(c) { const r = radius(c); return Math.sqrt((2 * r + BELL.go) * BELL.go); }
/** Where a point is, ct after the start. `q`: m from its ship, at the start. If `rigid` it keeps its length for
 *  those aboard, as a ship does or a thread tied at one end only; or else it does just what its ship does. */
export function along(ct, from, q, c, rigid = false) {
  if (ct <= 0) return from + q;
  const r = radius(c) + (rigid ? q : 0);
  return from + q + (ct * ct) / (Math.hypot(r, ct) + r); // that is √(r² + ct²) − r, also when r is huge
}
/** The same as an event for one who has b = v/c and is at x at ct: { x, ct } at his or her instant. */
export function meets(b, x, ct, line) {
  let [lo, hi] = [ct - 400, ct + 400];
  for (let i = 0; i < 44; i++) { const m = (lo + hi) / 2; if (m - ct < b * (line(m) - x)) lo = m; else hi = m; }
  return { x: line(lo), ct: lo };
}
/** The ships' speed over c, and γ, ct after the start. */
export function pace(ct, c) { const s = Math.max(0, ct) / radius(c), g = Math.hypot(1, s); return { b: s / g, g }; }
/** m from the rear ship to the other one, and to the end of a thread that is tied only to it, for one with b at x and ct. */
export function measure(b, x, ct, c) {
  const g = 1 / Math.sqrt(1 - b * b), at = (from, q, rigid) => { const e = meets(b, x, ct, (t) => along(t, from, q, c, rigid)); return g * (e.x - b * e.ct); };
  const rear = at(REAR, 0);
  return { apart: at(FRONT, 0) - rear, loose: at(REAR, BELL.apart, true) - rear };
}

/** The walk through it. `run`: whether the ships fly; `loose`: the second thread; `frame`: 0 the start's, 1 the rear ship's. */
export const TOUR = [
  { text: 'Two rockets are at rest with a thread stretched between them. They start at the same time and speed up in exactly the same way.', go: 'Go on', stay: 'Skip' },
  { text: 'Moving things get shorter. Do the rockets get closer together along with the thread, or does the thread break?', go: 'It breaks', stay: 'It holds' },
  { run: true, yes: 'Yes, it breaks. When John Bell asked his colleagues at CERN, they agreed that it holds, and they were wrong.', no: 'It breaks. When John Bell asked his colleagues at CERN, they agreed that it holds too, and they were wrong.', go: 'Why?' },
  { run: true, text: 'Length contraction shortens each rocket and the thread. The gap depends only on how the rockets fly, and they do the same thing at the same time, so it stays 6 m.', go: 'What about the thread?' },
  { run: true, loose: true, text: 'The lower thread is tied at one end only, so it is free to contract. It shows how long a moving thread is.', go: 'And the upper one?' },
  { run: true, loose: true, text: 'The upper thread is tied at both ends and cannot get shorter. It stretches until it breaks.', go: 'What about on board?' },
  { run: true, loose: true, frame: 1, text: 'On the rear rocket, the loose thread keeps its length. In this frame the front rocket started first, so it moves away.', go: 'Who is right?' },
  { run: true, loose: true, text: 'They both are. They explain it differently, and they agree that the thread breaks.', go: 'Explore', stay: 'Again' },
];
