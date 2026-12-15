# VELOCITY X 2.0 • Release verification

15 December 2026 · Local release candidate based on b502c30 · Single-player WebGL 2

## Assessment

The most convincing improvement is the garage. The wheels, stronger paint reflections and open-wheel suspension read clearly at normal viewing distance. Alpine Highway has much better depth and texture than the original circuits. Free Drive is the easiest way to compare cars without buying them.

The largest weakness is rendering cost. The cloud test machine cannot sustain smooth driving, even on Very Low. A discrete or integrated GPU needs separate testing before advertising a frame-rate target. Body similarities remain most obvious when comparing the three single-seaters or two neighboring supercars. Scenery is still stylized close up. The handling is accessible and heavily assisted by the route.

Compared with the usual strengths of polished browser racers such as Slow Roads (continuous landscape and smooth camera motion) and Madalin Stunt Cars 2 (vehicle variety and unrestricted driving), VELOCITY X offers structured races, weather choice and local progression. It falls short on free movement, environmental continuity, production car fidelity and verified frame pacing. This is a qualitative comparison. Those games were not run in a controlled side-by-side benchmark.

|Before|After|
|---|---|
|![Old home](screenshots/v2/v1.jpg)|![New home](screenshots/v2/home2.jpg)|
|![Old circuit](screenshots/v2/v1game.jpg)|![New circuit](screenshots/v2/world2.jpg)|

These are actual browser captures. The default track and car changed, so this comparison illustrates presentation and scope. It cannot isolate rendering cost.

## Twenty changes in priority order

|#|Original weakness|Implemented change|
|---|---|---|
|1|Similar vehicle silhouettes|Twenty-five drivable profiles, imported concept body, custom cross-section shells, utility bodies and exposed-wheel chassis|
|2|Flat wheels and trim|Imported wheel assembly, separate wheel pivots, disc and caliper materials, alternate rims and wings|
|3|Muted showroom paint|HDR reflections, clearcoat, revised exposure, floor reflection and stronger daytime running lights|
|4|Simplistic power delivery|Torque-to-mass launch, driven axle, ratios, shift interruption and RPM|
|5|Weak sense of weight|Per-class spring response, heave, body roll, pitch, drag and downforce|
|6|Uniform road feel|Snow, rain, dirt and off-road grip plus different rough-road ability|
|7|Angular distant scenery|Ridged terrain with altitude, slope, rock texture and snow coloring|
|8|Generic roadside greenery|Instanced trees with textured branches and wind, scanned rocks and ferns|
|9|Flat pavement|Asphalt color and normal maps, gravel, rural double lines and wet surface response|
|10|Limited route choice|Five existing track slots retained, new Formula and Himalayan layouts, pit buildings, bridge and tunnel|
|11|Fixed atmosphere|Sky panorama, time presets and cycle, adjustable shadows, fog, precipitation and wet roads|
|12|Basic engine tones|Recorded ignition, racing loop, V8 and flat-six clips blended with RPM-driven synthesis|
|13|Little spatial feedback|Stereo opponent voices with distance and relative speed, cockpit filtering and separate mixer channels|
|14|Limited rival variety|Mixed or same-class grid using each rival's vehicle specs and curvature-based AI|
|15|Limited driving options|Free Drive and unrestricted garage test drives, invalidated Time Attack resets|
|16|Fixed framing|Five views with vehicle-dependent height, orbit and temporary rear view|
|17|No separate photo tool|Paused camera orbit, zoom, height, field of view, filters and JPEG download|
|18|No finish playback|Bounded replay with three shots and slow motion, independent of saved results|
|19|Small collection workflow|Class filter, expanded specs, starter choices, save migration and responsive controls|
|20|Startup and rendering overhead|Progress per loaded asset, scene caching and disposal, preset scaling, distance culling and simplified rival geometry|

## Round 1 • Visual inspection

