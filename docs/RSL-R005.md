# RSL-R005 — The Visual Offensive

**Can the heavy’s warning survive a bright explosion and a wet deck?** At Pump Station tick 530 the heavy is winding up on the left, the valve is open and the VTOL is breaking apart. The red arc kept its timing. At 1280 × 720, 92 of 100 sampled points now have both the expected red and a dark outside edge, up from 35. A human still has to spot the threat while aiming elsewhere.

The baseline is the PR #6 merge `f0e0969144786e25bafa61a08d05875546ac18b6`. Implementation and test revision `9288139add9fea4303bf8a7db5a25da5ba6426d3`. The [reproduction commands](CHECKS.md#rsl-r005-qualification) use synthetic runs. No player files, balance changes or new recording formats are involved.

## Same inputs, same camera

| PR #6 | RSL-R005 |
| --- | --- |
| ![Pump Station at 530 with the original heavy timer and blast](visuals/pump-before.webp) | ![The heavy’s backed timer, work lights, pressure pipes and light reflected below the burst](visuals/pump-after.webp) |
| ![Blue Orbit at 490 with the original escorts](visuals/convoy-before.webp) | ![The same formation with recessed hangars, cargo bays and three engine plumes](visuals/convoy-after.webp) |
| ![Aurora Belt at 390 with the original mirrored ice and mine](visuals/belt-before.webp) | ![The mine warning over faceted ice at the same landing point](visuals/belt-after.webp) |

Open **Review → Pump Station**, rewind to 530 and then step past the decision at 600. The frames below show state 610, just before normal cover obscures the raised shutter. The [two runs](RSL-R004.md) still differ by one input tick. An explosion’s visible radius describes its animation. **Inspect** shows the actual damage radius.

| A · Vent and raise the shutter | B · Burst and destroy the heavy |
| --- | --- |
| ![The heavy survives and the raised shutter has one charge on A](visuals/shutter.webp) | ![Two superimposed bursts and their reflected light on B](visuals/burst.webp) |

## How the frame is built

- [Pier Zero](../site/src/dock.js) projects louvres, lamp posts, flanged pipes, raised drains and grates with the travelling camera. Light cones end in broken highlights on the deck. A dense contact ellipse, a softer offset shadow and ripples break up the reflected actors. Rain, snow and embers share one drawing path per frame. Steady work lights replace the pulsing portal glow.
- [Starwake](../site/src/orbit.js) draws the four escorts from one local 840 × 438 hull image. Engine trails follow rail time. Ice appears through haze in depth order. Each shard retains its tilt and height through travel. Distant shards omit the fine lines and extra facets. The convoy, crystal belt and deck details have no collision volume.
- [Scenery storage](../site/src/paint.js) holds two layers across both campaigns. Keys include atlas, variant and raster dimensions. A stop includes its stage and tile. The sky includes overscan for parallax. The cache skips incomplete panoramas and layers above 1,742,400 pixels. Dock approaches and stops waiting for type draw directly. Two maximum layers and one hull total 3,852,720 logical pixels, about 14.7 MiB at four bytes each, in addition to the existing six-million-pixel actor cache. This is a storage estimate. Browser surfaces, copies and driver memory vary.
- [Explosions](../site/src/blast.js) use the recorded simulation’s effect position and age. Deterministic velocities give Pier Zero rising smoke and arcing fragments, while Starwake gets a flattened plasma front and straight trajectories. At most 24 streaks per ordinary blast share a 96-streak frame budget. The dedicated tank and drum fragments keep their existing paths. Deck light goes behind actors. [Warnings and sights](../site/src/view.js) follow the effect pass on the unshaken sight plane.
- **Reduced motion** holds the dock weather and orbital scenery still within a stage, skips transient deck light and replaces expanding bursts with a stationary ring and glow. Dock travel, target motion and attack timers still convey gameplay. Sound, input mapping, the 120 Hz simulation, scoring, run/1 through run/6 and the offline reader are unchanged.

## Measuring warning contrast

[Browser probes](../tests/visuals.py) sample the final frame before WebP compression. Each cell gives **stroke matches / matches with a dark edge**. The second count is a subset of the first. Both conditions use 8-bit RGB. Each channel must be within 65 of the intended stroke and each outside channel below 80. The test requires at least 95% stroke and 80% backed matches in the current build.

| Cue and sample count | Width | Baseline full and reduced | Current full | Current reduced |
| --- | ---: | ---: | ---: | ---: |
| Heavy · 100 | 1280 | 100 / 35 | 100 / 92 | 100 / 92 |
| Heavy · 100 | 960 | 100 / 39 | 100 / 93 | 100 / 93 |
| Mine · 100 | 1280 | 99 / 13 | 99 / 88 | 99 / 88 |
| Mine · 100 | 960 | 92 / 23 | 98 / 98 | 100 / 99 |
| Eclipse · 400 | 1280 | 400 / 168 | 400 / 400 | 400 / 400 |
| Eclipse · 400 | 960 | 400 / 172 | 400 / 400 | 400 / 400 |

