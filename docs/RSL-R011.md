# RSL-R011 — The Agent Workbench

Can another client reproduce the first combat input and the final result using only observations and commands? In both Arcade campaigns the [Python client](../examples/agent.py) reproduced the fixed pilot’s entire recording, including the first shot. A rejected command at tick zero left the opening state unchanged.

The comparison baseline is the PR #12 merge `bba0889305a94f962f99f491b63730b51a4043f8`. Implementation and tests through `e0c33ca55014a8117a52e7ccfc6f58361716cab8` use the existing simulation, Run JSON formats 1–6 and Review verification. Follow the [SDK guide](AGENT-SDK.md) to drive a campaign or the [qualification steps](CHECKS.md#rsl-r011-qualification) to repeat the measurements.

## The first different decision

Open **Review → Agent Workbench → Run pair**. Both pilots fly Starwake on Expert with Osprey R7, Standard rules, seed 6715. They share the same reaction intervals and aim noise. Both first fire at input 117.

| Input or resulting state | What changed |
| --- | --- |
| Input 1065 | B spends a credit on Capacitor |
| State 1066 | B has rank one. A has none |
| State 1455 | First different weapon cooldown |
| State 1481 | First score difference |
| State 11121 | First difference in cumulative damage |
| State 13248 | A loses with 37,080 points and five damage |
| State 19357 | B clears with 60,840 points and one damage |

The pilots also differ in later purchases and rolls. This pair locates the first decision. It cannot isolate the effect of one upgrade on the final outcome.

**Before** · PR #12 opening the same two synthetic recordings at state 1065.

![Two Osprey recordings in the previous Review at state 1065](workbench/agent-before.webp)

**After** · Review generates the pair, shows the next commands and exports each recipe and sample.

![Agent Workbench showing the defensive Capacitor purchase at input 1065](workbench/agent-osprey.webp)

## A different target in Pier Zero

Choose **Pier Zero**, **Act II**, **Demolition**, **Arcade**, **Heron H8**, seed **123**. At input 255 the basic pilot aims at the heavy. The defensive pilot aims at a supply. Step once and compare enemy and supply state. The scores diverge at 297 and damage at 2786. Both clear. A takes five damage and earns 50,210 in 6,129 ticks. B takes zero and earns 53,965 in 6,307 ticks. The defensive run takes longer.

![Act II workbench at the first shot with the heavy and supply visible](workbench/agent-pump.webp)

## Independent control

The client launches a local Bun process and sends JSON lines. For each game it tries slot 4, checks for the `input` error and compares observations before and after. Every 24 ticks it selects a vulnerable non-neutral target above y = 515, retains its id while eligible, and otherwise picks the leftmost. It offsets aim for Riot optics. Only after finishing does it request the reference pilot and compare the inputs and summary. It then inspects the end, first action, resulting state and initial state.

| Standard Arcade | First fire input | Aim rounded for display | Ticks | Score | Outcome |
| --- | ---: | --- | ---: | ---: | --- |
| Pier Zero · Tern P4 | 168 | 338.981, 423 | 8,308 | 66,045 | Icebreaker offline |
| Starwake · Ibis I8 | 96 | 552.460, 291.633 | 19,609 | 60,690 | Blockade broken |

The client implements target selection independently. Both controllers use the same simulation. They can read actual target coordinates. These results give no estimate of human acquisition time or fairness.

## Implementation and failure cases