Launched v1, accelerated in Circuit and captured the original home screen and in-race HUD. In the development build I inspected the main menu, garage tabs, route and event lists, career, records, credits, help, settings, key bindings, pause, photo, race and result panels. I checked the yellow and green wedges, the imported concept body, the red single-seater, the sedan and both utility substitutes. I reviewed all seven route captures including heavy rain and snow. These were Chromium screenshots from actual game states, with the frame clock advanced by the test harness for reproducibility. The competition and menus were rendered in WebGL and HTML. No reference pictures were composited into gameplay.

Issues found and addressed included white paint from an incorrect fleet field, washed-out metal, indistinct headlamps, a blocked route test, foliage through the Alpine tunnel, road shoulder overlap and the portrait garage hiding actions. A forced viewport resize initially produced a blank canvas capture. Advancing and settling the browser frames before capture confirmed the car appears in portrait.

|Garage and scenery|Capture|
|---|---|
|Yellow supercar, green supercar and imported concept|[Solstice](screenshots/v2/car8.jpg) · [Viridian](screenshots/v2/car9.jpg) · [Vortex](screenshots/v2/car0.jpg)|
|Open-wheel, luxury, utility|[Scoria](screenshots/v2/car11.jpg) · [Sovereign](screenshots/v2/car16.jpg) · [Atlas](screenshots/v2/car17.jpg) · [Ridge](screenshots/v2/car18.jpg)|
|Trees, snow and desert|[Alpine](screenshots/v2/world2.jpg) · [Himalayan](screenshots/v2/world6.jpg) · [Canyon](screenshots/v2/world1.jpg)|
|Sea, city and floodlights|[Coast](screenshots/v2/world3sunset.jpg) · [Night rain](screenshots/v2/world0.jpg) · [Industrial](screenshots/v2/world4.jpg) · [Formula](screenshots/v2/world5.jpg)|

## Round 2 • Functional checklist

The browser harness sends keyboard events and DOM actions. It advances the race simulation with fixed inputs between selected rendered frames. Node simulations steer automatically using sampled track curvature. These methods check logic and reproducibility, not subjective steering feel. Screenshots and logs span the testing rounds. The final production benchmark uses normal browser timing.

|Check|Result|Evidence and scope|
|---|---|---|
|25 cars load and accelerate|Pass|Each test drive received W and subsequent throttle. A failed third selection exposed a return-to-garage bug. After fixing it all 25 IDs matched.|
|Different performance|Pass|25 distinct dry launch speeds at 3.5 seconds. Each launch was slower in snow. Upgrade stats increased for all 25.|
|Seven tracks|Pass|Checked actual route IDs. Finished a coastal Time Attack before selecting the locked industrial circuit.|
|Competitive modes|Pass|Circuit, Time Attack and Drift reached results in Chromium. The automated drift scored 276. Node completed 7 routes × 3 modes × 3 simulation rates.|
|AI and checkpoints|Pass for tested runs|Seven rivals progressed through the two-lap browser race. Node checked checkpoint counts, completion and finite values. No exhaustive racecraft or difficulty balancing study.|
|Free Drive and recovery|Pass|600 simulated seconds without a finish, recovery zeroed velocity, Time Attack reset excluded the record.|
|Garage, customization, progression|Pass|Changed paint and upgraded the engine. Reload recovered both changes and three events. Node tested v1 migration and corrupt JSON.|
|Engine and restart behavior|Pass for signals|The browser recorded a sample rate multiplier changing from 1.33 under throttle to 0.58 after recovery. One AudioContext and four looping sources remained after 25 test drives. No listening or speaker test.|
|Camera and photo|Pass|C cycled all five views. A JPEG download completed. [Photo controls](screenshots/v2/photo.jpg)|
|Replay|Pass|Chase, trackside, orbit, slow motion and return to results. Saved profile unchanged. [Trackside](screenshots/v2/trackside.jpg)|
|Small screens|Partial|390×844 portrait menu and garage. Pointer held on accelerator at 844×390 changed speed. No physical device or simultaneous multitouch verification.|
|Gamepad, fullscreen, browser compatibility|Unverified|No hardware controller or full browser matrix.|

