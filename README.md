# Under the *c*

**▶ Play: https://lawrenceleejr.github.io/UnderTheC/**

A first-person game in the browser in which every orb you pick up makes light slower. It runs on a
computer, on a phone and in a Meta Quest. Walk through special relativity, fly through general
relativity, and end as a black hole: at 150 lb, you are the last thing whose gravity matters.
Nine levels lead through it, from Einstein's train to black holes, and orbs open them.

After [A Slower Speed of Light](https://gamelab.mit.edu/games/a-slower-speed-of-light/) by the MIT Game Lab.

## Controls

| | Computer | Phone | Quest | Gamepad |
|---|---|---|---|---|
| Move | W A S D | left stick | left stick | left stick |
| Look, steer | mouse | right stick | head; right stick turns | right stick |
| Run, boost | Shift | left stick to its edge | left trigger | press left stick |
| Change the speed of light | scroll, or [ and ] | slider | right grip and stick | cross left, right |
| Fly to a thing (space) | 1 to 5, or N | its name | press left stick | Back |
| Home | H, or the house | house | press right stick | |
| Whose frame (levels) | 1, 2, 3, or N | its name | press left stick | Back |
| Launch a clock (space) | click or L | clock button | right trigger | A |
| Watch and ruler | T | watch | left wrist | cross up |
| Synchronize clocks (at rest) | R | button on the watch | Y | cross down |
| Mesh and metric | M | net | A | Y |
| Seen, or measured by rulers (on the ground) | V | eye | B | X |
| Engines on, off (space) | F | rocket | X | B |
| Up, down, roll (space) | Space, C, Q, E | | left grip: down; right grip and stick: roll | triggers, bumpers |
| Stay when asked to go on | K | button | Y | B |
| Full screen | G | in the options | | |
| Options, and the mouse back | Esc (or O) | sliders | | Start |

**Orbs unlock the slider of light.** Each orb takes it to its new end; anything before that is yours to
choose at any time. The town lies in open country, 100 m and more to walk each way. In space five things
stand in one sky, from Saturn to a bowling ball, and the engines fly you to each. What you unlock in space
stays until the end of the game.

**Levels.** The house takes you home, where you choose: walk or fly freely, or play the levels. They open one after
the other, and each one also needs light slow enough, by orbs you have found while walking or flying. Levels done and
orbs found are kept in your browser. *All levels, all of light* in the options opens everything at once.

| | Level | Orbs | What it is about |
|---|---|---|---|
| | Reading a diagram | | axes, standing still, moving, light and its cone |
| 1 | Einstein's train | 4 | lightning at both ends, and what "at the same time" means |
| 2 | Length contraction | 7 | the train against the platform, and the platform against the train |
| 3 | Time dilation | 10 | two clocks made of light |
| 4 | The ladder and the barn | 14 | 14 m of ladder in 12 m of barn: broken doors, a paradox, and its end |
| 5 | The Doppler shift | 17 | a yellow lamp that comes and goes |
| 6 | Rockets | 20 | two rockets and a thread, after J. S. Bell, Dewan and Beran |
| 7 | Curved spacetime | 4 in space | the net, a falling clock, and the metric |
| 8 | Lensing | 7 in space | Saturn's rings from behind, and rings of stars |
| 9 | Black holes | 9 in space | the Moon falls in |

Every level ends with the slider and all frames in your hands. A ? on the diagram and on the metric tells how to read them.

H hides everything but the picture. The signs of the metric are (+ − − −); (− + + +) is in the options.

## What is right

- **Places.** Every vertex is put where its light seems to come from: the Lorentz transform of the event at
  which that light set out. Contraction, aberration and the bending of straight lines all follow from it.
- **Colours** are spectra from infrared to ultraviolet, shifted by the Doppler factor, with D³ in brightness.
- **Effort is momentum.** Your legs and engines change γv, so you never reach c.
- **Clocks.** Your watch tells the real time. The town's clocks agree with it until you run; then they get
  ahead by γ − 1 seconds in each of yours. You see the far ones late.
- **Doors and ladder.** The ladder's γv is 10 m/s, whatever light does. Each point of a door is drawn at its own
  moment, and its tip stays just slower than light. You hear a slam when you see it. What rulers find has no Doppler
  shift: things keep their own colours.
- **Gravity.** Each pixel is a ray traced through the metric around bodies of their real mass and size, down
  to a bowling ball and you. What is more compact than 8/9 of its Schwarzschild radius falls in.
- **The launched clock** falls along a geodesic by its own time, and you see it as late as its light is. That
  is why your time at the end includes the way back of the light.

## What is left out

- The curvature that the town's own gravity would have if light were that slow.
- With two bodies at once the metric is right to first post-Newtonian order only. For one body it is Schwarzschild's.
- Your own field is that of a ball of water, and it does not move you.
- Space is a map: only GM/Rc² matters to the metric, so everything is magnified to one size and put side by
  side. The distances between things are not real, and each pulls you only when you are near it. The three
  furthest bend light to first order.
- The launched clock and the orbs are drawn much larger than they could be. In space, time is sped up.
- The infrared and ultraviolet colours of things are guesses.

The picture is as fine as your screen allows, and gets coarser only below 24 frames a second. A headset keeps its
own rate.

## Working on it

```sh
npm ci
npm run dev        # http://localhost:5173
npm test           # the physics against textbook results
npm run build      # bakes the light of the town once (minutes), then builds dist/
npm run icons      # traces the icon: a galaxy behind a black hole (needs ImageMagick)
npm run test:page  # plays the built game in a browser
```

Every push to `main` is tested, built and put on GitHub Pages. WebXR needs HTTPS, so for a headset use the
live link.

| File | What is in it |
|---|---|
| `src/relativity.js`, `src/probe.js` | the physics, free of three.js |
| `src/spectrum.js` | spectra and the Doppler shift of colours |
| `src/piazza.js`, `src/glsl.js` | the town and its relativistic shaders |
| `src/space.js` | the ray tracer for curved spacetime |
| `src/lens.js` | the camera: exposure, focus, motion blur, flares, film |
| `src/walk.js`, `src/fly.js`, `src/input.js`, `src/xr.js` | feet, ship, hands, headset |
| `src/levels.js` | the levels: their words, their order, what is kept |
| `src/lab.js`, `src/train.js`; `src/barn.js`, `src/ladder.js`; `src/bell.js`, `src/rockets.js` | what they are played with |
| `src/hud.js`, `src/notes.js` | what one reads |
| `src/main.js` | the game |

## Credits

Made by [Lawrence Lee](https://cern.ch/larry) (UTK), with [Claude](https://claude.com/claude-code). Earth, Moon and star maps: NASA. Rendering: [three.js](https://threejs.org). Type: Inter and IBM Plex Mono.

The NSF logo (`public/logos/nsf.png`) is the official file from [nsf.gov](https://www.nsf.gov/policies/brand), only made
smaller. It must not be altered, and is there only to acknowledge NSF's support.
