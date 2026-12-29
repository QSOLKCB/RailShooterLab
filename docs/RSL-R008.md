# RSL-R008 · The Six Guardians

**Can I come out of cover when the shield drops?** Against Kiln Walker the core opens at tick 5,197, then the shockwave arrives 52 ticks later. Against The Citadel a beam scheduled for 6,503 never lands. Its core goes down at 6,445. The new HUD and Review timeline show both outcomes.

This is development evidence against the [PR #9 merge](https://github.com/QSOLKCB/RailShooterLab/pull/9) at `45e2c8b6683e03cb2123414813a2b5e3ffa8e4f4`. Implementation and tests through `9c9398f6f4d90fd6c3f66f6fe4180f3bb4848190`. All examples are synthetic. Both campaigns, all six bosses, scoring, difficulty presets, the 120 Hz clock and recording formats 1–6 keep their rules.

## Try it

Open **Review → Six Guardians**, choose a portrait and expand **Guardian timeline**. Each portrait comes from the actual arrival frame of a complete Arcade run. Jump between **Last lock** and **Core open**. The core still has full health. **Core hit** goes to the first damage it actually took. Select an attack to see the warning and either its impact or the tick that stopped it. Switch on **Sound** and play through the break, or use **Inspect** to read component health and exact ticks.

![The Parallax altitude sweep with the guardian selector, component timeline and attack controls](guardians/guardian-tour.webp)

**Compare defence +1 tick** loads two completed runs, linked and paused on impact. Go to **Wind-up**, **Defence**, then **Impact**. Use **A only** or **B only** to inspect one lane. The timeline also works with local recordings, including losses, late starts and Original. It hides milestones that never occurred. The six generated comparisons are available from the tour. Opening files never generates alternate inputs for a private run.

![Icebreaker at the second shot with A behind cover and B one tick too late](guardians/guardian-pair.webp)

## Recorded phases

All entries are completed state ticks. In these two run/4 tours the core opens in the state immediately after the volley that destroys the last emitter. The volley itself still hits a locked core. Formats 1–3 can display the lock for one additional state. Review observes the recorded rule instead of assigning an unlock to the last emitter death.

| Boss | Arrival | Emitters down in order | Last lock | Core open | Core hit | Final hit |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| The Warden | 1845 | A 2200, B 2381 | 2380 | 2381 | 2419 | 2695 |
| Kiln Walker | 4912 | A 4978, C 5054, B 5197 | 5196 | 5197 | 5216 | 5530 |
| Icebreaker | 7782 | A 7915, B 8248 | 8247 | 8248 | 8267 | 8686 |
| The Citadel | 5514 | A 5713, B 5953 | 5952 | 5953 | 6001 | 6445 |
| Parallax | 11959 | A 12121, C 12301, B 12469 | 12468 | 12469 | 12505 | 13009 |
| Eclipse | 18523 | A 18757, B 19009 | 19008 | 19009 | 19045 | 19609 |

The [tour pilot](../site/src/examples.js) holds cover for the first Warden shot and rises between Icebreaker barrels. The ordinary pilot destroys a gun at 7,851 before its second shot due at 7,868. That run was useful for testing cancellation but could never illustrate the second impact. The modified Pier Zero tour scores 66,000 over 8,686 ticks. Starwake uses the ordinary Arcade pilot and scores 60,690 over 19,609 ticks.

## One tick later

For each encounter the generator finds an impact that cost health or a consumable shield, then replays the wind-up from a private state copy, moving the defensive input back until it succeeds. It repeats the campaign twice with the same non-defensive controls through impact and lets the pilot finish each run. Inputs start at zero. Input 6,232 advances to state 6,233. B starts one sample later. The phase table above belongs to the tour, so later ticks in the new pair can differ.

| Attack | Warning | A input | Impact | Effect on B compared with A | A / B final score |
| --- | ---: | ---: | ---: | --- | ---: |
| Warden gun B | 1902 | 2140 | 2149 | Loses one armour | 65880 / 65880 |
| Kiln shockwave | 5086 | 5240 | 5249 | Loses one armour | 66015 / 66015 |
| Icebreaker second shot | 8086 | 8123 | 8132 | Loses one armour | 66250 / 66000 |
| Citadel lane | 6084 | 6232 | 6233 | Spends a shield | 60690 / 60690 |
| Parallax sweep | 12529 | 12677 | 12678 | Spends a shield | 60690 / 60690 |
| Eclipse twin beam | 19093 | 19241 | 19242 | Loses one hull | 60940 / 60690 |

Nine successive cover samples put A at 60% and B at 53⅓% after eight samples. A block needs **more than 55%**. The Warden and Kiln comparisons also show a one-tick difference in reload progress. Icebreaker starts its second barrel on the first block and fires 46 ticks later. A finishes with four armour and B with three. All twelve pilots clear. A matching score can conceal a spent shield.

In the three flight comparisons A has 0.54 game seconds of roll protection on impact. B still has zero. The hull centres coincide in each pair. The hit test uses the hull dot 136 units below the sight and a strict distance below 91 units from the beam centre on its active axis. Eclipse tests both the original and reflected lanes. The tests try 90 and 91 units, and roll protection with one or two samples remaining.

## Matched frames

Each column uses the same verified states. Pier Zero shows ticks 2,113, 5,190 and 8,108. Starwake shows 5,801, 12,246 and 19,206. Open the sheets to inspect the full frames. These WebP captures are illustrations. The automated rewind comparison uses lossless canvas output.

| PR #9 | RSL-R008 |
| --- | --- |
| ![Earlier Warden, Kiln and Icebreaker](guardians/guardian-pier-before.webp) | ![Warden gun B, charging furnace and second barrel](guardians/guardian-pier-after.webp) |
| ![Earlier Citadel, Parallax and Eclipse](guardians/guardian-star-before.webp) | ![Vertical, horizontal and mirrored attack warnings](guardians/guardian-star-after.webp) |

| Encounter | What changed on screen |
| --- | --- |
| The Warden | Counterweights and rotary barrels frame the two guns. A separate charge clock names the next gun. |
| Kiln Walker | Furnace stacks and pistons follow the slam. The clock stays above cover and shows a second deadline if a gun fires first. |
| Icebreaker | Radial ice fins and paired barrels follow the orbit. A gold ring and **Second shot** identify the follow-up. |
| The Citadel | Rails and vertical lenses match the fixed lane. The prompt checks the current hull position. |
| Parallax | Swept double wings and horizontal lenses match the altitude attack. A high port moves its late warning to the side, clear of the HUD. |
| Eclipse | Crescent wings and split lenses frame the rotating ports. The original slashes and reflected chevrons remain distinct. |

## Timing and failure cases

- The old combined health bar hid which gun was still live. [Guardian artwork](../site/src/guardian-art.js) ties A, B and C to fixed simulation IDs, even when they exchange sides. Live conduits feed the lock. Dead sockets lose their ring and their letter is struck through in the fixed strip. The iris and core health follow the published shield state. Reduced motion freezes decorative rotation while retaining the actual moving targets.
- Kiln’s old meter sat behind cover. The first replacement still suggested breaking emitters at 5,145 during a reload. The [warning logic](../site/src/guardians.js) now keeps the cover instruction throughout the shockwave. A [browser regression](../tests/guardians.py) checks **Hold cover** alongside **Shockwave**. A second test adds a faster gun. A past block now reads **Blocked** so it cannot imply continued protection.
- The HUD projects only charges already underway. [Simulation helpers](../site/src/sim.js) use the same repeated additions and completion thresholds as the attack, including the strict slam threshold. The timer rounds up to hundredths of a game second. A beam takes priority over bolt launches. **Outside beam** refers only to the current band or bands. **Protected** requires enough remaining roll or immunity to last through impact. A consumable shield can still be spent.
- [Inspection](../site/src/inspect.js) collects scalar milestones during verification. It records the due tick and checks the actual attack effect before calling it an impact. The [timeline](../site/src/guardian-review.js) highlights Warden gunfire, the shockwave, the second barrel and the three beam patterns. Ordinary attack details stay in the event log. **Events JSON** adds an `encounters` list per recording. Run JSON and checkpoint contents stay unchanged.
- Victory against Eclipse leaves three bolts frozen in the tour’s final simulation state. Rendering those bolts as approaching after the final hit was misleading. Victory now hides them and shows **Core down**. The terminal state remains unchanged by further steps. Earlier act transitions still clear projectiles.
- The existing [sound observer](../site/src/combat.js) tracks arrivals, breaks, exposure, alarms, incoming fire, beams and damage or blocks. The [phase tests](../tests/guardians.test.js) check the arrival, break, exposure and final blast against the 48 kHz cue sheet at frame `(tick - 1) × 400`. No audio assets, third-party code, new dependencies or changes to the sound bank were needed.

## Rendering cost

The [benchmark](../tests/benchmark.py) alternated builds on identical states from the regular pilots, with 12 warm-up frames and 120 adjacent measured ticks per window. Headless Chromium 161.0.8219.4 ran on Linux 7.0.0-48 x86-64, Ryzen 9 5950X, GPU disabled. The viewport was 1280 × 800. Single Canvas 2D views rendered at 1280 × 720, paired at 960 × 540 each. Timings include the reader, drawing and a one-pixel readback. The last row measures 100 reverse seeks alone.

Repeat pass, in milliseconds, ordered median / p95 / p99 / maximum. Counts are peak live targets, bolts and effects per view.

| Window start | PR #9 | RSL-R008 | Targets / bolts / effects |
| --- | --- | --- | --- |
| Warden 2008 | 3.8 / 6.8 / 7.4 / 7.5 | 4.0 / 7.2 / 7.6 / 8.3 | 2 / 0 / 5 |
| Kiln 4670 | 5.9 / 7.7 / 8.0 / 8.3 | 6.0 / 8.0 / 8.3 / 10.7 | 4 / 0 / 5 |
| Icebreaker 7770 | 8.2 / 15.2 / 17.1 / 17.4 | 8.6 / 14.1 / 17.6 / 18.0 | 2 / 0 / 6 |
| Citadel 5720 | 5.9 / 11.2 / 15.9 / 21.1 | 6.7 / 10.7 / 16.8 / 19.3 | 2 / 1 / 7 |
| Parallax 12175 | 5.3 / 6.8 / 8.4 / 9.5 | 5.7 / 7.4 / 9.0 / 9.9 | 3 / 1 / 6 |
| Eclipse 18700 | 6.2 / 7.4 / 7.9 / 9.5 | 6.6 / 7.8 / 8.8 / 9.7 | 3 / 2 / 7 |
| Paired Eclipse 18700 | 8.7 / 14.0 / 15.9 / 16.4 | 9.8 / 15.0 / 16.7 / 16.7 | 3 / 2 / 7 |
| Reverse seek | 0.3 / 0.9 / 1.2 / 1.5 | 0.3 / 1.0 / 1.2 / 1.4 | — |

The new single-view medians cost 0.1–0.8 ms more. Reader time was at most 0.1 ms at p95. Drawing dominated, with a peak of 24 ordinary sparks per view across these windows. Tails varied between passes. Paired Eclipse took 8.1 / 8.9 ms at the median on the first pass and 8.7 / 9.8 on repeat. With both renderers loaded in the same page, forced-GC JS heap samples were 1,174,268 bytes initially, 6,104,624 after the first pass and 6,181,264 after the second. This short combined sample cannot isolate retention by build or measure presentation latency.

## Qualification

Use the [reproduction commands](CHECKS.md#rsl-r008-qualification) for the two tours, twelve completed runs, screenshots and benchmark. The baseline is an independent archive. Tests used Bun 1.4.5 locally.

- Bun passed 227 tests on the merge and 244 on this branch with 17,563 assertions. Nine groups of 1,000 seeded replay checks passed across standard, Original and trial starts. Both builds verified all 14 generated runs. The regular Arcade pilots still clear in 8,308 ticks for 66,045 and 19,609 for 60,690.
- 84 generated pilot files matched byte for byte across versions, supported campaign starts and difficulties. The run/4, run/5 and run/6 sweeps with 24 seeds at offset 12, 192 holdout rows, 36 encounter rows, 36 pressure rows and 30 spacing rows matched the archive. The 576 upgrade-order rows matched RSL-R006. Standard Expert Osprey cleared 13/24 basic and 24/24 defensive. Swift and Puffin each cleared 24/24 basic. These are pilot results only.
- Chromium matched 272 lossless canvas samples after rewind across two resolutions and both motion settings. The browser checks cover both lanes, failed replacement, Original import, unchanged storage, downloads, console errors, unexpected requests and offline use. The menu fit widths of 390, 844, 960 and 1280 CSS pixels. The campaign, cabinet, input, Review, impact, tactics, demolition, visuals, Armoury and sound checks passed. Four RSL-R007 PCM fixtures retained their hashes.
- The local standalone file grew from 2,609,509 to 2,634,892 bytes (+25,383). Two builds matched SHA-256 `10b78f3945e9ad7a827eace04b9a2575410d11ae205dc8fabd22e8638d1fe679`. The screenshots live outside the game package.

## Human playtest

Try the same six encounters first muted with reduced motion, then with sound. Ask the player to identify the next threat and call the instant they can shoot the core. Record early releases against Icebreaker, missed shockwaves during reloads, confusion between hull and sight, and mirrored lane mistakes. Repeat in reverse order with another player. Compare input ticks with actual impact and interruption times. Separate recognition failures from missed inputs.

Physical phone legibility, speaker and headphone timing, mouse and touch response, low-power frame pacing, Firefox, Safari and human fairness remain open. A local project-relative mount checks paths. Live Pages is a post-merge check. No balance change follows from these measurements.
