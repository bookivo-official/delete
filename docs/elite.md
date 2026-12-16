# Velocity X • Elite grid

Circuit starts with ten rivals by default. The first four have fully upgraded cars, gold radar markers and Elite labels on the results screen. They react faster, plan their entry into turns and deploy nitro earlier. They use the same physics and six upgrade categories as the player. No position-based speed bonus is applied. Same-class races may repeat a model when a class has a small roster. Smaller grids use up to four Elite drivers.

## Driving test

The test driver used full throttle, steering feedback and two seconds of nitro input every eleven seconds. Each test ran two laps at 120 simulation steps per second. These are simulated finishing positions, not predictions for a human driver.

| Normal difficulty | Stock Solstice SV | Fully upgraded Solstice SV |
|---|---:|---:|
| Midnight Neon City | 5 | 5 |
| Desert Canyon | 5 | 3 |
| Alpine Highway | 5 | 1 |
| Vice Coast City | 5 | 3 |
| Midnight Industrial | 1 | 1 |
| Formula International | 5 | 3 |
| Himalayan Expedition | 4 | 1 |

Run `node qa/elite.mjs` and `UP=1 node qa/elite.mjs` for all 56 runs across four difficulty settings. Each output line gives difficulty index, track index, finishing position and the ten opponents' progress percentages. The suite also checks the 26 player choices in mixed and class-restricted grids, all ten grid sizes and the solo modes. The previous 63-race regression suite passed with `npm test`.

## Visual changes

The first eleven Blender bodies (Vortex S1 through Argent BC) have sculpted seats, belts, steering and mirror hardware behind tinted glass. Medium graphics and above show these interiors on the player car. Rival glass stays opaque to save rendering work. The studio supports closer zoom and supersampling. Compatible materials use distance-filtered carbon weave and darker titanium wheels. The games cited as visual references contributed no assets. These are original browser models with simplified cabins and reflections.

The Blender asset audit passed for all 26 bodies. The updated eleven range from 18,008 to 26,918 triangles before wheels. The [editable archive](Velocity-X-Blender.zip) contains 14 car files and four wheel files. The [garage view](../screenshots/elite/8front.jpg) uses the game renderer with a fixed inspection camera. Compare the [previous version](../screenshots/finish/8front.jpg).

The [Circuit capture](../screenshots/elite/grid.jpg) uses Chromium with software WebGL and a controlled simulation clock. The test detected 11 Blender bodies, 44 wheel assemblies and four gold radar markers. No hardware frame rate or mobile performance claim is inferred from the capture.
