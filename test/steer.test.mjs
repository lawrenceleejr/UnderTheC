// The ride through space without pictures: on every screen the thing the words speak of stays in the middle, and the sky never goes by fast.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { Space } from '../src/space.js';
import { Fly } from '../src/fly.js';
import { Ride } from '../src/ride.js';
import { Steer } from '../src/steer.js';
import { SPACE_LIGHT, lightAt } from '../src/stops.js';
import * as R from '../src/relativity.js';

const DEG = 180 / Math.PI, WHO = ['', 'Saturn', 'the dark thing', 'the hole', 'the way in', '', 'the Earth', 'the ball'];
/** One scene after the other. `room`: what one sees to the side and up, rad. Gives for each what was seen of its thing. */
function fly(room, dt = 1 / 30) {
  const space = new Space(), ship = new Fly(space), ride = new Ride(), seen = {}; let s = 0, c, aim, steer = null, was = null, before = 0;
  const light = (v, now) => { s = v; aim = lightAt(SPACE_LIGHT, s); if (now) c = aim; };
  const to = (i, v) => { light(v, true); space.hide(false); space.arrive(i, c); space.arrive(i, c); for (const k of [ship.spin, ship.push]) k.set(0, 0, 0); };
  const there = { earth: () => to(1, 5), saturn: () => to(0, 0), ball: () => to(4, 20) };
  ride.drives = {
    place(name, go) { if (!there[name]) { ride.on = false; return; } there[name](); steer = new Steer(space, room, 0.11); go(); }, light: (v, now) => { if (v !== undefined) light(v, now); return s; },
    happened: (what) => (what === 'inside' ? !!space.inside : what === 'me' && space.fallen.me >= 1), over() {},
    cue({ near, over, orbit, behind, dive, hide, far }) { if (hide !== undefined) space.hide(hide, 1, room[0] < 0.5); if (far) steer.apart(far, over); if (near) steer.near(near, over); if (orbit !== undefined) steer.orbit(orbit); if (behind) steer.behind(behind); if (dive) steer.dive(); },
  };
  ride.on = true;
  for (const [first, last] of [[1, 4], [6, 7]]) { if (first === 6) space.inside = null; ride.on = true; ride.to(first); was = null;
    while (ride.on && ride.n <= last) {
      ride.step(dt); if (!ride.on || !ride.here || ride.n > last) continue;
      const left = Math.log(aim / c); c = Math.abs(left) < 1e-4 ? aim : c * Math.exp(left * (1 - Math.exp(-dt * 5)));
      space.pace(c, true); steer.sail(dt, ship, false); space.collapse(dt); if (before !== aim || Object.values(space.fallen).some((f) => f > 0 && f < 1)) space.clear(); before = aim; space.pace(c, true); if (space.inside) continue;
      const b = space.bodies[0], beta = R.mul(space.u, 1 / Math.sqrt(1 + R.dot(space.u, space.u))), back = space.turn.clone().invert(), view = (w) => new Vector3(...R.unit(R.seen(w, beta))).applyQuaternion(back), at = R.add(b.x, space.x, -1);
      if (b.gone && R.len(at) < 2.4 * b.m) { seen[ride.n].t = ride.t; continue; } // just above the horizon space itself whirls around
      // How fast stars go by, near the middle of the window.
      const flow = was?.n === ride.n ? Math.max(...was.stars.map(([w, p]) => (view(w).angleTo(p) / dt) * DEG)) : 0;
      was = { n: ride.n, stars: [[0.25, 0, -1], [-0.25, 0, -1], [0, 0.3, -1]].map((v) => { const w = R.unit(new Vector3(...v).applyQuaternion(space.turn).toArray()); return [w, view(w)]; }) };
      const d = view(R.unit(at)), o = (seen[ride.n] ??= { off: 0, flow: 0, size: 0, first: d }); o.off = Math.max(o.off, d.angleTo(o.first) * DEG); o.flow = Math.max(o.flow, flow); o.size = Math.asin(Math.min(1, Math.max(b.r, 2.6 * b.rs) / R.len(at))); o.t = ride.t; o.images = space.dark ? space.images().map((w) => new Vector3(...w).applyQuaternion(back).angleTo(d) * DEG) : o.images; if (ride.n === 2 && ride.t > 9 && ride.t < 12.4) o.wide = o.images;
    }
  }
  return { seen, inside: !!space.inside, me: space.fallen.me };
}
for (const [name, room] of Object.entries({ 'a headset': [1, 0.8], 'a laptop': [0.78, 0.506], 'a phone upright': [0.42, 0.77], 'a phone on its side': [0.88, 0.506] })) test(`the ride through space, on ${name}`, () => {
  const { seen } = fly(room), least = Math.min(...room);
  for (const [n, o] of Object.entries(seen)) {
    assert(o.off < 3, `${WHO[n]} stays where it is in the window: ${o.off.toFixed(1)}°`);
    assert(o.flow < 9, `the sky goes by slowly at ${WHO[n]}: ${o.flow.toFixed(1)}°/s`);
  }
  for (const n of [1, 3, 6]) assert(seen[n].size > Math.min(0.24, 0.5 * least) && seen[n].size < 0.77 * least, `${WHO[n]} is large, and all of it is in view: ${(seen[n].size * DEG).toFixed(0)}°`);
  assert(Math.max(...seen[2].wide) < 0.8 * Math.max(...room) * DEG, `both pictures of the star are in view: ${seen[2].wide.map((x) => x.toFixed(0))}°`);
  assert(Math.abs(seen[2].images[0] - seen[2].images[1]) < 4, 'the star is right behind the dark thing at the end');
  assert(seen[4].t > 7 && seen[4].t < 15, `it takes a while to fall in: ${seen[4].t.toFixed(1)} s`);
});
test('and where pictures are very slow', () => {
  const { seen } = fly([0.42, 0.77], 0.15); for (const [n, o] of Object.entries(seen)) assert(o.off < 5, `${WHO[n]} stays where it is in the window: ${o.off.toFixed(1)}°`);
  assert(seen[4].t < 17, `and the ship still falls in: ${seen[4].t.toFixed(1)} s`);
});