The probes follow the filled portion of the heavy’s timer at 530 and the Bomber mine at 390. Outside offsets are 3.8 and 3 sight units. Eclipse uses four vertical edges at 5785, every three units from y = 265 through 562 with a four-unit offset. Samples can share a pixel. The measurements cover these cues and intervals only. They cannot measure response time, all overlaps or accessibility on a physical display.

The first 960-wide mine pass kept a two-unit stroke over darker backing. Colour matches fell from 92 to 88. Widening the stroke to three units when the ship is outside the landing circle restored it without moving its centre or changing the 48-unit landing radius. The [existing impact tests](../tests/impact.py) also check recoil and beam placement.

| Reduced motion · Aurora Belt | Reduced motion · Eclipse |
| --- | --- |
| ![Stationary ice behind mine and projectile warnings](visuals/belt-reduced.webp) | ![Both mirrored beam lanes and the ship between them](visuals/eclipse-reduced.webp) |

## Timings

Headless Chromium 161.0.8219.4 on Linux 7.0.0-48-generic, AMD Ryzen 9 5950X, Canvas 2D with GPU disabled, 1280 × 800 viewport, 1280 × 720 internal or two 960 × 540 canvases. The [driver](../tests/benchmark.py) reads the same input streams into separate simulation readers and alternates which build goes first each tick. Each window warms for 12 ticks and measures 120. The table uses the second pass. Times include simulation, drawing and synchronous one-pixel readback. They exclude display presentation and frame pacing.

**Milliseconds, median / p95 / p99 / maximum.** Counts are peak visible targets, active bolts, effects and ordinary streaks per view. The peaks may fall on different ticks. They exclude sky dust, weather, smoke and dedicated fragments from the streak count.

| Window · start tick | PR #6 | RSL-R005 | Targets / bolts / effects | Streaks before → after |
| --- | --- | --- | ---: | ---: |
| Dense dock · 6760 | 8.0 / 8.8 / 10.5 / 11.0 | 5.3 / 7.5 / 8.0 / 8.9 | 6 / 0 / 7 | 52 → 48 |
| Kiln Walker · 4670 | 6.9 / 7.4 / 7.6 / 8.0 | 5.4 / 6.4 / 6.8 / 6.9 | 4 / 0 / 5 | 26 → 24 |
| Formation · 490 | 5.7 / 8.2 / 8.2 / 8.4 | 5.4 / 7.9 / 8.1 / 8.3 | 5 / 4 / 1 | 0 → 0 |
| Eclipse · 18700 | 6.1 / 6.3 / 9.6 / 9.9 | 5.5 / 6.0 / 9.1 / 9.2 | 3 / 2 / 7 | 26 → 24 |
| Explosions · 2230 | 5.0 / 5.3 / 8.7 / 12.4 | 4.8 / 5.2 / 8.0 / 10.7 | 3 / 0 / 11 | 78 → 72 |
| Weapon swaps · 240 | 5.7 / 6.2 / 9.2 / 15.8 | 2.4 / 2.6 / 5.4 / 10.2 | 2 / 0 / 0 | 0 → 0 |
| Paired Eclipse · 18700 | 7.8 / 8.2 / 9.0 / 11.2 | 7.2 / 7.5 / 7.7 / 10.8 | 3 / 2 / 7 | 26 → 24 |
| Breakwater approach · 24 | 5.0 / 5.2 / 5.3 / 6.1 | 5.9 / 6.6 / 6.8 / 7.0 | 0 / 0 / 0 | 0 → 0 |
| Aurora Belt · 320 | 6.7 / 9.0 / 9.4 / 9.5 | 6.1 / 8.4 / 9.3 / 9.4 | 5 / 7 / 1 | 0 → 0 |
| Tank · 470 | 8.9 / 10.0 / 10.6 / 10.7 | 4.8 / 7.4 / 7.9 / 8.0 | 4 / 0 / 6 | 26 → 24 |
| Burst · 590 | 7.7 / 8.6 / 9.3 / 10.7 | 4.1 / 6.8 / 7.2 / 7.4 | 3 / 0 / 6 | 52 → 48 |
| Shutter · 620 | 8.7 / 10.0 / 12.9 / 13.9 | 3.9 / 6.9 / 7.6 / 7.7 | 2 / 0 / 4 | 0 → 0 |
| 100 reverse seeks | 0.3 / 0.9 / 1.2 / 1.2 | 0.3 / 1.0 / 1.6 / 1.9 | — | — |

