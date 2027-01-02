// The game: which place one is in, what happens there, and a frame of it.
import { PerspectiveCamera, Group, Quaternion, Scene, Vector2, Vector3, Vector4, WebGLRenderer } from 'three';
import { Piazza } from './piazza.js';
import { Space } from './space.js';
import { Lens } from './lens.js';
import { STROLL, Walk } from './walk.js';
import { Fly } from './fly.js';
import { Input, STICK } from './input.js';
import { Eyes, Pace, STREET } from './pace.js';
import { sight } from './parts.js';
import { Sound } from './audio.js';
import * as phone from './phone.js';
import { graphics, steady } from './guard.js';
import { BASICS, knows, learned, unlearn } from './basics.js';
import { covers, overlap } from './sheet.js';
import { Headset } from './xr.js';
import { metric, Panel, chart, fall, matrix, race, reading, speed, watch } from './hud.js';
import { rel, day } from './glsl.js';
import { cap, caps, describe, dialog, steer, still as calmed } from './access.js';
import { GOLD, LANE, reads, Ride, RIDE, scene, WORDS } from './ride.js';
import { Glide, Steer } from './steer.js';
import { Peek } from './watcher.js';
import * as R from './relativity.js';
import { context, crowded, everything, firstPicture, keepGame } from './ready.js';
import { STOPS, SPACE_LIGHT, kg, WALK, WALK_LIGHT, YOU, BUCHDAHL, escape, lightAt } from './stops.js';
import { BARN, BARN_LIGHT, LADDER, ladder, slam } from './barn.js';
import { LAB, train } from './lab.js';
import { Ears } from './ears.js';
import { LEVELS, OUTSIDE, INSIDE, ahead as nextLevel, keep, waits, way as path } from './levels.js';
import { BELL, BELL_LIGHT, FRONT, REAR, along, last as wayEnd, measure } from './bell.js';
import { review } from './review.js';
import { BARN_NOTES, BELL_NOTES, LONG, TRACKS, WALK_NOTES, FLY_NOTES, HOLE, SIGN, THREAD, NEVER, FALLING, SAVED, BACK, BEWARE, SAY, SYNC, GLOW } from './notes.js';

const $ = (id) => document.getElementById(id);
const touch = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)');
const EYE = 1.65;

const broken = (text) => { $('load').hidden = true; $('error').textContent = text; document.body.classList.add('title'); };
const renderer = graphics(() => new WebGLRenderer({ canvas: $('gl'), context: context($('gl')), antialias: !phone.FLAT /* only a headset draws straight to the screen; elsewhere that is memory for nothing */, powerPreference: 'high-performance' }), broken);
renderer.xr.enabled = true;
renderer.info.autoReset = true;
const lens = new Lens(renderer), pace = new Pace(3), eyes = new Eyes(), street = new Eyes(STREET, 2), sound = new Sound();
const panels = { fall: new Panel($('fall').firstChild, fall), race: new Panel($('race').firstChild, race), metric: new Panel($('metric').firstChild, matrix), chart: new Panel($('chart').firstChild, chart), watch: new Panel($('watch').firstChild, watch) };
const camera = new PerspectiveCamera(66, 1, 0.05, 2500), rig = new Group();
rig.add(camera);
const [town, space] = [new Piazza(), new Space()];
const [walk, fly] = [new Walk(town), new Fly(space)], ride = new Ride();
const scenes = { walk: new Scene(), fly: new Scene() };
scenes.walk.add(town.group);
scenes.fly.add(space.dome, space.shuttle, fly.cabin, fly.board);

const game = window.game = {
  mode: 'title', // title, walk, fly, lab, barn, bell, end
  level: null, step: null, // which of the levels one is in, and how far; without a step one is free to look around
  frame: 0, dip: 1, jolt: 0, // at the barn: at rest is 0 the barn, 1 the ladder, 2 me; and the blow of a door
  c: R.C0, aim: R.C0, // light now, and where it is going
  s: 0, got: 0, // the slider of light, and how much of it is unlocked: in orbs
  goal: 0, // the thing one is shown the way to
  orbs: 0, zero: { own: 0, far: 0 }, /* when clocks were set */ since: 0, on: null, // s since the last orb, and since the last one of a place
  options: false, fade: 1, dark: 0, // 1: seen, 0: black; and what it goes to
  renderer, lens, pace, eyes, street, walk, fly, town, space, rig, camera, sound, rel, frames: 0,
};
const set = { open: false, see: true, color: true, beam: true, mesh: false, watch: false, hints: true, sign: '+', shutter: !calm.matches, dof: true, flare: true, sway: !calm.matches, assist: true, neck: true, snap: false, tunnel: true, fine: false, turn: 1, mouse: 1.6 };
const FIRST = { ...set }; // as it all is for someone new
const KEPT = ['hints', 'sign', 'shutter', 'dof', 'flare', 'sway', 'turn', 'mouse', 'snap', 'tunnel', 'neck', 'fine'];
try { const old = JSON.parse(localStorage.getItem('under-the-c')); for (const k of KEPT) if (k in (old ?? {})) set[k] = old[k]; } catch { /* private window */ }

/* ---------- words ---------- */
let how = touch ? 'touch' : 'keys';
const hands = () => (headset.session ? 'xr' : input.used === 'touch' ? 'touch' : input.used === 'pad' ? 'pad' : how);
document.body.classList.toggle('keys', !touch); // under each button its key
let hush = 0, asked = null, lesson = null;
/** Lights up what the words speak of: [on the screen, on a controller], or nothing. */
function glow([show, at] = []) {
  document.querySelector('.teach')?.classList.remove('teach');
  if (show) document.querySelector(show).classList.add('teach');
  headset.ringAt(headset.session ? at : null);
}
const ARROW = '<svg viewBox="0 0 24 24" width="24" height="24"><path d="M4 12h15.5M13 5l7 7-7 7"/></svg>';
function say(text, { action = null, hold = 0, hint = false, formula = false, glow: on, where = null } = {}) {
  if (ride.on && !ride.speaks) return; // it says what it has to say itself
  if (hint && !set.hints) return;
  if (asked && !action) return; // a question stays until it is answered
  const names = text.match(/\{(\w+)\}/)?.[1]; glow(on ?? GLOW[names]);
  text = text.replace(/\{(\w+)\}/g, (_, k) => (headset.session && !headset.grips?.left ? (k === 'light' && game.mode === 'fly' ? 'Drag the slider on the dashboard' : SAY.bare[k]) : SAY[hands()][k])).replace(/(\d) (?=(?:m|km|s)\b)/g, '$1\u00a0'); // a number stays with its unit
  $('say').querySelector('p').textContent = text;
  $('where').hidden = !where; $('where').lastElementChild.textContent = where ?? ''; $('back').hidden = !action?.back;
  $('formula').hidden = !formula;
  $('go').hidden = !action?.label;
  $('stay').hidden = !action?.stay;
  // A question is answered with 1 or 2. `second`: the second answer is the right one. Otherwise the way back is on the left, and the way on is on the right, with an arrow.
  const keys = ['keys', 'pad'].includes(hands()), onward = !!action && !action.ask && !action.lesson && !!(where || action.on), put = (el, label, key, arrow) => {
    el.textContent = arrow && label === 'Go on' ? '' : label; el.ariaLabel = label; if (arrow) el.insertAdjacentHTML('beforeend', ARROW);
    if (keys) { const b = document.createElement('b'); b.textContent = cap(key, hands(), action.lesson); el.prepend(b); }
  };
  if (action?.ask) action.swap = !!action.second;
  $('say').classList.toggle('first', !!action?.ask && !action.swap);
  if (action?.label) put($('go'), action.label, action.ask ? (action.swap ? 2 : 1) : 'Enter', onward); $('go').classList.toggle('on', onward); $('back').dataset.key = keys ? cap('B', hands()) : '';
  if (action?.stay) put($('stay'), action.stay, action.ask ? (action.swap ? 1 : 2) : 'K');
  $('stay').classList.toggle('plain', !!action?.lesson);
  { const [a, b] = action?.ask && !action.swap ? [$('go'), $('stay')] : [$('stay'), $('go')]; if (a.nextElementSibling !== b) a.after(b); } // the focus goes the way the eye does
  asked = action; document.body.classList.toggle('asks', !!action && (!action.lesson || !!action.still)); // `still`: nobody has to move
  $('say').classList.add('up'); fit();
  const answers = action ? [action.back && { label: '', arrow: -1, w: 120, run: () => act('back', true) }, action.stay && { label: action.stay, run: () => act('stay', true) }, action.label && { label: onward && action.label === 'Go on' ? '' : action.label, arrow: onward ? 1 : 0, yes: !action.ask && !action.leaves, leaves: action.leaves, /* the trigger that slows light must not send one away */ run: () => act('go', true) }].filter(Boolean) : [];
  if (action?.ask && !action.swap) answers.push(answers.splice(-2, 1)[0]);
  headset.say(text, answers, !!action?.ask, formula);
  hush = action ? Infinity : performance.now() + (hold || 1900 + text.length * 55 + (names ? 3000 : 0)); // time to try it
}
function quiet() { glow(); $('say').classList.remove('up'); fit(); headset.say(''); asked = null; document.body.classList.remove('asks'); hush = Infinity; }

/* ---------- places ---------- */
/** Go dark, change over, and come back. */
let turning = null;
function cut(change, slow = 1) { const soft = turning?.change.soft && turning.change; if (!turning || turning.waits) turning = { change, slow }; else if (soft && !change.soft) turning.change = Object.assign(() => { soft(); change(); }, { sky: change.sky }); /* to sit down is no reason not to go somewhere */ }
/** Marks a change that leads to space, for which the sky has to be there. */
const upward = (change) => Object.assign(change, { sky: true });
function changeOver(dt) {
  if (!turning) { game.dark = Math.min(1, game.dark + dt / 0.9); return; }
  game.dark -= dt / (0.55 * turning.slow);
  if (game.dark > 0) return;
  game.dark = 0;
  if (!game.ready && turning.change.sky) { // it is still on its way
    if (game.failed) turning = null; else if (turning.waits) return;
    else { turning.waits = true; $('load').hidden = false; if (game.mode === 'title') return; }
    quiet(); say(game.failed ? 'Space did not load. Reload the page to try again.' : 'Space is still loading.', { hold: game.failed ? 6000 : 1e6 }); return;
  }
  turning.change();
  turning = null;
  lens.cut();
}
function toMode(mode) {
  if (lesson) { restore(lesson); lesson = game.lesson = null; }
  // A level shows what it is about: what rulers find, mostly. Afterward all is as you had it.
  if (game.saw) { for (const k in game.saw) show(k, game.saw[k]); game.saw = null; }
  if (game.level || ['lab', 'barn', 'bell'].includes(mode)) { game.saw = { see: set.see, mesh: set.mesh }; show('see', mode === 'fly' ? set.see : false); }
  if (game.mode === 'end' && mode !== 'end') game.sky = space.fallen.me = 0; // or one would fall in again at once
  game.lit = null; game.rise = game.lift = 0; game.slow = 1; game.show = []; town.ladder.force = false;
  // One rule: wherever one plays the mouse is held; at home and while the options are up it is free.
  game.mode = mode; game.dip = 1; town.ladder.whole = false; if (headset.session) headset.ahead();
  document.body.classList.toggle('title', mode === 'title');
  $('tools').hidden = mode === 'end'; $('count').hidden = mode === 'title' || mode === 'end';
  $('launch').hidden = mode !== 'fly';
  scenes[mode === 'fly' || mode === 'end' ? 'fly' : 'walk'].add(rig);
  $('t-assist').hidden = mode !== 'fly'; $('t-see').hidden = !onGround();
  input.active = onGround() || mode === 'fly'; if (input.active && !game.options) $('gl').focus({ preventScroll: true });
  if (input.active && !game.options && !headset.session && !ride.on) input.lock();
  town.orbMesh.visible = town.haloMesh.visible = !diagram();
  town.rockets.group.visible = mode === 'bell'; town.ladder.group.visible = mode !== 'bell' && mode !== 'lab'; town.train.group.visible = mode === 'lab'; game.step = null; space.bare = (!!game.level || ride.on) && mode === 'fly';
  $('frames').hidden = !diagram(); document.body.classList.toggle('diagram', diagram());
  [...$('frames').children].forEach((b, i) => { b.lastChild.textContent = (mode === 'lab' ? ['Platform', 'Train', 'You'] : mode === 'bell' ? ['Ground', 'Rear rocket', 'You'] : ['Barn', 'Ladder', 'You'])[i]; });
  $('ways').hidden = $('names').hidden = mode !== 'fly' || !!game.level;
  for (const id of ['mark', 'mark2', 'star0', 'star1']) $(id).hidden = true;
  count();
}
/** On foot, or beside the barn. */
const onGround = () => game.mode === 'walk' || diagram();
/** Where there is a paradox to look at, a diagram of it, and all light speeds from the start. */
const diagram = () => game.mode === 'barn' || game.mode === 'bell' || game.mode === 'lab';
/* ---------- the slider of light ---------- */
const slider = $('light').querySelector('input');
const list = () => (game.mode === 'fly' && game.level ? near[game.level.stop] : game.mode === 'fly' || game.mode === 'end' ? SPACE_LIGHT : game.mode === 'barn' || game.mode === 'lab' ? BARN_LIGHT : game.mode === 'bell' ? BELL_LIGHT : WALK_LIGHT);
const near = STOPS.map((_, i) => SPACE_LIGHT.slice(i * 5, i * 5 + 6)); // in a level: from too fast for the thing to too slow
const all = () => set.open || diagram() || !!game.level;
const limit = () => (all() ? list().length - 1 : game.got);
/** Orbs unlock. The slider goes to its new end with each one that is found; anything before that is yours to choose. */
function count(found = false) {
  const got = game.mode === 'fly' ? space.got : game.orbs, along = game.s >= limit() - 0.02;
  game.got = got;
  const n = list().length - 1, el = $('light');
  slider.max = n; el.style.setProperty('--n', n); el.style.setProperty('--k', limit()); el.title = diagram() || game.level ? '' : `${got} of ${n} orbs`;
  tune((found || along) && !all() ? got : game.s);
  if (game.mode === 'fly') [...$('ways').children].forEach((b, i) => b.lastElementChild.style.setProperty('--left', space.left[i].filter(Boolean).length));
}
function tune(s, now = false) {
  if (space.lost && game.mode === 'fly' && !now) s = game.s; // in there it would not help
  game.s = Math.max(0, Math.min(limit(), s));
  game.aim = lightAt(list(), game.s); if (now) game.c = game.aim;
  slider.value = game.s; slider.ariaValueText = speed(game.aim);
  sound.mood = game.s / (list().length - 1);
}
phone.thumbed(slider);
slider.oninput = () => { if (!lesson) glow(); tune(+slider.value); sound.start(); };
slider.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.code]; if (!d) return; e.preventDefault(); if (!lesson) glow(); tune(Math.round(game.s) + d); }; // from orb to orb
for (const t of ['pointerup', 'pointercancel']) slider.addEventListener(t, () => slider.blur()); // the keys are for walking, unless one came here with them

