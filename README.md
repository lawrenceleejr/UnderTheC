# Under the *c*

**▶ Play: https://lawrenceleejr.github.io/UnderTheC/**

A first-person game in the browser in which every orb you pick up makes light slower. It runs on a
computer, on a phone and in a Meta Quest. Walk through special relativity, fly through general
relativity, and end as a black hole: at 150 lb, you are the last thing whose gravity matters.
Or stand by the barn and see a ladder of 14 m fit into 12, or find out what becomes of Bell's thread.

After [A Slower Speed of Light](https://gamelab.mit.edu/games/a-slower-speed-of-light/) by the MIT Game Lab.

## Controls

| | Computer | Phone | Quest | Gamepad |
|---|---|---|---|---|
| Move | W A S D | left stick | left stick | left stick |
| Look, steer | mouse | right stick | head; right stick turns | right stick |
| Run, boost | Shift | left stick to its edge | left trigger | press left stick |
| Change the speed of light | wheel, or [ and ] | slider | right grip and stick | cross left, right |
| Fly to a thing (space) | 1 to 5, or N | its name | press left stick | Back |
| Whose frame (barn, Bell) | 1, 2, 3, or N | its name | press left stick | Back |
| Launch a clock (space) | click or L | clock button | right trigger | A |
| Watch and ruler | T | watch | left wrist | cross up |
| Synchronize clocks (at rest) | R | button on the watch | Y | cross down |
| Mesh and metric | M | net | A | Y |
| Seen, or measured by rulers (town, barn, Bell) | V | eye | B | X |
| Engines on, off (space) | F | rocket | X | B |
| Up, down, roll (space) | Space, C, Q, E | | left grip: down; right grip and stick: roll | triggers, bumpers |
| Stay when asked to go on | K | button | Y | B |
| Options | O or Esc | sliders | | Start |

**Orbs unlock the slider of light.** Leave it at its end and light slows down with each orb; pull it back
and it stays there. The town lies in open country, 100 m and more to walk each way. In space five things
stand in one sky, from Saturn to a bowling ball, and the engines fly you to each. What you unlock in space
stays until the end of the game.

**The barn and the ladder.** The ladder runs through the barn again and again; the only control is the speed of
light. From 14 m/s down it is short enough for both doors to slam with it inside. A slam is a single
event: the doors are shut for one instant and spring open again. In the barn's frame
they slam at once, in the ladder's one after the other, and on your own feet it depends on how you walk. The
diagram has space across and time upwards in the frame you are in; the white line is now. This mode begins
with what rulers find, V shows what light brings.

**Bell's thread.** Two ships at rest, a thread stretched between them; on one signal both start and speed up
alike. Does the thread break? The question is from J. S. Bell's *How to teach special relativity* (after Dewan
and Beran), and the game walks you through the answer, on the ground and aboard the rear ship. Then the slider
and the frames are yours. The ships feel 1 m/s², and the thread tears when it is stretched to 1.4 times its length.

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
| `src/hud.js`, `src/notes.js` | what one reads |
| `src/main.js` | the game |

## Credits

Made by [Lawrence Lee](https://cern.ch/larry) (UTK), with [Claude](https://claude.com/claude-code). Earth, Moon and star maps: NASA. Rendering: [three.js](https://threejs.org). Type: Inter and IBM Plex Mono.

The NSF logo (`public/logos/nsf.png`) is the official file from [nsf.gov](https://www.nsf.gov/policies/brand), only made
smaller. It must not be altered, and is there only to acknowledge NSF's support.
