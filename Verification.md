# VELOCITY X verification report

## Scope and judgment

The upload was a written specification. There was no prior game executable, source tree or save file in the workspace. I built a first playable version, audited that version and revised it. Regression claims apply only to the version created in this session.

**Verdict** — Playable single-player arcade build. The strongest parts are the real-time garage, immediate vehicle customization, three different scoring systems and recognizable course layouts. The main weak points are rendering speed under software WebGL, repeated scenery, a common body construction across car classes and strongly assisted handling. I would require hardware and device tests before calling this a commercial release.

### Professional comparison

I used the vehicle presentation, readable racing lines and replay incentives associated with browser racers such as Madalin Stunt Cars 2 and the Drift Hunters series as qualitative reference points. I did not run those titles side by side or obtain comparative frame timings. The project has a coherent visual identity, fast local access, live previews and personal ghosts. The surface detail, weight transfer, cockpit art, scene variety, environmental reflections and recorded engine character in polished commercial racers remain ahead. Steering assistance also makes sustained high-speed cornering easier than in a driving simulator.

## Baseline and the 20 changes

I launched the first build in Chromium, inspected captured screens and drove all three modes to results with scripted inputs through the development game loop. Circuit finished first with seven contacts, Time Attack completed in about 25.37 seconds and Drift Challenge scored 664. These were separate test drives. No result was injected. The baseline screenshots in screenshots/baseline show the initial race states and finishes.

| Priority | Finding | Implemented change |
|---|---|---|
| 1 | Front lights extended above the body | Recessed two LED strips into bounded front bezels and checked the view over the hood. |
| 2 | Flat, sparse body surfaces | Resampled the fenders, added hood vents, door seams, sill trim and rear vents. |
| 3 | Simplistic rims | Added split and radial spoke designs, tire rings, center caps, lugs and brake accents. |
| 4 | Rear view lacked vehicle detail | Added rear badging, diffuser details, lamp halos and brake-reactive intensity. |
| 5 | Showroom shadows and reflections lacked depth | Added layered tire contact shadows, revised environment light bands, floor reflections and illuminated wall supports. |
| 6 | Steering offered the same authority under braking | Added speed and brake dependent steering grip and speed loss under cornering load. |
| 7 | Contact was too forgiving | Applied mass-dependent impulses, impact speed loss and stronger barrier penalties. |
| 8 | AI converged on the same lane | Separated preferred lines, checked faster cars approaching from behind and reserved lateral space through passes. |
| 9 | Repassing one rival repeatedly paid extra boost | Counted each passed rival once and required two meters of clearance. |
| 10 | Sample changes caused camera jitter | Interpolated track tangents and slopes and separated look-direction damping from translation. |
| 11 | Start banner obscured the chase camera | Raised timing gantries and adjusted camera framing for touch controls. |
| 12 | Driver mode looked like a floating camera | Added windshield pillars, dashboard and steering-linked wheel overlay. |
| 13 | Solo times lacked a moving reference | Stored best-lap position samples locally and interpolated a translucent optional ghost. |
| 14 | Drift duration and slip were difficult to read | Displayed slip angle, chain duration and pending points, added bounded skid marks and tuned scoring. |
| 15 | Boost lacked clear onset | Added radial streaks, a pitch sweep, stronger engine level and a gamepad vibration request where supported. |
| 16 | Repeated environments looked unfinished | Added coastal suspension cables, ocean ripples, cloud layers, textured cliffs, desert vegetation and corrugated cargo containers. |
| 17 | Some roadside objects floated or crossed nearby bends | Extended tree trunks, adjusted terrain strips and rejected large objects near other road segments. |
| 18 | Small screens lost the showroom car | Changed portrait framing to use field of view within the walls and adjusted overlay placement. |
| 19 | Limited input and sound control | Added keyboard rebinding, focus handling, background pausing, filtered engine voices and load-dependent levels. |
| 20 | Redundant geometry, textures and redraws | Shared glow and lighting textures, batched light pools and wheel parts, simplified low-detail AI, skipped redundant showroom reconstruction and throttled obscured scenes. |

## Additional round 1 — functionality

The Node simulation suite completed 45 races. This was five routes × three modes × three input/update frequencies (30, 60, 120 Hz). Difficulty varied with rate. These are simulation tests, not graphics FPS measurements. Assertions covered finite speeds, lateral bounds, finish gates, positive times, drift points, ghost recording, rewards, all eight tuning profiles, nitro use, barriers, reset, reverse and invalid JSON recovery. The same 60 Hz center-following circuit test dropped from seven contacts on Neon City before the spacing revision to two on the final run. Contacts still occur. See qa/results/simulation.txt for the times and points.

