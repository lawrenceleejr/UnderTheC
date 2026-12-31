// The barn and the ladder: sizes that the world (scripts/world.mjs), the shaders and the game share.
export const BARN = { x: 0, z: 100, y: 0.32, long: 12, wide: 5, eave: 3.2, ridge: 5.3, door: 0.86, tall: 2.35 }; // m; `door`: the width of a leaf
export const LADDER = { long: 14, w: 10, way: 60 }; // m by its own rulers; γv in m/s, whatever light does; m of its lane
const OPEN = 1.35; // rad

/** How the ladder moves when light goes at c: its speed, over c; γ; its length in the barn. */
export function ladder(c) {
  const g = Math.sqrt(1 + (LADDER.w / c) ** 2), b = LADDER.w / c / g;
  return { b, g, v: b * c, long: LADDER.long / g };
}
/** The doors, by the barn's clocks. Both slam at the moment the middle of the ladder is in the middle of the
 *  barn, and spring open again at once: a slam is one event, a point of spacetime. The leaves go there and
 *  back in `swing` s each way, with their tips just slower than light. */
export function slam(c) {
  const l = ladder(c), swing = Math.max(0.02, (OPEN * BARN.door) / (0.97 * c));
  return { ...l, swing, fits: (BARN.long - l.long) / 2 / l.v > 0.34 * swing };
}
/** An event at x on the line through the barn, ct after the slam, for one who moves along it with b = v/c. */
export function seenBy(b, x, ct) { const g = 1 / Math.sqrt(1 - b * b); return [g * (x - b * ct), g * (ct - b * x)]; }
/** What the slider of light goes through, in m/s. From 14 on the ladder fits. */
export const BARN_LIGHT = [299792458, 100, 40, 25, 18, 14, 11, 9, 7.5, 6, 5];
export const DOOR = `
uniform vec3 uSlam; // when both doors slam; s to swing; whether they do it
float doorAt(float t) { return ${OPEN.toFixed(3)} * mix(1.0, min(abs(t - uSlam.x) / uSlam.y, 1.0), uSlam.z); } // rad, how far open`;