/* ---------- the way ---------- */
const [ways, names] = [$('ways'), $('names')];
STOPS.forEach((s, i) => {
  const b = document.createElement('button'), p = document.createElement('button'), name = s.title.replace('The Moon', 'Moon').replace('Asteroid ', '').replace('A bowling ball', 'Ball');
  b.innerHTML = `${touch ? '' : `<small>${i + 1}</small>`}${name}<span></span>`; b.title = `Fly to ${s.body.name}`;
  b.onclick = () => act(`to${i}`);
  p.innerHTML = `${touch ? '' : `<small>${i + 1}</small>`}${name}<i>${kg(s.body.M)}</i>`; p.title = b.title; p.tabIndex = -1; p.hidden = true; // the thing itself, and its name under it
  p.onclick = () => { act(`to${i}`); p.blur(); };
  ways.append(b); names.append(p);
});
/** Where to go next: whatever still has orbs, from here on. */
function next() {
  const at = space.order[0];
  for (let k = 0; k < STOPS.length; k++) { const i = (at + k) % STOPS.length; if (space.left[i].some(Boolean)) return i; }
  return at;
}
/** The engines take you there. */
function sail(i) {
  if (game.mode !== 'fly' || turning || space.lost) return;
  game.goal = i; fly.course = i; sound.click(); if (!asked) quiet();
  if (headset.session) say(`To ${STOPS[i].body.name}.`, { hold: 2600 });
}

function goWalk() {
  quiet();
  game.level = null; toMode('walk');
  town.reset(); town.time = 0; walk.start(); game.since = 0; game.tracks = false;
  for (const i of path.town) town.take(i);
  game.got = game.orbs = game.s = path.town.length; count(); tune(game.s, true); game.zero = { own: 0, far: 0 }; rel.uZero.value.set(0, 0);
  headset.fresh = true; headset.placed = null; rig.rotation.set(0, 0, 0);
  if (game.orbs < WALK.orbs) say(WALK_NOTES[0], { hint: true });
}
/** To the barn, with light at 6 m/s: slow enough that the ladder fits. */
function goBarn() {
  quiet();
  toMode('barn');
  town.time = 0; walk.start(); game.zero = { own: 0, far: 0 }; rel.uZero.value.set(0, 0); game.since = 0;
  tune(9, true); game.long = false;
  settle(0);
}
/** Whose frame one is in: 0 the barn's, 1 the ladder's, 2 one's own. */
function settle(i) {
  const { ladder: s } = town;
  if (i === 2) {
    const x = Math.max(-14, Math.min(14, game.frame === 1 ? camera.position.x : BARN.x));
    const z = BARN.z + Math.min(16, stand());
    walk.x.set(x, town.ground(x, z), z); walk.yaw = walk.pitch = 0; headset.placed = null;
  }
  walk.w.set(0, 0, 0); walk.beta.set(0, 0, 0); walk.gamma = 1; walk.trail = [];
  gaze.set(0, 0); headset.fresh = true; rig.rotation.set(0, 0, 0);
  game.frame = i; document.body.classList.toggle('feet', i === 2); s.whole = i === 1; reach();
  s.way = s.from; s.told = [false, false]; game.dip = 1;
  [...$('frames').children].forEach((b, k) => b.setAttribute('aria-checked', k === i));
  lens.cut();
  say(BARN_NOTES[i], { hint: true });
}
/** How far to step back, to have all of it in view. */
function stand() {
  const l = ladder(game.c), half = game.mode === 'lab' ? (game.frame === 1 ? 6.6 : 7.6) : game.mode === 'bell' ? (game.frame === 1 ? 8.4 : 6) : game.frame === 1 ? Math.min(20, l.g * (BARN.long / 2) + 1.5) : 11;
  return headset.session ? 11 : Math.max(game.mode === 'bell' ? 9.5 : game.mode === 'lab' ? 10 : touch ? 14 : 12, Math.min(33, half / (Math.tan((camera.fov * Math.PI) / 360) * camera.aspect)));
}
/** Two ships and a thread, with light at 4 m/s, and first of all the question. */
function goBell() {
  quiet();
  toMode('bell');
  town.time = 0; walk.start(); game.zero = { own: 0, far: 0 }; rel.uZero.value.set(0, 0); game.since = 0;
  tune(8, true);
  settleBell(0); tour(0);
}
function settleBell(i, words = false) {
  const { rockets: k } = town;
  if (i === 2) { const z = BELL.z + Math.min(16, stand()); walk.x.set(BELL.x, town.ground(BELL.x, z), z); walk.yaw = walk.pitch = 0; headset.placed = null; }
  walk.w.set(0, 0, 0); walk.beta.set(0, 0, 0); walk.gamma = 1; walk.trail = [];
  gaze.set(0, 0); headset.fresh = true; rig.rotation.set(0, 0, 0);
  game.frame = i; document.body.classList.toggle('feet', i === 2); k.reset(town.time, game.c);
  [...$('frames').children].forEach((b, n) => b.setAttribute('aria-checked', n === i));
  lens.cut();
  if (words) say(BELL_NOTES[i], { hint: true });
}
/** To the railway of the levels, with light at 6 m/s. */
function goLab() {
  quiet(); toMode('lab');
  town.time = 0; walk.start(); game.zero = { own: 0, far: 0 }; rel.uZero.value.set(0, 0); game.since = 0;
  tune(9, true); settleLab(0);
}
function settleLab(i) {
  const { train: s } = town;
  if (i === 2) { const z = LAB.z + Math.min(14, stand()); walk.x.set(LAB.x, town.ground(LAB.x, z), z); walk.yaw = walk.pitch = 0; headset.placed = null; }
  walk.w.set(0, 0, 0); walk.beta.set(0, 0, 0); walk.gamma = 1; walk.trail = [];
  gaze.set(0, 0); headset.fresh = true; rig.rotation.set(0, 0, 0);
  game.frame = i; document.body.classList.toggle('feet', i === 2); reach(); s.begin(); game.dip = 1;
  [...$('frames').children].forEach((b, k) => b.setAttribute('aria-checked', k === i));
  lens.cut();
}
const SETTLE = { lab: settleLab, barn: settle, bell: settleBell };

/* ---------- levels ---------- */
const PLACES = { lab: goLab, barn: goBarn, bell: goBell, fly: () => goFly(game.level.stop, 0) };
/** Into level i, at its beginning. */
function enter(i) { game.back = null; game.level = LEVELS[i]; PLACES[game.level.mode](); tour(0); }
/** As one comes to it in the game. */
function begins(i) { const last = LEVELS[i - 1]; enter(i); if (last?.recall && path.done.includes(last.id) && !path.done.includes(LEVELS[i].id)) recall(last.recall, () => tour(0)); }
/** What each step wants to be seen. */
const PREPARE = {
  lab(s) {
    const { train: t } = town;
    game.has = { car: true, strikes: false, clocks: false, lamp: false, ...s.has }; t.has = game.has;
    game.show = s.show; game.rise = s.rise ? 1 : 0; game.slow = s.slow === true ? 0.22 : s.slow ?? 1;
    if (s.has?.strikes && t.way > -2) { t.begin(); t.way = -7; } // or one waits for the next one
  },
  barn(s) { town.ladder.force = !!s.force; if (s.force) { town.ladder.way = town.ladder.from; town.ladder.told = [false, false]; } },
  bell(s) { const { rockets: k } = town; k.loose = !!s.loose; if (!!s.run !== k.run) k.reset(town.time, game.c, 1.6); k.run = !!s.run; },
  fly(s) {
    if (space.dark !== !!s.dark) { if (s.dark) space.arrive(game.level.stop, game.aim); space.hide(!!s.dark, sides()); }
    if (s.try === 'ring' && TRY.ring()) { space.arrive(game.level.stop, game.aim); space.hide(true, sides()); }
    if (s.try === 'landed' || s.try === 'thrown') space.probe.clear();
    if (fly.assist === !!s.fall) show('assist', !s.fall);
  },
};
/** Step n of a level. */
function tour(n) {
  const { level: l } = game, s = l?.steps[n];
  if (!s) return;
  const frame = s.frame ?? 0;
  game.step = n; $('frames').hidden = true;
  if (s.s !== undefined) tune(s.s);
  for (const k of ['see', 'mesh']) if (s[k] !== undefined) show(k, s[k]);
  if (SETTLE[l.mode] && frame !== game.frame) SETTLE[l.mode](frame);
  PREPARE[l.mode](s);
  if (s.try) { game.tried = { for: 0, off: false }; }
  const back = n > 0 && (() => pass(n - 1)), where = `${n + 1} of ${l.steps.length}`;
  if (s.try) return say(s.text, { where, action: { lesson: true, still: s.try !== 'ring', back, stay: 'Skip', no: () => pass(n + 1) } });
  const go = (right) => () => { if (s.ask) { game.guess = right; sound.answer(right); } if (l.steps[n + 1]) pass(n + 1); else done(); };
  const no = () => { if (s.ask) go(false)(); else if (s.table) readTable(() => tour(n), 1); else pass(0); };
  say(s.text ?? (game.guess ? s.yes : s.no), { formula: s.formula, where, action: { back, ask: s.ask, second: s.second, label: s.go, stay: s.stay, run: go(true), no: s.stay && no } });
}
/** What a step with `try` waits for. */
const TRY = {
  cone: () => train(game.c).b > 0.79, short: () => train(game.c).long < 7, close: () => (10 * train(game.c).b) / game.c < 0.1, slow: () => game.s > limit() - 0.05, fits: () => slam(game.c).fits,
  curve: () => game.s > 2.9, rings: () => game.s > 1.9, landed: () => !!space.probe.done, thrown: () => space.probe.on && (space.probe.mine > 4 || !!space.probe.done),
  ring: () => space.dark && R.dot(R.unit(R.add(space.bodies[0].x, space.x, -1)), space.lamp) > Math.cos(0.025),
};
/** Each frame: has one done it? It must not have been so from the start. */
function attempt(dt) {
  const s = game.level?.steps[game.step], t = game.tried; if (!s?.try || !asked || turning || game.options) return;
  const is = TRY[s.try](); t.off ||= !is; t.for = is && t.off ? t.for + dt : 0;
  if (t.for > (s.try === 'ring' ? 0 : 0.6)) { // one flies through the line in no time, and then it is time to stop
    if (s.try === 'ring') space.u = [0, 0, 0];
    quiet(); sound.well(); headset.knock(); pass(game.step + 1); }
}
/** A question about the chapter before, when the next one begins: by then one has to remember it. */
function recall(q, then) {
  const where = 'From the last chapter', on = (right) => () => { sound.answer(right); say(`${right ? 'Right.' : `The answer is "${q.go}".`} ${q.why}`, { where, action: { label: 'Begin the chapter', run: then } }); };
  say(q.text, { where, action: { ask: true, second: q.second, label: q.go, stay: q.stay, run: on(true), no: on(false) } });
}
/** From one step to another; through the dark, if the frame changes. */
function pass(n) { if (((game.level.steps[n].frame ?? 0) === game.frame && !(headset.session && !!game.level.steps[n].rise !== !!game.rise)) || game.level.mode === 'fly') tour(n); else cut(() => tour(n), 0.6); }
/** Through with it. It is yours to play with, and the next one may be open now. */
function done() {
  const { level: l } = game, i = LEVELS.indexOf(l);
  if (!path.done.includes(l.id)) { path.done.push(l.id); keep(); sound.well(true); headset.knock(0.5, 120); }
  if (game.back) { const { i: at, s: light } = game.back; quiet(); return cut(() => { enter(at); tour(game.level.steps.length - 1); explore(); tune(light); }); } // free to play with, as it was
  explore(true);
  const n = i + 1, w = n < LEVELS.length && waits(n);
  if (n >= LEVELS.length) return review(say, () => say(l.slider, { hold: 6000 }));
  if (w && path.done.includes(LEVELS[n].id)) return;
  say(w ? `The next chapter needs slower light. Find ${orbsMore(w)}.` : 'Go on to the next chapter, or stay here.', { action: { on: true, leaves: true, label: w ? 'Find them' : 'Next chapter', stay: 'Stay here', run: () => cut(w ? (w.sky ? toSpace : toTown) : chapter(n)), no: () => say(l.slider, { hint: true }) } });
}
const orbsMore = (w) => `${w.orbs} more ${w.orbs === 1 ? 'orb' : 'orbs'} from ${w.sky ? 'space' : 'the town'}`;
/** Free to look around: all frames, the slider, one's own feet. */
function explore(silent) {
  const { rockets: k } = town, { mode } = game;
  quiet(); game.step = null; $('frames').hidden = !diagram();
  if (mode === 'bell') { k.loose = true; if (!k.run) { k.run = true; k.reset(town.time, game.c); } if (!silent) say(BELL_NOTES.free, { hint: true }); }
  if (mode === 'barn') town.ladder.force = false;
  if (mode === 'fly' && game.level) show('assist', true);
}
/** How to read the metric, number by number; then on with `back`. */
function readTable(back, from = 0) { // from 1: a chapter has said the first of them
  const TABLE = space.inside ? INSIDE : OUTSIDE;
  if (!set.mesh) show('mesh', true);
  const go = (n) => { const s = TABLE[n], end = () => { game.lit = null; quiet(); back?.(); }; game.lit = s.on; say(s.text, { action: { on: true, label: s.go, stay: n < TABLE.length - 1 && 'Enough', run: () => (TABLE[n + 1] ? go(n + 1) : end()), no: end } }); };
  quiet(); go(from);
}
/** The diagram explained, wherever one is; and back to that level. */
function readChart() { const back = game.level && { i: LEVELS.indexOf(game.level), s: game.s }; quiet(); cut(() => { enter(0); game.back = back; }); }
/** To the ship, where one had stopped. */
const goSky = () => { game.level = null; goFly(nearest()); };

