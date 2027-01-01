# Under the *c*

**▶ Play: https://lawrenceleejr.github.io/UnderTheC/**

A first-person game in the browser in which every orb you pick up makes light slower. It runs on a
computer, on a phone and in a Meta Quest. Walk through special relativity, fly through general
relativity, and keep going until your own 150 lb collapse into a black hole.
Nine chapters go from Einstein's train to black holes. Orbs unlock them.

After [A Slower Speed of Light](https://gamelab.mit.edu/games/a-slower-speed-of-light/) by the MIT Game Lab.

## Controls

The first time you play, a short tutorial shows how to look and move. Later controls are explained when an orb makes them useful, and the button it is about lights up. The *Tutorial* button in the options goes through all controls once you have done the short one.

| | Computer | Phone | Quest | Gamepad |
|---|---|---|---|---|
| Move | W A S D | left stick | left stick | left stick |
| Look, steer | mouse | right stick | head; right stick left, right turns | right stick |
| Run, boost | Shift | left stick to its edge | hold A | press left stick |
| Change the speed of light | scroll, or [ and ] | slider | right trigger: slower; left trigger: faster | cross left, right |
| Fly to a thing (space) | 1 to 5, or N | its name | menu | Back |
| Home | H, or the house | house | menu: Y | |
| Frame (chapters) | 1, 2, 3, or N | its name | menu | Back |
| Launch a clock (space) | click or L | clock button | right grip | A |
| Watch and ruler | T | watch | raise your right hand to your face; dashboard of the ship | cross up |
| Synchronize clocks (at rest) | R | button on the watch | menu: Y | cross down |
| Mesh and metric | M | net | B | Y |
| Light travel time, or what rulers measure (on the ground) | V | eye | X | X |
| Engines on, off (space) | F | rocket | menu: Y | B |
| Up, down, roll (space) | Space, C, Q, E | | steer | triggers, bumpers |
| Stay when asked to go on | K; 1 or 2 answers a question | button | button | B |
| One step back (chapters) | B | arrow | | |
| Full screen | G | in the options | | |
| Clear view | U | | press left stick | |
| Options, and the mouse back | Esc (or O) | sliders | menu | Start |

Each orb extends the light slider and moves it to the new slowest speed. You can go back to a faster speed at any time. The town lies in open country, 100 m and more to walk each way. In space five things
stand in one sky, from Saturn to a bowling ball, and the engines fly you to each. What you unlock in space
stays until the end of the game.

From the home screen you can walk or fly freely, or play the chapters. They unlock in order, and each one needs a number
of orbs found while walking or flying. Your progress is saved in the browser, and *Reset game* in the options clears it. *All chapters, all of light* in the options
unlocks everything.

| | Chapter | Orbs | Topic |
|---|---|---|---|
| | Reading a diagram | | axes, standing still, moving, light and its cone |
| 1 | Einstein's train | 4 | lightning at both ends, and what "at the same time" means |
| 2 | Length contraction | 7 | the train against the platform, and the platform against the train |
| 3 | Time dilation | 10 | two clocks made of light |
| 4 | The ladder and the barn | 14 | a 14 m ladder in a 12 m barn |
| 5 | The Doppler shift | 17 | a yellow lamp passing by |
| 6 | Rockets | 20 | two rockets and a thread, after J. S. Bell, Dewan and Beran |
| 7 | Curved spacetime | 4 in space | Einstein's equation, the mesh, a falling clock and the metric |
| 8 | Lensing | 7 in space | Saturn's rings from behind, rings of stars, and how to find dark matter |
| 9 | Black holes | 9 in space | the Moon falls in |

Most chapters ask what you expect, let you try it with the slider or a clock, and then explain the result. Each one begins with a question about the chapter before it.
After each chapter you can keep playing with the slider and the frames. The ? on the diagram and on the metric explains how to read them.

U hides everything but the picture. The signs of the metric are (+ − − −); (− + + +) is in the options.

## What is in space

| | Mass | Radius | One turn |
|---|---|---|---|
| Saturn | 5.68·10²⁶ kg | 58 232 km | 10.7 h |
| The Earth | 5.97·10²⁴ kg | 6371 km | 23.9 h |
| The Moon | 7.34·10²² kg | 1737 km | 27.3 days |
| Bennu | 7.33·10¹⁰ kg | 245 m | 4.3 h, backward |
| You | 68 kg | 25 cm, as a ball of water | |
| The bowling ball | 7.3 kg | 10.9 cm | |

Whatever spins drags space around with it, and the metric shows this as numbers beside the diagonal. The effect is largest at Bennu when light is slow.

## Accuracy

- On the ground, every vertex is drawn where its light comes from, using the Lorentz transform of the event where that light was emitted.
- Colors are spectra from infrared to ultraviolet. The Doppler factor shifts them, and the intensity at each frequency scales as D³, so the total scales as D⁴. Sunlight is shifted on its way to anything that moves, such as the train or a planet that spins, and again on its way to you.
- Your legs and engines change γv, so you never reach c.
- Your watch shows the real time. The town's clocks run ahead of it by γ − 1 seconds per second while you move.
- In space, each pixel is a ray traced through the metric around bodies with their real masses and sizes. Nothing at rest can be smaller than 9/8 of its Schwarzschild radius. Whatever gets that compact collapses.
- A launched clock follows a geodesic, and you see it with the delay of its light. Its color is exact, but its lamp turns itself up as it flees. Without that it would look black when light is slow, because its light would reach you as infrared.
- Inside a black hole the fall is shown in ever slower motion, so it never ends. Your clock shows the true time. By the clocks of the flat lab frame it takes forever to reach the edge. The metric shown in there is that of someone in free fall (Gullstrand and Painlevé), because the one from outside stops at the edge.
- Seen from outside, your ship is stretched far more than it should be. Loose dust would only become about twice as long before the edge, and its light would soon be too faint to see. The paths of the light are exact.

Approximations:

- The curvature from the town's own gravity is ignored.
- One body has the exact Schwarzschild metric. The size of a shadow is right to 0.6%. Two bodies together are correct to first post-Newtonian order. Spin is correct to first order, as in the slow limit of Kerr, and light follows that metric exactly. At the fastest spin here, the edges of the shadow are within 1% of those of Kerr. Bodies are drawn as spheres, though spin would flatten them, and their equators are kept below 3/4 of the speed of light, which matters for Saturn and Bennu just before they collapse.
- The mesh in space shows the curvature of the plane of the equator (Flamm's paraboloid). Distances outward along it are right to 3%. Its circles are drawn narrower than rulers would find them, up to 4 times at the edge of a hole.
- What the shiny parts of a moving thing reflect is drawn as if they stood still.
- Your own mass is a ball of water, and it does not move you.
- Only GM/Rc² matters to the metric, so each body is magnified by its own factor, and they stand side by side. The bowling ball and you are to scale with each other. Each one pulls on you only when you are near it.
- Time in space is sped up, and the clock and orbs are drawn larger than they could be.
- Infrared and ultraviolet colors are guesses.

In a headset, sit down. Hold a controller up to your face to see what each button does. Point with a controller or a hand, and use the trigger or a pinch to press what the laser is on. Y opens the menu. On foot, raise your right hand to your face for the watch, the ruler and the local metric, and your left hand for the speed of light. In the ship they are on the dashboard. The game puts your eyes at standing height, and does so again if you sit down or get up later.

The picture is as fine as your screen allows, and gets coarser only below 24 frames a second. A headset keeps its
own rate, and does not trace what the walls and the dashboard of the ship hide. In space its picture is finest while you
hardly move. The options there show its size, and can keep it fine.

### For an exhibit

Turn on *Kiosk mode* in the options, or add `?kiosk` to the address. Every visitor then starts from the beginning, with the settings you had when you turned it on. On a screen there is a small *Start over* button in the corner (or Backspace), which has to be pressed twice. This loads the page again, unless the network is down, when it starts over in place. A headset starts over by itself when it has been off for more than 2 seconds, and stays in VR without loading the page again. If the headset has left VR in the meantime, *Enter VR* has to be pressed once, as browsers do not let a page do this alone.

For visitors who have never held a controller there is the *Automatic ride*: turn it on in the options, or add `?kiosk=ride` to the address. Press *Enter VR* once. From then on a visitor only puts the headset on. After a moment the ride starts, and short subtitles say what there is to see: the town as light slows down, the Earth, Saturn, a star seen twice around something dark, and the way into a black hole and out of it. At the end light is so slow that the visitor becomes a black hole. It takes about four minutes, turns nobody around, and ignores the controllers. Short credits follow. Whoever presses any button then can go on and play; otherwise the ride starts again. To get to the menu, press Y three times quickly. On a screen it starts when nobody has touched it for a while, and ends when somebody does.

The scenes are in `src/ride.js` and the words in `src/words.json`.

## Working on it

```sh
npm ci
npm run dev        # http://localhost:5173
npm test           # the physics against textbook results
npm run build      # bakes the light of the town once (minutes), then builds dist/
npm run icons      # traces the icon: a galaxy behind a black hole (needs ImageMagick)
npm run test:page  # plays the built game in a browser
node test/clash.mjs  # finds anything on the screen that covers something else, on ten phones, tablets and laptops
node test/clash-vr.mjs  # the same in a headset
```

Every push to `main` is tested, built and put on GitHub Pages. WebXR needs HTTPS, so for a headset use the
live link.

| File | What is in it |
|---|---|
| `src/relativity.js`, `src/probe.js` | the physics, free of three.js |
| `src/spectrum.js` | spectra and the Doppler shift of colors |
| `src/piazza.js`, `src/glsl.js` | the town and its relativistic shaders |
| `src/space.js` | the ray tracer for curved spacetime |
| `src/lens.js` | the camera: exposure, focus, motion blur, flares, film |
| `src/walk.js`, `src/fly.js`, `src/input.js`, `src/xr.js` | feet, ship, hands, headset |
| `src/pod.js`, `src/shuttle.js` | the ship from inside, and as seen from outside |
| `src/sheet.js`, `src/controller.js` | the menu, the buttons and the controllers of a headset |
| `src/pace.js` | how fine the picture can be on this machine |
| `src/levels.js` | the chapters: their words, their order, what is kept |
| `src/trolley.js` | the trolley, built from code |
| `src/lab.js`, `src/train.js`; `src/barn.js`, `src/ladder.js`; `src/bell.js`, `src/rockets.js` | what they are played with |
| `src/hud.js`, `src/notes.js` | what one reads |
| `src/main.js` | the game |

## Credits

The controllers in VR are models of the [WebXR input profiles](https://github.com/immersive-web/webxr-input-profiles) (MIT license, in `public/controllers`).

Made by [Lawrence Lee](https://cern.ch/larry) (Professor of Physics & Astronomy, UTK), with [Claude](https://claude.com/claude-code). Earth, Moon and star maps: NASA. Rendering: [three.js](https://threejs.org). Type: Inter and IBM Plex Mono.

The NSF logo (`public/logos/nsf.png`) is the official file from [nsf.gov](https://www.nsf.gov/policies/brand), only made
smaller. It must not be altered, and is there only to acknowledge NSF's support.
