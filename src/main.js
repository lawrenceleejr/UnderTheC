// The game: which place one is in, what happens there, and a frame of it.
import { PerspectiveCamera, Group, Quaternion, Scene, Vector3, Vector4, WebGLRenderer } from 'three';
import { Piazza } from './piazza.js';
import { Space } from './space.js';
import { Lens } from './lens.js';
import { Walk } from './walk.js';
import { Fly } from './fly.js';
import { Input, STICK } from './input.js';
import { Pace } from './pace.js';
import { Sound } from './audio.js';
import { Headset } from './xr.js';
import { Panel, length, matrix, race, reading, speed, time, watch } from './hud.js';
import { rel, day } from './glsl.js';
import * as R from './relativity.js';
import { STOPS, WALK, YOU, arrival, footSpeed, speedAt, lapse } from './stops.js';
import { WALK_NOTES, FLY_NOTES, HOLE, SAY, SYNC } from './notes.js';

const $ = (id) => document.getElementById(id);
const touch = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)');
const EYE = 1.65;

const renderer = new WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' });
renderer.xr.enabled = true;
renderer.info.autoReset = true;
const lens = new Lens(renderer), pace = new Pace(touch ? 3 : 1), sound = new Sound();
const panels = { race: new Panel($('race').firstChild, race), metric: new Panel($('metric').firstChild, matrix), watch: new Panel($('watch').firstChild, watch) };
const camera = new PerspectiveCamera(66, 1, 0.05, 2500), rig = new Group();
rig.add(camera);
const [town, space] = [new Piazza(), new Space()];
const [walk, fly] = [new Walk(town), new Fly(space)];
const scenes = { walk: new Scene(), fly: new Scene() };
scenes.walk.add(town.group);
scenes.fly.add(space.dome, fly.cabin);

const game = window.game = {
  mode: 'title', // title, walk, fly, end
  c: R.C0, aim: R.C0, // light now, and where it is going
  orbs: 0, zero: { own: 0, far: 0 }, /* when clocks were set */ since: 0, // s since the last orb
  options: false, fade: 1, dark: 0, // 1: seen, 0: black; and what it goes to
  renderer, lens, pace, walk, fly, town, space, rig, camera, sound, rel, frames: 0,
};
const set = { see: true, colour: true, beam: true, mesh: false, watch: false, hints: true, sign: '+', shutter: true, dof: true, flare: true, sway: true, assist: true, head: false, smooth: false, turn: 1 };
const KEPT = ['hints', 'sign', 'shutter', 'dof', 'flare', 'sway', 'turn', 'smooth', 'head'];
try { const old = JSON.parse(localStorage.getItem('under-the-c')); for (const k of KEPT) if (k in (old ?? {})) set[k] = old[k]; } catch { /* private window */ }

/* ---------- words ---------- */
let how = touch ? 'touch' : 'keys';
const hands = () => (headset.session ? 'xr' : input.used === 'touch' ? 'touch' : input.used === 'pad' ? 'pad' : how);
let hush = 0, asked = null;
function say(text, { action = null, hold = 0, hint = false } = {}) {
  if (hint && !set.hints) return;
  if (asked && !action) return; // a question stays until it is answered
  text = text.replace(/\{(\w+)\}/g, (_, k) => SAY[hands()][k]);
  $('say').firstElementChild.textContent = text;
  $('go').hidden = !action;
  $('stay').hidden = !action?.stay;
  if (action) $('go').textContent = hands() === 'keys' ? `${action.label}  ↵` : action.label;
  if (action?.stay) $('stay').textContent = hands() === 'keys' ? `${action.stay}  K` : action.stay;
  asked = action;
  $('say').classList.add('up');
  headset.say(text, action && `${SAY.xr.go}: ${action.label.toLowerCase()}`, action?.stay && `Press Y: ${action.stay.toLowerCase()}`);
  hush = action ? Infinity : performance.now() + (hold || 1900 + text.length * 55);
}
function quiet() { $('say').classList.remove('up'); headset.say(''); asked = null; hush = Infinity; }