/* ---------- the basics, on the first day ---------- */
/** Where one goes: to the basics first, if one has never played. The controllers of a headset are another thing to learn. */
function first(kind, go) {
  const xr = !!headset.session, old = !xr && (kind === 'walk' ? path.town.length + path.done.length : path.sky.length) > 0;
  if (old || knows(kind + (xr ? '-xr' : '')) || (xr && !headset.grips?.left)) go(); else teach(kind, go === goWalk || go === goSky ? null : go);
}
const toTown = () => first('walk', goWalk), toSpace = upward(() => first('fly', goSky)), toLevel = (i) => first(LEVELS[i].sky ? 'fly' : 'walk', () => begins(i));
const chapter = (i, go = () => toLevel(i)) => (LEVELS[i].sky ? upward(go) : go);
/** Through the basics, and then to `after`, or on from there. */
function teach(kind, after = null, all = false) {
  if (kind === 'walk') goWalk(); else goSky();
  const saw = Object.fromEntries(['see', 'mesh', 'watch', 'assist'].map((k) => [k, set[k]])), fits = (s) => (s[hands()] ?? s.all) && !(all ? s.less : s.more) && !(s.of === 'orbs' && game.got > 0) && !(s.of === 'light' && kind === 'fly' && !game.got);
  lesson = { key: kind + (headset.session ? '-xr' : ''), after, all, saw, steps: BASICS[kind].filter(fits) }; game.lesson = lesson; teachStep(0);
}
/** From the options: all of it, if one has been through the short one. */
const again = () => cut(() => { ride.free = !!headset.session; ride.soon = false; /* or the ride would begin again in the middle of it */ if (ride.on) title(); const kind = game.mode === 'fly' ? 'fly' : 'walk'; teach(kind, null, knows(kind + (headset.session ? '-xr' : ''))); });
/** What a step has switched goes back, so that the next starts as one is used to. */
function restore(l) { for (const k in l.saw) if (set[k] !== l.saw[k]) show(k, l.saw[k]); }
/** Whether there is a ship around one, and a controller to take hold of it with. Where light is slowest there is no ship. */
const holds = () => !space.heavy && !!(headset.grips?.left || headset.grips?.right);
function teachStep(n) {
  restore(lesson); while (lesson.steps[n]?.of === 'held' && space.heavy) n++; if (n >= lesson.steps.length) return untaught();
  const on = lesson.steps[n].with; if (on) show(on, true);
  Object.assign(lesson, { n, done: 0, sum: {} }); tell('');
}
/** What a step says. */
function tell(mark) {
  const s = lesson.steps[lesson.n]; lesson.hands = hands();
  say(mark + (s[lesson.hands] ?? s.all ?? s.keys), { glow: [s.show, s.at], action: s.go ? { lesson: true, label: s.go, run: untaught } : { lesson: true, stay: 'Skip tutorial', no: untaught } });
}
/** Through, or enough of it. From here the orbs tell the rest. */
function untaught() { const { key, after, all } = lesson; learned(key); restore(lesson); lesson = game.lesson = null; quiet(); if (after) cut(after); else if (all) return; else if (game.mode === 'walk') say(WALK_NOTES[game.orbs] ?? WALK_NOTES[0], { hint: true }); else say(FLY_NOTES[0][1]); }
/** Once a frame: how much of it one has done. */
function learn(dt) {
  const { steps, n, sum, was, saw } = lesson, s = steps[n], vr = !!headset.session, sky = game.mode === 'fly', { move: m } = input;
  if (lesson.hands !== hands()) tell('');
  if (s.of === 'held') { lesson.without = holds() ? 0 : (lesson.without ?? 0) + dt; if (lesson.without > 1.5) return teachStep(n + 1); } // a controller may be out of sight for a moment
  if (!s.of) return;
  const now = { yaw: walk.yaw, pitch: walk.pitch, rig: rig.rotation.y, look: (sky ? space.turn : headset.look).clone(), x: walk.x.clone(), open: vr ? headset.menu.visible : game.options, clear: headset.clear, s: game.s, orbs: game.orbs, probe: !!space.probe.now, zero: game.zero };
  const add = (k, v) => { sum[k] = (sum[k] ?? 0) + v; };
  if (was && !lesson.done) {
    if (was.open && !now.open) add('menu', 1);
    if (now.clear !== was.clear) add('clear', 1);
    add('turned', sky || vr ? was.look.angleTo(now.look) : Math.abs(now.yaw - was.yaw) + Math.abs(now.pitch - was.pitch)); add('spun', Math.abs(now.rig - was.rig));
    add('gone', sky ? (m.z < -0.3 ? dt : 0) : Math.hypot(now.x.x - was.x.x, now.x.z - was.x.z)); add('ran', input.boost && Math.hypot(m.x, m.z) > 0.3 ? dt : 0); add('rose', Math.abs(m.y) > 0.3 ? dt : 0); add('rolled', Math.abs(m.roll) > 0.3 ? dt : 0);
    add('held', headset.helm.held.left || headset.helm.held.right ? dt : 0); add('lever', headset.up?.left ? dt : 0); add('orbs', now.orbs - was.orbs); add('light', Math.abs(now.s - was.s));
    if (fly.course !== null) add('sailed', 1);
    if (now.probe && !was.probe) add('launched', 1);
    if (now.zero !== was.zero) add('sync', 1);
    for (const k of ['see', 'mesh', 'assist', 'watch']) if (set[k] !== saw[k] && !(vr && k === 'watch')) add(k, 1);
    if (vr) add('watch', headset.up.right ? dt : 0);
  }
  lesson.was = now;
  if (lesson.done) { if (!now.open && (lesson.done -= dt) <= 0) teachStep(n + 1); } else if ((sum[s.of] ?? 0) >= s.need) { lesson.done = s.rest ?? 0.9; sound.well(); headset.knock(0.3, 30); tell('✓ '); }
}
const nearest = () => Math.max(0, space.left.findIndex((l) => l.some(Boolean)));
/** Has this orb opened a level? */
function opens(sky) {
  const i = nextLevel(), l = LEVELS[i];
  if (lesson || i < 0 || !!l.sky !== sky || l.need !== (sky ? path.sky : path.town).length) return null;
  return { action: { on: true, leaves: true, label: 'Go', stay: 'Later', run: () => cut(chapter(i)) }, text: `Light is slow enough now for chapter ${i}, ${l.title}.` };
}
/** From where to where the ladder runs. In its own frame the slams are apart in time, and one waits for both. */
/** m: in a chapter a thing of this length comes back as soon as it is out of sight. */
const wide = (long, z, most) => Math.min(most, Math.max(10, Math.abs(camera.position.z - z) * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect + long / 2 + 2));
function reach() {
  if (game.mode === 'lab') {
    const { train: s } = town, { v, g } = s.now, far = game.has?.lamp ? 30 : game.step === null ? 19 : wide(s.now.long, LAB.z, 19);
    if (game.frame === 1) { const t = (game.has?.clocks ? 3.4 : 1.9) * LAB.w; s.from = Math.max(-36, -t); s.to = Math.min(36, t + (see * stand() * LAB.w) / game.c); } else { s.from = -far; s.to = Math.min(38, far + (see * v * Math.min(20, Math.abs(camera.position.z - LAB.z))) / game.c); }
    return;
  }
  const { ladder: s } = town, l = ladder(game.c), d = stand();
  if (game.mode !== 'barn' || game.frame !== 1) { const far = game.mode === 'barn' && game.step !== null ? wide(l.long, BARN.z, 18) : 18; s.from = -far; s.to = far + (see * l.v * Math.min(20, Math.abs(camera.position.z - BARN.z))) / game.c; return; }
  const x = (l.g * BARN.long) / 2, t = (l.b * x) / game.c, late = (see * Math.hypot(x, d)) / game.c, mid = (see * d) / game.c; // s of the ladder's own
  s.from = Math.max(-84, LADDER.w * Math.min(-1.6 + mid, late - t - 1.3)); s.to = Math.min(84, LADDER.w * Math.max(1.6 + mid, late + t + 1.4));
}
/** To thing i, all at once. What one has found in space stays found until the end of the game. */
function goFly(i, s = game.flown && game.mode !== 'end' ? game.sky ?? 0 : 0) {
  quiet(); game.falls = null; // who left while collapsing is asked again
  if (!game.flown) { game.flown = true; space.left.forEach((l, i) => l.forEach((_, k) => { l[k] = !path.sky.includes(i * 5 + k); })); space.own = space.far = 0; game.zero = { own: 0, far: 0 }; }
  game.zero = { own: space.own, far: space.far };
  game.s = s; game.got = space.got;
  toMode('fly'); tune(s, true); space.hide(false); if (!headset.session) fly.light(renderer);
  space.arrive(i, game.c); space.arrive(i, game.c);
  fly.spin.set(0, 0, 0); fly.push.set(0, 0, 0); fly.course = null;
  headset.fresh = true; rig.rotation.set(0, 0, 0); rig.position.set(0, 0, 0);
  game.since = 0; game.goal = next(); if (game.level) return;
  say(space.got ? space.place.note : FLY_NOTES[0][1]);
}
/** Out of a hole, as nobody ever was: back to where one sees it whole. */
function wayOut() {
  [space.own, space.far] = space.watch.since; // as if it had not been
  const i = space.order[0], s = STOPS[i];
  space.arrive(i, game.c); space.x = R.add(s.at, s.from, 1.35);
  fly.spin.set(0, 0, 0); fly.push.set(0, 0, 0); show('assist', true); game.since = 0;
  if (game.level && game.step !== null) tour(game.step); else say(BACK, { hold: 4000 });
}
/** Nothing is left to see. A last text; a few seconds later the credits go by, and there is a way home. */
function end() {
  quiet(); toMode('end'); input.unlock(); game.dip = 0;
  const text = 'If the speed of light were this slow, a human would collapse into a black hole about 50 cm across.\n\nAll of the physics in this game is modeled in real time, including all special and general relativity effects, assuming a slower speed of light.';
  if (headset.session) return say(text.replace(/\n+/, ' '), { action: { label: 'Menu', run: () => headset.toggle(true) } });
  const el = $('end'), roll = $('roll');
  roll.firstElementChild.textContent = text;
  const name = document.createElement('h1'); name.innerHTML = 'Under the <i>c</i>';
  $('cast').replaceChildren(name, ...[...$('credits').children].map((e) => e.cloneNode(true)));
  el.className = ''; el.hidden = false; el.scrollTop = 0; el.focus({ preventScroll: true });
  setTimeout(() => { if (el.hidden) return; el.classList.add('late'); if (!calm.matches) credits(el); }, calm.matches ? 0 : 6000);
}
/** The credits go by until the last of them, the logo, stands in the middle; or until one scrolls, and then they are yours. */
function credits(el) {
  const last = $('cast').lastElementChild, stop = new AbortController(), mine = () => stop.abort();
  for (const t of ['wheel', 'touchstart', 'pointerdown', 'keydown']) el.addEventListener(t, mine, { passive: true, signal: stop.signal });
  let at = el.scrollTop, was = performance.now(); const from = was;
  const step = (now) => {
    if (stop.signal.aborted || el.hidden) return mine();
    const y = last.getBoundingClientRect(), left = y.top + y.height / 2 - innerHeight * 0.45; if (left < 1) return;
    if (Math.abs(el.scrollTop - at) > 3) return mine(); // moved by something else
    at += (Math.min(100, now - was) / 1000) * 46 * Math.min(1, (now - from) / 1500, 0.1 + left / 80); was = now; el.scrollTop = at; requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function title() {
  if (ride.on) ride.end();
  $('end').hidden = true;
  quiet(); input.unlock(); game.level = game.back = null; game.orbs = game.got = game.s = 0; toMode('title'); home(); tune(0, true); town.reset(); town.time = 0; walk.beta.set(0, 0, 0); walk.gamma = 1; game.t = 0;
}

/* ---------- what buttons do ---------- */
function show(k, on) {
  set[k] = on;
  const box = $(`o-${k}`);
  if (k === 'sign') box.value = on;
  if (k === 'open') { count(); if (game.frames && game.mode === 'title') home(); }
  if (k === 'watch') { $('t-watch').setAttribute('aria-pressed', on); document.body.classList.toggle('watching', on); }
  if (box?.type === 'checkbox') box.checked = on;
  if (k === 'mesh') $('t-mesh').setAttribute('aria-pressed', on);
  if (!on && (k === 'watch' || k === 'mesh')) $(k === 'mesh' ? 'metric' : k).hidden = true; // at once: words may come in its place
  if (k === 'see') $('t-see').setAttribute('aria-pressed', on);
  if (k === 'tunnel') headset.tunnel.on = on;
  if (k === 'assist') { fly.assist = on; $('t-assist').setAttribute('aria-pressed', on); }
  if (k === 'mouse') input.mouse = on;
  if (k === 'turn') input.stick = on;
  if (k === 'shutter') lens.shutter = on ? 1 : 0;
  if (k === 'flare') lens.flare = on ? 1 : 0;
  if (KEPT.includes(k) && !ride.on) try { localStorage.setItem('under-the-c', JSON.stringify(Object.fromEntries(KEPT.map((q) => [q, set[q]])))); } catch { /* private window */ }
}
function openOptions(on) {
  game.options = on; ask(false);
  $('options').classList.toggle('up', on); $('options').inert = !on;
  dialog(on, game.mode === 'title');
  if (on) { input.unlock(); input.still(); } else input.lock();
}
function act(what, own = false) {
  if (what === 'anew') { if (kiosk) return startOver(); what = 'home'; }
  if (what === 'home') return goHome();
  if (ride.offer && asked) { ride.offer = false; const { run } = asked; quiet(); sound.click(); run(); return; }
  if (ride.on && headset.session && !headset.menu.visible && what !== 'menu') return; // hands off; but the menu is always there, and the ride waits
  if (ride.on && !headset.session && !['options', 'freed', 'full'].includes(what)) return;
  if (what === 'menu') { sound.click(); headset.toggle(); if (!headset.menu.visible) shut(); return; }
  if (what === 'options') return openOptions(!game.options);
  if (what === 'freed') { escaped(); return; }
  if (what === 'full') return full();
  if (what === 'how') { if (!$('learn').hidden && !$('chart').hidden) readChart(); else if (!$('read').hidden && !$('metric').hidden) $('read').click(); return; }
  if (what === 'click') what = game.level && game.step !== null && asked && !asked.stay ? 'go' : 'launch'; // held, a click goes on where there is only one way
  if (asked && hands() === 'pad' && !own) { if (what === 'next' && asked.back) what = 'back'; else if (asked.ask && (what === 'go' || what === 'assist')) what = what === 'go' ? 'to0' : 'to1'; }
  if (asked?.stay && what === (asked.lesson ? 'sync' : 'assist') && hands() === 'pad') what = 'stay'; // the tutorial needs that button
  if (asked?.ask && (what === 'to0' || what === 'to1')) { what = (what === 'to0') !== asked.swap ? 'go' : 'stay'; own = true; }
  if (asked?.ask && !own && hands() === 'keys' && (what === 'go' || what === 'stay')) return; // that would give it away
  if (what === 'back') { if (asked?.back) { const { back } = asked; quiet(); sound.click(); back(); } return; }
  if (what === 'stay') { if (asked?.stay) { const { no } = asked; quiet(); sound.click(); if (no) no(); else say('You can go to space from the home screen at any time.'); } return; }
  if (what === 'go' && asked?.run) { const a = asked; quiet(); sound.click(); a.run(); return; }
  if (game.mode === 'title') return;
  if (game.mode === 'end') { if (what === 'go' || what === 'stay') goHome(); return; }
  if ((what === 'go' || what === 'launch') && game.mode === 'fly' && !space.lost && !turning && !game.options && (own || game.step === null || ['landed', 'thrown'].includes(game.level?.steps[game.step].try))) {
    space.launch(new Vector3(0, 0, -1).applyQuaternion(headset.session ? headset.look : camera.quaternion)); game.told = false;
    glow(); sound.launch(); headset.knock(0.6, 50); navigator.vibrate?.(12);
  }
  if (diagram() && (what === 'next' || what.startsWith('to'))) {
    const i = what === 'next' ? (game.frame + 1) % 3 : +what[2];
    if (i < 3 && i !== game.frame && !turning && game.step === null) { sound.click(); cut(() => SETTLE[game.mode]?.(i, true), 0.6); }
    return;
  }
  if (game.level && (what === 'next' || what.startsWith('to'))) return;
  if (what.startsWith('to')) return sail(+what[2]);
  if (what === 'next') return sail(game.mode === 'fly' && fly.course === null && next() !== space.order[0] ? next() : ((fly.course ?? space.order[0]) + 1) % STOPS.length);
  if (what === 'watch') { show('watch', !set.watch); sound.click(); glow(); }
  if (what === 'sync') {
    if (!still()) return say(SYNC.not);
    const t = onGround() ? { own: walk.own, far: town.time } : { own: space.own, far: space.far };
    if (onGround()) rel.uZero.value.set(t.far, ahead());
    game.zero = t; sound.click(); say(SYNC.done, { hold: 2600 });
  }
  if (what === 'mesh') { show('mesh', !set.mesh); sound.click(); glow(); }
  if (what === 'see' && onGround()) { show('see', !set.see); sound.click(); say(set.see ? 'Light takes time to reach you again. This is what you see.' : 'Light travel time is left out. This is what rulers measure.', { hold: 3200 }); }
  if (what === 'assist' && game.mode === 'fly') { show('assist', !set.assist); sound.click(); say(set.assist ? 'The engines are on.' : 'The engines are off, so you fall.', { hold: 2600 }); }
  if (what === 'hud') document.body.classList.toggle('bare');
}
/** s: how much further the town is than I am, since the clocks were set. */
const ahead = () => town.time - game.zero.far - (walk.own - game.zero.own);
/** s since midnight, by the clock of this computer. As I am at rest with it, this is my own time. */
const today = () => { const d = new Date(); return d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000; };
/** At rest in the frame of the town, or of the things in space. */
const still = () => (onGround() ? walk.w.length() < 0.06 : R.len(space.u) * space.speed < 0.08);
const input = new Input($('gl'), act);
const headset = new Headset(renderer, act); headset.onlook = (on) => sound.hush(!on);
game.input = input; game.headset = headset; game.act = act; game.set = show; game.cut = cut; game.goFly = goFly; game.goWalk = goWalk; game.goBarn = goBarn; game.goBell = goBell; game.enter = enter; game.levels = LEVELS; game.path = path; game.keep = keep; game.covers = covers; game.overlap = overlap; game.tour = tour; game.explore = explore; game.tune = tune;
rig.add(headset.tools);
headset.tools.visible = false;
game.most = () => list().length - 1; const ears = game.ears = new Ears(game);

const begin = (go) => { sound.start(); sound.click(); cut(go); };
$('walk').onclick = () => begin(toTown);
$('fly').onclick = () => begin(toSpace);
$('tour').onclick = () => { sound.start(); sound.click(); ride.begin(); };
['Barn', 'Ladder', 'You'].forEach((name, i) => {
  const b = document.createElement('button');
  b.innerHTML = `${touch ? '' : `<small>${i + 1}</small>`}${name}`;
  b.setAttribute('role', 'radio');
  b.onclick = () => act(`to${i}`);
  $('frames').append(b);
});
$('back').onclick = () => { act('back', true); input.lock(); };
$('go').onclick = () => { act('go', true); input.lock(); };
$('stay').onclick = () => { act('stay', true); input.lock(); };
$('close').onclick = () => openOptions(false);
$('t-options').onclick = $('setup').onclick = () => openOptions(!game.options);
$('t-watch').onclick = () => act('watch');
$('sync').onclick = () => act('sync');
$('launch').onclick = () => act('launch');
$('t-mesh').onclick = () => act('mesh');
$('t-see').onclick = () => act('see');
$('t-assist').onclick = () => act('assist');
$('gl').tabIndex = -1;
if (calm.matches) calmed(true);
/** At home, in the options and at the end a gamepad goes through the buttons. */
input.menu = (pad, was) => {
  const at = headset.session ? null : game.options ? 'options' : ride.on ? null : { title: 'card', end: 'end' }[game.mode]; if (!at || turning) return !!at;
  const hit = (i) => pad.buttons[i]?.pressed && !was[i];
  if (hit(9) && game.mode !== 'end' || hit(1) && game.options) openOptions(!game.options); else if (hit(1) && game.mode === 'end') goHome(); else steer(pad, was, $(at));
  return true;
};
// A click beside the options closes them.
addEventListener('pointerdown', (e) => { if (game.options && !headset.session && !e.target.closest?.('#options, #tools, #anew')) { e.stopPropagation(); openOptions(false); } }, true);
/* ---------- Esc, and the full screen ---------- */
/** Esc always frees the mouse and brings up the options, with the way home; once more, and they close. Some browsers
 *  keep that key for themselves and only free the mouse, or leave the full screen: that has to do the same. */
let since = 0;
function escaped() {
  if (headset.session || game.options || !input.active) return;
  since = performance.now(); openOptions(true);
}
addEventListener('keydown', (e) => {
  if (e.code !== 'Escape' || e.repeat || performance.now() - since < 300) return;
  if (game.options) openOptions(false); else if (game.mode === 'end') goHome(); else escaped();
});
let leaving = false; // by the button, not by Esc
function full() {
  if (!document.fullscreenEnabled) return;
  if (document.fullscreenElement) { leaving = true; document.exitFullscreen(); return; }
  document.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(() => navigator.keyboard?.lock?.(['Escape'])).catch(() => {}); // so that Esc comes to us, where a browser can; held down, it still leaves
}
document.addEventListener('fullscreenchange', () => {
  const on = !!document.fullscreenElement;
  document.body.classList.toggle('full', on); $('o-full').textContent = on ? 'Leave full screen' : 'Full screen';
  if (!on && !leaving) escaped();
  leaving = false;
});
if (!document.fullscreenEnabled) $('t-full').hidden = $('o-full').hidden = true;
$('t-full').onclick = $('o-full').onclick = full;
// A button one has clicked must not hear the space bar afterward.
addEventListener('click', (e) => { if (e.detail && (!game.options || e.target.closest?.('#tools'))) e.target.closest?.('button')?.blur(); });
/** Who has the mouse: always to be seen. */
function hold() {
  const free = input.active && !input.free && !game.options && !headset.session && !touch, { held } = input;
  document.body.classList.toggle('held', held); document.body.classList.toggle('drag', input.active && !held && !touch);
  hold.for = free && !held && !input.wanted && input.used !== 'pad' && game.dark > 0.9 ? (hold.for ?? 0) + 1 : 0; // not for a blink between two states
  $('grab').hidden = hold.for < 24; $('grab').textContent = input.refused ? 'Drag to look around' : 'Click to look around';
}
for (const k of Object.keys(set)) { const box = $(`o-${k}`); if (box?.type === 'checkbox') box.onchange = () => show(k, box.checked); show(k, set[k]); }
$('o-sign').onchange = (e) => show('sign', e.target.value);
for (const k of ['turn', 'mouse', 'volume']) phone.thumbed($(`o-${k}`), { edge: 9 });
for (const k of ['turn', 'mouse']) { $(`o-${k}`).value = set[k]; $(`o-${k}`).oninput = (e) => show(k, +e.target.value); }
$('o-mouse').parentElement.hidden = touch;
$('o-volume').value = sound.volume; $('o-volume').oninput = (e) => { sound.start(); sound.set(+e.target.value); };
/* ---------- home: where one chooses ---------- */
function home() {
  const here = nextLevel();
  $('levels').replaceChildren(...LEVELS.map((l, i) => {
    const w = set.open ? null : waits(i), is = path.done.includes(l.id), li = document.createElement('li'), b = document.createElement('button');
    b.innerHTML = '<b></b><span></span><small></small>'; const [no, name, what] = b.children;
    no.textContent = i || ''; name.textContent = l.title; what.textContent = is ? '✓' : !w ? (i === here ? (i ? 'Next' : 'Start') : '') : w.after ? '' : `${w.orbs} more ${w.orbs === 1 ? 'orb' : 'orbs'}`;
    b.ariaLabel = `${i ? `Chapter ${i}, ` : ''}${l.title}${is ? ', done' : !w ? (i === here ? ', next' : '') : w.after ? '' : `, needs ${orbsMore(w)}`}`;
    b.className = is ? 'done' : w ? (w.after ? 'shut' : 'near') : i === here ? 'here' : '';
    b.disabled = !!w?.after && !is; if (b.disabled) b.title = `Do "${LEVELS[i - 1].title}" first`; else if (w && !is) b.title = `First find ${orbsMore(w)}`;
    b.onclick = () => begin(is || !w ? chapter(i) : w.sky ? toSpace : toTown);
    li.append(b); return li;
  }));
}
function goHome() {
  if (game.mode === 'title' || turning) return;
  if (headset.session) return headset.toggle(true);
  quiet(); if (game.options) openOptions(false); sound.click(); cut(title);
}
/** The menu of a headset: a page for where to go, and one for options. */
let page = 'play', told = null;
/** The first time it closes: how to move, and how to open it again. */
const shut = () => { headset.toggle(false); if (!ride.on && told !== headset.session && !asked) { told = headset.session; say(headset.grips?.left ? 'Left stick to move, right stick to turn. Hit Y for a menu. Raise a hand to your face to see what its buttons do.' : 'Pinch with your left hand and push it to move. Do the same with your right hand to turn. The menu is on your left hand when you raise it to your face.', { hold: 9000 }); } };
headset.lamp = () => { const n = list().length - 1; return { label: 'Speed of light, c', text: speed(game.aim), v: game.s / n, max: limit() / n, n, set: (v) => tune(v * n) }; };
headset.rows = () => {
  const go = (f) => () => { headset.toggle(false); quiet(); ride.free = true; ride.soon = false; /* who picks a place wants to stay there */ cut(f); }, does = (what) => () => { headset.toggle(false); act(what); };
  const tick = (label, k, on = set[k]) => ({ label, tick: 1, on, run: () => { show(k, !set[k]); sound.click(); } });
  const rows = [{ cols: 4, buttons: [{ label: 'Home', on: page === 'play', run: () => { page = 'play'; } }, { label: 'Options', on: page === 'options', run: () => { page = 'options'; } }, { label: 'Controls', on: page === 'controls', run: () => { page = 'controls'; } }, { label: 'Close', run: shut }] }];
  if (page === 'play' && ride.on) {
    rows.push({ title: 'The ride waits for you.', head: 1 }, { cols: 1, high: 104, buttons: [{ label: 'Go on with the ride', run: shut }, { label: 'Stop the ride and explore by yourself', run: () => { headset.toggle(false); ride.stay(); } }] });
    rows.push({ cols: 2, buttons: [{ label: 'Start the ride again', run: go(() => { title(); ride.begin(); }) }, { label: 'Leave VR', run: () => headset.session.end() }] });
  } else if (page === 'play') {
    if (game.mode !== 'end') rows.push({ slider: headset.lamp() });
    if (diagram() && game.step === null) rows.push({ title: 'Point of view' }, { cols: 3, buttons: [...$('frames').children].map((b, i) => ({ label: b.lastChild.textContent, on: i === game.frame, run: does(`to${i}`) })) });
    if (game.mode === 'fly' && !game.level) rows.push({ title: 'Fly to' }, { cols: 5, size: 34, buttons: [...ways.children].map((b, i) => ({ label: b.childNodes[touch ? 0 : 1].textContent, on: i === space.order[0], run: does(`to${i}`) })) });
    rows.push({ cols: 3, buttons: [{ label: 'Walk around town', run: go(toTown) }, { label: 'Fly in space', run: go(toSpace) }, { label: 'Auto ride', run: go(() => { title(); ride.begin(); }) }] }, { title: 'Chapters' });
    rows.push({ cols: 2, size: 36, buttons: LEVELS.map((l, i) => { const w = set.open || path.done.includes(l.id) ? null : waits(i); return { left: 1, label: i ? `${i}  ${l.title}` : l.title, on: game.level === l, off: !!w, note: w ? (w.after ? 'After the one before' : `Find ${orbsMore(w)}`) : '', run: go(() => begins(i)) }; }) });
    rows.push({ cols: 2, size: 36, buttons: [{ label: 'Synchronize clocks', run: does('sync') }, { label: 'Leave VR', run: () => headset.session.end() }] });
  } else if (page === 'reset') {
    return [{ title: 'Reset the whole game?', head: 1 }, { title: 'Nothing has been reset yet. If you go on, all your orbs, chapters and' }, { title: 'settings are lost, and you leave VR. This cannot be undone.' }, { cols: 1, high: 104, buttons: [{ label: 'Yes, reset everything', red: 1, run: reset }, { label: 'Cancel', run: () => { page = 'options'; } }] }];
  } else if (page === 'controls') {
    const ship = game.mode === 'fly';
    if (!headset.grips?.left) rows.push({ title: 'With bare hands, pinch with thumb and index finger' }, { pairs: [['Pinch a button', 'Press it'], ['Pinch a slider', 'Drag it'], ['Left pinch, and push', ship ? 'Fly. Push further to go faster' : 'Walk. Push further to run'], ['Right pinch, and push', ship ? 'Steer' : 'Turn'], ...(ship ? [['Short right pinch', 'Launch a clock']] : [['Raise your left hand', 'Speed of light, menu'], ['Raise your right hand', 'Watch, ruler, metric']])] }, { title: 'The mesh, the engines and light travel time are under Options.' });
    else rows.push({ title: 'Left hand' }, { pairs: [['Stick', ship ? 'Fly' : 'Walk'], ['Trigger', 'Faster light'], ['Grip', ship ? 'Squeeze it to fly faster' : 'Squeeze it to run'], ...(ship ? [['Grip, at the lever of the ship', 'Hold it, and push it to fly']] : []), ...(ship ? [] : [['X', 'Light travel time on, off']]), ['Y', 'Menu'], ['Click the stick', 'Clear view'], ...(ship ? [] : [['Raise it to your face', 'Speed of light']])] },
      { title: 'Right hand' }, { pairs: [['Stick', ship ? 'Steer' : 'Turn'], ['Trigger', 'Press a button, or slower light'], ...(ship ? [['Grip, or click the stick', 'Launch a clock'], ['Grip, at the stick of the ship', 'Hold it, and tilt it to steer']] : []), ['A', ship ? 'Hold it to fly faster' : 'Hold it to run'], ['B', 'Mesh on, off'], ...(ship ? [] : [['Raise it to your face', 'Watch, ruler, metric']])] });
  } else {
    rows.push({ cols: 2, size: 36, buttons: [tick('Mesh', 'mesh'), tick('Light travel time', 'see'), tick('Doppler shift of colors', 'color'), tick('Doppler shift of brightness', 'beam'), tick('Hints', 'hints'), tick('Engines cancel gravity', 'assist'), tick('Turn in steps of 30°', 'snap'), tick('Darker edges while you move', 'tunnel'), tick('My head\'s own motion counts', 'neck'), tick('All chapters, all of light', 'open'), { label: 'Kiosk mode', tick: 1, on: !!kiosk, run: () => { exhibit(!kiosk); sound.click(); } }, { label: 'Ride for each visitor', tick: 1, on: !!kiosk?.tour, run: () => { exhibit(true, !kiosk?.tour); sound.click(); } }, tick('Always draw space finely', 'fine'),
      { label: `Metric signs ${set.sign === '+' ? '+ − − −' : '− + + +'}`, run: () => { show('sign', set.sign === '+' ? '-' : '+'); sound.click(); } }] });
    if (game.mode === 'fly') rows.push({ title: `Space is drawn ${space.target.width} × ${space.target.height}, at ${Math.round(eyes.fps) || '…'} frames a second.` }); else if (game.mode !== 'end') rows.push({ title: `The town is drawn at ${Math.round(street.size * 100)}% of its size, at ${Math.round(street.fps) || '…'} frames a second.` });
    rows.push({ slider: { label: 'Volume', text: `${Math.round(sound.volume * 100)}%`, v: sound.volume, set: (v) => { sound.set(v); $('o-volume').value = v; } } }, { slider: { label: 'Turning speed', text: `${set.turn.toFixed(1)}×`, v: (set.turn - 0.4) / 1.6, set: (v) => { show('turn', 0.4 + 1.6 * v); $('o-turn').value = set.turn; } } });
    rows.push({ cols: 2, buttons: [{ label: 'Recenter', run: () => { headset.toggle(false); cut(() => headset.recenter()); } }, ...(headset.grips?.left ? [{ label: 'Tutorial', run: () => { headset.toggle(false); again(); } }] : []) /* it is about controllers */, { label: kiosk ? 'Start over' : 'Reset game', run: () => { if (kiosk) anew(); else page = 'reset'; } }] });
  }
  rows.push({ title: headset.grips?.left || !headset.left ? 'Hit Y to open or close this menu.' : 'Raise your left hand to your face to find this menu again.' });
  return rows;
};
game.home = goHome; game.end = end;
$('t-home').onclick = $('o-home').onclick = $('e-home').onclick = goHome;
$('read').onclick = () => { readTable(game.step === null ? null : ((n) => () => tour(n))(game.step)); };
$('learn').onclick = readChart;
/** The whole game as on the first day: what the browser keeps of it goes, and the page loads again. */
async function reset() {
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('under-the-c')) localStorage.removeItem(k); } catch { /* private window */ }
  try { await headset.session?.end(); } catch { /* it has ended */ }
  location.reload();
}
const ask = (on) => { $('sure').hidden = !on; $('options').classList.toggle('asks', on); };
$('o-teach').onclick = () => { sound.start(); openOptions(false); again(); };
$('o-reset').onclick = () => { if (kiosk) return anew(); ask(true); $('o-keep').focus(); };
$('o-keep').onclick = () => { ask(false); $('o-reset').focus(); };
$('o-clear').onclick = reset;