<details>
<summary>Drawing and simulation breakdown in milliseconds</summary>

| Window | Draw before | Draw after | Reader before | Reader after |
| --- | --- | --- | --- | --- |
| Dense dock · 6760 | 8.0 / 8.8 / 10.5 / 11.0 | 5.3 / 7.5 / 8.0 / 8.9 | 0.0 / 0.1 / 0.1 / 0.3 | 0.0 / 0.0 / 0.1 / 0.1 |
| Kiln Walker · 4670 | 6.9 / 7.4 / 7.6 / 8.0 | 5.4 / 6.4 / 6.8 / 6.9 | 0.0 / 0.0 / 0.1 / 0.1 | 0.0 / 0.1 / 0.1 / 0.1 |
| Formation · 490 | 5.7 / 8.1 / 8.2 / 8.4 | 5.4 / 7.9 / 8.1 / 8.2 | 0.0 / 0.1 / 0.1 / 0.1 | 0.0 / 0.1 / 0.1 / 0.1 |
| Eclipse · 18700 | 6.1 / 6.3 / 9.6 / 9.9 | 5.5 / 6.0 / 9.1 / 9.2 | 0.0 / 0.1 / 0.1 / 0.1 | 0.0 / 0.0 / 0.1 / 0.1 |
| Explosions · 2230 | 5.0 / 5.3 / 8.7 / 12.4 | 4.8 / 5.2 / 8.0 / 10.7 | 0.0 / 0.1 / 0.1 / 0.1 | 0.0 / 0.1 / 0.1 / 0.1 |
| Weapon swaps · 240 | 5.6 / 6.2 / 9.2 / 15.8 | 2.4 / 2.6 / 5.4 / 10.1 | 0.0 / 0.1 / 0.1 / 0.1 | 0.0 / 0.1 / 0.1 / 0.1 |
| Paired Eclipse · 18700 | 7.8 / 8.2 / 9.0 / 11.2 | 7.2 / 7.5 / 7.7 / 10.8 | 0.0 / 0.1 / 0.1 / 0.1 | 0.0 / 0.1 / 0.1 / 0.1 |
| Breakwater approach · 24 | 5.0 / 5.2 / 5.3 / 6.0 | 5.9 / 6.6 / 6.7 / 7.0 | 0.0 / 0.0 / 0.1 / 0.1 | 0.0 / 0.1 / 0.1 / 0.1 |
| Aurora Belt · 320 | 6.6 / 9.0 / 9.4 / 9.5 | 6.0 / 8.4 / 9.3 / 9.4 | 0.0 / 0.1 / 0.1 / 0.1 | 0.0 / 0.1 / 0.1 / 0.1 |
| Tank · 470 | 8.9 / 10.0 / 10.6 / 10.7 | 4.8 / 7.4 / 7.8 / 8.0 | 0.0 / 0.1 / 0.1 / 0.1 | 0.0 / 0.1 / 0.1 / 0.1 |
| Burst · 590 | 7.7 / 8.6 / 9.3 / 10.7 | 4.0 / 6.8 / 7.2 / 7.4 | 0.0 / 0.1 / 0.1 / 0.1 | 0.0 / 0.1 / 0.1 / 0.2 |
| Shutter · 620 | 8.7 / 10.0 / 12.9 / 13.9 | 3.9 / 6.9 / 7.4 / 7.7 | 0.0 / 0.1 / 0.1 / 0.1 | 0.0 / 0.1 / 0.2 / 0.4 |

</details>

All twelve windows kept their target, bolt and effect counts. The paired window includes both draws. Reader time includes advancing the simulation. A displayed 0.0 is below the measurement resolution. The reverse test seeks from 19,500 towards the start in 130-tick jumps. Heap after forced collection across both builds was 1,117,980 bytes before measurement, 4,026,764 after the first pass and 4,181,244 after the second. This short shared-heap check cannot establish long-session stability.

Eleven medians fell. **Breakwater approach increased from 5.0 to 5.9 ms** while moving scenery still needs projection on each frame. Reverse-seek p95 also rose from 0.9 to 1.0 ms in this sample. No reader code changed. Small differences need replication. The results describe one machine with variable load.

Two discarded approaches helped narrow the cost. An early version repainted a full-screen gradient every frame. Separate processes also showed substantial run-to-run variation. The final comparison uses interleaved frames, and the sky now carries its shading in the cached layer. In an earlier paired test, rotating a translucent bitmap for each shard cost 9.3 ms median in Aurora Belt against 7.6 ms on the merge. Drawing the faces directly with fewer distant details brought that window below its paired baseline.

## Optional WebGL 2 experiment

