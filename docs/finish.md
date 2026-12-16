# Velocity X vehicle finish review

The starting build was e49c0ad. The same garage camera was used for both columns below. These are Chromium renders of game geometry at 860 × 476. The production drive uses the normal race camera and HUD.

| Car | Before | After |
|---|---|---|
| Solstice SV | ![Original](../screenshots/finish/before/8front.jpg) | ![New](../screenshots/finish/8front.jpg) |
| Vortex S1 | ![Original](../screenshots/finish/before/0rear.jpg) | ![New](../screenshots/finish/0rear.jpg) |
| Apex RS | ![Original](../screenshots/finish/before/2front.jpg) | ![New](../screenshots/finish/2front.jpg) |
| Ridge 4X | ![Original](../screenshots/finish/before/18front.jpg) | ![New](../screenshots/finish/18front.jpg) |
| Formula | ![Original](../screenshots/finish/before/13front.jpg) | ![New](../screenshots/finish/13front.jpg) |

## What changed

- Rebuilt slots 00 through 10 in Blender. The first review identified hard shoulder transitions and faceted flanks. The new cross sections round the bonnet and doors, add rolled arch flanges and follow the side curvature with seams and intake louvres.
- The second review found a partly hidden lamp on Apex RS and a corner seam on Nemesis Z. I revised their front profiles, added convex side glazing, wipers and window seals, then checked the front views again.
- The third review found very flat lower bumpers. The sports rear ends now have a shaped painted bridge, air exits, a lower rim and reflectors. I also adjusted inner tyre clearance and rear plate placement.
- The full fleet shares the revised lighting and finish system. Gloss paint uses a smoother clearcoat and darker lower panels. Matte paint retains its own finish. The forest texture contributes to the mountain reflection map. Reflections use environment maps, and the windows are still opaque.
- Four detailed wheel sets use forged spokes, machined edges, drilled rotors and fasteners. Red calipers steer without spinning with the wheels. These are for the player at quality 2 and above. Solstice Apex retains its dedicated wheels. Opponents use the base wheels.
- The 15 updated GLBs add 5.87 MB combined before transfer compression. The game loads models on demand. The heaviest rebuilt body has 25,010 triangles. No physics, prices or unlock rules changed. Software-rendered Chromium does not establish phone or GPU performance.

[All garage angles](../screenshots/finish) · [Production drive](../screenshots/finish/alpine.jpg) · [Blender files](Velocity-X-Blender.zip)

## Build notes

The archive contains eleven new editable bodies with mounted wheels, the three previous utility bodies with updated wheels and four wheel studies. In-game shaders, plates and calipers are applied by Three.js. Blender 4.3.2 was used. Run from the project root with dependencies installed.

```sh
VX_BODY_ONLY=1 blender -b -t 3 --python-exit-code 1 -P qa/blender-sports-refined.py -- /tmp/vxfinish
blender -b -t 2 --python-exit-code 1 -P qa/forged.py -- /tmp/vxfinish
cp /tmp/vxfinish/*.glb public/art/
blender -b -t 2 --python-exit-code 1 -P qa/blender-road.py -- /tmp/vxfinish 17 18 19
blender -b -t 2 --python-exit-code 1 -P qa/atelier-source.py -- /tmp/vxfinish
npm test
node qa/blender-fleet-audit.mjs
npm run build
```

## Test results

- All 26 Blender bodies plus base and detailed wheel assets passed dimensions, triangle and pivot checks.
- All 26 garage selections loaded. Both the quality 0 and quality 3 starting grids had eight Blender bodies and 32 mounted wheels. The separate save test retained wheel colour, matte paint, wallet balance and all 26 style slots.
- 63 simulated races and 26 launches passed. In Chromium, the production Solstice test reached 153 km/h. The screenshot was captured during acceleration. Ridge reached 48 km/h with networking off.
- These are automated checks, including stationary grid captures. They do not cover every car and course combination.
