# VELOCITY X 2.0

An original single-player WebGL 2 arcade racer. Choose from 30 fictional cars, eight circuits and the Pine Valley open world. All art, audio and fonts ship locally. There is no account or asset service to set up. Solstice Apex is a separate free car in slot 26, and slot 09 remains the distinct Solstice SV. All 30 cars now use original Blender-exported bodies and wheels by default. The initial menu loads only the active car; the garage loads on selection, and races load the actual grid. Alpine Highway and Himalayan Expedition ship Blender-sculpted trackside terrain and solid trees, with lower-detail meshes on lower settings.

[Pine Valley, new vehicles, controls and verification](docs/valley.md)

![Alpine race](screenshots/v2/world2.jpg)

[Play on GitHub Pages](https://bookivo-official.github.io/delete/dist/)

**Phones** • Touch controls appear automatically. Hold the upper-left rocket to accelerate and engage nitro as speed builds. Release to stop boosting. Use the bottom arrows to steer and the pedals to brake and accelerate. A WebGL 2 browser is required.

**Wildwood 15** • Choose Free Drive to start on the 15 km loop. Watch for passing directions near logs and fallen trees. The track selector also offers Wildwood for timed events with the road clear. In a competitive mode select **After each round → Auto-start next map** to rotate through the eight circuits.

## Play

Unzip the project first. With Python 3 installed, open a terminal in the extracted project directory and run

```sh
python3 -m http.server 3000 --bind 127.0.0.1 --directory dist
```

Visit [the game](http://127.0.0.1:3000/) in an up-to-date WebGL 2 browser with hardware acceleration. Stop the server with Ctrl+C. On Windows, the equivalent Python launcher is `py -3`. For offline play, keep `Velocity-X.html` beside the `dist/music` directory containing the 17 local videos. The generated file embeds the models, shaders, fonts, sounds, textures and notices. If a browser blocks opening it locally, use the server above. Keep the same browser, scheme, host and port for access to the same saved progress.

1. Select **Game mode** and choose Circuit, Time Attack, Drift Challenge, Free Drive or Open World. In Circuit, set difficulty, laps, rivals, Elite performance and class. Confirm. Pine Valley free drive includes a connected 15 km scenic loop linked to the existing town streets.
2. Select **Track**, choose time and weather, then confirm. Finish any competitive event to unlock Midnight Industrial.
3. Open **Garage**. Filter by class, browse with the arrows, drag the vehicle to rotate, and scroll to zoom. **Test drive** lets you try a locked car in Free Drive. **Style** is free. **Tune** spends credits on owned vehicles. Scroll within the garage panel to see all options.
4. **Play** starts the selected event. Circuit awards placement, Time Attack records valid best laps and ghosts, Drift Challenge scores chained slides. Free Drive has no finish or reward. **Watch replay** on the results screen plays up to the last 40 seconds. Cycle the shot and playback speed or exit with Escape.
5. Use **Career** for progress and **Records** for best times and history. The next map starts automatically five seconds after a competitive round. Cancel on Results or disable **Auto-start next map** in Settings. Open the note at the top right. YouTube accepts embeddable video and playlist URLs and may show ads. Choose Library for the 17 bundled tracks. Tap the camera icon to keep listening with the video hidden. Saves use browser local storage under velocityX.v1, including migration from the earlier eight-car version. Clearing site data or resetting progress removes local progress.

## Driving

|Action|Keyboard|
|---|---|
|Throttle / brake and reverse|W / S or up / down|
|Steer|A / D or left / right|
|Handbrake / nitro|Space / Shift|
|Camera / look back|C / hold B|
|Recovery / lights|R / L|
|Photo mode / pause|P / Escape|
|Mute|M|

Release nitro while moving to recharge. Recovery invalidates a Time Attack record. For photos, drag to orbit, set height, zoom, field of view and filter, then save a JPEG. The download contains the canvas without menu overlays. In Settings, adjust rendering scale, quality, sound channels and key bindings. Enable Touch to display the six driving buttons. The standard gamepad mapping uses the left stick, triggers, A for handbrake and B for nitro.

## Development

Use Node 22.12+ or 24 and npm. The bundled art is ready to use. To regenerate the original free-drive bird, macaque, tree, fallen-tree and log models with Blender 5.3+, run `blender --background --python tools/blender-wildlife.py`.

```sh
npm ci
npm run dev -- --port 3001 --strictPort
```

For release builds run

```sh
npm test
npm run build
npm run preview -- --port 3000 --strictPort
```

The build emits dist and regenerates Velocity-X.html. Browser QA requires Playwright from npm ci, Chromium at /usr/bin/chromium, Linux and the servers on the ports above. Run `mkdir -p shots` first, then `node qa/look.mjs`, `node qa/functional.mjs`, `node qa/stability.mjs` and `node qa/production.mjs` separately. Use an otherwise idle machine for the production benchmark. Only the dev server exposes the QA simulation hooks.

## Deployment

Serve the complete contents of dist at a single static root. Preserve assets, art, ASSETS.md and NOTICES.txt, including filename case. Relative URLs allow a repository subpath. For GitHub Pages using a branch root, commit the generated dist folder alongside index.html, then publish that root. The source index redirects to ./dist/ on a static host. Vite replaces the redirect during dev and build. For an Actions deployment upload dist itself as the Pages artifact. Keep the previous release available until the new entry page and hashed bundles are reachable. If a console reports a missing main.js, check that the URL serves the generated page, clear stale cached HTML and confirm the matching hashes exist. Do not publish just src or copy the redirect by itself.

## Project map

- src/fleet.js, data.js and race.js define specs, progression, records, opponents and driving.
- src/track.js, valley-route.js, world.js, nature.js and climate.js define circuits, scenery and weather.
- src/valley-wildlife.js animates Blender-made birds and macaques; the free-drive tree and log assets are instanced for low draw-call overhead.
- src/car.js, assets.js and render.js build the models, cache assets, manage cameras and release GPU objects.
- src/main.js, ui.js, style.css, audio.js and replay.js handle controls, screens and playback.
- [Asset register](public/ASSETS.md) covers sources, credits, modifications and the full reference-to-substitute mapping. Retain the third-party licenses when sharing this game.
- [Verification](Verification.md) covers performance, screenshots, known gaps and test methodology.