/* ---------- places ---------- */
/** Go dark, change over, and come back. */
let turning = null;
function cut(change, slow = 1) { if (!turning) turning = { change, slow }; }
function changeOver(dt) {
  if (!turning) { game.dark = Math.min(1, game.dark + dt / 0.9); return; }
  game.dark -= dt / (0.55 * turning.slow);
  if (game.dark > 0) return;
  game.dark = 0;
  turning.change();
  turning = null;
  lens.cut();
}
function toMode(mode) {
  game.mode = mode;
  document.body.classList.toggle('title', mode === 'title');
  for (const id of ['tools', 'count']) $(id).hidden = mode === 'title' || mode === 'end';
  $('launch').hidden = !(touch && mode === 'fly');
  if (mode === 'end') $('tools').hidden = false;
  scenes[mode === 'walk' || mode === 'title' ? 'walk' : 'fly'].add(rig);
  $('t-assist').hidden = mode !== 'fly'; $('t-see').hidden = mode !== 'walk';
  input.active = mode === 'walk' || mode === 'fly';
  count();
}
function count() {
  const s = game.mode === 'fly' ? space.place : null;
  const [k, n] = s ? [space.next, s.u.length] : [game.orbs, WALK.orbs], dots = $('count').lastElementChild;
  dots.style.setProperty('--n', n); dots.style.setProperty('--k', k); dots.title = `${k} of ${n} orbs`;
}
const setLight = (c, now = false) => { game.aim = c; if (now) game.c = c; sound.mood = game.mode === 'walk' ? Math.min(1, game.orbs / WALK.orbs) : (space.stop + 1) / STOPS.length; };

function goWalk() {
  quiet();
  toMode('walk');
  town.reset(); town.time = 0; walk.start(); game.orbs = 0; game.since = 0;
  setLight(R.C0, true); game.zero = { own: 0, far: 0 }; rel.uZero.value.set(0, 0);
  headset.fresh = true; rig.rotation.set(0, 0, 0);
  count();
  say(WALK_NOTES[0], { hint: true });
}
function goFly(i, afresh = true) {
  quiet();
  toMode('fly');
  if (afresh) { space.own = space.far = 0; game.zero = { own: 0, far: 0 }; }
  const c = arrival(i);
  space.arrive(i, c); setLight(c, true);
  fly.spin.set(0, 0, 0); fly.push.set(0, 0, 0);
  game.since = 0; game.finish = null;
  headset.fresh = true; rig.rotation.set(0, 0, 0); rig.position.set(0, 0, 0);
  count();
  say(space.place.note);
}
function end() {
  toMode('end');
  input.unlock();
  const rs = (2 * R.G * YOU.M) / game.c ** 2;
  say(`You are a black hole, ${length(2 * rs)} across. Your ${time(space.own)} were ${time(space.far)} for the rest of the universe. Everything here is real except the speed of light.`, { action: { label: 'Begin again', run: () => cut(title) } });
}
function title() {
  quiet(); toMode('title'); town.reset(); town.time = 0; setLight(R.C0, true); walk.beta.set(0, 0, 0); walk.gamma = 1; game.t = 0;
}

