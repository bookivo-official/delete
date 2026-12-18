# Pine Valley and the Heavy garage

Select **Game mode → Open World → Confirm → Play**. The car starts in town facing Wildwood. Drive straight past the buildings to reach the forest. There are five north–south roads and five east–west roads. Leave the road anywhere. This is a bounded, flat 960 × 960 m single-player sandbox with fixed daylight and a photographic alpine skyline. It has 48 buildings, 160 streetlights, 48 walkers, 97 rocks and 5,780 trees of eight types. Walkers follow pavement routes and recover seven seconds after a collision. No city traffic or story missions are included.

![Pine Valley](../screenshots/valley/town.jpg)
![Wildwood](../screenshots/valley/woods.jpg)

## Vehicle controls

Select **Garage → Category → Heavy**. All four vehicles are free. Cycle the **Performance** button to change presets separately for each car. Road uses factory settings, Sport adds 20 km/h and improves acceleration, braking and handling, and Trail trades 16 km/h for grip, braking and better off-road traction in Pine Valley. Existing purchased upgrades still apply.

| Slot | Car | Mass | Road speed | Blender body triangles |
|---|---|---:|---:|---:|
| 27 | [Bastion V8](../screenshots/valley/26front.jpg) | 2,620 kg | 259 km/h | 22,380 |
| 28 | [Hammerline R](../screenshots/valley/27front.jpg) | 2,850 kg | 278 km/h | 28,872 |
| 29 | [Caldera RS](../screenshots/valley/28front.jpg) | 2,330 kg | 313 km/h | 22,048 |
| 30 | [Voltage HX](../screenshots/valley/29front.jpg) | 3,240 kg | 286 km/h | 25,168 |

In **Game mode → Circuit → Elite performance**, choose Stock, Level 1, Level 2 or Max upgrades for each of Mika, Jett, Sora and Rafa. This session setting affects their six upgrade categories. Difficulty still determines how they drive.

## Impacts

Open World starts at 100%. Impact speed, obstacle type and vehicle mass affect health loss. The body dents, receives scratches and can lose a side mirror. Trees and lights topple. Sound effects combine filtered noise and pitched transients. Damage is visual and arcade-based, with simplified collision volumes. Visible damage depends on body geometry. At less than 10% a wheel comes off and the car pulls to one side. At 1% an engine fire starts. After three seconds the car reaches 0%, explodes and stops. **Repair** or **R** returns a fully restored vehicle to the starting point. Restart the session to restore all scenery.

[Tree collision](../screenshots/valley/fall.jpg) · [Wheel loss](../screenshots/valley/wheel.jpg) · [Fire](../screenshots/valley/fire.jpg) · [Explosion](../screenshots/valley/blast.jpg)

## Build and verification

The new vehicles are original designs. The [Ford Raptor](https://www.ford.com/trucks/f150/models/raptor/) and [GMC Hummer EV SUV](https://www.gmc.com/electric/hummer-ev/suv) were design references. No manufacturer assets were imported. [Heavy.blend](Heavy.blend) contains the four bodies and [Pedestrians.blend](Pedestrians.blend) contains the torso, arm and leg meshes. The game attaches existing utility wheels and animates limb pivots. The trees reuse the project's Blender forest assets. Roads and buildings are assembled in Three.js.

- Run Blender in background mode with `-P qa/heavy.py -- /tmp/heavy`, then `-P qa/pedestrian.py -- /tmp/heavy`. Copy the four body GLBs and walkers.glb to public/art and run `npm run build`.
- `npm test` passed 63 existing races, 30 launches, save migrations and handling checks. `node qa/blender-fleet-audit.mjs` validated 30 bodies. `node qa/elite.mjs` ran 28 Circuit simulations.
- `node qa/valley.mjs` checked 30 vehicles against five collision types, boundary impacts, wheel loss, fire, explosion and repair. It also covered performance presets and Elite levels.
- `qa/valley-browser.mjs` used Chromium with software WebGL and a controlled frame clock. The production smoke test selected the pickup, changed performance, opened Elite tuning, entered Open World, accelerated, repaired and exited. Development checks used the same game renderer, positioned the car near a tree for an impact and staged low-health collisions to verify damage thresholds. Screenshots are game captures. These tests provide no hardware or mobile frame rate guarantee.
