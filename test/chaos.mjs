// Presses everything in odd orders, the same way for the same seed. Runs in the page; page.mjs starts it.
// Returns what it did last and what is wrong then, or null.
export function chaos({ seed, steps, vr }) {
  let n = seed; const rnd = () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = (l) => l[Math.floor(rnd() * l.length)], $ = (id) => document.getElementById(id), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const frames = async (k) => { const to = game.frames + k; let n = game.frames, at = performance.now(); while (game.frames < to) { if (n !== game.frames) { n = game.frames; at = performance.now(); } else if (performance.now() - at > 60000) throw new Error('no more pictures'); await wait(8); } };
  const key = (code, type = 'keydown') => { const on = document.activeElement ?? document.body; on.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true })); };
  const HOLD = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'Space', 'KeyC', 'KeyQ', 'KeyE', 'ShiftLeft', 'BracketLeft', 'BracketRight'], PRESS = ['KeyM', 'KeyV', 'KeyF', 'KeyT', 'KeyR', 'KeyL', 'KeyK', 'KeyU', 'Slash', 'Enter', 'Enter', 'KeyN', 'KeyB', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'KeyO', 'Escape', 'KeyH', 'Backspace'];
  const seen = (e) => e.checkVisibility({ visibilityProperty: true }) && !e.disabled && !e.closest('[inert]');
  const act = {
    press() { const k = pick(PRESS); key(k); key(k, 'keyup'); return k; },
    async hold() { const k = pick(HOLD); key(k); await frames(1 + Math.floor(rnd() * 25)); key(k, 'keyup'); return k; },
    click() { const l = [...document.querySelectorAll('button, #options input[type=checkbox]')].filter((b) => seen(b) && !['o-full', 't-full', 'o-clear', 'vr', 'o-vr', 'o-kiosk', 'o-tour'].includes(b.id)), b = pick(l); b?.click(); return b && (b.id || b.textContent); },
    light() { const i = document.querySelector('#light input'); i.value = rnd() * i.max; i.dispatchEvent(new Event('input', { bubbles: true })); return i.value; },
    jump() { // to an orb, or into the thing one is beside
      if (game.mode === 'walk') { const o = game.town.orbs.find((q) => q.left); if (o) { game.walk.x.x = o.x.x; game.walk.x.z = o.x.z; } return 'an orb'; }
      if (game.mode === 'fly' && !game.space.lost) { const o = rnd() < 0.5 && game.space.orbs()[0], b = game.space.bodies[0].x; game.space.x = o ? [...o.x] : b.map((v, i) => v + (game.space.x[i] - v) * 0.3); return o ? 'an orb' : 'closer'; }
    },
    go() { const [name, f] = pick([['town', () => game.goWalk()], ['barn', () => game.goBarn()], ['rockets', () => game.goBell()], ['space', () => { game.level = null; game.goFly(Math.floor(rnd() * 5)); }], ['chapter', () => game.enter(Math.floor(rnd() * game.levels.length))], ['ride', () => { game.level = null; game.ride.begin(); }], ['ride on', () => game.ride.on && game.ride.to(Math.floor(rnd() * 10))], ['home', () => game.home()]]); game.cut(f); return name; },
    open() { game.set('open', rnd() < 0.8); },
    size() { dispatchEvent(new Event('resize')); dispatchEvent(new Event('blur')); },
    async wait() { const k = Math.floor(rnd() * 60); await frames(k); return k; },
    ...(vr && {
      click() { const l = game.headset.menu.visible ? game.headset.rows().flatMap((r) => r.buttons ?? []).filter((b) => b.run && !b.off && !/Leave VR|Kiosk|each visitor|reset everything/.test(b.label)) : []; const b = pick(l); b?.run(); return b?.label; },
      async button() { const s = pick(['left', 'right']), c = device.controllers[s], b = pick(s === 'left' ? ['x-button', 'y-button', 'trigger', 'squeeze', 'thumbstick'] : ['a-button', 'b-button', 'trigger', 'squeeze', 'thumbstick']); c.updateButtonValue(b, 1); await frames(1 + Math.floor(rnd() * 8)); c.updateButtonValue(b, 0); return `${s} ${b}`; },
      async stick() { const s = pick(['left', 'right']), c = device.controllers[s]; c.updateAxes('thumbstick', rnd() * 2 - 1, rnd() * 2 - 1); await frames(8); c.updateAxes('thumbstick', 0, 0); return s; },
      hands() { const m = pick(['hand', 'controller']); device.primaryInputMode = m; return m; },
      raise() { const { head } = game.headset, up = rnd() < 0.5; for (const [k, s] of [['left', -1], ['right', 1]]) device.controllers[k].position.set(head.x + 0.14 * s, head.y - (up ? 0.12 : 0.45), head.z - 0.36); return up; },
      async off() { device.updateVisibilityState('hidden'); await wait(200); device.updateVisibilityState('visible'); },
      async leave() { if (game.renderer.xr.isPresenting) { await game.headset.session.end(); await frames(2); } else { game.cut(() => game.home()); } },
    }),
  };
  const turning = () => game.dark < 0.9, good = (v) => [v].flat(3).every((x) => Number.isFinite(x));
  /** What must always be so. */
  const wrong = () => {
    const { space: s, walk: w } = game, on = !!game.headset.session;
    if (!good([game.c, game.aim, game.s, ...w.x.toArray(), ...w.beta.toArray(), w.gamma, w.yaw, game.town.time])) return 'a number on the ground is none';
    if (s.turn && !good([s.x, s.u, s.turn.toArray(), s.own])) return 'a number in space is none';
    if (!(game.c > 0) || w.gamma < 0.999999) return `light at ${game.c}, γ ${w.gamma}`;
    if (!on && (game.mode === 'title') !== document.body.classList.contains('title')) return 'the title does not match the place';
    if (!game.lesson && game.ride.on !== document.body.classList.contains('ride')) return 'the ride does not match';
    if (on || turning()) return null;
    const way = game.options ? (seen($('o-keep')) ? 'o-keep' : 'close') : game.mode === 'title' ? 'walk' : game.mode === 'end' && !game.ride.on ? 'e-home' : game.mode === 'end' || document.body.classList.contains('bare') /* U hides it all; Esc still opens the options */ ? null : 't-options';
    if (way && !seen($(way))) { let e = $(way); while (e && e.checkVisibility({ visibilityProperty: true }) === false && e.parentElement && !e.parentElement.checkVisibility({ visibilityProperty: true })) e = e.parentElement; return `no way on: ${way} in ${game.mode}${game.options ? ' with options' : ''}, because of ${e.id || e.tagName}, hidden ${e.hidden}, body ${document.body.className}, options ${$('options').className}, ${innerWidth} × ${innerHeight}`; }
    if (game.ride.on && game.lesson) return 'the tutorial on the ride';
    return null;
  };
  return (async () => {
    const did = [], kinds = Object.keys(act), tell = (why) => ({ seed, step: did.length, why, mode: game.mode, did: did.slice(-14) });
    window.addEventListener('error', (e) => did.push(`ERROR ${e.message}`));
    try {
      for (let i = 0; i < steps; i++) {
        const k = pick(kinds); did.push(k); const what = await act[k](); if (what !== undefined) did[did.length - 1] += ` ${what}`;
        await frames(1 + Math.floor(rnd() * 6)); const why = wrong(); if (why) return tell(why);
      }
      // And from wherever that was, there is a way home.
      if (game.headset.session) { await game.headset.session.end(); await frames(3); }
      for (let i = 0; i < 400 && turning(); i++) await frames(1);
      if (seen($('o-keep'))) $('o-keep').click(); if (game.options) $('close').click(); await frames(2);
      if (game.mode !== 'title') { if (game.ride.on) game.ride.quit = true; else if (game.mode === 'end') $('e-home').click(); else $('t-home').click(); }
      const late = performance.now() + 60000; while (game.mode !== 'title' || turning()) { if (performance.now() > late) return tell(`not home: ${game.mode}, ${game.dark}`); await frames(1); }
      return wrong() && tell(wrong());
    } catch (e) { return tell(e.stack); }
  })();
}
