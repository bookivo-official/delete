# Alpine Highway and Himalayan Expedition

[Blender sources](Velocity-X-Woodland.zip) · [Drive](../screenshots/woodland/production.jpg) · [Himalayan forest](../screenshots/woodland/terrain-6-2-front.jpg) · [Vehicle work](atelier.md)

The new trunks and tapered branches are meshes. Blender Cycles baked the maple leaves and fir needles into a transparent texture used on curved branch surfaces. The runtime places groups alongside the track and retains the prior far forest and mountain sky. The editable study separates the trees so you can inspect them. GLB objects share the origin for placement by the game.

Blender also supplies two section templates, a road with tyre wear and a corrugated guardrail. The renderer bends these along the existing banked course. The route, handling, original asphalt and gravel maps remain in place. Directional shadows are supplemented by projected silhouettes. Filtered morning light uses translucent ribbons on the Himalayan route at quality 2 and above. These are approximations and may become visible at some angles.

Three reviews covered the first tree placement, a more open highway and the final light and bark pass. The camera captures in screenshots/woodland use the game renderer at fixed track positions. Production.jpg is from a separate drive with the HUD. Both routes loaded the road, rails and both tree types. All six sections closed at the lap seam. The production Solstice reached 176 km/h at the end of the test. A network-disabled Ridge test reached 48 km/h. Simulation checks passed 63 races and 26 launches. No physical device performance measurements were available.

To regenerate with Blender 4.3.2 and run checks from the project root, use the following commands. The browser check needs the development server on port 4251.

```sh
blender -b -t 3 --python-exit-code 1 -P qa/blender-woodland.py -- /tmp/wood
cp /tmp/wood/woodland.glb /tmp/wood/sprays.webp public/art/
node qa/road-profile.mjs
CHROMIUM=/usr/bin/chromium VX_DEV=http://localhost:4251/ node qa/wood-check.mjs
npm test
npm run build
CHROMIUM=/usr/bin/chromium node qa/offline-fleet.mjs
```