/* ---------- for an exhibit ---------- */
/** In kiosk mode: the settings with which every visitor starts. They are those of the moment when it was turned on. */
const KIOSK = 'under-the-c-kiosk';
let kiosk = null;
function exhibit(on, tour = false) {
  const mine = ride.on ? { ...set, ...ride.had } : set; // the ride has its own for a while
  kiosk = on ? { tour, set: { ...FIRST, open: mine.open, ...Object.fromEntries(KEPT.map((k) => [k, mine[k]])) }, volume: sound.volume } : null;
  try { if (on) localStorage.setItem(KIOSK, JSON.stringify(kiosk)); else localStorage.removeItem(KIOSK); } catch { /* private window */ }
  $('o-kiosk').checked = on; $('o-tour').checked = on && tour; $('anew').hidden = !on; document.body.classList.toggle('kiosk', on);
}
/** For the next visitor: nothing is found, learned or changed yet, and the page loads again. In a headset it does not, or that would leave VR;
 *  nor where the net is down, or the page would be gone. */
async function anew() {
  const vr = !!headset.session, there = vr ? null : fetch(location.href, { cache: 'no-store', signal: AbortSignal.timeout(2500) }).then((r) => r.ok, () => false); quiet(); headset.toggle(false); headset.clear = false; if (game.options) openOptions(false); turning = null; ride.pause = 0; ride.free = false;
  cut(async () => {
    clean(); if (vr) { goWalk(); greet(); return; }
    if (!(await there)) return;
    try { if (document.fullscreenElement) sessionStorage.setItem(FULL, 1); } catch { /* private window */ }
    location.reload();
  });
}
/** Loading again ends the full screen. The next touch or key brings it back. */
const FULL = 'under-the-c-full';
try {
  if (sessionStorage.getItem(FULL)) { sessionStorage.removeItem(FULL); const on = ['pointerup', 'keydown'], back = (e) => { for (const t of on) removeEventListener(t, back); if (e.target.closest?.('#t-full, #o-full')) return; if (!document.fullscreenElement) full(); }; for (const t of on) addEventListener(t, back); }
} catch { /* private window */ }
function clean() {
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('under-the-c') && k !== KIOSK) localStorage.removeItem(k); } catch { /* private window */ }
  Object.assign(path, { done: [], town: [], sky: [] }); unlearn();
  title(); game.flown = game.sunk = false; game.sky = 0; game.warned = game.falls = told = null; page = 'play';
  for (const k in FIRST) show(k, kiosk.set[k] ?? FIRST[k]);
  sound.set(kiosk.volume); $('o-volume').value = kiosk.volume; for (const k of ['mouse', 'turn']) $(`o-${k}`).value = set[k]; home();
}
/** The button in the corner wants to be pressed twice. */
function startOver() {
  const b = $('anew'), t = b.lastElementChild.previousElementSibling; clearTimeout(b.wait); sound.click();
  const calm = () => { b.classList.remove('sure'); t.textContent = 'Start over'; };
  if (b.classList.contains('sure')) { calm(); anew(); } else { b.classList.add('sure'); t.textContent = 'Press again to start over'; b.wait = setTimeout(calm, 3500); }
}
$('anew').onclick = startOver; $('o-kiosk').onchange = (e) => exhibit(e.target.checked); $('o-tour').onchange = (e) => { exhibit(true, e.target.checked); ride.soon = e.target.checked; touched = performance.now(); };
/** Someone puts the headset on, or wakes the screen: `ms` after the last one looked. */
let unseen = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) unseen = performance.now(); else if (kiosk && !headset.session && unseen && performance.now() - unseen > 3000) anew(); });
/** A headset that nobody has worn for 2 s is ready for the next one. Some say when it is taken off; others only stop asking for pictures. */
const OFF = 2000;
let beat = 0, settled = 0; // how many pictures there were since one came to a new place
const ready = () => { headset.done = true; anew(); game.dark = 0; }; // the next one sees nothing of the last
setInterval(() => {
  const now = performance.now(), slept = now - beat > 1600; beat = now; // the page was asleep itself, or busy: then no picture says nothing
  if (!kiosk || headset.done || !headset.session || !headset.seen) return;
  if (headset.off ? now - headset.off > OFF : !slept && now - headset.seen > (settled < 30 ? 5 * OFF : OFF)) ready(); // a new place may take long to load, and its first pictures long to draw
}, 250);
/** With each picture in a headset. */
function puton(now, ms) {
  if (headset.session.visibilityState === 'hidden') return;
  const away = headset.off ? performance.now() - headset.off : ms > 8000 ? ms : 0, done = headset.done; headset.off = 0; headset.done = false; headset.seen = performance.now(); settled = turning || game.dark < 1 ? 0 : settled + 1;
  if (kiosk && !done && away > OFF) { ready(); headset.done = false; }
}
try { kiosk = JSON.parse(localStorage.getItem(KIOSK)); if (!kiosk?.set) kiosk = null; } catch { /* private window */ }
const wanted = /[?&]kiosk(=ride)?\b/.exec(location.search); // the address counts for more than what was here before
if (kiosk && wanted && !kiosk.tour !== !wanted[1]) kiosk = null;
if (kiosk) { $('o-kiosk').checked = true; $('o-tour').checked = !!kiosk.tour; $('anew').hidden = false; document.body.classList.add('kiosk'); } else if (wanted) exhibit(true, !!wanted[1]);
const direct = kiosk ? null : /[?&]ride(?:=(\w+))?\b/.exec(location.search); // at once, from the scene one names
game.exhibit = exhibit; game.anew = anew;