/* ---------- what buttons do ---------- */
function show(k, on) {
  set[k] = on;
  const box = $(`o-${k}`);
  if (k === 'sign') box.value = on;
  if (k === 'watch') { $('t-watch').setAttribute('aria-pressed', on); document.body.classList.toggle('watching', on); }
  if (box?.type === 'checkbox') box.checked = on;
  if (k === 'mesh') $('t-mesh').setAttribute('aria-pressed', on);
  if (k === 'see') $('t-see').setAttribute('aria-pressed', on);
  if (k === 'assist') { fly.assist = on; $('t-assist').setAttribute('aria-pressed', on); }
  if (k === 'shutter') lens.shutter = on ? 1 : 0;
  if (k === 'flare') lens.flare = on ? 1 : 0;
  if (KEPT.includes(k)) try { localStorage.setItem('under-the-c', JSON.stringify(Object.fromEntries(KEPT.map((q) => [q, set[q]])))); } catch { /* private window */ }
}
function openOptions(on) {
  game.options = on;
  $('options').classList.toggle('up', on); $('options').inert = !on;
  if (on) { input.unlock(); input.still(); } else { $('gl').focus?.(); if (input.active) input.lock(); }
}
function act(what) {
  if (what === 'options') return openOptions(!game.options);
  if (what === 'unlocked') { if (input.active && !game.options && !asked && !document.hidden && !headset.session) openOptions(true); return; }
  if (asked?.stay && ((what === 'sync' && headset.session) || (what === 'assist' && hands() === 'pad'))) what = 'stay';
  if (what === 'stay') { if (asked?.stay) { quiet(); sound.click(); game.finish = null; say('The options take you further, any time.'); } return; }
  if (what === 'go' && asked) { const a = asked; quiet(); sound.click(); a.run(); return; }
  if (game.mode === 'title') return;
  if ((what === 'go' || what === 'launch') && game.mode === 'fly' && !turning && !game.options) {
    space.launch(new Vector3(0, 0, -1).applyQuaternion(headset.session ? headset.look : camera.quaternion)); game.told = false;
    sound.launch(); headset.knock(0.6, 50); navigator.vibrate?.(12);
  }
  if (what === 'watch') { show('watch', !set.watch); sound.click(); }
  if (what === 'sync') {
    if (!still()) return say(SYNC.not);
    const t = game.mode === 'walk' ? { own: walk.own, far: town.time } : { own: space.own, far: space.far };
    if (game.mode === 'walk') rel.uZero.value.set(t.far, ahead());
    game.zero = t; sound.click(); say(SYNC.done, { hold: 2600 });
  }
  if (what === 'mesh') { show('mesh', !set.mesh); sound.click(); }
  if (what === 'see' && game.mode === 'walk') { show('see', !set.see); sound.click(); say(set.see ? 'What light shows.' : 'What rulers find.', { hold: 2600 }); }
  if (what === 'assist' && game.mode === 'fly') { show('assist', !set.assist); sound.click(); say(set.assist ? 'The engines hold you.' : 'Engines off. You fall.', { hold: 2600 }); }
  if (what === 'hud') document.body.classList.toggle('bare');
}
/** s: how much further the town is than I am, since the clocks were set. */
const ahead = () => town.time - game.zero.far - (walk.own - game.zero.own);
/** s since midnight, by the clock of this computer. As I am at rest with it, this is my own time. */
const today = () => { const d = new Date(); return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000; };
/** At rest in the frame of the town, or of the things in space. */
const still = () => (game.mode === 'walk' ? walk.w.length() < 0.06 : R.len(space.u) * space.speed < 0.08);
const input = new Input($('gl'), act);
const headset = new Headset(renderer, act);
game.input = input; game.headset = headset; game.act = act; game.set = show; game.cut = cut; game.goFly = goFly; game.goWalk = goWalk;
rig.add(headset.tools);
headset.tools.visible = false;

const begin = (go) => { sound.start(); sound.click(); if (!headset.session) input.lock(); cut(go); };
$('walk').onclick = () => begin(goWalk);
$('fly').onclick = () => begin(() => goFly(0));
$('go').onclick = () => { act('go'); if (input.active) input.lock(); };
$('stay').onclick = () => { act('stay'); if (input.active) input.lock(); };
$('close').onclick = () => openOptions(false);
$('t-options').onclick = () => openOptions(!game.options);
$('t-watch').onclick = () => act('watch');
$('sync').onclick = () => act('sync');
$('launch').onclick = () => act('launch');
$('t-mesh').onclick = () => act('mesh');
$('t-see').onclick = () => act('see');
$('t-assist').onclick = () => act('assist');
$('gl').tabIndex = -1;
addEventListener('keydown', (e) => { if (e.code === 'Escape' && !document.pointerLockElement && game.mode !== 'title') openOptions(!game.options); });
for (const k of Object.keys(set)) { const box = $(`o-${k}`); if (box?.type === 'checkbox') box.onchange = () => show(k, box.checked); show(k, set[k]); }
$('o-sign').onchange = (e) => show('sign', e.target.value);
$('o-turn').value = set.turn; $('o-turn').oninput = (e) => show('turn', +e.target.value);
$('o-volume').value = sound.volume; $('o-volume').oninput = (e) => { sound.start(); sound.set(+e.target.value); };
[['The town', goWalk], ...STOPS.map((s, i) => [s.title, () => goFly(i)])].forEach(([name, go]) => {
  const b = document.createElement('button');
  b.textContent = name;
  b.onclick = () => { quiet(); openOptions(false); begin(go); };
  $('places').append(b);
});
$('vr').onclick = async () => {
  sound.start();
  try {
    await headset.start(() => { headset.tools.visible = false; rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); lens.cut(); resize(true); if (game.mode === 'walk' || game.mode === 'fly') openOptions(true); });
    headset.tools.visible = true;
    if (game.options) openOptions(false);
    if (game.mode === 'title') cut(goWalk);
    say('Left stick to move, right stick to turn.');
  } catch (e) { $('error').textContent = `The headset would not start: ${e.message}`; }
};

