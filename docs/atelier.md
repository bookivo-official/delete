# Velocity X • Three Blender passes

I compared the live fleet at f941022 with published screenshots from the three games below. These are visual references only. No geometry, textures or badges came from those titles. I used Blender 4.3.2, then rendered the exported GLBs in the game's Three.js garage with a fixed camera for each comparison. The front and rear images are in [the capture folder](../screenshots/atelier). The road screenshots come from the local production build.

| Pass | Observation | Changes and check |
|---|---|---|
| 1 · [Forza Horizon 5](https://store.steampowered.com/app/1551360/) | The reference sports cars have clearly separated openings. Our nose buried the ducts. The off-road reference has more prominent protective trim. | Reshaped the ends around the wheel openings, recessed the radiators and added sweep to the splitters. Widened arch trim and added impact beams and running boards. The front view revealed barely visible lamps. |
| 2 · [Assetto Corsa Competizione](https://store.steampowered.com/app/805550/) | The racing lamps stay legible against a bright bonnet. The garage showed one of ours almost disappearing. | Conformed the lenses to the new deck and added projector elements, light guides, air vanes, grille fins and bonnet seams. Added fog lamp assemblies, indicators and skid slots on the 4×4s. Checked the lamps on both sides from the same oblique view. |
| 3 · [Need for Speed Unbound](https://store.steampowered.com/app/1846380/) | The rear light shapes and layered lower bumpers distinguish cars even at a distance. Our thin rear chevrons looked alike and the spare had a smooth face. | Differentiated oval, blade and forked light signatures. Added rear vents, exhaust rims and diffuser strakes. Added spare tread, six spokes and lug bolts to Ridge, plus truck mud flaps and high brake lamps. Checked the rear views and drove Solstice on Alpine Highway. |

| Stage | Solstice SV | Vortex S1 | Ridge 4X |
|---|---|---|---|
| base | ![Solstice](../screenshots/atelier/base/8front.jpg) | ![Vortex](../screenshots/atelier/base/0rear.jpg) | ![Ridge](../screenshots/atelier/base/18rear.jpg) |
| one | ![Solstice](../screenshots/atelier/one/8front.jpg) | ![Vortex](../screenshots/atelier/one/0rear.jpg) | ![Ridge](../screenshots/atelier/one/18rear.jpg) |
| two | ![Solstice](../screenshots/atelier/two/8front.jpg) | ![Vortex](../screenshots/atelier/two/0rear.jpg) | ![Ridge](../screenshots/atelier/two/18rear.jpg) |
| three | ![Solstice](../screenshots/atelier/three/8front.jpg) | ![Vortex](../screenshots/atelier/three/0rear.jpg) | ![Ridge](../screenshots/atelier/three/18rear.jpg) |

## What shipped

[Editable Blender files](Velocity-X-Blender.zip) include the existing wheel designs on independent pivots. The game keeps wheels separate for steering, spin and style changes. Designs are original, unbadged interpretations. The seven slots below retain their original handling and progression. The other 19 bodies, including Solstice Apex, are unchanged.

| Blender file | Vehicle | Body triangles |
|---|---|---:|
| VX-00 | Vortex S1 | 16,442 |
| VX-05 | Inferno R | 12,652 |
| VX-08 | Solstice SV | 13,120 |
| VX-09 | Viridian ST | 13,178 |
| VX-17 | Atlas 110 | 21,480 |
| VX-18 | Ridge 4X | 25,432 |
| VX-19 | Granite 63 | 24,984 |

## Verification

- Simulation suite passed 63 races, 26 launches and save migration checks. GLB audit passed for 26 bodies and the wheel libraries.
- Chromium checked all garage entries and found eight bodies and 32 wheels at both race quality extremes. The [circuit grid](../screenshots/atelier/race.jpg) and [Solstice drive](../screenshots/atelier/drive.jpg) show the HUD.
- The first standalone HTTP check showed connection errors after the server closed. Added an embedded icon to the unpacking page. The production rerun reached the offline HUD with zero errors. Managed Chromium blocked direct file navigation. With the HTML supplied as the only document and network disabled, the garage listed 26 vehicles and Ridge reached 48 km/h.
- The seven game files together grew by about 3 MB before transfer compression. Their triangles stay below the existing 36,000 per-body ceiling. Initial concurrent CPU-only SwiftShader runs measured 1.63 FPS on Low and 0.25 on Ultra. The isolated rerun measured 2.79 and 0.31 FPS respectively. This environment cannot establish hardware performance. No phone or physical GPU was tested.
- The references have finer body curvature, interiors, reflections and track lighting. This browser fleet still uses opaque glass, simplified panels and a shared set of wheels.

## Reproduce

From the project root, with dependencies installed, use an empty output directory.

```sh
VX_CAR_IDS=0,5,8,9 VX_BODY_ONLY=1 blender -b -t 3 --python-exit-code 1 -P qa/blender-sports-refined.py -- /tmp/vxbody
blender -b -t 3 --python-exit-code 1 -P qa/blender-road.py -- /tmp/vxbody 18 17 19
blender -b -t 3 --python-exit-code 1 -P qa/atelier-source.py -- /tmp/vxbody
cp /tmp/vxbody/vx_car_*.glb public/art/
node qa/blender-fleet-audit.mjs
npm test
npm run build
```

With Vite on port 4251 use `node qa/atelier.mjs check 8 0 18 9 5 17 19`. Serve dist on port 3000 for `node qa/atelier-drive.mjs` and `node qa/production.mjs`.