/* ---------- the ride ---------- */
ride.drives = {
  /** Goes there in the dark, and calls `there`. */
  place(name, there) { if (!turning) cut(upward(() => { ride.steer = ride.tilt = null; RIDES[name](); if (game.mode === 'fly') ride.steer = new Steer(space, room(), lift()); there(); })); },
  light(s, now) { if (s !== undefined) tune(s, now); return game.s; },
  happened: (what) => !turning && (what === 'inside' ? !!space.inside : what === 'touch' ? ride.touched : space.fallen.me >= 1),
  cue({ say: line, screen, go, turn, mesh, near, far, over, orbit, behind, dive, tilt, swing, stars, offer, hide, ball, take: picks, sound: plays, hush, cast }) {
    const { steer } = ride;
    if (line) { const name = (!headset.session && screen) || line; sound.read(); ride.speaks = true; say(WORDS[name], offer ? { action: { on: true, label: 'Keep exploring', run: () => ride.stay() } } : { hold: reads(WORDS[name]) * 1000 + 1200 }); ride.offer = !!offer; ride.speaks = false; }
    if (go !== undefined) ride.go = go;
    if (turn !== undefined) ride.turnTo(turn);
    if (mesh !== undefined) show('mesh', mesh);
    if (near) steer.near(near, over);
    if (far) steer.apart(far, over);
    if (orbit !== undefined) steer.orbit(orbit);
    if (behind) steer.behind(behind);
    if (dive) steer?.dive();
    if (tilt) ride.tilt = new Glide(0, tilt, over);
    if (stars !== undefined) ride.stars = stars;
    if (hide !== undefined) space.hide(hide, 1, camera.aspect < 0.8 && !headset.session);
    if (ball) { ride.ball = 0.001; ride.touched = false; }
    if (picks) { ride.ball = 0; ride.taken = performance.now(); if (!game.orbs) take(0); }
    if (hush !== undefined) { ride.quiet = hush; sound.pauseMusic(hush ? 1e4 : 0.3); }
    if (plays) PLAYS[plays]();
    if (cast) { $('quick').hidden = !!headset.session; headset.cast = true; }
    if (swing && headset.session) cut(() => {
      if (!space.inside) return;
      const n = _v.set(...space.inside.n).applyQuaternion(_q.copy(space.turn).invert()); // in the ship: where all light comes from
      space.turn.multiply(_q.setFromUnitVectors(_d.set(-Math.sin(1.15), 0, -Math.cos(1.15)), n)); // now on one side
    });
  },
  over() { cut(() => { const vr = !!headset.session; if (kiosk) clean(); else title(); if (!vr) return; goWalk(); if (kiosk) { greet(); ride.pause = 6; } else headset.toggle(true); }); }, // who still wears it may ride again
};
game.ride = ride;
Object.assign(ride, { ball: 0 /* how much of the first one is there */, touched: false, quiet: false, steer: null, tilt: null, speaks: false, pause: 0, stars: false, offer: false, free: false });
/** What one hears when something happens. The chord is the one that is played, or would be. */
const PLAYS = {
  left() { sound.strike((sound.root ?? 2) + 72, 0.10, 1, [-0.9, 0, -0.4]); },
  tower() { const at = ears.of(ears.posts[0].x); sound.strike((sound.root ?? 2) + 60, 0.16, 1, ears.from(at.r)); },
  low() { sound.swell(-24); }, full() { sound.swell(0); sound.well(); }, chime() { sound.orb(1, GOLD.length); }, gone() { sound.away(false); },
  pair() { [-0.8, 0.8].forEach((x, i) => sound.strike((sound.root ?? 2) + 72 + 7 * i, 0.09, 1, [x, 0, -0.6], 0.45 * i)); },
};
/** rad: how far above the middle the thing stands, as there are words under it; and what one sees to the side, and up or down. */
const lift = () => (headset.session ? 0.13 : camera.aspect < 1 ? 0 : 0.11), room = () => (headset.session ? [1, 0.8] : [sides(), (camera.fov * Math.PI) / 360]);
/** Somebody wants to play: now everything is as in the game. */
ride.stay = () => { if (!headset.session) return void (ride.quit = 'play'); cut(() => { title(); ride.free = true; goWalk(); if (!knows('walk-xr') && headset.grips.left) teach('walk'); else headset.toggle(true); }); };
const RIDES = {
  town() { onLane(LANE.from); game.orbs = game.got = 0; /* as if none was found yet */ town.way[0] = -14; /* the tram crosses at once, while nothing else happens */ town.lay(GOLD.map(([z]) => [LANE.x, z])); town.orbs[0].left = false; town.show(0, 0); ride.ball = 0; ride.touched = false; },
  saturn() { goFly(0, 0); show('mesh', false); },
  earth() { goFly(1, 5); show('mesh', false); },
  ball() { goFly(4, 20); show('mesh', false); },
  home() { onLane(-30); town.way[0] = 20; town.lay([]); },
};
/** On the avenue, and looking at the tower. */
function onLane(z) { if (headset.session) headset.center(); goWalk(); ride.go = ride.going = ride.rate = 0; ride.turnTo(0, true); tune(0, true); walk.x.set(LANE.x, town.ground(LANE.x, z), z); }
/** The first ball hangs in front of one's eyes: in a headset within reach of a hand. */
function dangle(run, head, vr) {
  if (!ride.ball) return;
  const first = ride.ball === 0.001, o = town.orbs[0]; if (first) { o.x.set(head.x, head.y - (vr ? 0.05 : 0), head.z - (vr ? 0.52 : 1.7)); o.left = true; }
  ride.ball = Math.min(1, ride.ball + run / 0.7); town.move(0, o.x, (vr ? 0.07 : 0.15) * ride.ball * (2 - ride.ball));
  if (vr && ride.ball === 1 && headset.reaches(_v.copy(o.x), 0.07)) ride.touched = true; // not before one has seen it
}
/** From the beginning. What one had is put aside until it is over. */
ride.begin = () => {
  if (ride.on || game.failed) return; // an impatient second tap
  ride.had = { ...set }; ride.on = input.free = true; input.unlock(); for (const k of ['hints', 'watch']) show(k, false); for (const k of ['open', 'assist', 'color', 'beam', 'see']) show(k, true);
  headset.bare = true; headset.clear = false; headset.toggle(false); document.body.classList.add('ride');
  ride.pause = 0; ride.quit = ride.soon = ride.free = false; walk.glide = true; ride.start(); ride.since = performance.now(); peek.clear(); if (touch && !headset.session) setTimeout(() => { if (ride.on && sound.ctx?.state !== 'running') chip('Tap for sound', 8000); }, 700); if (ride.first) { ride.to(ride.first); ride.first = 0; }
};
ride.end = () => {
  ride.stop(); input.free = false; $('again').hidden = true; tapped = -Infinity; ride.stars = ride.offer = walk.glide = headset.cast = false; $('quick').hidden = true; space.fallen.me = 0; headset.bare = false; document.body.classList.remove('ride'); town.lay(null);
  if (game.saw) { for (const k in game.saw) show(k, game.saw[k]); game.saw = null; }
  for (const k in ride.had) if (set[k] !== ride.had[k]) show(k, ride.had[k]);
  peek.clear(); ride.tilt = null; ride.ball = 0; if (ride.quiet) { ride.quiet = false; sound.pauseMusic(0.3); }
  game.flown = false; // what one has found in space counts again
};
/** A few words at the top of the screen, for `ms`. */
function chip(text, ms = 4000) { const el = $('again'); el.textContent = text; el.hidden = false; clearTimeout(el.wait); el.wait = setTimeout(() => { el.hidden = true; }, ms); }
/** In kiosk mode with the ride: it begins when somebody has worn the headset for a moment, and on a screen when nobody touches it. */
let worn = 0, touched = -Infinity, tapped = -Infinity;
function idle(dt, vr) {
  if (ride.quit && (!turning || turning.waits)) { const play = ride.quit === 'play'; ride.quit = false; if (ride.on) cut(() => { title(); if (play) toTown(); }); }
  touched = Math.max(touched, input.stirred); const still = (performance.now() - touched) / 1000;
  if (kiosk?.tour && !vr && !turning && still > 120 && (game.options || !(ride.on || game.mode === 'title'))) { touched = performance.now(); anew(); } // somebody has gone away
  const open = vr && headset.menu.visible; headset.bare = ride.on && !open;
  if (vr && ride.offer && !open && headset.any) act('go');
  if (!vr && ride.soon && game.options && still > 6) openOptions(false); // turned on, and now somebody waits for it with the options still open
  if (ride.soon && !open && !game.options && !turning && game.dark > 0.9) { ride.soon = false; if (!ride.on) { ride.begin(); return; } } // just turned on in the options, or asked for in the address
  if (!game.ready || !kiosk?.tour || ride.free || lesson || (vr && !ride.on && (game.mode !== 'walk' || game.level)) /* somebody plays */ || (ride.on && !open) || turning || game.dark < 0.9) { worn = 0; return; }
  worn = vr && open && headset.any ? 0 : worn + dt;
  if (vr) { if (open) { if (worn > 25) { headset.toggle(false); worn = 0; } } else if (worn > Math.max(2.5, ride.pause)) ride.begin(); return; }
  if (game.mode === 'title' && !game.options && worn > 3 && still > 12) ride.begin();
}
for (const t of ['pointerup', 'touchend', 'keydown']) addEventListener(t, () => { if (ride.on || (game.mode !== 'title' && !sound.ctx)) sound.start(); }); // browsers allow sound only from a touch or a key on
/** On a screen: a drag looks around, and a tap or a key asks to stop. Two of them, as the first may be an accident, or only for the sound. */
const peek = new Peek();
const stops = (finger) => {
  if (ride.quit) return; // it ends already
  if (ride.ball) { ride.touched = true; return; } // it was meant for the gold ball
  if (performance.now() - ride.since < 700 || performance.now() - ride.taken < 2000) return; // still the tap that began it, or one more for the gold ball
  if (ride.offer) return ride.stay();
  if ((finger || !kiosk) && touched - tapped > 4000) { tapped = touched; chip(`${finger ? 'Tap' : 'Press'} again to ${kiosk ? 'play' : 'stop the ride'}`, 4000); } else ride.quit = true;
};
for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'keydown', 'wheel']) addEventListener(t, (e) => {
  touched = performance.now(); if (!ride.on || headset.session || game.options) return;
  if (t === 'keydown') { if (/^(Key[A-NP-Z]|Arrow|Space|Enter|Digit)/.test(e.code) && !e.repeat) stops(false); }
  else if (t === 'pointerdown') { if (!e.target.closest?.('#tools, #options, #anew, #say button')) peek.down(e); }
  else if (t === 'pointermove') peek.move(e, (camera.fov * Math.PI) / 180 / innerHeight);
  else if (t !== 'wheel' && peek.up(e)) stops(e.pointerType === 'touch'); // somebody wants to play, or only to have sound
}, { passive: true });
const greet = () => { if (kiosk?.tour || ride.soon) say('Welcome! The ride starts in a moment.', { hold: 5000 }); else sit(); };

