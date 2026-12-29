# RSL-R002 · The Art of Impact

**What did the shot hit, and what will hit me next?** Pier Zero now leaves its answer at the contact point. Starwake separates a ship tracking the player from a shot already committed to a destination. Both games use the same cues in play and in silent Review.

The starting revision was [eaf4c45](https://github.com/QSOLKCB/RailShooterLab/commit/eaf4c45af2b24190cd247a589c546ee16b8dd430), the merge of PR #3. The [RSL-R001 report](RSL-R001.md) and [v1.0.0 evidence](RELEASE-CHECKS.md) remain separate. This work introduces no new stages, rules, dependencies, remote assets or recording fields. Run versions 1–4 retain their rules and the simulation runs at 120 Hz. No release decision is implied.

## Pier Zero

| Polar Lift · before | Same input · after |
| --- | --- |
| ![Blocked shot before the change](impact/plate-before.webp) | ![Plate bracket, optic guide and recoil](impact/plate.webp) |

At Arcade input 450 in Act III, fire at (1135, 451). The frame above is state 454. The shield bracket and clank mean the shot stopped at the plate. Move the shot up to (1135, 409) and the Tern destroys the unit, earning 220 points plus 100 for the optic. The [boundary test](../tests/impact.test.js) finds the actual opening separately on each difficulty and fires on both sides.

| Optic · state 454 | Pump Station · state 296 |
| --- | --- |
| ![Optic diamond with kill and bonus scores separated](impact/optic.webp) | ![Ruptured tank and the surviving VTOL](impact/cell-296.webp) |

Start Act II and fire at (520, 451) on input 270. The cell is spent in state 271. Its glowing seams, fragments and smoke fade over 1.2 simulation seconds. The base persists until the wave leaves. No fragment enters collision detection. Repeated shots cannot retrigger the explosion. The waiting VTOL survives, and a separate controlled fixture places a courier inside the splash radius.

### What changed

- Previously the hit cross followed the next pointer sample for the lifetime of a hit timer. A plate could also share a sound with successful cover. [Resolution](../site/src/sim.js) now emits a contact per affected target with the volley number and coordinates. [Confirmation](../site/src/impact.js) shows only the latest volley. White cuts, a gold diamond, a bracket, dashes and a lock distinguish hit, optic, plate, miss and shielded core. A scatter volley can report both a plate and a hit while earning just one hit. Version 3 plate credit retains its historical value and gets a separate Review label.
- Damage, cover and shield absorption capture the actual incoming source before it disappears. A directional arc points toward the attacker. The badge names area attacks instead of inventing a bearing. Later shots during protection cannot take credit for an earlier hit. Review diagnostics now include contact coordinates, defence origins and projected bolt arrivals.
- The [view model](../site/src/models.js), muzzle and tracer use one pose. Each weapon has its own travel, climb and trace width. Switching during recovery drops the previous tracer. The hit-test plane stays fixed. Frame inspection caught a kill score overlapping the optic and a tutorial covering a live formation warning. The score now sits to the side and the introductory tip yields during incoming fire.

## Starwake

| Eclipse · before | Same lock · reduced motion |
| --- | --- |
| ![Two earlier Eclipse bands](impact/eclipse-before.webp) | ![Slashes, mirror chevrons and separate hull and sight](impact/eclipse.webp) |

At state 5785 of the [synthetic fixture](../tests/impact.py), the forward sight is at (640, 305) and the hull at (640, 441). The original and reflected bands remain at x = 340 and 940. Each extends 91 units either side. The simulation uses strict interior distance. A centre lock shows one warning. Slashes and chevrons pulse in opposite phases with full motion. Reduced motion retains both patterns and the charge bars. Parallax uses the same bounds across the hull’s altitude.

![Forked wind-up, slow mine and fixed landing rings in Aurora Belt](impact/salvo.webp)

During wind-up, a Lancer shows a fork. A Bomber adds a mine between the two points. From launch the [renderer](../site/src/orbit.js) uses the final integrated bolt position, including any overshoot, for its 48-unit landing ring. The inner ring marks the slower mine. Warnings are drawn after the explosions. The hull dot marks the collision point. In the latter half of travel, EVADE warns if a bolt would reach the current hull position after protection expires, even with time left on the roll bar. Tests cover the final protected and first exposed samples, mirrored damage and the launch limits for departing ships.

**Motion** defaults to the operating system preference. Full and Reduced can be selected explicitly. Reduced suppresses shake, recoil, roll spin, scattering particles, the red damage wash and bright beam cores. It lowers banking and removes thruster flicker. The underlying rail, steering, targets and progress indicators continue moving. Settings preserve the separate camera shake preference. Review stays silent and steady.

## Attack spacing experiment

[Run the paired trial](CHECKS.md#rsl-r002-qualification) on Act III. Five fixed steering rates, held fire and periodic rolls give 5,513 ticks per trace through the eight formations. Both members receive identical controls. Only [the test harness](../tests/spacing.js) delays a competing Lancer or Bomber before wind-up, one tick at a time in formation order. A ship already tracking keeps its appointment. At high difficulty ships can appear with less than a full wind-up left.

Each cell shows current timing → trial timing across five paths. Launches count volleys. Overlap counts ticks with at least two specialist wind-ups. The gap is the smallest observed value of the widest horizontal opening at hull altitude, treating all active destinations as simultaneous. It ignores vertical escapes, arrival order and travel time. Damage counts hull points lost.

| Preset | Launches | Overlap ticks | Minimum gap | Damage | Warning ticks per launch | Ticks unable to fire |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Recruit | 154 → 154 | 65 → 0 | 190.4 → 182.9 | 5 → 5 | 78 → 78 | 25,116 → 25,116 |
| Arcade | 218 → 214 | 1,442 → 0 | 210.6 → 190.2 | 2 → 1 | 78 → 78 | 25,116 → 25,116 |
| Expert | 296 → 283 | 3,412 → 169 | 191.9 → 205.2 | 2 → 2 | 76–78 → 76–78 | 25,116 → 25,116 |

**Keep the current schedule.** The trial narrowed the gap on eight of fifteen paths. At Expert rate 1.13, overlap fell from 589 to 59 ticks while damage rose from zero to one. Some volleys disappeared. Firing lockout here counts weapon recovery on held-fire ticks. These runs establish neither unavoidable damage nor human fairness. Any future rules change needs versioned playback and human trials.

## Qualification

[Commands and fixtures](CHECKS.md#rsl-r002-qualification) reproduce the comparison. Local runs used Bun 1.4.5 on Linux x86-64. Automated results follow.

- 162 baseline tests and 174 updated tests passed. Four runs of 1,000 seeded replay and seek checks covered the full, Original, Act II and Act III starts. Both one-tick pairs and the 72,000-tick boundary recording verified.
- Both full Arcade pilot JSONs matched the starting revision byte for byte. Pier Zero cleared in 8,308 ticks with 66,045 points. Starwake cleared in 19,609 with 60,690. The aggregate sweep output matched across 1,152 trials (1,125 wins). All 192 holdout rows also matched (185 wins). Expert Osprey remained 13/24 basic and 24/24 defensive.
- Headless Chromium checked source HTTP, a local Pages-style mount, a disconnected file, imported recordings, legacy playback, emulated touch, fullscreen, disabled storage and all five speed settings. The precision checks covered 135 mouse and 18 touch presses. Twenty additional tracer checks exercised four weapons at the centre and corners under recoil. Eleven synthetic captures reproduced after a rewind. The test compares PNGs before saving WebP review copies.
- All 24 Web Audio effects produced nonzero individual samples in 48 kHz mono offline buffers. Mute produced zero and simulated interruption exercised resume. Speaker output, real recovery, comfort and physical latency remain untested.
- The standalone HTML grew from 2,520,072 to 2,531,172 bytes. Local builds from two working directories had identical SHA-256 hashes. The [Foundry importer](../tools/foundry.py) verified the eight existing source files. Artwork and [attribution](../NOTICE) are unchanged.

### Headless performance

The [benchmark](../tests/benchmark.py) ran the two revisions back to back on a Ryzen 9 5950X, Linux x86-64, Chromium 161.0.8219.4 with GPU disabled. Viewport 1280 × 800, Canvas 2D at 1280 × 720 or two 960 × 540 views. Each window uses 12 warm-up and 120 measured frames. The table uses the repeat pass with pixel readback, in milliseconds, ordered median / p95 / p99 / maximum. The last row measures 100 reverse seeks.

| Window | Before | After |
| --- | --- | --- |
| Dock | 8.7 / 10.6 / 12.6 / 15.3 | 8.5 / 10.9 / 13.4 / 13.4 |
| Kiln Walker | 7.5 / 8.4 / 9.3 / 9.5 | 7.9 / 9.1 / 9.8 / 11.2 |
| Formation | 6.0 / 8.2 / 9.0 / 9.2 | 6.7 / 8.9 / 9.4 / 10.3 |
| Eclipse | 6.4 / 7.8 / 10.1 / 10.4 | 6.6 / 8.0 / 10.5 / 11.1 |
| Blasts | 5.6 / 6.5 / 9.1 / 9.2 | 5.3 / 6.1 / 9.4 / 9.5 |
| Switch | 6.3 / 7.4 / 12.6 / 14.1 | 6.2 / 6.8 / 9.3 / 21.4 |
| Paired | 8.3 / 9.3 / 10.3 / 11.3 | 8.6 / 9.6 / 10.6 / 12.6 |
| Seek | 0.3 / 0.9 / 1.4 / 1.7 | 0.4 / 0.9 / 1.6 / 1.7 |

The repeat pass showed higher formation and paired medians and a 21.4 ms switch outlier. Final collected JavaScript heap was 2,307,856 bytes before and 2,375,332 after. These short samples cannot establish long-session memory behaviour or display pacing. Physical mouse, touchscreen, speaker, headphone, low-power GPU, Firefox, Safari and live Pages checks remain open in the [roadmap](../ROADMAP.md#open-qualification-after-rsl-r002).
