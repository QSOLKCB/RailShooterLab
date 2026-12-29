# RSL-R009 · The Flight Envelope

**At tick 5,836 both hulls are inside Parallax’s sweep. Can either still climb out?** A needs three more units of travel to reach the edge. B needs eleven. Pointer steering can climb eight units in one tick. A escapes. B spends a shield.

[PR #10](https://github.com/QSOLKCB/RailShooterLab/pull/10) merged at `d44399a438775c9ff27aae80ae1b4e5683c097ff`. Implementation and tests through `e8f99509acede02ce282a7af4354fd5af5b0134d`. The comparison uses that archived merge, the original 120 Hz rules and synthetic Arcade runs. No simulation or recording version changed.

## Try the four flights

Open **Review → Flight Envelope**. Each pair starts paused one state before the deciding sample. **Mark** finds the lock, mine launch or repair appearance. **Steer** goes to the first changed command. Use **Last step**, advance once, then compare the results. **Compare motion** loads the same A recording twice and displays full and reduced motion side by side. **Compare inputs** restores the pair. These choices leave cabinet settings and scores alone.

![Parallax one step before impact. A has a vertical escape, B has none on either axis](flight/flight-sweep.webp)

| Flight | Mark | A input | Resolution | What B loses at that tick | Final score A / B |
| --- | ---: | ---: | ---: | --- | ---: |
| Parallax climb · Act II | 5688 | 5825 | 5837 | Shield | 42130 / 42130 |
| Eclipse crossing · Act III | 5688 | 5813 | 5837 | Shield | 21660 / 21410 |
| Belt mine · Act III | 337 | 695 | 701 | One hull | 19310 / 19310 |
| Repair ring · Full | 877 | 1239 | 1260 | One repair and 400 points | 59970 / 59570 |

Inputs start at zero. An input at n changes the state at n + 1. The [generator](../site/src/examples.js) finds the first matching encounter, projects the actual deadline and searches backwards over the final 48 inputs for the latest successful start of the chosen manoeuvre. Only the first steering sample differs through resolution. After that the normal pilot takes over. All eight runs clear.

- **Climb** · The sweep is centred at hull y 451. The upper edge is 360. A moves from 363 to 355 and B from 371 to 363. Both were inside throughout the 149 displayed warning states. The last movement resolves before impact.
- **Crossing** · The two lanes centred at x 580 and 700 overlap. The right edge is 791. A crosses to 796, B reaches 787. This comparison tests a rightward crossing. Turning left is a different experiment.
- **Mine** · Draw the next salvo away from the slow mine and return to its landing point. At tick 700 there are nine projectiles. A reaches x 694 and B reaches 685 at y 436. The mine lands near x 640.05 and y 436.07. The hit radius is 48.
- **Repair** · Both hulls are level with the pickup. A finishes 111 units from its centre and B finishes 120 away. The game requires strictly less than 112. A goes from five hull to six and scores 400. The other hull point would exceed capacity.

![Nine projectiles, a mine one tick away and the two possible steering outcomes](flight/flight-mine.webp)

## Reading the flight

The forward sight controls weapons. The white dot is the hull centre 136 units below it. A cyan chevron shows requested steering, while bank and exhaust show the ship responding. The [model](../site/src/models.js) deflects both plumes against the turn from the projected engine mounts. Reduced motion suppresses plume oscillation and roll spin and keeps the original moving collision centres.

The wave panel names the formation and numbers reserves. Darts carry swept gold fins. Orange bolts have outlined heads and tapered tails. Slow mines have pink spines and a second landing ring. **EVADE** shows the nearest currently hazardous beam or late projectile in game seconds, accounting for roll and immunity expiring before contact. A shield can be spent. The cooldown clock rounds up while recharging.

| PR #10 | RSL-R009 |
| --- | --- |
| ![Before. Formation, mine and repair](flight/flight-before.webp) | ![After. Dart fins, outlined projectiles, threat deadline and fixed pickup guide](flight/flight-after.webp) |

The two renderers received the same states at Belt mine ticks 390 and 700 and Repair ring tick 1,259. The original repair image travelled out from the screen centre and showed no deadline. The new guide stays at the actual pickup location and grows a rim inside the collection radius. Its label moves below the ring when the sight approaches. **Too far** uses the shortest possible distance after all remaining pointer steps. Aiming through the centre is sufficient. Steering, hazards and actually staying there are up to the player.

## Flight data

On an imported Starwake run, expand **Flight data**. Choose a formation to jump to its first peak projectile count. This counts all active bolts and mines during the wave, including leftovers. For example the spiral at 90 in Belt mine first reaches nine at 549. A beam segment reports the number of warning ticks outside all its marked bands, and a separate result. A repair records collection, a miss or interruption. Export **Events JSON** for `recordings[].flight` and the current `flightPlan` including its `vertical` alternative.

- The [map](../site/src/flight-review.js) spans hull x 70–1,210 and y 222–628. The white dot is the current hull. The cyan trail samples every four ticks over the previous second. The [recorder](../site/src/envelope.js) keeps at most 144,008 bytes of sampled coordinates per lane. Only segment summaries enter the flight log.
- The blue region gives pointer reach at the next deadline. Orange and pink shapes show committed danger areas, with the earliest arrivals highlighted. The green circle is a pickup. The reach box ignores collisions along the way. A displayed margin uses the current hull and the nearest edge among the next simultaneous impacts.
- The [planner](../site/src/routes.js) expands and subtracts reachable intervals in time order. A second pass exchanges the axes to check climbs and dives with x fixed. Both allow a one-unit clearance margin and use the exact projected landing samples, including old formats. **No route found** can still leave a diagonal escape, roll, shield, nova or a shot at the launcher. A tangency can work in play. These calculations exclude future shots and never steer the ship.
- Pointer and touch destinations can change the sight by up to 9 units horizontally and 8 vertically per tick. Keyboard steering moves 635/120 units per axis. Pointer deadlines can be too late for keys. All movement, bank response, firing intervals and collisions retain their earlier values. Debris, ice and station gates remain scenery.

![Eclipse on the same inputs in both motion settings](flight/flight-motion.webp)

## Exposure and Thrusters

The ordinary full Starwake pilot clears in 19,609 ticks. During its nine beam warnings the hull is outside for 401 of 1,283 displayed states. Count from the first warning state through the last state before resolution. A stopped attack contributes only the states actually seen. Damage from a bolt during a sweep belongs to the bolt.

| Encounter | Outside / warning ticks, then result |
| --- | --- |
| The Citadel | 94/149 clear, 0/149 shield, 35/91 stopped |
| Parallax | 126/149 clear, 0/149 shield, 0/149 immune after an earlier hit |
| Eclipse | 52/149 shield, 0/149 hull damage, 94/149 clear |

The [cooldown trial](../tests/flight.js) reuses the full pilot’s steering and firing commands. Press roll at input 15 and every 170 ticks thereafter. Buy only the requested Thrusters ranks as points become available at states 950 and 3,578. The table lists the final cooldown. Earlier rolls retain their original recovery time.

| Thrusters | Cooldown ticks | Accepted / rejected | Shots / hits | Damage | Score |
| --- | ---: | ---: | ---: | ---: | ---: |
| Stock | 222 | 58 / 58 | 703 / 537 | 2 | 60690 |
| I | 180 | 58 / 58 | 703 / 537 | 2 | 60690 |
| II | 138 | 105 / 11 | 703 / 537 | 1 | 60940 |

The test interval is shorter than the first two cooldowns. The extra accepted rolls cost no shots on this path. This one schedule cannot establish a preferred upgrade or justify changing steering speed.

## Cost and qualification

The [reproduction commands](CHECKS.md#rsl-r009-qualification) run both readers on eight complete flights and generate the screenshots and timings. [Benchmark](../tests/benchmark.py) results below use headless Chromium 161.0.8219.4 on Linux x86-64, Ryzen 9 5950X, GPU disabled. The viewport was 1280 × 800. Single views used Canvas 2D at 1280 × 720, paired views two 960 × 540 canvases. The driver alternated builds, warmed up 12 frames and timed 120 adjacent states per window twice. It includes a one-pixel readback. The optional Review maps and browser layout are outside the timer.

Repeat pass in ms, ordered median / p95 / p99 / maximum. Counts are peak projectiles / effects per view.

| Window and start | PR #10 | RSL-R009 | Counts |
| --- | --- | --- | --- |
| Formation 490 | 5.5 / 8.0 / 8.2 / 8.2 | 5.6 / 8.1 / 8.2 / 8.5 | 4 / 1 |
| Ice 320 | 5.9 / 8.5 / 8.9 / 11.6 | 6.1 / 8.7 / 9.2 / 18.0 | 7 / 1 |
| Mine 598 | 6.4 / 9.9 / 10.5 / 10.7 | 6.7 / 10.3 / 10.9 / 11.4 | 9 / 6 |
| Paired mine 598 | 8.2 / 9.0 / 9.7 / 16.2 | 8.6 / 9.4 / 10.6 / 21.5 | 9 / 6 |
| Repair 1160 | 5.3 / 7.6 / 7.8 / 11.4 | 5.5 / 7.7 / 8.0 / 11.6 | 2 / 5 |
| Eclipse crossing 5730 | 5.6 / 5.9 / 10.2 / 13.2 | 5.6 / 5.8 / 6.1 / 9.6 | 2 / 4 |
| Parallax 12175 | 4.9 / 5.5 / 5.7 / 5.7 | 4.9 / 5.5 / 5.6 / 5.7 | 1 / 6 |
| Eclipse 18700 | 5.9 / 6.2 / 6.6 / 6.9 | 6.0 / 6.4 / 11.8 / 14.5 | 2 / 7 |

Reader p95 was 0.1 ms in these branch windows. The two builds each took 0.3 / 0.8 / 1.1 / 1.3 ms for reverse seeks. With both builds loaded, forced-GC JS heap was 1,191,832 bytes initially, 6,279,592 after the first pass and 6,431,396 after repeat. This short test leaves prolonged memory use and physical frame pacing open.

- Bun 1.4.5 passed 244 tests on the merge, then 258 tests and 17,867 assertions on the branch. All nine 1,000-case replay groups passed. The [flight tests](../tests/flight.test.js) include beam clipping, simultaneous threats, reserve waves, expired protection, both axis limits, strict pickup edges and repeat seeking.
- 84 pilot files, all three balance sweeps at 24 seeds and offset 12, 192 holdout rows, 36 encounter rows, 36 pressure rows, 30 spacing rows and 576 order rows matched the archive. Standard Expert Osprey stayed at 13/24 basic and 24/24 defensive clears. Four PCM fixtures retained their hashes.
- The [flight browser test](../tests/flight.py) matched 80 lossless frames after rewind. It checked the comparisons, motion swap, independent lanes, import, diagnostics, storage and widths 390, 844, 960 and 1280 over a local project path and disconnected file. The existing campaign, cabinet, precision, impact, tactics, demolition, visuals, Armoury, sound, Review and guardian checks passed. The original visibility probes found 98–100 of 100 mine samples and 400/400 Eclipse edge samples at both sizes and motion settings.
- The standalone HTML grew from 2,634,892 to 2,657,266 bytes (+22,374). Two local builds matched SHA-256 `aa100618ea82f5e4ef3c052fe6daaa7f82f0f8101a330f84906141a70ef1e647`. All new art is local procedural Canvas work. No external assets, new dependencies or licence changes.

## Human playtest

Try the mine, repair gate and both beam crossings with sound muted. Ask the player to point to the collision centre, call the next threat and steer to safety. Repeat with full and reduced motion in opposite orders. Record command ticks, route choice, shield use, missed shots and any confusion between the sight and hull. Compare keyboard, pointer and physical touch. Human reaction times, low-power frame pacing, Firefox, Safari and real-device legibility remain unverified. Live Pages is a post-merge check.