/** Moving without moving makes many people sick, less so when they sit. */
function sit() {
  const at = game.level && game.step !== null ? [game.level, game.step] : null; // one was in the middle of a chapter
  say('Please sit down. This is more comfortable in a chair.', { action: { sit: true, label: 'Ready', run: () => cut(() => { headset.center(); if (at && game.level === at[0]) tour(at[1]); else if (game.mode === 'walk' && !game.level && !knows('walk-xr') && headset.grips.left) teach('walk'); else headset.toggle(true); }) } });
}
/** Out of VR, on a screen: what was written for a controller in the hand goes, and the end of the game needs its page. */
function flat() {
  headset.toggle(false);
  if (game.mode === 'end') return end();
  if (lesson) { restore(lesson); lesson = game.lesson = null; quiet(); }
  if (game.level && game.step !== null) tour(game.step); else if (!asked || asked.sit) quiet();
}
$('vr').onclick = $('o-enter').onclick = async () => {
  if (headset.session) return;
  $('error').textContent = '';
  sound.start(); $('vr').disabled = $('o-enter').disabled = true; /* a second press would only bring an error */ if (direct) ride.soon = true;
  try {
    space.warm(renderer); town.warm(renderer); fly.light(renderer, true);
    await headset.start(() => { if (kiosk) anew(); else if (!ride.on) flat(); headset.tools.visible = false; rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); lens.cut(); resize(true); if (input.active && !kiosk) openOptions(true); });
    headset.tools.visible = true;
    if (game.options) openOptions(false);
    if (game.mode === 'title' || kiosk?.tour) cut(() => { if (kiosk?.tour) clean(); goWalk(); greet(); }); else greet();
  } catch (e) { const text = `The headset would not start: ${e.message}`; if (game.mode === 'title') $('error').textContent = text; else { openOptions(false); chip(text, 8000); } }
  $('vr').disabled = $('o-enter').disabled = false;
};

/* ---------- a frame ---------- */
let [last, W, H] = [0, 0, 0];
function resize(force) {
  if (renderer.xr.isPresenting) return;
  const [w, h] = [innerWidth, innerHeight], l = pace.now;
  let ratio = Math.min(devicePixelRatio || 1, 3); // every pixel of the screen, as long as there is time and memory
  ratio *= Math.min(1, Math.sqrt((touch ? (lost?.lean ? 1.6e6 : 3.3e6) : 6.5e6) / (w * h * ratio * ratio))) * l.size;
  if (force || w !== W || h !== H || ratio !== renderer.getPixelRatio()) {
    [W, H] = [w, h];
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
    lens.setSize(Math.max(2, Math.floor(w * ratio)), Math.max(2, Math.floor(h * ratio)));
    camera.aspect = w / h;
    // Wide enough in both directions, on a phone held upright too.
    camera.fov = Math.min(88, Math.max(58, (2 * Math.atan(Math.tan(0.46) / Math.min(1, camera.aspect * 0.9)) * 180) / Math.PI + 6));
    camera.near = 0.05; camera.far = 2500;
    camera.updateProjectionMatrix();
  }
  town.setScreen(w * ratio, h * ratio);
}
function quality(vr) {
  const l = pace.now;
  if (vr) { const e = game.mode === 'fly' ? eyes : game.mode === 'end' ? null : street; headset.edge(...(e ? [e.edge, e.size] : [0.67, 1])); sight.green = street.green; }
  town.wear(vr);
  day.uShafts.value = vr ? 0 : l.shafts; day.uFine.value = vr ? 0 : l.fine;
  space.uniforms.uSteps.value = vr ? 64 : l.steps; space.uniforms.uStride.value = vr ? 0.19 : l.steps > 85 ? 0.15 : 0.19;
  lens.taps = Math.max(5, l.taps); lens.bokeh = l.bokeh; lens.samples = devicePixelRatio > 2.5 && l.size > 0.8 ? Math.min(2, l.msaa) : l.msaa; /* on a phone the pixels are too small for more, which would take 100 MB */
  lens.shutter = set.shutter && l.taps ? 1 : 0; lens.dof = set.dof && l.bokeh > 0;
}
let mesh = 0, see = 1;
const smooth = { x: 0, y: 0 }, _size = new Vector2();