/* ---------- a frame ---------- */
let [last, W, H] = [0, 0, 0];
function resize(force) {
  if (renderer.xr.isPresenting) return;
  const [w, h] = [innerWidth, innerHeight], l = pace.now;
  let ratio = Math.min(devicePixelRatio || 1, 2) * l.size;
  ratio *= Math.min(1, Math.sqrt(3.7e6 / (w * h * ratio * ratio))); // at most 1440p
  if (force || w !== W || h !== H || ratio !== renderer.getPixelRatio()) {
    [W, H] = [w, h];
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
    lens.setSize(Math.max(2, Math.floor(w * ratio)), Math.max(2, Math.floor(h * ratio)));
    camera.aspect = w / h;
    // Wide enough in both directions, on a phone held upright too.
    camera.fov = Math.min(88, Math.max(58, (2 * Math.atan(Math.tan(0.46) / Math.min(1, camera.aspect * 0.9)) * 180) / Math.PI + 6));
    camera.near = 0.05; camera.far = 2500;
    camera.updateProjectionMatrix();
    town.setScreen(w * ratio, h * ratio);
  }
}
function quality(vr) {
  const l = pace.now;
  day.uShafts.value = vr ? 0 : l.shafts; day.uFine.value = vr ? 0 : l.fine;
  space.uniforms.uSteps.value = vr ? 60 : l.steps; space.uniforms.uStride.value = vr ? 0.2 : l.steps > 85 ? 0.15 : 0.19;
  lens.taps = Math.max(5, l.taps); lens.bokeh = l.bokeh; lens.samples = l.msaa;
  lens.shutter = set.shutter && l.taps ? 1 : 0; lens.dof = set.dof && l.bokeh > 0;
}
let mesh = 0, see = 1;
const smooth = { x: 0, y: 0 };

function frame(now, xrFrame) {
  const ms = now - last; last = now;
  const vr = !!headset.session && renderer.xr.isPresenting;
  if (vr && !headset.read(xrFrame)) return;
  if (vr && !headset.tools.visible) headset.tools.visible = true;
  game.frames++;
  const dt = Math.min(0.05, Math.max(0.001, ms / 1000)), run = game.options && !vr ? 0 : dt;
  if (!vr) { resize(); if (pace.tick(ms)) resize(); }
  quality(vr);
  changeOver(dt);
  if (now > hush) quiet();
  thumbs();
  game.since += run;
  if ((game.tick = (game.tick ?? 0) + dt) > 0.05) { game.tick = 0; if (!vr) read(); }

  // Light slows down smoothly, by factors.
  const was = game.c, left = Math.log(game.aim / game.c);
  game.c = Math.abs(left) < 1e-4 ? game.aim : game.c * Math.exp(left * (1 - Math.exp(-run * 3.2)));
  mesh += ((set.mesh ? 1 : 0) - mesh) * (1 - Math.exp(-dt * 6)); rel.uMesh.value = mesh < 0.004 ? 0 : mesh;
  see += ((set.see ? 1 : 0) - see) * (1 - Math.exp(-dt * 5)); rel.uSee.value = Math.abs(see - (set.see ? 1 : 0)) < 0.002 ? (set.see ? 1 : 0) : see;
  rel.uColour.value = set.colour ? 1 : 0; rel.uBeam.value = set.beam ? 1 : 0;

  rel.uDay.value = (today() + ahead() - town.time + 86400) % 43200;
  const look = input.read(dt);
  look.x *= set.turn; look.y *= set.turn;
  if (vr) { Object.assign(input.move, headset.move); input.boost = headset.boost; }
  const f = game.mode === 'walk' ? onFoot : game.mode === 'title' ? opening : aboard;
  f(run, dt, look, vr, was);
}