## Round 3 • Production and stability

Chromium 156.0.8078.79, Playwright 1.66, headless Linux, two CPU cores of quota, 8 GiB memory limit, SwiftShader software WebGL. Node 24.22.3 and Vite 8.4.3. The version-checked production script drove with W on Alpine Highway, default field of seven opponents, touch buttons on, 960×540 viewport and 100% scale. Reload to the visible Play control took 2.67 seconds over local HTTP. That is a warm local measurement, not first paint over the internet.

|Preset|Internal canvas|rAF samples|Mean FPS|Median interval|Worst interval|JS heap snapshot|
|---|---|---:|---:|---:|---:|---:|
|Very Low|499×280|39|3.45|285 ms|1,130 ms|40.2 MB|
|High|960×540|9|0.60|1,489 ms|5,761 ms|42.4 MB|

**Frame-rate target failed on this machine.** The test includes early shader compilation. It measures browser animation callbacks, not GPU timings. These short samples have considerable variance. The first benchmark accidentally pointed to an older server and was discarded. The numbers above are for the release on port 3000, after adding a title assertion. The preceding 2.0 run on the same route measured 3.25 and 0.43 FPS. Distant crown geometry and rival detail were subsequently reduced. The comparison is too short to establish a reliable speedup. Hardware GPU performance remains unknown.

The release script restarted each preset and loaded the self-contained HTML on a separate loopback origin with only that file served. Both reached the HUD without captured page, HTTP or console errors. Chromium policy blocked direct file navigation, so double-click launch remains unverified. The static host served the generated relative JS and CSS plus the art directory successfully. An earlier dev run logged an aborted Vite dependency request during reload. The production log contains no such failure. The tests do not establish that any existing public GitHub Pages deployment changed.

After switching from Vice Coast to Alpine Highway, five repeat Medium Free Drive loads held at 130 renderer geometries, 22 textures and 111 draw calls at the sample point. JS heap estimates ranged from 41.6 to 59.9 MB without forced collection. The renderer counters are reassuring, but the sample is insufficient to exclude memory growth. Ten minutes of simulated driving is not an extended real-time soak test.

## Boundaries and follow-up

- This release contains one adapted external vehicle body and 24 in-house variations. The 25 cars are fictional substitutes, with no claim of OEM licensing, exact dimensions or manufacturer-grade performance. Some alternate and AI components are simplified. See [asset register](public/ASSETS.md).
- The racing model uses longitudinal progress and lateral offset on banked splines. Free Drive repeats a route. It lacks an open-world road network, ambient traffic and unrestricted off-road exploration. Opponents use steering and speed rules. Contact and overtaking can still bunch the field.
- Trees use layered branch geometry and distant crossed cards. Water, wet-road reflections, clouds, weather, cockpit and speed effects are approximations. Some distant silhouettes, hard terrain transitions, camera clipping near barriers and LOD changes can be visible. There is no volumetric cloud system, true optical depth of field or complete modeled cockpit per car.
- The audio system shares recordings across engine families. It lacks unique recordings for all 25 vehicles, full positional surround and recorded crowds or wildlife. Spatial opponent effects are stereo approximations. Replay samples transforms, brake and boost state at approximately 10 Hz. It is temporary, limited to about 40 seconds and does not reproduce every sound or particle.
- Browser storage is local to the origin. Production testing covered Chromium on one Linux configuration. Before a broad launch, test hardware WebGL, Safari, Firefox, actual mobile devices, controller behavior, sustained memory use and speaker output. No public deployment was performed.

See [instructions](README.md), [browser driving log](qa/results/v2/functional.txt), [simulation log](qa/results/v2/node.txt), [route log](qa/results/v2/routes.txt), [reload log](qa/results/v2/stability.txt) and [production log](qa/results/v2/production.txt). The visual and functional logs cover intermediate test rounds. Production and stability logs cover the optimized release.