function frame(now, xrFrame) {
  if (!game.ready && !game.failed && game.mode === 'title' && !(turning && game.dark) && crowded(renderer.getContext())) { if (turning || game.dark === 1) return; game.dark = 1; } // one more, as bright as it gets
  const ms = now - last; last = now;
  const vr = !!headset.session && renderer.xr.isPresenting;
  if (vr) puton(now, ms);
  if (vr && !headset.read(xrFrame)) return;
  if (vr) { if (!headset.tools.visible) headset.tools.visible = true; renderer.getDrawingBufferSize(_size); const seen = renderer.xr.getCamera().cameras[0]?.viewport; if (seen?.w) town.setScreen(seen.z, seen.w); else town.setScreen(_size.x / 2, _size.y); }
  if (game.mode !== 'fly') headset.aboard = false;
  game.frames++; if (inside) inside(game.mode !== 'title' && !kiosk);
  const dt = Math.min(ride.on ? 0.15 /* the words and the ship keep real time, also where pictures are slow */ : 0.05, Math.max(0.001, ms / 1000)), run = vr ? (headset.menu.visible || headset.paused ? 0 : dt) : game.options ? 0 : dt;
  if (vr && headset.moved(dt)) cut(Object.assign(() => { headset.fresh = true; }, { soft: true })); // sat down, or stood up
  if (!vr) { resize(); pace.at(game.mode === 'fly' ? 'space' : 'ground'); if (game.ready && pace.tick(ms)) resize(); }
  if (vr && game.mode === 'fly') {
    const stir = space.inside ? 1 : space.watch || space.probe.on || Math.abs(Math.log(game.aim / game.c)) > 2e-3 || Object.values(space.fallen).some((f) => f > 0 && f < 1) ? 0.2 : 0;
    eyes.full = set.fine && !ride.on; eyes.move(Math.max(stir, (R.len(space.u) * space.speed) / Math.max(space.near ?? 1, 0.3)), dt);
  }
  if (vr && game.mode === 'fly') eyes.tick(ms, headset.session.frameRate || 72, _d.set(0, 0, -1).applyQuaternion(headset.look).z < -0.75);
  else if (vr && game.mode !== 'end' && !turning && game.dark > 0.9 /* in the dark between two places other things take time */) street.tick(ms, headset.session.frameRate || 72, Math.abs(_d.set(0, 0, -1).applyQuaternion(headset.look).y) < 0.5); // the sky alone, or the ground alone, says little
  quality(vr);
  changeOver(dt);
  if ((vr ? headset.menu.visible || headset.paused : game.options) && hush < Infinity) hush += ms; // one is reading something else
  if (now > hush) quiet();
  thumbs();
  game.since += run;
  if ((game.tick = (game.tick ?? 0) + dt) > 0.05) { game.tick = 0; if (!vr) read(); }

  // Light slows down smoothly, by factors.
  const was = game.c, left = Math.log(game.aim / game.c);
  game.c = Math.abs(left) < 1e-4 ? game.aim : game.c * Math.exp(left * (1 - Math.exp(-run * 5)));
  // In a diagram: the light cone, as long as light changes and a little longer; and the way of the events, as long as one walks.
  game.cone = Math.abs(left) > 2e-3 && !turning && game.dark > 0.9 ? 2.6 : Math.max(0, (game.cone ?? 0) - dt);
  game.hyper = Math.max(0, Math.min(1, (game.hyper ?? 0) + (diagram() && game.frame === 2 && Math.abs(walk.beta.x) > 0.02 ? dt * 4 : -dt * 0.8)));
  mesh += ((set.mesh ? 1 : 0) - mesh) * (1 - Math.exp(-dt * 6)); rel.uMesh.value = mesh < 0.004 ? 0 : mesh;
  see += ((set.see ? 1 : 0) - see) * (1 - Math.exp(-dt * 5)); rel.uSee.value = Math.abs(see - (set.see ? 1 : 0)) < 0.002 ? (set.see ? 1 : 0) : see;
  // Rulers know nothing of the shift: with them things keep their own colors.
  const lit = game.mode === 'fly' || game.mode === 'end' ? 1 : rel.uSee.value;
  rel.uColor.value = set.color ? lit : 0; rel.uBeam.value = set.beam ? lit : 0;

  rel.uDay.value = (today() + ahead() - town.time + 86400) % 43200;
  const look = input.read(dt);
  if (input.active) {
    const by = ride.on ? 0 : input.light + (vr ? headset.light * dt * 3 : 0);
    if (by) { if (!lesson) glow(); tune(game.s + by); if (vr) headset.tuned = 1.4; }
  }
  input.light = 0;
  idle(Math.min(0.5, ms / 1000), vr); // real seconds, also where pictures are slow
  if (ride.on) { if (!turning) ride.step(run); peek.step(dt); look.x = look.y = 0; Object.assign(headset, { move: { x: 0, y: 0, z: 0, roll: 0 }, turn: { x: 0, y: 0 }, boost: false }); Object.assign(input.move, { x: 0, y: 0, z: 0, roll: 0 }); input.boost = false; }
  if (game.mode === 'fly' && !game.level) game.sky = game.s;
  if (vr && !ride.on) { Object.assign(input.move, headset.move); input.boost = headset.boost; }
  const f = game.mode === 'walk' ? onFoot : game.mode === 'barn' || game.mode === 'lab' ? beside : game.mode === 'bell' ? astern : game.mode === 'title' ? opening : aboard;
  f(run, dt, look, vr, was); ears.step(run, dt);
  if (lesson && !turning && game.dark > 0.9) learn(dt);
  attempt(run);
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

/** At the barn: with it, with the ladder, or on one's own feet. */
function beside(run, dt, look, vr) {
  const lab = game.mode === 'lab', s = lab ? town.train : town.ladder, at = lab ? LAB : BARN;
  reach();
  if (!lab && game.long !== (game.long = !slam(game.c).fits) && game.long && game.step === null) say(LONG, { hint: true });
  // Where it happens fast, time goes slower for a while.
  if (lab && game.slow < 1) run *= game.has.clocks ? game.slow : game.slow + (1 - game.slow) * Math.min(1, Math.max(0, (Math.abs(town.time - s.at) * game.c - 9) / 6));
  if (game.frame === 2) return onFoot(run, dt, look, vr);
  const l = lab ? train(game.c) : ladder(game.c), mine = game.frame === 1 ? l.g : 1, d = stand();
  turnHead(run, dt, look, vr);
  walk.own += run;
  town.update(run * mine, game.c, run); // clocks that fly past me run slow; but one after the other they are ahead
  if (s.turned) { s.turned = false; lens.cut(); }
  // Along with the ladder the picture goes dark while it is taken back to the start.
  game.dip = game.frame === 1 || lab || s.force ? Math.min(1, Math.max(0, Math.min(s.way - s.from, s.to - s.way) / (game.frame === 1 ? at.w ?? LADDER.w : l.v * game.slow) / 0.35)) : 1;
  game.lift += (game.rise - game.lift) * (1 - Math.exp(-dt * 2));
  stage(dt, vr, { x: at.x + (game.frame === 1 ? s.way : 0), y: BARN.y, z: at.z + d, d, b: game.frame === 1 ? l.b : 0, g: mine });
}
/** Beside Bell's ships: on the ground, with the rear ship, or on foot. */
function astern(run, dt, look, vr) {
  const { rockets: k } = town, c = game.c, d = stand();
  if (!k.run) k.reset(town.time, c);
  const ct = c * (town.time - k.at), far = see * Math.hypot(camera.position.z - BELL.z, game.frame === 2 ? camera.position.x - BELL.x : 0);
  const [done, since] = game.frame === 1 ? [wayEnd(c) - k.rear, k.rear + 0.9 * c] : [wayEnd(c) + far - ct, ct + 0.9 * c]; // m of light until the end, and from the beginning
  if (k.run && done <= 0) { k.reset(town.time, c); lens.cut(); }
  game.dip = k.run ? Math.min(1, Math.max(0, Math.min(done, since + 0.02) / c / 0.35)) : 1;
  k.set(c);
  if (game.frame === 2) return onFoot(run, dt, look, vr);
  turnHead(run, dt, look, vr);
  if (game.frame === 0) { // one stands there, and turns one's head after them
    walk.own += run; town.update(run, c);
    const mid = along(Math.min(wayEnd(c), ct - far), (REAR + FRONT) / 2, 0, c);
    return stage(dt, vr, { x: BELL.x, y: BARN.y, z: BELL.z + d, d: Math.hypot(d, mid), b: 0, g: 1, turn: -Math.atan2(mid, d) });
  }
  // For the rear ship "now" is another instant everywhere: also where the camera is, somewhat ahead of it.
  const was = k.aboard(c); k.rear += run * was.g * c; walk.own += run;
  const p = k.aboard(c), m = measure(p.b, p.x, k.rear, c), ahead_ = Math.min(m.apart / 2, 6.6);
  town.update(Math.max(0, k.at + (k.rear + p.b * p.g * ahead_) / c - town.time), c);
  stage(dt, vr, { x: BELL.x + p.x + p.g * ahead_, y: BARN.y, z: BELL.z + d, d, b: p.b, g: p.g });
}
/** What the right stick of a headset turns one by, to the right: smoothly, or in steps of 30°. */
const turnBy = (dt) => (set.snap ? (step(headset.turn.x) * Math.PI) / 6 : headset.turn.x * (0.4 + 0.6 * Math.abs(headset.turn.x)) * 1.9 * set.turn * dt); // gently near the middle
function turnHead(run, dt, look, vr) {
  if (vr) { const spin = turnBy(dt); rig.rotation.y -= spin; }
  if (run) { gaze.x -= look.x; gaze.y = Math.max(-1.2, Math.min(1.2, gaze.y - look.y)); }
}
/** A picture from a place that moves along x with b, and from which one can look around. */
function stage(dt, vr, { x, y, z, d, b, g, turn = 0 }) {
  walk.w.set(0, 0, 0); walk.gamma = g; walk.beta.set(b, 0, 0);
  town.tidy(town.time, game.c);
  let head;
  if (vr) {
    _h.copy(headset.seat).applyAxisAngle(UP, rig.rotation.y);
    rig.position.set(x - _h.x, y + 1.75 + 6.5 * game.rise - headset.seat.y, z - _h.z); /* to see the rings from above */ rig.updateMatrixWorld();
    head = _h.copy(headset.head).applyMatrix4(rig.matrixWorld);
  } else {
    const k = calm.matches || !set.sway ? 0 : 1, t = walk.own;
    camera.position.set(x, Math.max(y + 2.0, town.ground(x, z) + 1.3) + 5.5 * game.lift + 0.004 * k * Math.sin(1.5 * t), z);
    camera.rotation.set((!touch ? -0.06 : game.mode !== 'barn' && camera.aspect < 1 ? -0.15 : -0.02) - 0.36 * game.lift + gaze.y, gaze.x + turn + 0.004 * k * Math.sin(0.4 * t), 0, 'YXZ');
    head = camera.position;
  }
  walk.x.set(head.x, head.y - EYE, head.z);
  walk.tell(vr ? _d.set(x, head.y, z) : head, game.c); // the seat moves with b, and is at x now; whoever leans over is beside it, at another instant of the world
  hear(head, dt);
  sound.hear({ wind: 0.12 + 0.5 * walk.beta.length(), thrust: thrust(), ship: game.mode === 'bell' });
  if (vr) { headset.place(state(), dt, null); expose(0.78, g, dt); renderer.render(scenes.walk, camera); }
  else { mark(null); picture(scenes.walk, dt, { iris: 0.0085, focus: d, most: 3 }); }
}
/** The engines of Bell's ships, as loud as they are here. */
const thrust = () => (game.mode === 'bell' && town.rockets.run && town.time > town.rockets.at && !game.options ? 0.32 : 0);
/** What reaches me now: a slam, or the tear. */
function hear(head, dt) {
  if (game.mode === 'lab') {
    for (const e of town.train.news(head, walk.beta, game.c, town.time, set.see)) { sound.snap(Math.min(1, 14 / Math.max(6, e.far)), ears.from(e)); (game.heard ??= []).push([e.end, walk.own]); headset.knock(0.5, 50); navigator.vibrate?.(12); }
    return;
  }
  if (game.mode !== 'bell') return hearDoors(head, dt);
  const e = town.rockets.news(head, walk.beta, game.c, town.time, set.see);
  if (!e) return;
  const loud = Math.min(1, 14 / Math.max(6, e.far)); sound.snap(loud, ears.from(e)); headset.knock(0.4, 40); navigator.vibrate?.(12);
  game.tears = (game.tears ?? 0) + 1;
}
/** A slam reaches me: one hears it, feels it, and the camera takes the blow. */
function hearDoors(head, dt) {
  const { ladder: s } = town;
  for (const e of s.news(head, walk.beta, game.c, town.time, set.see)) {
    const loud = Math.min(1.2, 13 / Math.max(6, e.far)) ** 1.4;
    if (loud < 0.04) continue;
    sound.slam(loud, ears.from(e));
    if (e.broke) { sound.snap(loud, 0); setTimeout(() => sound.snap(loud * 0.7, 0.2), 70); setTimeout(() => sound.snap(loud * 0.5, -0.2), 160); game.breaks = (game.breaks ?? 0) + 1; }
    game.jolt = Math.min(1.3, game.jolt + loud); game.slams = (game.slams ?? 0) + 1; (game.heard ??= []).push([e.end, walk.own]);
    if (loud > 0.4) { headset.knock(loud, 90); navigator.vibrate?.(25); }
  }
  game.jolt *= Math.exp(-dt * 9);
  if (!headset.session && set.sway && !calm.matches && game.jolt > 0.01) {
    const t = performance.now() / 1000;
    camera.position.y += 0.030 * game.jolt * Math.sin(t * 71); camera.rotation.x += 0.0045 * game.jolt * Math.sin(t * 83); camera.rotation.z += 0.004 * game.jolt * Math.sin(t * 59);
  }
}

function onFoot(run, dt, look, vr) {
  const m = input.move;
  let yaw; walk.soft = vr;
  if (vr) {
    // Where the head really is, on the floor of the town.
    const h = _h.copy(headset.head).applyAxisAngle(UP, rig.rotation.y);
    if (!headset.placed || headset.placed !== headset.session) { headset.placed = headset.session; rig.rotation.y = headset.heading ?? 0; h.copy(headset.head).applyAxisAngle(UP, rig.rotation.y); rig.position.set(walk.x.x - h.x, 0, walk.x.z - h.z); }
    const spin = -turnBy(dt);
    if (spin) { rig.rotation.y += spin; const h2 = _v.copy(headset.head).applyAxisAngle(UP, rig.rotation.y); rig.position.x += h.x - h2.x; rig.position.z += h.z - h2.z; h.copy(h2); }
    walk.x.x = rig.position.x + h.x; walk.x.z = rig.position.z + h.z;
    _v.set(0, 0, -1).applyQuaternion(headset.look).applyAxisAngle(UP, rig.rotation.y);
    yaw = Math.atan2(-_v.x, -_v.z);
    if (set.neck) walk.neck.copy(headset.neck.v).applyAxisAngle(UP, rig.rotation.y); else walk.neck.set(0, 0, 0);
  } else {
    walk.neck.set(0, 0, 0);
    // A mouse moves in jerks, a head does not.
    const k = input.held && input.raw ? 1 : 1 - Math.exp(-dt * 115); // one that comes as the hand moves it stays as it is
    smooth.x += look.x; smooth.y += look.y;
    const [dx, dy] = [smooth.x * k, smooth.y * k];
    smooth.x -= dx; smooth.y -= dy;
    if (ride.on) { walk.yaw = ride.face(run) + peek.yaw; walk.pitch = peek.pitch; }
    if (run) { walk.yaw -= dx; walk.pitch = Math.max(-1.45, Math.min(1.45, walk.pitch - dy)); }
    walk.sway(run, !set.sway || calm.matches);
    yaw = walk.yaw;
  }
  walk.yaw = yaw; walk.way = vr ? rig.rotation.y : null; // in a headset one walks straight on while one looks to the side
  _d.set(m.x, 0, m.z).applyAxisAngle(UP, walk.way ?? yaw);
  if (ride.on) _d.set(Math.max(-0.1, Math.min(0.1, (LANE.x - walk.x.x) * 0.2)), 0, -ride.roll(run)).multiplyScalar(1 / STROLL);
  if (run) { walk.step(run, _d, input.boost, game.c); if (game.mode === 'walk' && !game.tracks && !asked && game.orbs > 0 && Math.abs(walk.x.z - town.info.track) < 3.2 && Math.abs(walk.x.x) > 8) { game.tracks = true; say(TRACKS, { hint: true, hold: 7500 }); } }
  if (walk.foot && !ride.on) sound.step(Math.min(1, walk.w.length() / 8), ears.floor(walk.x.x, walk.x.z));

  let head;
  if (vr) {
    const h = _h.copy(headset.head).applyAxisAngle(UP, rig.rotation.y);
    rig.position.set(walk.x.x - h.x, walk.x.y + EYE - headset.seat.y, walk.x.z - h.z); // one sits, and sees what one would see standing
    rig.updateMatrixWorld();
    head = _h.copy(headset.head).applyMatrix4(rig.matrixWorld);
    if (!run) walk.feel(game.c); // the world waits, and one may still look around
  } else {
    camera.rotation.set(walk.pitch, walk.yaw, walk.roll, 'YXZ');
    camera.position.copy(walk.eye).applyAxisAngle(UP, walk.yaw).add(walk.x); camera.position.y += EYE;
    head = camera.position;
  }
  walk.tell(head, game.c);
  town.tidy(town.time, game.c);
  if (game.mode === 'walk') reach();
  hear(head, dt);

  // Orbs.
  dangle(run, head, vr);
  let near = null, best = 1e9;
  town.orbs.forEach((o, i) => {
    if (!o.left || game.mode !== 'walk' || ride.ball && !i || ride.on && (turning || !GOLD[i]) /* not laid out yet */) return;
    const d = Math.hypot(o.x.x - walk.x.x, o.x.z - walk.x.z);
    if (d < 1.15 && run) {
      take(i); if (ride.on) return;
      const done = game.orbs === town.orbs.length;
      path.town.push(i); keep();
      const open = opens(false);
      if (open) say(open.text, open);
      else if (WALK_NOTES[game.orbs]) say(WALK_NOTES[game.orbs], done ? { action: { on: true, leaves: true, label: 'Fly', stay: 'Keep walking', run: () => cut(toSpace) } } : { hint: true });
    } else if (d < best) { best = d; near = o; }
  });
  const to = near && _v.set(...R.seen([near.x.x - head.x, near.x.y - head.y, near.x.z - head.z], walk.beta.toArray())).normalize();
  if (vr) { const aim = to && game.since > 6 && !lesson ? to.clone().applyAxisAngle(UP, -rig.rotation.y) : null; headset.place(state(), dt, aim); } else mark(game.since > 5 && !lesson && to ? _d.copy(to).applyQuaternion(_q.copy(camera.quaternion).invert()) : null, false);

  sound.hear({ wind: Math.min(1, walk.w.length() / 9), thrust: thrust(), ship: game.mode === 'bell' });
  if (vr) {
    _v.set(0, 0, -1).applyQuaternion(headset.look).applyAxisAngle(UP, rig.rotation.y);
    expose(0.78, walk.gamma * (1 + walk.beta.dot(_v)), dt);
    renderer.render(scenes.walk, camera);
  } else { picture(scenes.walk, dt, { iris: 0.0085, focus: 0, most: 3 }); }
}

/** Orb i of the town. */
function take(i) {
  town.take(i); town.flash(town.orbs[i].x, town.time); game.orbs++; game.since = 0;
  sound.orb(game.orbs, ride.on ? GOLD.length : WALK.orbs); headset.knock(); navigator.vibrate?.(18); count(true);
  if (ride.on) tune(GOLD[i][1]);
}
/** A push of the stick is one step. */
let pushed = false;
function step(x) { const on = Math.abs(x) > 0.6, s = on && !pushed ? Math.sign(x) : 0; pushed = on || (pushed && Math.abs(x) > 0.3); return s; }

function aboard(run, dt, look, vr, was) {
  const ending = game.mode === 'end', stop = space.place;
  if (ending && !vr) return sound.hear({ wind: 0, thrust: 0, ship: false });
  if (vr) { const k = dt * 1.6 * set.turn; look.x += headset.turn.x * Math.abs(headset.turn.x) * k; look.y += headset.turn.y * Math.abs(headset.turn.y) * k; }
  const engines = fly.assist || fly.course !== null;
  space.pace(game.c, engines);
  if (run && !ending) {
    if (space.watch) space.outside(run, vr || calm.matches);
    const w = space.watch, { x, y, z } = input.move; if (w && (w.t > 9 || (w.t > 1 && Math.hypot(x, y, z) > 0.2))) w.free = true;
    const event = w && !w.free ? null : ride.on ? ride.steer?.sail(run, fly, !vr) : fly.step(run, look, input.move, input.boost, !vr);
    if (event === 'horizon') { quiet(); sound.collapse(1.6); headset.knock(1, 300); navigator.vibrate?.(200); fly.course = null; game.sunk = false; if (!ride.on) space.shuttle.build(renderer); }
    if (space.inside && space.inside.t > 4.5 && !game.sunk && !game.lit && !turning) {
      game.sunk = true; say(HOLE, { hold: 5000 });
    }
    // Then one sees oneself from outside, and only then there is a way out.
    if (space.inside && space.inside.t > 8.5 && game.sunk === true && !game.lit && (set.mesh || vr)) { game.sunk = 2; say(SIGN, { hold: 4500 }); }
    if (space.inside && !ride.on && space.inside.t > (game.sunk === 2 ? 13.5 : 10.5) && !game.lit /* someone reads the metric */ && !turning && (space.shuttle.done || space.inside.t > 25)) cut(() => { space.leave(); for (const v of [fly.spin, fly.push, fly.lean, fly.leanV]) v.set(0, 0, 0); game.sunk = false; say(THREAD, { hold: 9000 }); });
    if (space.watch && space.watch.t > 8 && !game.sunk && !turning) { game.sunk = true; say(NEVER, { action: { label: 'Magic Way Out', run: () => cut(wayOut) } }); }
    if (event === 'ground' && game.bump !== true) { sound.thud(); headset.knock(0.8, 80); }
    game.bump = event === 'ground';
    if (!space.lost) for (const b of space.collapse(run)) if (b === space.you || b.id === space.place.id) sound.collapse(b === space.you ? 16 : 3, b === space.you);
    if (!space.lost) if (game.aim !== was || Object.values(space.fallen).some((f) => f > 0 && f < 1)) space.clear();
    space.pace(game.c, engines);
    // Once for each hole that one is beside, when nothing else is being said.
    const hole = space.bodies[0];
    if (!hole.gone) game.warned = null;
    else if (game.warned !== hole.id && space.near < 11 && !space.dark && !space.inside && !space.watch && !space.lost && !asked && !lesson && !turning && !$('say').classList.contains('up') && game.dark > 0.9) { game.warned = hole.id; say(BEWARE, { hold: 4500 }); }
    // You cannot hold yourself up any more. There is time to undo it.
    const falling = space.you.u > BUCHDAHL && space.fallen.me > 0;
    if (falling && !game.falls && !turning && !space.lost) {
      const s = list().findLastIndex((c, i) => i < game.s && escape(YOU) ** 2 / c ** 2 < BUCHDAHL);
      game.falls = { label: 'Speed up light', run: () => { quiet(); tune(s); say(SAVED, { hold: 5000 }); } }; say(FALLING, { action: game.falls });
    } else if (!falling && game.falls) { if (asked === game.falls) quiet(); game.falls = null; }

    const orb = space.orbs()[0];
    if (orb && !space.watch && R.len(R.add(orb.x, space.x, -1)) < 0.55 && !turning) {
      space.left[orb.i][orb.k] = false; game.since = 0;
      const got = space.got, [where, note] = FLY_NOTES[got] ?? [];
      path.sky.push(orb.i * 5 + orb.k); keep();
      count(true); sound.orb(got, SPACE_LIGHT.length - 1); headset.knock(); navigator.vibrate?.(18);
      const open = opens(true);
      if (open) say(open.text, open);
      else if (note && (!where || where === stop.id)) say(note, { hint: true });
      if (!space.left[orb.i].some(Boolean)) game.on = 0;
    }
    game.goal = game.level ? game.level.stop : fly.course ?? next();
    // All orbs of a place taken: the way to the next.
    if (game.on !== null && (game.on += run) > 5.5) { game.on = null; if (game.goal !== space.order[0] && !asked) say(`${(headset.session && !headset.grips?.left ? SAY.bare : SAY[hands()]).next.replace('a number', game.goal + 1)} to fly on to ${STOPS[game.goal].body.name}.`, { hint: true }); }
    if (space.fallen.me >= 1 && !turning && !space.lost && !ride.on) cut(end, 3);
  }
  const { probe } = space;
  if (probe.done && !game.told) {
    game.told = true; if (probe.done.why === 'ground') ears.hit(probe.done);
    const [hit, light] = [probe.done.mine * probe.scale, (probe.mine - probe.done.mine) * probe.scale];
    if (probe.done.why === 'hole') say('You see the clock stop at the horizon.');
    else if (probe.done.why === 'ground' && light > 0.06 * hit) say(`It hit ${probe.done.name} at ${reading(hit)}. The light took another ${reading(light)} to reach you.`);
  }
  if (probe.done && probe.after > 1.5) probe.clear();
  if ($('launch').hidden !== !!(ending || space.lost)) $('launch').hidden = !!(ending || space.lost);
  if (!vr) fly.light(renderer); // at once if it is made already
  fly.lever(run, vr ? headset.helm : null); fly.shine(); fly.board.visible = vr && !space.watch; fly.plain.visible = !vr; fly.pod.visible = vr; if (space.watch) fly.cabin.visible = false; // only an eye is left
  headset.aboard = vr && fly.cabin.visible && !ride.on && !space.watch;
  space.grid = set.mesh ? 1 : 0;
  rel.uBeta.value.set(0, 0, 0); rel.uGamma.value = 1; rel.uSee.value = 1; rel.uMesh.value = 0;

  const l = pace.now, here = space.here();
  /** Where a place on the map is seen from the ship. */
  const see = (x, out) => out.set(...R.unit(R.seen(R.sight(space.x, x, space.heavy ? space.all : space.bodies), R.mul(space.u, 1 / here.g)))).applyQuaternion(_e.copy(space.turn).invert());
  /** The two pictures of one star, where a step speaks of them. */
  const stars = (ride.on ? ride.stars : game.level?.steps[game.step]?.stars) ? space.images().map((d, i) => _star[i].set(...R.unit(R.seen(d, R.mul(space.u, 1 / here.g)))).applyQuaternion(_e.copy(space.turn).invert())) : [];
  headset.twins = stars;
  const orb = !ending && !space.watch && fly.course === null && space.near < 11 && space.orbs()[0];
  const to = orb ? see(orb.x, _v) : ending || space.lost ? null : see(STOPS[game.goal].at, _v);
  if (vr) {
    rig.position.copy(headset.seat).negate(); rig.updateMatrixWorld();
    space.renderWide(renderer, headset.look, headset.view, ...eyes.now, run, { head: fly.cabin.visible ? _d.copy(headset.head).sub(headset.seat) : null, spin: fly.spin.length(), dim: game.dark * game.dip });
    space.ship(renderer); headset.place(state(), dt, to);
    expose(0.9, space.inside ? 1 : 1 / Math.max(here.alpha, 0.1), dt);
    renderer.render(scenes.fly, camera);
  } else {
    const k = set.sway && !calm.matches ? 1 : 0;
    camera.position.copy(fly.lean).multiplyScalar(k);
    camera.rotation.set(-fly.spin.x * 0.030 * k + peek.pitch + (ride.tilt?.step(run) ?? 0), -fly.spin.y * 0.030 * k + peek.yaw, -fly.spin.y * 0.020 * k - fly.push.x * 0.012 * k, 'YXZ');
    camera.updateMatrixWorld();
    const t = Math.tan((camera.fov * Math.PI) / 360);
    space.render(renderer, camera.quaternion, _view.set(-t * camera.aspect, t * camera.aspect, -t, t), Math.round(lens.w * l.trace), Math.round(lens.h * l.trace), run);
    const c = !ending && probe.seen && R.len(R.add(probe.seen.x, space.x, -1)) > 1.2 ? see(probe.seen.x, _h).applyQuaternion(_e.copy(camera.quaternion).invert()) : null;
    mark(c && c.z < 0 ? c : null, true, 'mark2'); for (const i of [0, 1]) { const q = stars[i] && _d.copy(stars[i]).applyQuaternion(_q.copy(camera.quaternion).invert()); mark(q && q.z < 0 ? q : null, true, `star${i}`); }
    mark(to && !game.level ? _d.copy(to).applyQuaternion(_q.copy(camera.quaternion).invert()) : null, !!orb);
    // Names of what is in view, but not of what one is beside.
    const t2 = t * camera.aspect;
    STOPS.forEach((s, i) => {
      const el = names.children[i], away = R.len(R.add(s.at, space.x, -1)), q = _h;
      let on = !ending && !space.lost && away > 10 && game.dark > 0.9 && !game.options;
      if (on) { see(s.at, q).applyQuaternion(_q); on = q.z < 0 && Math.abs(q.x / q.z) < t2 * 0.96 && Math.abs(q.y / q.z) < t * 0.96 && q.y / -q.z > -0.46; } // nor behind the dashboard
      el.hidden = !on;
      if (!on) return;
      el.classList.toggle('goal', i === game.goal);
      el.style.transform = `translate(${(0.5 + (0.5 * q.x) / -q.z / t2) * W}px, ${(0.5 - (0.5 * (q.y / -q.z - 1.25 / away)) / t) * H + 8}px) translateX(-50%)`;
    });
    space.ship(renderer); picture(scenes.fly, dt, { iris: 0.0026, focus: 400, most: 0.95, glare: 11, turn: space.turn, cabin: 8 });
  }
  sound.hear({ wind: 0, thrust: run && !space.watch ? fly.thrust ?? 0 : 0, ship: !space.heavy && !ending && !space.watch, idle: engines });
}

/** Without a light meter, in a headset: from what the Doppler shift ahead must do. */
let ev = 1;
function expose(key, D, dt) { const dark = game.dark * game.dip; ev += (key * Math.max(D, 0.3) ** -1.7 - ev) * (1 - Math.exp(-dt * 2.5)); rel.uExposure.value = ev * dark * dark; headset.around = (game.mode === 'fly' && !space.fallen.me ? [0.50, 0.44, 0.40] : [1, 0.97, 0.93]).map((v) => v * dark); }
function picture(scene, dt, { iris, focus, most, glare = 3, turn = null, cabin = 0 }) {
  const dark = game.dark * game.dip;
  Object.assign(lens, { iris, focus, most, glare, fade: dark * dark * (3 - 2 * dark) });
  camera.updateMatrixWorld();
  lens.render(scene, camera, dt, { turn, cabin });
}

/** How far one sees to each side, in rad. */
const sides = () => (headset.session ? 1 : Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect));
const _star = [new Vector3(), new Vector3()];
/** Where to go next: a ring around it, or an arrow at the edge. `q`: seen from the camera. */
function mark(q, ring, id = 'mark') {
  const el = $(id);
  if (!q || game.dark < 0.9 || game.options) { el.hidden = true; return; }
  const t = Math.tan((camera.fov * Math.PI) / 360), x = q.x / -q.z / (t * camera.aspect), y = q.y / -q.z / t, inside = q.z < 0 && Math.max(Math.abs(x), Math.abs(y)) < 0.94;
  el.hidden = inside && !ring;
  el.classList.toggle('on', inside); el.classList.toggle('off', !inside);
  if (inside) el.style.transform = `translate(${(0.5 + 0.5 * x) * W}px, ${(0.5 - 0.5 * y) * H}px)`;
  else {
    const a = Math.atan2(-q.y, q.x), s = Math.min(W, H) * 0.36;
    el.style.transform = `translate(${W / 2 + s * Math.cos(a)}px, ${H / 2 + s * Math.sin(a)}px) rotate(${a}rad)`;
  }
}