function opening(run, dt) {
  // A slow move down the avenue, close to the ground.
  const t = game.t = (game.t ?? 0) + dt, k = calm.matches ? 0 : 1;
  town.update(dt, game.c);
  _v.set(1.15 + 0.5 * Math.sin(t * 0.05 * k), 0, 32.6 - 5 * (1 - Math.cos(t * 0.045 * k)));
  camera.position.set(_v.x, town.ground(_v.x, _v.z) + 1.25, _v.z);
  camera.rotation.set(0.075, 0.16 + 0.10 * Math.sin(t * 0.06 * k), 0, 'YXZ');
  walk.tell(camera.position, game.c);
  picture(scenes.walk, dt, { iris: 0.011, focus: 0, most: 3 });
  sound.hear({ wind: 0.1 });
}

function onFoot(run, dt, look, vr) {
  const m = input.move;
  let yaw;
  if (vr) {
    // Where the head really is, on the floor of the town.
    const h = _h.copy(headset.head).applyAxisAngle(UP, rig.rotation.y);
    if (!headset.placed || headset.placed !== headset.session) { headset.placed = headset.session; rig.rotation.y = 0; rig.position.set(walk.x.x - headset.head.x, 0, walk.x.z - headset.head.z); }
    const spin = set.smooth ? -headset.turn.x * 1.9 * dt : step(headset.turn.x) * -Math.PI / 6;
    if (spin) { rig.rotation.y += spin; const h2 = _v.copy(headset.head).applyAxisAngle(UP, rig.rotation.y); rig.position.x += h.x - h2.x; rig.position.z += h.z - h2.z; h.copy(h2); }
    walk.x.x = rig.position.x + h.x; walk.x.z = rig.position.z + h.z;
    _v.set(0, 0, -1).applyQuaternion(headset.look).applyAxisAngle(UP, rig.rotation.y);
    yaw = Math.atan2(-_v.x, -_v.z);
  } else {
    // A mouse moves in jerks, a head does not.
    const k = 1 - Math.exp(-dt * 38);
    smooth.x += look.x; smooth.y += look.y;
    const [dx, dy] = [smooth.x * k, smooth.y * k];
    smooth.x -= dx; smooth.y -= dy;
    if (run) { walk.yaw -= dx; walk.pitch = Math.max(-1.45, Math.min(1.45, walk.pitch - dy)); }
    walk.sway(run, -dx / dt, !set.sway || calm.matches);
    yaw = walk.yaw;
  }
  walk.yaw = yaw;
  _d.set(m.x, 0, m.z).applyAxisAngle(UP, yaw);
  if (run) walk.step(run, _d, input.boost, game.c);
  if (walk.foot) sound.step(Math.min(1, walk.w.length() / 8));

  let head;
  if (vr) {
    const h = _h.copy(headset.head).applyAxisAngle(UP, rig.rotation.y);
    rig.position.set(walk.x.x - h.x, walk.x.y, walk.x.z - h.z);
    rig.updateMatrixWorld();
    head = _h.copy(headset.head).applyMatrix4(rig.matrixWorld);
    if (set.head) { // the neck moves, too
      const own = (game.neck ??= new Vector3()), p = (game.wasHead ??= headset.head.clone());
      own.lerp(_v.copy(headset.head).sub(p).divideScalar(dt).clampLength(0, 2).applyAxisAngle(UP, rig.rotation.y), 1 - Math.exp(-dt * 9));
      p.copy(headset.head);
      const w = _v.copy(walk.w).add(own), s = w.length() / game.c;
      walk.gamma = Math.sqrt(1 + s * s); walk.beta.copy(w).divideScalar(game.c * walk.gamma);
    }
  } else {
    camera.rotation.set(walk.pitch, walk.yaw, walk.roll, 'YXZ');
    camera.position.copy(walk.eye).applyAxisAngle(UP, walk.yaw).add(walk.x); camera.position.y += EYE;
    head = camera.position;
  }
  walk.tell(head, game.c);
  town.tidy(town.time, game.c);

  // Orbs.
  let near = null, best = 1e9;
  town.orbs.forEach((o, i) => {
    if (!o.left) return;
    const d = Math.hypot(o.x.x - walk.x.x, o.x.z - walk.x.z);
    if (d < 1.15 && run) {
      town.take(i); town.flash(o.x, town.time);
      game.orbs++; game.since = 0;
      setLight(footSpeed(game.orbs)); sound.orb(game.orbs, WALK.orbs); headset.knock(); navigator.vibrate?.(18);
      count();
      const done = game.orbs === town.orbs.length;
      if (WALK_NOTES[game.orbs]) say(WALK_NOTES[game.orbs], done ? { action: { label: 'Fly', stay: 'Keep walking', run: () => cut(() => goFly(0)) } } : { hint: true });
    } else if (d < best) { best = d; near = o; }
  });
  const to = near && _v.set(...R.seen([near.x.x - head.x, near.x.y - head.y, near.x.z - head.z], walk.beta.toArray())).normalize();
  if (vr) { const aim = to && game.since > 6 ? to.clone().applyAxisAngle(UP, -rig.rotation.y) : null; headset.place(state(), dt, aim, set.mesh); } else mark(game.since > 5 && to ? _d.copy(to).applyQuaternion(_q.copy(camera.quaternion).invert()) : null, false);

  sound.hear({ wind: Math.min(1, walk.w.length() / 9) });
  if (vr) {
    _v.set(0, 0, -1).applyQuaternion(headset.look).applyAxisAngle(UP, rig.rotation.y);
    expose(0.78, walk.gamma * (1 + walk.beta.dot(_v)), dt);
    renderer.render(scenes.walk, camera);
  } else { picture(scenes.walk, dt, { iris: 0.0085, focus: 0, most: 3 }); }
}