## Additional round 2 — visual and interaction review

Chromium screenshots cover home, garage, customization, tuning, career, records, settings, bindings, help, credits, mode and track selection, pause, results, all four cameras and all five environments. The visual suite uses controlled animation callbacks and advances real game physics from input values to keep screenshots reproducible. The captures are browser output. The screenshots do not establish animation smoothness.

I corrected the portrait camera passing behind the wall, a close-view headlight protrusion, a turn-camera lag after large steps and a Coastal Escape loading exception caused by assigning the water texture before the material existed. The repeated five-track sweep then reached results on each track. A development run logged canceled module requests during dependency refresh. The production check did not reproduce the issue.

## Additional round 3 — stability and production

The browser checks exercised accelerator input, Escape, resume, a Time Attack finish, a ghost restart, a purchase, an engine upgrade, paint, reload, focus loss and repeated race restarts. On reload the test still owned the Phantom GT, the first car retained paint index 2 and one engine level, and the profile retained 150 CR and 175 XP. Testing included 390 × 844 and 844 × 390 emulated viewports. The touch UI was enabled for the landscape check. These checks did not use a physical phone.

A production test held W using Playwright keyboard input and measured 102 animation callbacks in 14.07 seconds, about **7.18 FPS** using the elapsed time between first and last callbacks. This was Chromium with SwiftShader on a two-CPU cloud allocation, at a 960 × 540 viewport, Low preset, 75% scale, 460 × 259 drawing buffer and seven rivals. The 30–60 FPS goal was missed on that configuration. This test gives no GPU hardware performance guarantee. Software rendering may slow simulation time on large stalls. The test captures the slowdown even though successful simulated races can run much faster than real time.

The production bundle built successfully. Vite reported a size advisory for the main JavaScript chunk, about 615 kB minified and 164 kB gzip including Three.js. The browser reached the race HUD in the standalone HTML over loopback HTTP. The managed browser blocked direct file URL navigation, so double-click launching and save behavior on file origins remain unverified.

## Remaining limitations

- This is a road-coordinate arcade model with bounded lateral motion, simulated slip and animated pitch and roll. It has no free-roaming rigid-body suspension or rollover physics. AI uses look-ahead and local avoidance. It can still make contact, and difficulty balance needs human playtesting.
- Eight tuned variants share a procedural body architecture. The driver view uses a 2D cockpit overlay. Shading uses environment maps, emissive effects, projected light pools and contact shadows. It lacks full dynamic cast shadows, ray-traced reflections, motion blur, weather simulation and true post-process bloom. Presets principally vary resolution, detail, visibility and effect budgets.
- The intro is a short logo with initialization milestones. It lacks a multi-shot vehicle cinematic. Audio is synthesized and starts with a gesture. There is no recorded engine library or professional listening assessment.
- Drift uses the same selectable road layouts. The goals and earning rules change. Circuit results list actual times for finishers and current completion percentages for cars still racing at the player's finish. The records board is local, with 100 recent finishes and per-track best lap data. Awards are evaluated at race finishes.
- No physical gamepad, native mobile device, Firefox, Edge or discrete/integrated GPU benchmark was available for verification. Fullscreen, gamepad rumble, every key binding and every possible upgrade and award combination were not exhaustively tested. No long-duration heap leak guarantee is implied.

### Follow-up evidence

- After simplifying the opponent bodies on Low and batching wheel materials, the six-restart check held at 210 geometries, 21 textures and 137 draw calls per sampled grid frame. The earlier check showed 371 geometries and 312 calls. Returning home left 84 geometries and seven textures. This is a renderer-resource check, not a heap profile.
- An offline test caught a deferred font request when opening Garage. I embedded the fonts in the production stylesheet, widened the garage camera for the longer cars and amended the Titan X cabin. The collection script inspects the production build on port 4173 with network access disabled after startup. It also uses an audio analyser at the output to check signal and mute. RMS values indicate signal level only.
- The tested browser was Chromium 156 on Linux. qa/results contains the simulation, scene, restart and production logs. The reported FPS is a short observation with the stated settings. Hardware acceleration is recommended.

The final offline retest visited all eight cars, changed the paint, wing, stripes and lighting, then ran Coastal Escape with networking disabled. The speedometer reached 183 km/h and the test logged no additional resource failures. The audio tap read approximately 0.0203 RMS before mute and zero afterward. A final repeat of the same production timing check measured **7.57 FPS** over 14.00 seconds. Both timing samples fall well short of the target. The final garage camera, Titan cabin and font packaging edits were checked with the production collection and launch tests. The full three-round suite preceded these final presentation edits.