/** What the instruments show. */
function state() {
  const plus = set.sign === '+', { zero } = game;
  const at = rel.uHead.value, { ladder: s, rockets: r } = town;
  const bell = game.mode === 'bell' && !(game.step < 2 && game.step !== null) /* it gives the answer away */ && { bell: true, c: game.c, b: walk.beta.x, x: at.x - BELL.x, ct: game.c * (town.time - r.at), see, away: Math.hypot(at.z - BELL.z, at.y - BELL.y), loose: r.loose, mine: game.frame > 0 };
  const lab = game.mode === 'lab' && { lab: true, c: game.c, b: walk.beta.x, x: at.x - LAB.x, late: town.time - town.train.at, see, away: Math.hypot(at.z - LAB.z, at.y - LAB.y - 1.5), show: game.show, ticks: town.train.ticks };
  const guide = { cone: game.cone, hyper: game.hyper };
  if (onGround()) return { lit: game.lit, chart: lab && { ...lab, ...guide } || bell && { ...bell, ...guide } || game.mode === 'barn' && { ...guide, c: game.c, b: walk.beta.x, x: at.x - BARN.x, late: town.time - s.at, fits: s.now.fits && !game.level?.steps[game.step]?.ask /* as above */, lad: s.now, see, away: Math.hypot(at.z - BARN.z, at.y - BARN.y - 1.2) }, kind: 'walk', plus, c: game.c, gamma: walk.gamma, alpha: 1, psi: 1, own: today(), far: today() + ahead() };
  const h = space.here(), p = space.probe, k = p.scale;
  return {
    inside: space.inside, drag: h.drag, beside: space.near < 10 && !space.dark && `${h.main.name.replace(/^the b/, 'B').replace(/^the /, 'The ')}, ${kg(h.main.M)}`, lit: game.lit, kind: 'fly', plus, c: game.c, ...(space.inside ? { gamma: 1, psi: 1 } : { gamma: h.g, psi: h.psi }), alpha: Math.max(h.alpha, 1e-3), own: space.own - zero.own, far: space.lab - zero.far,
    fall: space.fall, eye: !!space.watch, gone: space.fallen.me, race: !space.lost && p.seen && { mine: p.mine * k, tau: p.seen.tau * k, full: Math.max(6, p.mine) * k },
  };
}
/** On a phone: how large the panels may be, so that all of them find room above the words and the thumbs. */
const narrow = matchMedia('(max-width: 720px), (max-height: 480px)');
function fit() {
  const box = $('panels'), all = narrow.matches ? [...box.children].filter((e) => e.offsetHeight && getComputedStyle(e).position === 'relative') : []; if (!all.length) return;
  let low = innerHeight - (touch && !(document.body.classList.contains('asks') && innerHeight > 480 && innerHeight < 721) ? 168 : 0); if (!touch && $('watch').offsetHeight && !all.includes($('watch'))) low = Math.min(low, $('watch').getBoundingClientRect().top); if (!$('launch').hidden && innerHeight > 480) low = Math.min(low, $('launch').getBoundingClientRect().top);
  const said = $('say').getBoundingClientRect(); if ($('say').classList.contains('up') && said.left < box.getBoundingClientRect().left + 232) low = Math.min(low, said.top);
  const was = +(box.style.getPropertyValue('--fit') || 1), room = low - 10 - box.getBoundingClientRect().top; let [pad, tall] = [(all.length - 1) * 10, 0];
  for (const e of all) { const h = e.firstElementChild.getBoundingClientRect().height; tall += h; pad += e.offsetHeight - h; }
  const k = Math.max(0.42, Math.min(1, ((room - pad) / tall) * was)); if (Math.abs(k - was) > 0.01) box.style.setProperty('--fit', k.toFixed(3));
}
{ const eye = new ResizeObserver(fit); for (const e of [$('say'), ...$('panels').children]) eye.observe(e); narrow.addEventListener('change', () => { $('panels').style.removeProperty('--fit'); fit(); }); }
/** Twenty times a second is enough for reading. */
function read() {
  const s = input.active ? state() : null; caps(hands());
  const on = { chart: !!s?.chart, race: !!s?.race, fall: !!s?.fall, metric: !!s && set.mesh && !game.level?.steps[game.step]?.alone, watch: !!s && set.watch };
  for (const k in on) { if ($(k).hidden === on[k]) $(k).hidden = !on[k]; if (on[k]) panels[k].draw(s); }
  if (s) { const t = `${innerWidth < 440 ? 'c=' : 'c = '}${speed(game.c)}`, el = $('count').firstElementChild; if (el.textContent !== t) el.textContent = t; }
  if (game.mode === 'fly') [...ways.children].forEach((b, i) => { b.classList.toggle('here', space.near < 10 && i === space.order[0]); b.classList.toggle('goal', i === fly.course); });
  $('learn').hidden = !(on.chart && game.step === null); $('read').hidden = !!game.lit || !!space.watch;
  if (on.watch) $('sync').disabled = !still();
  if (s) describe(s, on);
}
game.state = state; game.metric = metric;

const [_v, _d, _h, UP, _q, _e, _view] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(0, 1, 0), new Quaternion(), new Quaternion(), new Vector4()], gaze = new Vector2();

/* ---------- two sticks on glass ---------- */
function thumbs() {
  hold();
  const on = touch && input.active && !game.options && !headset.session && !(diagram() && game.frame < 2);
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
  $('keys').textContent = touch ? 'The left stick moves you, the right one looks around.' : 'W A S D and the mouse, or the arrow keys. Shift to run. Esc for options and home.';
  const bar = (x) => { $('bar').firstElementChild.style.transform = `scaleX(${x})`; $('load').ariaValueNow = Math.round(100 * x); }, vr = headset.supported();
  await town.load(bar);
  resize(true);
  town.prepare(renderer, touch);
  scenes.walk.add(rig);
  await firstPicture(game, scenes.walk).catch(() => {});
  $('load').hidden = true; $('start').hidden = false; bar(0);
  title(); if (lost?.twice) $('error').textContent = 'The browser ran out of memory. Close other tabs and apps, and try again.'; if (kiosk) clean(); else if (lost?.place) { const p = lost.place, go = () => back(p); if (p.mode === 'fly' || LEVELS[p.level]?.sky) cut(upward(go)); else go(); }
  if (!kiosk && !lost?.place && /[?&]chapter=\d\b/.test(location.search)) { const n = +/chapter=(\d)/.exec(location.search)[1]; show('open', true); if (LEVELS[n]?.sky) cut(chapter(n, () => enter(n))); else enter(n); for (const t of ['pointerup', 'keydown']) addEventListener(t, () => sound.start(), { once: true }); } // a link from a teacher
  game.loop = steady(frame, (e) => { renderer.setRenderTarget(null); turning = null; const text = `Something went wrong there: ${e?.message ?? e}`.slice(0, 180); title(); if (headset.session) { goWalk(); say(text, { hold: 15000 }); } else $('error').textContent = text; game.dark = 1; }, () => broken('Something went wrong. Reload the page to continue.'));
  renderer.setAnimationLoop(game.loop);
  // One can walk now. The sky, and all programs that are not needed yet, are made ready behind the title.
  const worn = await vr; $('o-vr').hidden = !worn;
  const [later] = await Promise.all([everything(game, scenes, worn, bar), document.fonts?.ready, ...['Inter', 'IBM Plex Mono'].map((f) => document.fonts?.load(`16px '${f}'`, '⁵').catch(() => {}))]);
  if (!phone.draws(renderer, space.map)) space.quick = false;
  if (worn) $('vr').hidden = $('o-enter').hidden = false; fly.dawn(renderer, worn);
  if (direct && !ride.soon && !ride.on && !turning && game.mode === 'title') { ride.first = scene(direct[1] ?? 'town'); ride.soon = !worn || phone.HANDHELD; } // with a headset it waits until one is in there; phones with Android also say that they can do that
  $('load').hidden = true; game.ready = true;
  keepGame(); later?.();
}
/* ---------- a phone in the hand ---------- */
let asides = -Infinity;
phone.still(); phone.fingers(); phone.insets((px) => { input.inset = px; });
phone.awake(() => !headset.session && (ride.on || !!kiosk || (touch && input.active && performance.now() - touched < 240000)));
const inside = phone.HANDHELD && phone.backs((left) => { const now = performance.now(); if (game.options) openOptions(false); else if (ride.on || !left || now - asides < 4000) goHome(); else { asides = now; chip('Go back once more for the home screen', 4000); } }); // a thumb at the edge of the screen may do it by accident
const lost = phone.survive($('gl'), () => (kiosk ? null : game.mode === 'title' ? (!game.ready && !game.failed && turning && lost?.place) || null /* still on the way there */ : ride.on ? { ride: ride.n } : { mode: game.mode, level: game.level && LEVELS.indexOf(game.level), step: game.step, s: game.s, at: space.order[0], open: set.open, vr: !!headset.session }),
  () => { $('error').textContent = 'The graphics stopped working. Reload the page to continue.'; document.body.classList.add('title'); });
/** Back to where one was when the graphics were lost. */
function back({ mode, level, step, s, at, open, ride: n, vr }) {
  if (vr) setTimeout(() => { if (input.active) openOptions(true); }, 900); // there one finds the way back into VR
  if (n !== undefined) { while (n && !RIDE[n].place) n--; ride.first = n; ride.soon = true; return; } // the ride goes on with the scene it was in
  if (open) show('open', true);
  if (level !== null) { enter(level); if (step) tour(Math.min(step, game.level.steps.length - 1)); else if (step === null) explore(true); } else if (mode === 'walk') goWalk(); else if (mode === 'fly') goFly(at, s); else return;
  if (step === null) tune(s, true);
}
load().catch((e) => { game.failed = true; if (ride.on) title(); turning = null; $('load').hidden = true; $('error').textContent = `It did not load: ${e.message}`; console.error(e); });