/** A push of the stick is one step. */
let pushed = false;
function step(x) { const on = Math.abs(x) > 0.6, s = on && !pushed ? Math.sign(x) : 0; pushed = on || (pushed && Math.abs(x) > 0.3); return s; }

function aboard(run, dt, look, vr, was) {
  const ending = game.mode === 'end', stop = space.place;
  if (vr) { look.x += headset.turn.x * Math.abs(headset.turn.x) * dt * 1.6; look.y += headset.turn.y * Math.abs(headset.turn.y) * dt * 1.6; }
  if (was !== game.c) { const p = space.probe.now; for (let i = 0; i < 3; i++) { space.u[i] *= was / game.c; if (p) p.u[i] *= was / game.c; } } // momentum stays
  space.measure(game.c);
  if (run && !ending) {
    const event = fly.step(run, look, input.move, input.boost);
    if (event === 'horizon' && !turning) { say(HOLE); sound.collapse(1.2); cut(() => { space.x = [...stop.from]; space.u = [0, 0, 0]; }); }
    if (event === 'ground' && game.bump !== true) { sound.thud(); headset.knock(0.8, 80); }
    game.bump = event === 'ground';
    for (const b of space.collapse(run)) sound.collapse(b === space.you ? 7 : 3, b === space.you);
    if (game.aim !== was || space.fallen[0] > 0) space.clear();
    space.measure(game.c);

    const orb = space.orb();
    if (orb && R.len(R.add(orb, space.x, -1)) < 0.55 && !turning) {
      space.next++; game.since = 0;
      const n = stop.u.length, done = space.next === n;
      setLight(speedAt(stop, space.next)); sound.orb(space.next + space.stop * 2, 16); headset.knock(); navigator.vibrate?.(18);
      count();
      const note = FLY_NOTES[stop.id][space.next];
      if (note) say(note, { hint: !done, hold: done ? 6000 : 0 });
      if (done) game.finish = 0;
    }
    if (game.finish !== null) {
      game.finish += run;
      const next = STOPS[space.stop + 1];
      if (next && game.finish > 5.5 && !asked && !turning) say(FLY_NOTES[stop.id][stop.u.length], { action: { label: `On to ${next.title.replace('The ', 'the ').replace('You', 'the last stop')}`, stay: 'Stay here', run: () => cut(() => goFly(space.stop + 1, false)) } });
      if (!next && space.fallen[2] >= 1 && !turning) { game.finish = null; cut(end, 3); }
    }
  }
  const { probe } = space;
  if (probe.done && !game.told) {
    game.told = true; if (probe.done.why === 'ground') sound.thud();
    const [hit, light] = [probe.done.mine * space.scale, (probe.mine - probe.done.mine) * space.scale];
    if (probe.done.why === 'hole') say('The clock stands still at the horizon, for you.');
    else if (probe.done.why === 'ground' && light > 0.06 * hit) say(`It hit ${probe.done.name} at ${reading(hit)}. Its light needed ${reading(light)} more to show you.`);
  }
  if (probe.done && probe.after > 1.5) probe.clear();
  fly.shine();
  space.grid = set.mesh ? 1 : 0;
  rel.uBeta.value.set(0, 0, 0); rel.uGamma.value = 1; rel.uSee.value = 1; rel.uMesh.value = 0;

  const l = pace.now, here = space.here();
  const orb = !ending && space.orb();
  _q.copy(space.turn).invert();
  const to = orb ? _v.set(...R.unit(R.seen(R.sight(space.x, orb, space.place.eva ? space.all : space.bodies), R.mul(space.u, 1 / here.g)))).applyQuaternion(_q) : null;
  if (vr) {
    rig.position.copy(headset.seat).negate(); rig.updateMatrixWorld();
    const [vw, vh] = [headset.view.y - headset.view.x, headset.view.w - headset.view.z], k = 880 / Math.max(vw, vh);
    space.render(renderer, headset.look, headset.view, Math.round(vw * k), Math.round(vh * k), run);
    headset.place(state(), dt, to, set.mesh);
    expose(0.9, 1 / Math.max(here.alpha, 0.1), dt);
    renderer.render(scenes.fly, camera);
  } else {
    const k = set.sway && !calm.matches ? 1 : 0;
    camera.position.copy(fly.lean).multiplyScalar(k);
    camera.rotation.set(-fly.spin.x * 0.030 * k, -fly.spin.y * 0.030 * k, -fly.spin.y * 0.020 * k - fly.push.x * 0.012 * k, 'YXZ');
    camera.updateMatrixWorld();
    const t = Math.tan((camera.fov * Math.PI) / 360);
    space.render(renderer, camera.quaternion, _view.set(-t * camera.aspect, t * camera.aspect, -t, t), Math.round(lens.w * l.trace), Math.round(lens.h * l.trace), run);
    const c = !ending && probe.seen && R.len(R.add(probe.seen.x, space.x, -1)) > 1.2 ? _h.set(...R.unit(R.seen(R.sight(space.x, probe.seen.x, space.place.eva ? space.all : space.bodies), R.mul(space.u, 1 / here.g)))).applyQuaternion(_e.copy(space.turn).invert()).applyQuaternion(_e.copy(camera.quaternion).invert()) : null;
    mark(c && c.z < 0 ? c : null, true, 'mark2');
    mark(to ? _d.copy(to).applyQuaternion(_q.copy(camera.quaternion).invert()) : null, true);
    picture(scenes.fly, dt, { iris: 0.0026, focus: 400, most: 0.95, glare: 11, turn: space.turn, cabin: 8 });
  }
  sound.hear({ wind: 0, thrust: run ? fly.thrust ?? 0 : 0, ship: !stop.eva && !ending });
}

