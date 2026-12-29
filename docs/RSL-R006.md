# RSL-R006 — The Armoury

**What will one point buy on the weapon in my hands?** Select Kingfisher K7 on the Starwake poster. It fires every 27 ticks. Tap Capacitor, then **Test fire**. The interval falls to 24 ticks. A second rank takes it to 21. Switch to Puffin with those ranks still selected and compare 35 ticks with its stock 46.

The baseline is the [PR #7 merge](https://github.com/QSOLKCB/RailShooterLab/commit/0e0d3986fe829da8c7b94318415ad3979202d3db) at `0e0d3986fe829da8c7b94318415ad3979202d3db`. Implementation and tests at `8eb974bcd82fe6555969e7d435581f0f6729b642`. [Reproduction commands](CHECKS.md#rsl-r006-qualification) use local synthetic runs.

![Starwake Armoury with Kingfisher selected and three next-rank comparisons](armoury/star-menu.webp)

## Before launch and in a run

- Turn the model with the arrows in 15° steps. Pick any ranks, switch weapons or **Reset mods**. A new run starts with the saved weapon and zero ranks. Original retains its original equipment.
- **Test fire** steps a fresh simulation of the chosen opening wave. It advances 300 ticks, then holds fire for 120 ticks at normal game speed with the selected ranks. Reduced motion shows only the first resolved shot. The sample tracks a visible hostile, plays the existing weapon cue when enabled and draws the combat scene with a shot counter. Select **Show model** to return. Changing equipment or closing the view ends the sample.
- In a run, press **U**. Pier shows the selected magazine including pending Magazine ranks. A swap waits for the active reload. Each track shows the current value and what the next point would change. **Undo last** removes one pending purchase, even after returning to pause and reopening the menu. Resume commits the remaining commands on the next tick. There are no refunds for spent points.
- The [preview](../site/src/armoury.js) has separate inputs, ranks, clock and canvas. It never appends to a recording or updates personal bests. The campaign owns its playhead and purchase queue. Test fire demonstrates the opening wave and excludes a paused run's temporary supplies, damage, ammo and cooldowns.

## Eight profiles at play scale

| Campaign | PR #7 | RSL-R006 |
| --- | --- | --- |
| Pier Zero | [![Previous Pier materials at both sizes](armoury/pier-before.webp)](armoury/pier-before.webp) | [![Four new Pier finishes at both sizes](armoury/pier.webp)](armoury/pier.webp) |
| Starwake | [![Previous pale wing mounts](armoury/star-before.webp)](armoury/star-before.webp) | [![Teal, amber, violet and green wing mounts](armoury/star.webp)](armoury/star.webp) |

Open a sheet at native size. Each row shows the independent Foundry extrusion, the game's thumbnail, then unscaled crops of the same state at tick 240 from 1280 × 720 and 960 × 540. The reference uses the selected part groups and original palette with the lab lens and rasterizer. Starwake replaces stocks and grips with mounts, so this comparison covers the retained pieces. Tiny details such as the lamp divisions are easier to see on the turntable.

The [Foundry handoff](https://github.com/QSOLKCB/WEAPON-MODEL-FOUNDRY/blob/4b53549ec576ed1c095efe66a33c7982f807aa0e/handoff/002A/model.py) and [art](https://github.com/QSOLKCB/WEAPON-MODEL-FOUNDRY/tree/4b53549ec576ed1c095efe66a33c7982f807aa0e/art) are pinned at `4b53549ec576ed1c095efe66a33c7982f807aa0e`, Apache-2.0, Trent Slade and contributors, QSOL-IMC. [NOTICE](../NOTICE) records the adaptations. [The importer](../tools/foundry.py) verifies all eight source digests. The generated subset is unchanged.

[Foundry](../site/src/foundry.js) adds two shoulder rings on broad central shells. Thin appliqués stay flat. Enamel, edge trim, slot lights and silhouette differentiate equipment. [The software renderer](../site/src/mesh.js) keeps the six-million-pixel bitmap budget. It bakes an angle on demand. [Model projection](../site/src/models.js) follows the sight, barrel and canted wing positions through recoil, bank and roll. A change of slot suppresses the previous weapon's flash.

| Weapon | Triangles before → after, one model | Ready interval in ticks, stock / rank 1 / rank 2 | Visual cue |
| --- | ---: | ---: | --- |
| Tern P4 | 1,316 → 1,624 | 19 / 19 / 19 | Sand finish, asymmetric flare |
| Swift S6 | 1,312 → 1,580 | 14 / 14 / 14 | Blue steel, split flash |
| Heron H8 | 1,336 → 1,548 | 41 / 41 / 41 | Oxide red, three lobes |
| Peregrine S9 | 844 → 980 | 62 / 62 / 62 | Lilac rail, long spike and ring |
| Ibis I8 | 596 → 824 | 12 / 11 / 9 | Cyan vanes, paired pulses |
| Osprey R7 | 636 → 836 | 15 / 13 / 11 | Amber bow, three lanes |
| Kingfisher K7 | 736 → 988 | 27 / 24 / 21 | Violet fork with an open gap |
| Puffin P6 | 904 → 1,116 | 46 / 41 / 35 | Green emitter ring, heavy trace |

Intervals use Magazine or Capacitor ranks. Magazine changes capacity alone. Pier reloads require 75, 60 or 46 ticks of cover. Starwake roll cooldowns take 222, 180 or 138 ticks. [Shared timing functions](../site/src/arsenal.js) preserve the format 3 overrides, Overdrive multiplier and firing order. The menu uses whole ticks at 120 Hz before converting to game milliseconds. Per-rank effects on continuous intervals can round to different numbers of ticks.

**The same input at tick 240, shown at state 241.** Each sheet runs slots 1–4 in reading order. Aim is fixed at (640, 286). Pier deliberately misses to isolate the discharge. Starwake shows the existing beam and impact patterns. Only presentation changed.

![Four Pier discharges with a fixed sight](armoury/pier-volley.webp)

![Four Starwake discharges at the same formation](armoury/star-volley.webp)

## Upgrade choices

[Six orders](../tests/orders.js) × eight weapons × twelve seeds (6741–6752) gave 576 full Expert runs. Each defensive pilot finished two ranks of a track before moving to the next one. All cleared and reached full rank. The first purchase resolved on ticks 560–789 in Pier and 877–1,087 in Starwake. Each row pools 96 runs, including both orders for the other two tracks.

| First track | Median finish tick | Mean damage taken | Mean reloads or rolls |
| --- | ---: | ---: | ---: |
| Magazine | 8,368 | 0.79 | 13.62 reloads |
| Speed loader | 8,277 | 0.81 | 16.70 reloads |
| Pier plating | 8,515.5 | 0.82 | 16.78 reloads |
| Capacitor | 19,247 | 1.40 | 9.24 rolls |
| Thrusters | 19,522.5 | 1.27 | 10.98 rolls |
| Starwake plating | 19,522.5 | 1.52 | 10.38 rolls |

Magazine saved reloads while Speed loader gave the lower median time in this sample. Thrusters led to more rolls and lower average damage than Capacitor. Plating increases hit points, so damage alone cannot capture its value. The clear rate saturated under this policy. No change to weapon strength, point cost or supply placement follows from these runs.

The original 24-seed Expert sweep on standard rules again gave Osprey **13 basic and 24 defensive clears**. Swift and Puffin each cleared 24 under both policies. Their defensive wins averaged 64.7 and 157.2 game seconds respectively. Sweeps for formats 4, 5 and 6 matched the archived output byte for byte, as did the 192 holdout rows, encounter, spacing and pressure checks.

## Frame costs

Headless Chromium 161.0.8219.4 with GPU disabled, Linux x86-64, Ryzen 9 5950X, Canvas 2D and the software mesh pass. Viewport 1280 × 800. The [paired benchmark](../tests/benchmark.py) alternated the first renderer each tick. The repeat pass measures 120 ticks after 12 lead-in frames per window. Each frame includes reader, render and pixel readback. Single views are 1280 × 720, pairs are two 960 × 540 draws. Values are milliseconds in median / p95 / p99 / worst order.

| Window at ticks 240–359 | PR #7 | RSL-R006 |
| --- | --- | --- |
| Pier switch | 5.5 / 6.6 / 12.2 / 15.4 | 5.6 / 6.7 / 12.4 / 13.4 |
| Pier held fire | 7.6 / 11.4 / 13.2 / 16.6 | 7.3 / 11.3 / 12.3 / 12.6 |
| Starwake held fire | 9.6 / 11.2 / 15.9 / 27.4 | 9.5 / 11.0 / 19.5 / 20.9 |
| Pier held fire, pair | 8.4 / 13.5 / 14.3 / 14.3 | 8.5 / 13.6 / 14.6 / 15.4 |
| Starwake held fire, pair | 11.2 / 14.1 / 14.8 / 15.1 | 11.6 / 14.3 / 15.0 / 16.1 |

Simulation p95 was 0.1 ms in those five windows. Drawing dominated. The Starwake pair cost 0.4 ms more at the median. The single Starwake p99 increased even as its maximum fell. An earlier iteration reached 25.1 ms in that window. Outside switching, the final Eclipse repeat peaked at 41.1 ms versus 21.5 before. Host timing varied between passes. This is insufficient evidence of a sustained display rate.

Reverse seeks across 100 samples changed from 0.4 / 1.0 / 1.6 / 2.1 to 0.4 / 1.3 / 2.3 / 2.8 ms. Combined JS heap after collection was 1,128,840 bytes before, 5,823,240 after warmup and 5,942,300 after repeat. That excludes some native canvas memory and cannot rule out a leak. The optional GL bake used SwiftShader and stayed in tests. Cold fleet medians were 16.1 ms software and 29.5 ms GL.

## Corrections and checks

| Reproduction | Finding and fix | Regression |
| --- | --- | --- |
| Hold Tern on a ready weapon | The menu rounded the 156 ms design delay. The next shot actually arrives 19 ticks later, about 158 ms. Show the resolved interval. | [Cadence](../tests/armoury.test.js) checks every weapon, rank and preset against simulation steps. |
| Compare idle Tern and level Ibis at native scale | A common centreline ignored offsets in the mesh. Projecting the actual port moved the Tern origin 17.25 pixels and the right Ibis origin 11.88 pixels. Aim and collisions stayed fixed. | Check the end face or fork, then [trace the rendered lines](../tests/armoury-frames.js) through steering and recoil at both sizes. |
| Turn Tern three steps | Reusing the thumbnail lens clipped the grip. A fixed 760 focal length now covers every turntable angle. | All 192 views have clear borders. |
| Resume from test fire and use the wheel | An early build kept a second canvas in the closed dialog. Dispose the preview on exit and ignore callbacks for detached views. | [Browser checks](../tests/browser.py) find one game canvas and only the intended purchase at input tick 960. |

Bun 1.4.5 passed 218 tests with 16,382 assertions. Nine stress suites covered 9,000 seeded recordings. Eighty-four pilot files spanning formats 1–6 were identical to the baseline and verified with the current reader. The eight synthetic examples, full runs and the 72,000-tick case replayed locally. The standalone build grew from 2,573,033 to 2,584,642 bytes (+11,609). Two builds from different working directories matched.

Chromium exercised the source, project-relative Review and offline file, both motion settings, emulated touch, keyboard, pointer, full campaigns, warnings and rewind. Small viewports scroll vertically. Still open are physical phone reach, monitor latency, speaker and headphone checks, and human recognition of the small mounts under fire. Rotate the starting slot across players, ask which mod they bought first and why, then compare warnings missed, reinforcements and clears against the same route. Keep player recordings local.
