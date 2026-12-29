# RSL-R003 · The Thinking Enemy

**Should a specialist wait if the player has nowhere to turn?** Try **Lab settings → Enemy tactics → Coordinated trial**, then choose an expanded route. The test changes both games. It stays off by default. Fewer simultaneous warnings did not consistently mean less damage.

Baseline · PR #4 merge `3839764f27079d6326b6a1ce9bcd2a36151490f7`. The implementation through `1395817ab7e4a039fd513298e827f64556a36661` uses local modules, the existing artwork and the 120 Hz simulation. No dependencies, new campaigns, asset imports or licence changes.

## One tick to steer

Open **Review → Bomber lock**. The [synthetic pair](../site/src/examples.js) uses Arcade, Starwake Act III and Ibis. The generator observes a real Bomber lock, steers onto its right flank and searches backwards from impact for the last successful turn. The regular pilot resumes after the hit test. No private files or edited game states are needed.

| State or input | A | B |
| --- | --- | --- |
| State 258 | Bomber starts tracking | Same |
| State 306 | Landing sites lock | Same |
| State 336 | Bomber launches | Same |
| First turn input | 512 | 513 |
| State 513 | Turn underway | Still on the flank |
| State 517 | One step remains to escape | Too late at this altitude |
| State 518 | 54 units travelled, 6 hull | 45 units travelled, 5 hull |
| State 6,601 | Clear, 24,750 points | Clear, 21,610 points |

The bolt tests a radius of 48. Input 512 moves the ship on state 513 and allows six steps at nine units per tick. Waiting one interval costs a hull point. The first score difference follows at state 769. Both pilots eventually finish with five hull.

**Lock** jumps back to the announcement. The marked positions include the slower centre mine.

![Both pilots see the same locked Bomber volley at tick 306](tactics/bomber-lock.webp)

**Damage Δ** followed by **−** returns to the last step. The red spans show danger at the current altitude. Each row is a distinct impact time, labelled in ticks from now. The cyan trace shows a possible path.

![One tick before impact, the left pilot can steer right and the right pilot has no level escape](tactics/last-approach.webp)

## What the enemy knows

[Reservations](../site/src/tactics.js) use simulation ticks. Every decision depends on the current state, earlier reservations and the enemy's own flight pattern. A player can still interrupt a shot. No future input rows or frame times enter the decision.

| Preset | Dock spacing goal | Flight separation goal | Lock before launch | Lancer lead at full bank, units | Assumed time before steering |
| --- | ---: | ---: | ---: | ---: | ---: |
| Recruit | 42 | 78 | 42 | 18 | 36 |
| Arcade | 32 | 66 | 30 | 30 | 24 |
| Expert | 22 | 54 | 18 | 42 | 12 |

**Pier Zero** · Before charging, a non-boss attacker considers up to twice its spacing goal in delay. It chooses the earliest best separation from reserved shots, including VTOL follow-ups 46 ticks later. Two amber bars indicate a wait. Once the ring starts filling, its deadline stays fixed. A heavy or riot unit hit before half charge can step 31 units outward and return over 48 ticks. The move follows damage, occurs at most once and gives no invulnerability.

**Starwake** · A Lancer or Bomber reserves a 78-tick wind-up with at most one separation interval of extra delay. Formation direction stays with the ship across waves. The simulation projects its launch point using the same motion steps as live flight. If the delay would take it out of range, it tries the original window and withdraws if that also fails. Overlaps remain possible. A wounded wing can break away by 48 units once if its shot is at least 1.05 seconds away.

Lancers lead the current bank and fork by ±72. Bombers bracket the hull by ±138 with a slow mine in the middle. At lock, the [simulation](../site/src/sim.js) projects each bolt's actual last integration step. It withholds the volley if the player cannot wait the preset interval and still escape the combined committed hazards in level flight. Otherwise those locations freeze through launch. Boss patterns, upgrade prices and weapon statistics stay unchanged.

### Reading the route