/** Without a light meter, in a headset: from what the Doppler shift ahead must do. */
let ev = 1;
function expose(key, D, dt) { ev += (key * Math.max(D, 0.3) ** -1.7 - ev) * (1 - Math.exp(-dt * 2.5)); rel.uExposure.value = ev * game.dark * game.dark; }
function picture(scene, dt, { iris, focus, most, glare = 3, turn = null, cabin = 0 }) {
  Object.assign(lens, { iris, focus, most, glare, fade: game.dark * game.dark * (3 - 2 * game.dark) });
  camera.updateMatrixWorld();
  lens.render(scene, camera, dt, { turn, cabin });
}

/** Where to go next: a ring around it, or an arrow at the edge. `q`: seen from the camera. */
function mark(q, ring, id = 'mark') {
  const el = $(id);
  if (!q || game.dark < 0.9 || game.options) { el.hidden = true; return; }
  const t = Math.tan((camera.fov * Math.PI) / 360), x = q.x / -q.z / (t * camera.aspect), y = q.y / -q.z / t, inside = q.z < 0 && Math.max(Math.abs(x), Math.abs(y)) < 0.94;
  el.hidden = inside && !ring;
  el.className = inside ? 'on' : 'off';
  if (inside) el.style.transform = `translate(${(0.5 + 0.5 * x) * W}px, ${(0.5 - 0.5 * y) * H}px)`;
  else {
    const a = Math.atan2(-q.y, q.x), s = Math.min(W, H) * 0.36;
    el.style.transform = `translate(${W / 2 + s * Math.cos(a)}px, ${H / 2 + s * Math.sin(a)}px) rotate(${a}rad)`;
  }
}

