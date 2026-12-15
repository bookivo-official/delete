# VELOCITY X 2.0 • Asset register

## Vehicle geometry

[Car Concept](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept) by Eric Chadwick, © 2024 Darmstadt Graphics Group GmbH, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The modified concept.glb is distributed under CC BY 4.0. We flattened the hierarchy, simplified geometry, removed the original textures, plate and steering emblem, retained one wheel assembly and applied new materials in Three.js. No right to trademarks or endorsements is implied. See tools/prepare.py.

All 26 vehicles now ship original Blender body geometry and original Blender wheel meshes in their default configurations. The 25 new bodies are `vx_car_00.glb` through `vx_car_24.glb`, using `vx_wheel_sport.glb`, `vx_wheel_formula.glb`, `vx_wheel_utility.glb` and `vx_wheel_luxury.glb`. Slot 26 retains its separate Apex assets. Medium and higher settings load optional detailed Blender tire and wheel sets for the selected/player car only. The first, second, fourth and ninth bodies have revised seams/light details; the tire/axle dimensions and car stats are unchanged. The earlier in-game meshes remain graceful fallbacks if an asset cannot load; Apex's custom alternate rims retain their existing custom geometry. Models are fictional design substitutes with no official badges; the reference images are excluded.

|Brief slot|Design reference only|In-game name|Class|Engine|Drive|Mass kg|
|---|---|---|---|---|---|---|
|1|Aventador SVJ|Solstice SV|Supercar|V12|AWD|1525|
|2|Huracán STO|Viridian ST|Supercar|V10|RWD|1384|
|3|SF90 Stradale|Vortex S1|Supercar|V8|AWD|1320|
|4|Chiron Super Sport|Nemesis Z|Hypercar|W16|AWD|1410|
|5|Jesko Absolut|Velocity One|Hypercar|V8|RWD|1190|
|6|P1|Inferno R|Supercar|V8|RWD|1250|
|7|Huayra BC|Argent BC|Hypercar|V12|RWD|1290|
|8|911 GT3 RS|Apex RS|Sports|Flat six|RWD|1150|
|9|SF-24|Scoria 24|Formula|Hybrid|RWD|798|
|10|RB20|Tempest 20|Formula|Hybrid|RWD|802|
|11|W15|Ion W15|Formula|Hybrid|RWD|805|
|12|Ford GT|Cobalt GT|Supercar|Turbo six|RWD|1430|
|13|Corvette C8 Z06|Hornet Z|Sports|V8|RWD|1554|
|14|Phantom|Sovereign|Luxury|V12|RWD|2600|
|15|Cullinan|Titan X|SUV|V12|AWD|1960|
|16|Defender 110|Atlas 110|Off-road|Diesel|AWD|2240|
|17|Thar|Ridge 4X|Off-road|Diesel|AWD|1810|
|18|G63|Granite 63|SUV|V8|AWD|2480|
|19|Fortuner Legender|Altitude|SUV|Diesel|AWD|1930|
|20|Mustang GT|Phantom GT|Muscle|V8|RWD|1640|
|21|GT-R R35|Ronin R|Sports|Turbo six|AWD|1740|
|22|Supra MK4|Sora IV|Sports|Turbo six|RWD|1490|
|23|M4 Competition|Emerald M|Sports|Turbo six|RWD|1710|
|24|R8 V10|Spectre V8|Supercar|V10|AWD|1450|
|25|Challenger Hellcat|Havoc RT|Muscle|V8|RWD|2010|

## Scenery