The [test adapter](../tests/acceleration.py) changes the actor raster function in a local Playwright response. The [shaders](../tests/gl-bake.js) transform the same mesh with its yaw, pitch, bank, lens and two-sided light. They depth-test into a transparent buffer, then copy the plate to the normal Canvas 2D cache. The test warms the shaders and vertex buffers first. It then clears actor images, renders a full frame and renders it again with warm actor images. The two routes alternate order for 24 rounds per state. All draws include readback. This is a separate test from the GPU-disabled run.

Chromium reported **ANGLE, Vulkan 1.3.0, SwiftShader Device (Subzero)**. This is software rendering. Numbers are median / p95 milliseconds. Triangles count submitted faces on a cache miss. Changed pixels have an absolute difference above eight in at least one RGB channel in the final 921,600-pixel image.

| Scene · tick | Triangles | Software miss | GL miss | Software hit | GL hit | Pixels changed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Pump · 530 | 5,264 | 13.7 / 17.6 | 17.4 / 19.2 | 4.6 / 6.1 | 4.6 / 5.5 | 446 |
| Dock · 6760 | 5,128 | 11.0 / 12.2 | 15.2 / 16.7 | 2.8 / 2.9 | 2.8 / 3.6 | 0 |
| Belt · 390 | 5,032 | 13.8 / 29.4 | 26.6 / 27.7 | 5.5 / 6.2 | 5.5 / 6.0 | 315 |
| Eclipse · 18700 | 2,784 | 8.6 / 9.4 | 9.9 / 11.2 | 5.2 / 5.4 | 5.2 / 5.8 | 69 |

The experimental bake had a higher median on every miss and produced different pixels in three scenes. **Keep the software renderer.** Both distributions omit the experiment. A future hardware test should inspect edge and depth differences, transfer cost, device loss and memory before proposing a runtime option.

## Regression record

- Local Bun 1.4.5 passed 200 tests and 15,901 assertions, up from 198 and 15,884 on the merge. Nine 1,000-case seeded sequences passed. All 84 Arcade, Recruit and Expert pilot JSON comparisons across the supported starts of formats 1–6 were byte-identical and verified. The two standard campaign receipts were Pier Zero at 8,308 ticks and 66,045 points, Starwake at 19,609 ticks and 60,690 points. All eight example files and a 72,000-tick run verified.
- The three 24-seed sweeps matched the archive byte for byte. Standard cleared 1,125/1,152, coordinated 1,117/1,152 and Pier demolition 573/576. Expert Osprey retained 13/24 basic and 24/24 defensive on standard. All 192 holdout rows, the spacing experiment, 36 coordinated encounter rows and 36 pressure openings matched too. These are synthetic pilots.
- Chromium passed the seven existing browser scripts, including project-relative HTTP, disconnected standalone HTML, both full campaigns, local Review, control mapping, emulated touch, fullscreen, five speeds, denied storage and simulated audio interruption. The new checks compared eight scenes × two sizes × two motion settings after eviction and replay rewind. Each render left the simulation unchanged. Reduced images matched with shake on and off. The two sampled reduced backgrounds held still between 300 and 370 while full motion changed.
- The local standalone HTML grew from 2,564,395 to 2,572,950 bytes (+8,555). Builds from two working directories produced the same SHA-256, `a29e589f292037f53b152c0c218f0154e5764911694b23a220312268f589fcd7`. The Foundry subset check passed. The screenshots here stay outside both distributions.

## Sources and remaining checks

Read-only design references from QSOLKCB, Trent Slade and contributors, Apache-2.0 in each root LICENSE. The new scenery, effects and test shaders were written locally. Existing distribution revisions and licences remain in [NOTICE](../NOTICE).

| Repository and revision | Path | Application |
| --- | --- | --- |
| GameTricks `ad094e81cc852d97cd3019310a4c0884a75725bb` | src/spatial.js | Project depth along the pier and keep the sight plane independent. |
| 3DLab `964a4c024b604c30861496ca7cb14cc8d0416ad1` | site/src/lighting-render.js | Separate baked static surfaces from actor contact shadows. Use painted approximations in Canvas 2D. |
| Outruin3D `c228378d71d8583a147c96bb0abe7635e36814a5` | src/render.js | Reuse uploaded geometry by view in the bounded four-scene experiment. Release its buffers at the end. |

For a human playtest, show the Pump Station fork, then play Act III Starwake muted in both motion settings. Ask the player to identify the heavy’s firing window, the mine’s landing point and the safe gap before Eclipse fires. Record misses and comfort separately from pixel matches. Physical mouse and touch latency, phones, integrated GPUs, sustained memory use, speaker playback, Firefox, Safari and live Pages deployment remain [open checks](../ROADMAP.md#open-qualification).
