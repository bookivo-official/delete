# Vehicle presentation R&D

## Reference, without copying

- [Forza Motorsport developer direct: car paint and lighting](https://forza.net/news/forza-motorsport-developer-direct): use separate paint gloss/clearcoat, trim, glass and rubber responses rather than one uniform shiny material.
- [Gran Turismo 7: Scapes and Race Photo](https://www.gran-turismo.com/us/news/00_1796083.html): stage the car with broad environmental light and a clear, fixed photographic composition.

Velocity X uses its own fictional models, baked studio HDR and lightweight sky/ground probes. It does **not** ray trace, recreate measured manufacturer paints, or reproduce scanned AAA geometry. Reflections do not show nearby cars in real time.

## Iteration decisions

1. Leave existing handling, camera controls, damage behavior, paint IDs and save structure alone. Separate the optical treatment of wheel wells, rubber, brake discs, alloy, body paint, glass and lamp lenses. Use a clearcoat layer over painted surfaces; a distance-filtered roughness grain is restricted to the player's car on higher quality. Matte stays matte, and #26 keeps its native default orange. Garage lights are neutral, and full-strength sprite glow no longer hides the modeled headlamp shapes there.
2. Compare exact same camera/viewport/graphics preset. The first garage pass removed the loud haze and duplicated mirror-car mesh, uncovering panel details and removing hard display-white clipping from the sampled stock white Apex RS. Soften #26's coat further if the clearcoat translates as a white block, rather than raising overall studio brightness. Outdoor car probes use route/time/weather palettes, not the indoor room reflections.
3. Refine vulnerable seams and trim on #01, #02, #04 and #09 without changing their identity or mechanics. Refined wheel models load only for the player/selected car on suitable graphics quality, where rotors or tire detail can be seen. Rivals and Low/Very Low retain the existing wheel set. #26 stays free and retains its original wheels.

## Repeat the checks

- Run `npm test` for 63 simulations, all 26 launches, and old 8/25-slot plus current save checks.
- Run `node qa/blender-fleet-audit.mjs` for mesh export signatures, geometry and bounds.
- Run `node qa/vehicle-presentation.mjs` with a baseline server (`VX_BASE`, default 4250) and candidate server (`VX_DEV`, default 4251). It records matched PNGs, display-white clipping within an isolated paint mask, and actual WebGL draw stats at High and Very Low. The fixed grid skip in this fixture removes the countdown only; driving and captures use the normal car/camera path. Counts are scene-specific, not a frame-rate promise for real laptops.
- Repeat at least one clean daytime and one dark grid; check headlights, brake lights, and glossy highlights. Compare saved swatches, tuning, dimensions, and wheel alignment. Preserve old generated hashes on release to avoid broken cached HTML.