[Inspect](../site/src/flight-plan.js) works on all Starwake rules. The [solver](../site/src/routes.js) starts at the current hull location. It expands reachable horizontal intervals by up to nine units per tick between arrivals, clips to x = 70–1,210 and removes the dangerous part of each bolt or beam at that altitude. Same-tick hits have zero travel between them. The chart draws actual collision widths. Planning adds a one-unit margin, backtracks a route and searches for the latest whole-tick start.

This models pointer travel. Keyboard steering is slower. A missing path can reflect the margin or the fixed altitude. The planner ignores rolls, existing protection, novas and future attacks. A later launch, a cancelled lock or a change of altitude can change the answer. A ship may already be unable to dodge an earlier shot when a specialist holds fire. This is a local decision, never a guarantee of safety.

## Matched encounters

Run [the qualification commands](CHECKS.md#rsl-r003-qualification). Values below read **standard → trial**. These are simulated traces.

Pier Zero Act III, first 2,000 ticks holding cover. Late overlap counts ticks with at least two attackers above 68% charge or awaiting a follow-up. Every attack was blocked.

| Preset | Attacks | Closest two attacks, ticks | Late overlap, ticks |
| --- | ---: | ---: | ---: |
| Recruit | 23 → 22 | 3 → 26 | 577 → 575 |
| Arcade | 32 → 29 | 5 → 16 | 705 → 645 |
| Expert | 43 → 40 | 1 → 12 | 763 → 659 |

Starwake Act III, five fixed steering traces per preset, 5,513 ticks each, held fire and periodic roll. The [encounter runner](../tests/encounters.js) reuses the R002 steering rates. Totals are across all five traces, except for the smallest gap in sight-plane units. Warning lengths on completed specialist volleys ranged from 76–78 ticks before and were 78 ticks in the trial. Each group spent 25,116 ticks in weapon recovery under both rules.

| Preset | Specialist launches | Overlapping warning ticks | Smallest static gap | Volleys withheld at lock | Hull damage |
| --- | ---: | ---: | ---: | ---: | ---: |
| Recruit | 154 → 154 | 65 → 0 | 190.4 → 236.1 | 0 → 2 | 5 → 8 |
| Arcade | 218 → 216 | 1,442 → 1,157 | 210.6 → 261.5 | 0 → 2 | 2 → 1 |
| Expert | 296 → 290 | 3,412 → 2,933 | 191.9 → 250.8 | 0 → 6 | 2 → 1 |

The [earlier timing-only experiment](RSL-R002.md) narrowed the minimum gap on 8 of 15 paths. Here it narrowed on one. Static gap alone ignores travel time. For each state with a committed hazard, the runner also tries to reach safety immediately and after the preset delay. The trial includes pre-launch locks, so exposure counts can differ. Consecutive samples can describe the same shot.

| Preset | Ticks with commitments | No level path now | No level path after delay |
| --- | ---: | ---: | ---: |
| Recruit | 26,350 → 26,350 | 24 → 32 | 193 → 306 |
| Arcade | 26,473 → 26,474 | 8 → 3 | 139 → 81 |
| Expert | 26,597 → 26,601 | 9 → 9 | 82 → 90 |

The Recruit traces lost more hull despite eliminating simultaneous specialist warnings. Expert kept substantial overlap and slightly more samples without a delayed escape. These findings rule out adopting the change on spacing alone.

## Balance and compatibility

The matched [balance sweep](../tests/balance.js) used 24 seeds per weapon, policy and preset, starting at seed offset 12. Standard reproduced 1,125/1,152 clears. Trial cleared 1,117/1,152. On basic Expert, Osprey fell from 13/24 to 9/24 and Kingfisher from 18/24 to 14/24. Defensive Expert remained 24/24 for every weapon. All other win counts matched. No weapon was retuned.

Both full Arcade pilots still cleared at tick 8,308 with 66,045 points in Pier Zero and 19,609 with 60,690 in Starwake. Starwake needed 717 shots and took three damage in the trial against 703 shots and two damage on standard. The standard sweep, 192 holdout rows and R002 spacing output matched the baseline. Sixty generated recordings across rules 1–4 matched byte for byte and verified here.

Standard still writes run/4, Original run/1. Trial recordings use `railshooterlab.run/5`, require `"tactics":"coordinated"` and retain the same control rows, verification, size and tick limits. Linked Review requires matching rules. Trial bests have their own storage keys. The trial choice resets on page reload or selecting Original. Reviewing a file never opts the player into the trial.

## Paired playtest

1. Use the same game, route, weapon, preset, speed, motion setting and device. Alternate which rules go first across players. Repeat separately with mouse, keyboard and touch. Record missed cues, steering comfort and perceived escape options.
2. Save each **Run JSON** locally. Open each in Review and use **Inspect**, the event filter and **Events JSON**. Inspect reservations, locks, withheld attacks and sidesteps. The export contains the current flight plan and response windows across the whole run.
3. Run `bun tools/responses.js standard.json trial.json`. Each file must replay and verify under its own rules. The tool checks the paired settings and starting slot. Compare the counts alongside the medians.

A window begins when a non-boss dock charge or specialist wind-up appears and ends when it disappears, including destruction, cancellation or the end of play. Guard input is the first fresh press after appearance. Guard already held is counted separately. Protection is the first covered or rolling state and can start at zero. Flight movement measures the first 48 units of displacement in either dimension combined. One action can fall in several windows. A missing observation has a null median.

For example the full Starwake pilots moved 48 units in seven of eleven windows under each ruleset. Median elapsed time changed from 19 to 27 ticks. Movement can already be underway. These measurements establish neither intent nor human reaction time. No human trials have been run here.

## Verification and cost

Local Bun 1.4.5 ran 188 tests with 15,690 assertions against 174 baseline tests. Seven 1,000-case stress sequences passed across standard, Original and trial starts. Full pilots, all three example pairs, the maximum-length replay, Foundry source check and two identical offline builds passed. The standalone grew from 2,531,172 to 2,549,999 bytes (+18,827). Browser, cabinet, precision, Review, impact and tactics suites passed. Tactics exercised project-relative HTTP and a disconnected standalone file, including score isolation, downloads and the two screenshots above.

[Benchmark](../tests/benchmark.py) repeat pass, headless Chromium 161.0.8219.4 on Linux, Ryzen 9 5950X, GPU disabled. Viewport 1280 × 800, Canvas 2D at 1280 × 720 or two 960 × 540 panes. Milliseconds for median / p95 / p99 / worst across 120 samples after 12 warm-ups, including pixel readback. Reverse seek uses 100 samples. These windows compare the same **standard** simulation ticks on both builds.

| Window | PR #4 merge | R003 |
| --- | --- | --- |
| Dock | 7.8 / 9.5 / 10.2 / 10.7 | 7.8 / 9.9 / 10.9 / 14.1 |
| Walker | 6.9 / 7.2 / 7.3 / 7.4 | 6.9 / 7.4 / 7.9 / 8.1 |
| Formation | 5.6 / 7.9 / 8.1 / 8.1 | 5.5 / 7.8 / 8.6 / 8.6 |
| Eclipse | 6.1 / 6.5 / 10.4 / 14.9 | 6.0 / 6.7 / 10.3 / 15.3 |
| Blasts | 5.0 / 5.2 / 8.0 / 8.3 | 4.9 / 5.3 / 7.9 / 8.2 |
| Switch | 5.6 / 5.8 / 9.3 / 13.5 | 5.6 / 5.8 / 10.0 / 17.2 |
| Paired | 7.8 / 8.0 / 8.4 / 11.1 | 7.7 / 8.0 / 8.3 / 11.4 |
| Reverse seek | 0.3 / 0.9 / 1.3 / 1.4 | 0.3 / 0.8 / 1.3 / 1.3 |

Final collected JavaScript heap was 2,373,780 bytes before and 2,399,180 after. The short runs do not measure long-session growth, trial rendering, display latency or physical GPU performance. Hardware, browser, human and live deployment checks remain on the [roadmap](../ROADMAP.md#open-qualification-after-rsl-r003).
