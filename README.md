# VELOCITY X

A local, single-player, WebGL 2 arcade racer. All models, circuits, textures and synthesized music are created at runtime. No account, API key or remote asset server is required.

## Play

Open **Velocity-X.html** in a WebGL 2 browser on a graphics-accelerated machine. This standalone file includes the scripts, fonts and license notices and can be played offline. A browser may isolate or disable local storage for file URLs. For reliable progress, use the same browser profile and HTTP origin.

For a local server, install Node.js 22.12+ or Node.js 24 and run these commands in the extracted folder.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. To reproduce the production files and test them locally, run the following.

```sh
npm test
npm run build
npm run preview
```

The build creates the standalone file and a separate **dist/** website. To deploy to GitHub Pages, copy the contents of dist to the root of a Pages branch, add an empty .nojekyll file and select that branch and root in Settings → Pages. The relative asset paths work on subdirectories. An equivalent static host can serve dist directly. Keep NOTICES.txt with the site.

## Race

Click Play or press Enter on the home screen. Use Game mode to choose Circuit (1–5 laps, 1–7 rivals and four difficulties), Time Attack (one timed lap against medal targets) or Drift Challenge (one lap with a 5,000-point objective). Track opens the route selector. Finish an event to access Midnight Industrial. A completed lap requires three ordered timing gates. The map marks your car in cyan and rivals in orange.

| Action | Keyboard |
| --- | --- |
| Accelerate, brake then reverse | W, S or up and down |
| Steering | A, D or left and right |
| Drift | Hold Space and steer at speed |
| Boost | Hold Shift while accelerating |
| Change camera | C |
| Recover to the road | R |
| Lights, mute | L, M |
| Pause, back | Escape |
| Navigate | Tab, arrows, Enter |

Brake before corners. Steering has road-following assistance. Release the handbrake for 1.2 seconds to bank a chain. Contact drops the current chain and removes 5% of banked points. Release boost to recharge. On touchscreens, use the pads in landscape. Settings can also force the pads on. A standard gamepad maps left stick to steering, triggers to pedals, bottom face button to drift and right face button to boost. Use the keyboard or screen for menus. Settings → Controls remaps the primary keys.

Drag the car in the garage to orbit and scroll to zoom. The arrows browse the eight cars. Select a car to drive it or buy it using credits. Style changes are free and preview immediately. Upgrades cost 450, 900 and 1,350 credits per stage. Career tracks progression and lets you edit the driver name. Badges pay out at the finish. Records shows best times, drift scores from saved history and recent events. Settings controls ghost visibility, rendering, sensitivity, input and audio. Audio starts only after a user gesture. Low quality and fewer rivals reduce graphics work.

## Code and tests

- src/main.js handles navigation, input events, timing and state changes.
- src/data.js defines cars, tuning, local saves, personal records and rewards.
- src/track.js samples closed 3D splines by arc length and derives the minimap and track coordinates.
- src/race.js runs the vehicle, collision, AI, checkpoint and scoring simulation. Frames are subdivided into steps no longer than 1/120 second. Severe stalls are capped at 0.5 second per frame.
- src/car.js generates indexed body panels, glazing, wheels and lights. src/world.js builds the showroom, roads and track scenery. src/render.js manages views, effects and GPU object lifetimes.
- src/ui.js and src/style.css implement the responsive menu and live HUD. src/audio.js synthesizes the sound layers.
- offline.mjs embeds the emitted resources into the standalone HTML. dist/NOTICES.txt includes the Three.js MIT and font OFL notices. Inter, Orbitron and Barlow Condensed are distributed through Fontsource. The procedural art uses no downloaded vehicle, track or music assets.
- test.mjs is a browser-independent simulation suite. qa/visual.mjs and qa/stability.mjs use Playwright against a fresh development server on port 3000. Run with npm run dev -- --port 3000 and then node qa/visual.mjs or node qa/stability.mjs in another terminal. qa/production.mjs targets npm run preview on port 4173. The scripts use /usr/bin/chromium on Linux. Create a shots folder if needed. Re-running them replaces screenshots.
- Verification.md contains the audit, known limitations and test methods.

For the garage collection, audio level and network-offline smoke test, run node qa/collection.mjs with the production preview on port 4173. Browser captures write to shots/. The curated release images are in screenshots/.
