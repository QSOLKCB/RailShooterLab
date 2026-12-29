# RSL-R001 · The deciding tick

## Starting point

The clean checkout at `f3cfdb8e45644ef490a27aa9febc0728641d1df0` fast-forwarded to **17f862ad5ee6ed3abf39e1f9ba619d68152ddac8**. Only ROADMAP.md differs from the published [v1.0.0 DOUBLE FEATURE](https://github.com/QSOLKCB/RailShooterLab/releases/tag/v1.0.0) at `04d35d0040df13b5b9a322e530a56b60d766b1f9`. No AGENTS.md was present. The independent baseline used a git archive in a fresh directory, leaving the existing build recordings alone.

## Audit before implementation

- [Simulation](../site/src/sim.js) has two expanded nine-stage routes with three bosses apiece, late starts at 3 and 6, plus Original (five dock stops or four flight sectors). Formats 1, 2, 3 and 4 select distinct rules. Recruit, Arcade and Expert start with 9, 6 and 4 health. Warning multipliers are 1.32, 1 and 0.76. Speed 70, 85, 100, 115 or 130% scales real time entering the 120 Hz accumulator. Frame debt beyond 120 ms is discarded. Commands between frames are sampled together, except for latched presses. A replay measures ticks, not device latency.
- The [cabinet](../site/src/main.js) maps client coordinates through the canvas rectangle into 1280 × 720, independently of backing width (960, 1280 or 1600) and DPR. The native cursor hotspot is 16,16. Targets and HUD render outside the scenery shake transform. The baseline four-size mouse check passed. Captured pointers can leave this rectangle. A lost capture clears held contacts but could leave a pending tap. Inspect this separately from ordinary pointer-up.
- [Weapons](../site/src/arsenal.js) have distinct delays, shared recovery on switch, retained clips and queued reload swaps. Both games have three two-rank tracks and four rotating supplies. Pier uses nearest normalised ellipse distance with an optic threshold. Flight tests the hull 136 below the sight. Projectile resolution advances past the nominal destination on fractional travel ticks, while the baseline warning uses the destination. Cover text can say IN COVER at 0.20 although protection requires more than 0.55.
- Pier fires before retaliation in version 4. Marksmen charge faster, VTOLs and Icebreaker arms echo after 0.38 s and Kiln Walker adds a slam. Starwake locks bolts to current positions, brackets with Lancers and uses double travel time for mines. Citadel, Parallax and Eclipse lock vertical, horizontal and mirrored bands. Boss shields synchronise after each volley. Beam resolution precedes player fire, surviving bolts resolve after it. No enemy reads future commands.
- [Canvas](../site/src/view.js) composites painted skies, projected scenery, locally lit and depth-tested meshes, effects and HUD. The [mesh cache](../site/src/mesh.js) evicts in insertion order above six million pixels. Cold bakes allocate depth, colour and transformed vertices. The hot path still creates gradients, filtered arrays, volley maps and effects. [Web Audio](../site/src/audio.js) uses 19 oscillator/envelope cues, a shared random noise buffer and per-frame deduplication. This discards repeated same-frame events.
- [Review](../site/src/tape.js) previously read only the last local run. The CLI checked completion and the entire summary separately. Backward seeking reset to tick zero. A 100-seek descending Starwake sequence from tick 19,500 measured 6.4 ms median and 9.3 ms p95 in headless Chromium, enough to justify bounded snapshots for two lanes.
- Bun 1.4.5 passed 141 tests and the default 1,000 stress cases. Both HTTP and disconnected file Playwright runs passed, plus cabinet checks for all five speeds, storage denial, 19 virtual effects and mute. The offline file measured 2,479,872 bytes. The 24-seed sweep reproduced the [release findings](RELEASE-CHECKS.md). No human playtest was conducted.

## Related work inspected

Read-only local Git objects from QSOLKCB, Trent Slade and contributors, Apache-2.0 in each root LICENSE. These are design references. No new source or assets were vendored. [NOTICE](../NOTICE) retains the actual distribution revisions, modifications and font licences.

| Repository and inspected revision | Paths | Technique and decision |
| --- | --- | --- |
| GameTricks `0923b7586de550862efeb8092495b272f4a80062` | src/spatial.js, src/viewmodel.js | Retain discrete angles and independent weapon lens. Keep camera transforms away from the sight. |
| 3DLab `9533cace1defff4ac7218d7da3663557d6254698` | site/src/spans.js, site/src/lighting-render.js | Reused span workspace, static depth baking and fixed-tick capture. Keep current actor lighting. |
| 2DLab `271b0f1d7bd1f051cd83b57dab7267ec71bd7c35` | src/actions.mjs, src/action-stage.mjs, src/combat.mjs | Draw active collision zones from the combat model after compositing. |
| Demolab `e61cb2d97d7ef1ef9f01a303575438a6fad02389` | src/dsp.rs, src/mixer.rs | Seeded noise, frame-indexed stereo events and metered mixing. Separate event time from sample production. |
| WEAPON-MODEL-FOUNDRY `cd66bebd8e733009b1faa4d29d464a539ad51101` | handoff/002A/model.py, art/{tern,swift,heron,peregrine,ibis,osprey,kingfisher,puffin}.json | Mirrored panels, bevels and material roles. The importer verified all eight pinned hashes and the generated subset. |
| VANILLAJS `ce4dbdf87586abd0bf74005e687de9568bb7d53a` | demos/arcade-combat-lab/replay.js | Bound input before parsing, replay from reset, reject trailing commands and compare the receipt. |
| PhaseOne `ef4878c1a17a3562379dc45ac30e4d7e9429f608` | src/native/replay.c | Distinguish initial state from the first post-input snapshot. |
| BlackSector `6dc9d1eb3ccb7d05cc3de028a9505c9271a73c27` | scripts/compare_shift_frames.py | Compare fixed snapshots with an explicit readback barrier. |
| Outruin3D `45e51d7d9cab14cd90cfb1d0f5726ab7b9a0826e` | src/render.js | Reuse uploaded geometry, retire stale buffers. No WebGL dependency introduced. |
| CorpoWars3d `5701949e4ef7047b715db808b777450c3bf49d53` | src/software-renderer.js | Clip polygons crossing the near plane. Current actor spheres stay in front. |
| Vehicular-Warfare `1c1085ba2edae2e78cb77f67794c1e110da3e08c` | tools/archived-replays.mjs | Exercise archived formats through the actual browser runtime. |

## Comparing recordings

The implementation through `364b3abcb9e6e8b91a355a801092e64b0d03da9d` leaves the recording format and scoring rules unchanged. Follow [the player workflow](../README.md#compare-two-runs) or [generate the examples and run the checks](CHECKS.md#rsl-r001-qualification).

1. [The shared loader](../site/src/tape.js) checks bytes before JSON parsing, validates version, game, start, difficulty, speed, duration and sparse controls, then drives the original rules all the way to a terminal state. It checks spending during simulation and compares every summary field, including ranks and elapsed seconds. Stats-only files, unknown fields and trailing input are rejected. The reader still accepts partial traces for research, while both public import paths require completion.
2. [Review](../site/src/review.js) is separate from the live cabinet. It commits a replacement only after successful verification and compatibility checks. A newer import, a demo or closing Review invalidates pending reads. Imported strings never enter HTML, asset URLs, storage or the game-over path. Two files can be dropped together on A. Dropping a URL does nothing.
3. [The inspector](../site/src/inspect.js) indexes events only during the first pass, before transient sound cues are cleared. It compares commands over the intervals they actually control. Redundant rows and JSON key order have no effect. The first state change compares the whole simulator state after a step. The first consequence counts health, magazine, reload, timers, enemies, projectiles, score, combo, progress, objectives, combat counters or supplies. Position, cover, roll, weapon and mod selection alone are actions. They can cause a consequence on the same tick. Damage divergence has its own marker. Final differences compare complete summaries separately. A divergence establishes timing, not causation for arbitrary unrelated inputs.
4. The linked clock advances to the longer duration. Comparison stops at the last shared tick and the shorter view holds its terminal frame. The multiplier applies to recorded speed. Each lane stores a private structured clone plus its input row every 600 ticks, up to 120 snapshots. Playback never restores a file-supplied snapshot. Seeking after verification requires at most 599 fresh steps. The event selector shows a window of 100 entries around the current tick. Previous and next reach the rest.
5. [Inspect](../site/src/overlay.js) draws the same pick ellipse radii, optic boundaries, dashed locked or waiting targets, ship centre, sight, predicted projectile landing circles and remaining travel ticks. Mine motion uses doubled travel time. The HUD shows boss locks and the inspector reports live shield counts. Individual trails and labels can overlap in a dense formation. The local Events JSON contains the displayed states, last commands, indexed events, simulation sound cues and comparison. Use the separate Run JSON buttons for playable tapes.

### Before comparison

The archived idle Pier Zero review at tick 2,013 allowed stepping a single run. The examples below use synthetic pilot commands and share no private input.

![The previous single-run review with its step buttons](before-review.webp)

### Pier Zero

[The generator](../site/src/examples.js) fires one round, finds the stationary pilot's lethal attack and searches backwards for the last successful cover press. At 120 Hz a command at input n is integrated into state n + 1. The left sentry starts charging at 1,714, crosses the late warning threshold at 1,918 and fires at 2,013. That leaves 95 tick intervals from the late cue to the shot. The last successful command is 86 ticks after that cue.

| Observation | A | B |
| --- | ---: | ---: |
| Cover input | 2,004 | 2,005 |
| Cover and reload start | 2,005 | 2,006 |
| Cover at impact | 60.0% | 53.3% |
| Reload ticks at impact | 9 / 75 | 8 / 75 |
| Armour after impact | 1 | 0 |
| Score at impact | 0 | 0 |
| Final tick and score | 10,252 · 65,820 | 2,013 · 0 |

The threshold is strictly greater than 55%. A also blocks the second sentry at 2,062, reloads at 2,079 and clears Icebreaker. B loses immediately. The input traces differ in one guard sample during their shared duration.

![The deciding Pier Zero shot, with the cover threshold and both outcomes](pier-comparison.webp)

### Starwake

The pilot measures base cooldown by stepping until the timer expires. It schedules a common first roll at input 1,254, active in state 1,255. The next bolt launches at 1,301 and arrives 182 tick intervals later. The ship stays at (640, 436), with its sight at (640, 300). At impact the bolt reaches approximately (639.13, 436.82), well inside the 48-unit collision radius.

| Observation | A | B |
| --- | ---: | ---: |
| Second roll command | 1,475 | 1,476 |
| Resolution | Cooldown still positive | Roll active at 1,477 |
| Protection at 1,483 | None | 59 ticks including impact |
| Hull after impact | 0 | 1 |
| Score at impact | 0 | 0 |
| Final tick and score | 1,483 · 0 | 19,609 · 56,290 |

The first changed input precedes the first changed state by two tick labels. The simulation decrements cooldown before testing the command. Only B activates protection. It covers 65 states from 1,477 through 1,541, including another impact at 1,486. B clears Eclipse. Both experiments use the [same pilot](../site/src/pilot.js) as the command line and resume its regular targeting after the impact.

![Starwake comparing cooldown rejection with a protective roll](star-comparison.webp)

## Defects and regressions

| Expected behaviour and reproduction | Observed cause | Correction and passing check |
| --- | --- | --- |
| Maintain 16:9 at 1280 × 720 | Integer layout heights let flexbox compress an intended 634-pixel canvas to 633.609375 pixels high. | Measure all rectangles at CSS precision. [Precision](../tests/precision.py) checks aspect and press locations. |
| Losing pointer capture before a sampled press must cancel it | Held contacts cleared, but the queued tap survived. Ordinary release must still preserve quick clicks. | Cancel on loss with an active contact. Precision injects capture loss before the first step. Existing browser checks cover quick movement, focus and touch cancellation. |
| At 20% cover, the player is still exposed | The panel appeared at 18% and labelled a full clip safe before 55%. | Use the same strict predicate as damage resolution, showing reload separately. The fuel and cover regression checks steps eight and nine. |
| A bolt should land at its marked position | Fractional travel lengths can advance beyond the nominal target on the last step. | Predict the integrated point using the same progress step and versioned completion rule. [Review tests](../tests/review.test.js) matched exact coordinates for all four formats and three presets. |
| Cancelling or rejecting a replacement must preserve a valid review | The old cabinet had no importer. Loading directly into live state would risk high scores and pending play. | Verify in isolation. [Browser tests](../tests/review.py) reject invalid, incompatible, oversized and markup-bearing inputs, then re-export and check storage. |

The first precision run exposed the fractional layout error. A trial that changed a final aim coordinate sometimes left the same speed-limited ship movement. The stress suite now reverses the actual movement to force a known position difference. An independent test keeps an ignored command with no state difference. Polling asynchronous file reads on the paused test animation clock also stalled. The test now polls independently of animation frames.

## Encounters and equipment

- The Act II fuel experiment fires at (520, 451) on input 270. The one-hit tank is spent at 271. The waiting VTOL retains both hit points, repeated fire produces no second explosion, and seeking backwards restores the tank. A dark base and sparks mark that spent tank for the rest of the wave. The courier and hidden-target splash regressions still pass. Debris has no collision or damage path. Persistent intermediate damage, smoke and chain reactions remain future work.
- The Warden and Citadel have two emitters, Kiln Walker and Parallax three, Icebreaker and Eclipse two orbiting emitters. Tests seek on either side of each phase, check locked cores through the whole volley, simultaneous emitter deaths by nova, the lethal beam before the final shot, a same-tick protective roll and a pending bolt on victory. Act transitions clear bolts. Terminal victory freezes remaining effects and bolts, with no subsequent damage. Browser pause at The Warden preserved the command at 1,920.
- A marksman uses 1.38 s base charge, a VTOL 2.05 s and a riot unit 2.8 s. Presets scale these periods. Flight warnings start in the last 0.65 s before a scheduled formation shot. Lancers bracket by 72 units and Bombers add side shots at 138. Beam half-width is 91, with 1.25 s base charge. The mirrored lane now has chevrons. Foreground effects can still compete with cues in busy scenes. Inspection uses a steady camera. The existing reduced-motion preference suppresses scenery shake, while banking and weapon movement remain visible.
- Weapon data and timing remain unchanged. At base speed the four Pier firing intervals round up to 19, 14, 41 and 62 ticks, with 10, 18, 6 and 4 rounds. Tern rewards optics, Swift sustains fire, Heron scatters within 196 units and Peregrine penetrates plates. Starwake has no magazine. Ibis, Osprey, Kingfisher and Puffin take 12, 15, 27 and 46 ticks. Osprey offsets beams by 104 units, Kingfisher chains within 275, Puffin splashes within 155. A volley counts at most once for accuracy. The separate screen-space sight and damage radii control reach.
- Both versions of the build use the same eight source subsets. Foundry profile tests verify mirror extents and length. Browser checks decoded eight distinct unclipped previews. At play scale the original profile panels use a local lit palette, signal colours and shortened wing mounts in place of complete hand-held profiles. A direct pixel match against a full Foundry render was not performed. Keeping the current shot delay through a swap prevents free fire. Clip retention makes a swap useful before committing to reload.
- Pier discounts reload by 0.12 s per rank or adds two rounds. Starwake discounts base firing delay by 12% or roll cooldown by 0.35 s per rank. Plating grants one current and maximum health per rank. Each track caps at two. Supplies rotate through overdrive, shield, double damage and resupply. Pier gets one per stage, Starwake gets one every other scheduled formation. Defensive pilots buy in menu order. They provide no evidence of the best purchase order for a person.

## Balance and threat measurements

The archived and current `bun tests/balance.js 4 24 12` outputs matched byte for byte. Both cleared 1,125 of 1,152 trials, including every Recruit and Arcade case. The [historical Expert table](RELEASE-CHECKS.md#expert--24-fresh-seeds-per-weapon-and-policy) remains accurate. Swift was fastest in defensive Pier runs at 64.7 s and Puffin in defensive flight at 157.2 s. Osprey won 13/24 basic and 24/24 defensive Expert trials. No balance changes followed.

[The additional sweep](../tests/qualification.js) used seeds 6,737–6,740, the same policies and all presets and weapons at 100% speed. Each row pools 48 attempts. Shots, damage and score are means over attempts. Accuracy pools hits divided by shots. Boss times are mean active seconds per boss over wins only.

| Game and policy | Wins | Shots | Accuracy | Damage | Score | Three boss times in s |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Pier basic | 47 | 189.21 | 81.50% | 4.19 | 65,868 | 4.15 / 4.55 / 5.69 |
| Pier defensive | 48 | 204.58 | 73.39% | 0.42 | 69,920 | 2.58 / 5.36 / 4.81 |
| Star basic | 42 | 459.94 | 74.10% | 3.90 | 61,077 | 8.27 / 9.28 / 10.26 |
| Star defensive | 48 | 506.38 | 70.25% | 0.50 | 62,743 | 6.42 / 7.26 / 8.02 |

- Basic and defensive Pier pilots respectively recorded 459 and 481 optic hits, 774 and 623 completed reloads and 86 and 231 blocks. Flight recorded 1,728 and 1,195 dodges and 493 and 540 repairs. Neither policy used novas or needed reserves. The dedicated reserve regression still forces recovery after deliberately skipped waves.
- Defensive purchases averaged ticks 675 and 960 for the first point, then 6,744 and 14,251 for the final rank in Pier and Starwake respectively. The earliest damage observed in these trials was at 2,132 and 3,807. The synthetic demonstrations show earlier avoidable hits at 513 and 459. Post-step reload, raised cover or shot recovery was present on an average 5,297 defensive Pier ticks and 7,111 defensive Starwake ticks. These are occupancy counts, not human response times.
- Maximum concurrent warnings were three charging or echoing dock targets including slams and seven in-flight bolts plus beam indicators combined. Treating every visible destination as simultaneous, the smallest observed largest horizontal gap through the current hull was 156.26 sight units, excluding Parallax ticks requiring vertical escape. The minimum larger vertical gap beside a Parallax band was 112.74 units before considering bolts. These one-dimensional checks cannot prove that a path is reachable at ship speed. No unavoidable overlap was established. No attack schedules were changed.

## Rendering and sound

Headless Chromium 161.0.8219.4 with GPU disabled ran on Linux x86-64 reporting AMD Ryzen 9 5950X. The viewport was 1280 × 800, with Canvas 2D at 1280 × 720 or two 960 × 540 surfaces. [The driver](../tests/benchmark.py) warms 12 frames and submits 120 consecutive states per scene, forcing a one-pixel readback. Each tuple is median / p95 / p99 / maximum in milliseconds. Counts are per-view peaks of live visible targets, active bolts, effect records and explosion streaks. They exclude ambient procedural scenery and hidden targets.

| Window and first tick | Archived | Candidate | Counts |
| --- | --- | --- | --- |
| Dock 6760 | 8.6 / 11.4 / 13.3 / 14.2 | 8.0 / 10.3 / 12.7 / 12.7 | 6 / 0 / 5 / 52 |
| Walker 4670 | 7.1 / 7.5 / 7.7 / 7.8 | 6.9 / 7.3 / 7.4 / 7.4 | 4 / 0 / 3 / 26 |
| Formation 490 | 6.5 / 8.4 / 8.7 / 9.5 | 5.7 / 7.9 / 8.2 / 8.4 | 5 / 4 / 0 / 0 |
| Eclipse 18700 | 6.2 / 7.0 / 10.3 / 10.3 | 6.1 / 6.3 / 9.6 / 10.1 | 3 / 2 / 4 / 26 |
| Explosions 2230 | 5.1 / 5.5 / 8.6 / 8.6 | 5.1 / 5.7 / 8.5 / 8.9 | 3 / 0 / 8 / 78 |
| Swap 240 | 5.8 / 6.2 / 10.6 / 12.8 | 5.9 / 9.2 / 11.1 / 13.9 | 2 / 0 / 0 / 0 |
| Paired Eclipse 18700 | 7.7 / 8.3 / 8.5 / 11.3 | 8.1 / 9.4 / 10.3 / 13.3 | 3 / 2 / 4 / 26 |
| Reverse seek, 100 samples | 6.6 / 9.4 / 11.2 / 11.7 | 0.3 / 1.1 / 1.7 / 2.2 | No drawing |

The table uses the first pass of the back-to-back repeat. [Raw runs](r001-benchmarks.json) include separate simulation and drawing times, the second pass and both initial trials. The initial candidate dock median was 11.0 ms versus 8.3 ms initially on the archive. The repeat did not confirm a uniform regression. Some tails worsened, especially on weapon switching and paired drawing. Simulation p95 was at most 0.1 ms on the repeat, with many samples below timer resolution. After garbage collection the candidate JS heap went from 1,084,124 bytes to 2,558,968 after pass one and 2,309,712 after pass two. This short check excludes native bitmap memory and cannot rule out leaks. Paired rendering excludes DOM updates. These are software submission and readback costs, not display cadence.

The strongest measured change was backward seeking. Retain software rasterisation, bounded sprites, distance culling and projected contact shadows. Baking scenery, pooling small effects, backface rejection on consistently wound solids or changing renderer requires separate matched measurements. No physical GPU figures were collected.

At 48 kHz one simulation tick maps to 400 stereo frames at unity speed. The first input starts at frame zero. Events JSON assigns each raw cue frame `(tick - 1) * 400`. Replaying the examples after JSON conversion reproduced their ordered cue lists. Live playback still combines duplicate cues per animation frame and uses the browser audio clock and random noise. Sample-identical synthesis would also require a fixed noise stream, resampling policy, deterministic mixing and scheduling. The 20 isolated effects, mute and simulated interrupted-context resume passed. There was no listening or physical latency test.

## Qualification and remaining work

- Local Bun 1.4.5 passed 162 tests and 9,528 assertions. Four stress starts each ran 1,000 seeded cases including known command changes, JSON, backward seeks and comparison. The pilot verifier returned 66,045 at 8,308 for Pier and 60,690 at 19,609 for Starwake. [The marathon](../tests/marathon.js) cleared on tick 72,000 and survived all 120 checkpoint intervals. Longer files and incomplete campaigns were rejected.
- HTTP source, project-relative HTTP and offline file tests passed. Both campaigns, all five game speeds, storage denial, muted reduced-motion Review, full exports, failed replacements, interruptions and restart cycles were exercised. The edge matrix added 135 mouse samples at DPR 1, 1.25 and 2 across 1280 × 720, 1920 × 1080, 2560 × 1440, 3440 × 1440 and 680 × 800. Another 18 emulated taps covered 390 × 844 and 844 × 390. All mapped within 0.51 CSS pixels. The existing moving-pointer test still scored both optic hits. Fullscreen entered and exited at each desktop scale.
- Two local builds from different directories produced 2,520,072 bytes, up 40,200 bytes from the archive, SHA-256 `7b512458a7f86e80b8ec820ed1c56a564c7161fc3f9e4009d83aa61c3ff8d88c`. This checksum applies to the stated local Bun build. CI pins Bun 1.3.6.
- See [outstanding qualification](../ROADMAP.md#open-qualification-after-rsl-r003) for device, browser, memory, fairness, audio and deployment limits. The release evidence remains separate from these experiments.