- [Shared workbench](../site/src/workbench.js) produces observations, first actions, pilot runs, sample reports and sweeps. [Review](../site/src/agent-review.js) binds downloads to verified lanes, so editing the form cannot change an earlier run’s seed. The two lanes keep independent cursors. Imported recordings support sampling without inventing a pilot request.
- [Agent sessions](../tools/agent.js) validate controls with [the recording reader](../site/src/tape.js). An invalid purchase batch used alongside a weapon change or shot must leave the entire state untouched. The stepper checks all credits and rank limits before applying input. Tests cover stale ticks, rejected restarts, mutated replies, impossible purchases and the 72,000th state.
- The previous balance harness could clear a one-tick purchase or roll on a reused input object. Retaining that reference in a tape would rewrite the earlier command. The [shared seeded policy](../site/src/seeded.js) now keeps the held command separate from the one-tick command. Tests verify the next row and replay the result. Existing qualification scores remain unchanged.
- Early stdout writers failed with `EPERM` under a sandboxed Bun child process. The [CLI](../tools/workbench.js) now awaits each Bun stdout write. A large final response and the interactive Python pipe both passed. The parser drains over-limit lines before accepting another request.
- Chromium dropped a download during a burst of eleven automated exports. The [browser test](../tests/workbench.py) spaces groups of six. No permission or download policy changes are required in the game.

## Measured cost

Linux, AMD Ryzen 9 5950X, Bun 1.4.5. [The benchmark](../tests/agent-bench.js) warms each path three times, then alternates order for 21 samples. Each entry is median / p95 / worst in milliseconds. Direct uses the archived fixed pilot and verification. Agent includes JSON parsing, generation, verification, reply serialization and parsing in process. Inspect verifies a supplied tape and samples four states in non-sequential order. These measurements exclude process startup, pipe transport, browser layout and rendering.

| Campaign | Direct at PR #12 | Agent pilot | Agent inspect |
| --- | ---: | ---: | ---: |
| Pier Zero · 240 rows | 7.153 / 8.537 / 10.703 | 7.875 / 12.886 / 13.426 | 10.484 / 14.587 / 15.030 |
| Starwake · 380 rows | 18.040 / 24.068 / 24.070 | 18.771 / 24.830 / 29.525 | 24.928 / 31.652 / 34.162 |

One separate 48-run Expert Osprey sweep including verification took 1.182 seconds. Seeds 6713–6736 yielded **13/24 basic and 24/24 defensive** clears on Standard. The in-process path sufficed for these workloads. No Rust client or port was added. Revisit if a concrete client needs it or measured workloads justify maintaining another implementation.

The standalone file grew from 2,681,327 to 2,695,278 bytes (+13,951). Two builds from different working directories produced SHA-256 `7642abeb60822a8facb6b178a6f0cde642c130f9b4cadafd852c964075eccbf0` with this Bun version.

## Regression evidence and limits

- Bun passed 270 baseline tests and 284 current tests. Nine stress runs covered 9,000 seeded JSON and seek cases across all starts and the two opt-in trials. The marathon recording verified at the 72,000-tick boundary.
- [Independent parity](../tests/agent-parity.js) matched all 2,880 individual simulation summaries, including losses, against the archived balance function. This covered both policies, all presets and weapons for each applicable game, rules 4–6 and 24 seeds. The sweep omits the harness-only full-rank stage. The separate aggregate balance output including that metric matched byte for byte.
- All 84 fixed pilot files, three balance sweeps, 192 holdout rows, 576 mod order rows and 102 pressure, spacing and encounter rows matched the baseline. Both readers verified the two guardian tours and ten guardian and flight pairs. Foundry asset checks and PCM fixture comparisons passed.
- Headless Chromium 161.0.8219.4 with GPU disabled ran the workbench on a project-relative HTTP path and disconnected standalone HTML. Browser samples matched CLI inspection of the same tapes. Regenerated pilots matched command ticks, first action ticks and complete summaries. Last-bit trigonometric differences between engines remain possible. Independent seeking, Original imports, both trials, unchanged local storage and widths 320–1440 passed. No unexpected requests or page exceptions were observed in the workbench test. Matched captures use 1440 × 970.
- Existing browser checks covered full campaigns, Review, cabinet, pointer mapping, feedback, both trials, weapons, audio, bosses and flight. Re-rendering 27 expanded and Original stage frames in reverse after rewind matched the forward captures.
- Browser pair generation still runs synchronously. Measure stalls on low-power equipment. The CLI’s 16 MiB request budget includes both runs. Physical hardware, real player reactions, listening, other browser engines and live Pages remain open in the [roadmap](../ROADMAP.md#open-qualification). No gameplay rules, releases or tags changed.