/** What the instruments show. */
function state() {
  const plus = set.sign === '+', { zero } = game;
  if (game.mode === 'walk') return { kind: 'walk', plus, c: game.c, gamma: walk.gamma, alpha: 1, psi: 1, own: today(), far: today() + ahead() };
  const h = space.here(), p = space.probe, k = space.scale;
  return {
    kind: 'fly', plus, c: game.c, gamma: h.g, alpha: Math.max(h.alpha, 1e-3), psi: h.psi, own: space.own - zero.own, far: space.far - zero.far,
    race: p.seen && { mine: p.mine * k, tau: p.seen.tau * k, full: Math.max(6, p.mine) * k },
  };
}
/** Twenty times a second is enough for reading. */
function read() {
  const s = game.mode === 'walk' || game.mode === 'fly' ? state() : null;
  const on = { race: !!s?.race, metric: !!s && set.mesh, watch: !!s && set.watch };
  for (const k in on) { if ($(k).hidden === on[k]) $(k).hidden = !on[k]; if (on[k]) panels[k].draw(s); }
  if (s) { const t = speed(game.c), el = $('count').firstElementChild; if (el.textContent !== t) el.textContent = t; }
  if (on.watch) $('sync').disabled = !still();
}
game.state = state;

const [_v, _d, _h, UP, _q, _e, _view] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(0, 1, 0), new Quaternion(), new Quaternion(), new Vector4()];

/* ---------- two sticks on glass ---------- */
function thumbs() {
  const on = touch && input.active && !game.options && !headset.session;
  ['left', 'right'].forEach((id, k) => {
    const el = $(id), s = input.sticks[k], [x, y] = s ? [s.x, s.y] : input.home(k);
    el.hidden = !on;
    if (!on) return;
    el.classList.toggle('held', !!s);
    el.style.transform = `translate(${x}px, ${y}px)`;
    el.firstElementChild.style.transform = s ? `translate(${s.dx * STICK}px, ${s.dy * STICK}px)` : '';
  });
}

/* ---------- loading ---------- */
async function load() {
  $('keys').textContent = touch ? 'The left stick moves you, the right one looks around.' : 'W A S D and the mouse. Shift to run. Headphones help.';
  const part = { town: 0, sky: 0 }, bar = () => { $('bar').firstElementChild.style.transform = `scaleX(${0.75 * part.town + 0.25 * part.sky})`; };
  const vr = headset.supported();
  await Promise.all([town.load((x) => { part.town = x; bar(); }), space.load().then(() => { part.sky = 1; bar(); }), document.fonts?.ready]);
  resize(true);
  town.prepare(renderer, touch);
  scenes.walk.add(rig);
  // Shaders are made ready behind the title, not in the middle of a step.
  await Promise.all([renderer.compileAsync(scenes.walk, camera), renderer.compileAsync(scenes.fly, camera), renderer.compileAsync(space.scene, space.camera)]).catch(() => {});
  $('load').hidden = true; $('start').hidden = false;
  if (await vr) $('vr').hidden = false;
  title();
  renderer.setAnimationLoop(frame);
  game.ready = true;
}
$('gl').addEventListener('webglcontextlost', (e) => { e.preventDefault(); $('error').textContent = 'The graphics chip gave up. Reload the page to go on.'; document.body.classList.add('title'); });
load().catch((e) => { $('load').hidden = true; $('error').textContent = `It did not load: ${e.message}`; console.error(e); });