[Poly Haven license](https://polyhaven.com/license) • [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Textures converted to WebP, resized and sometimes combined with alpha. Models converted to simplified GLB with separate maps.

- [Studio Small 08](https://polyhaven.com/a/studio_small_08) by Sergej Majboroda supplies studio.hdr for reflections. [Kloofendal 48d Partly Cloudy Pure Sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) by Greg Zaal and Jarod Guest supplies sky.webp.
- [Asphalt 02](https://polyhaven.com/a/asphalt_02) by Rob Tuytel supplies color and OpenGL normals for paved surfaces. [Gravel Road](https://polyhaven.com/a/gravel_road) and [Sparse Grass](https://polyhaven.com/a/sparse_grass) by Amal Kumar supply surface colors.
- [Rock Face 03](https://polyhaven.com/a/rock_face_03) by Dario Barresi and Rico Cilliers supplies the ridge map. [Rock 07](https://polyhaven.com/a/rock_07) by Jenelle van Heerden supplies the boulder mesh and texture.
- [Pine Tree 01](https://polyhaven.com/a/pine_tree_01) bark, [Fir Tree 01](https://polyhaven.com/a/fir_tree_01) twig atlas and [Fern 02](https://polyhaven.com/a/fern_02) mesh and color by Rob Tuytel and Rico Cilliers. Photo crowns remain as distant forest impostors.

All routes are local splines. Alpine Highway and Himalayan Expedition use Blender-sculpted erosion ridges in full and simplified forms (`vx_mountain_*.glb`), plus original fir, pine, spruce, larch, birch, aspen and cedar models (`vx_forest.glb`). The pack also supplies the modeled coastal palm on Vice Coast. Medium and higher settings on the two mountain routes add `vx_forest_detail.glb` for selected close trees: Blender bark, forks and leaf/needle sprays with original generated foliage maps and textured bark. The original generated `vx_granite.webp` is used in the near mountain material along with existing CC0 terrain textures. Distant panoramic snow peaks remain backdrops. Forest images, ferns and rock scans remain in use where appropriate. Desert Canyon uses rock scans and ridges. Vice Coast City combines ridges with procedural sea, palms and buildings. Formula International uses local pit structures and track markings. Midnight Neon City and the bonus Midnight Industrial use local building geometry, signage and window patterns.

## Audio collection

- [Car Engine Start 01](https://opengameart.org/content/car-engine-start-01) by looneybits, engine_start_01.mp3, CC0.
- [Racing Car Engine Sound Loops](https://opengameart.org/content/racing-car-engine-sound-loops) by domasx2, loop_0.wav, CC0.
- [Generic V8 Engine Sound](https://opengameart.org/content/generic-v8-engine-sound) by DerMeehdrescher, acc_05570.mp3, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- [Generic Flat 6 Engine Sound](https://opengameart.org/content/generic-flat-6-engine-sound) by DerMeehdrescher, acc_5500.ogg, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

Source clips are unchanged. The game mixes and modulates them at runtime. Adaptations of the two BY-SA sounds are offered under the same CC BY-SA 4.0 terms. Keep attribution and license links when redistributing. Score, wind, other vehicles and interface tones are synthesized. Three.js and font licenses are in NOTICES.txt in the build.

## Asset sourcing guide for Astra

Use [Khronos](https://github.com/KhronosGroup/glTF-Sample-Assets) for glTF references, [Sketchfab](https://sketchfab.com/) for cars, [Poly Haven](https://polyhaven.com/) for scans and lighting, [ambientCG](https://ambientcg.com/) for materials, [OpenGameArt](https://opengameart.org/) and [Freesound](https://freesound.org/) for audio and [Kenney](https://kenney.nl/assets) for props. Check each item's license, author, trademark exclusions, adaptation and redistribution terms before importing. Only Khronos, Poly Haven and OpenGameArt supplied the external game art and sound in this build.

- `alps.webp`: original AI-generated distant alpine panorama; nearby track scenery uses existing 3D assets.
- `conifers.webp`: original AI-generated, alpha-matted evergreen texture atlas.

- `mixedforest.webp`: original AI-generated and alpha-matted silver birch, aspen and deodar cedar photo textures.
- `himalaya.webp`: original AI-generated Himalayan skyline behind real-time 3D foothills.

- `solstice_blender.glb` and `solstice_tire.glb`: original geometry authored from scratch in Blender for the free Solstice Apex (garage slot 26). The design uses the supplied image as visual inspiration only; the game includes no manufacturer badges or third-party vehicle meshes for this car.
