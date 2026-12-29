# Rail Shooter Lab roadmap

## v2.0.0 — ONE TICK LATER

**[Released 29 December 2026](https://github.com/QSOLKCB/RailShooterLab/releases/tag/v2.0.0)** · [Downloads and verification](README.md#release-downloads) · [Play online](https://qsolkcb.github.io/RailShooterLab/) · [Open qualification](#open-qualification)

Both nine-stage campaigns now let you compare two recordings at 120 Hz. Try [the deciding shot](README.md#playtest-report) in Pier Zero. At tick 2,013 the earlier guard blocks the shot and the later one ends the run.

| Release evidence | Result |
| --- | --- |
| [Tagged source](https://github.com/QSOLKCB/RailShooterLab/commit/226963f2c6d3226a65ed405ff7b77056a9965513) | The [post-merge workflow](https://github.com/QSOLKCB/RailShooterLab/actions/runs/52496826615) passed 292 tests, verified 420 replay configurations and deployed GitHub Pages. |
| [Offline edition](https://github.com/QSOLKCB/RailShooterLab/releases/download/v2.0.0/RailShooterLab.html) | The published HTML matches the 2,706,858-byte build from the tag using Bun 1.3.6. Use the [release checksum](https://github.com/QSOLKCB/RailShooterLab/releases/download/v2.0.0/SHA256SUMS) for this file. |
| [Final qualification](docs/RSL-R012.md) | 9,000 seeded stress cases passed, 2,880 agent summaries matched the archive and 27 stage frames matched in Chromium. The local Bun 1.4.5 benchmark build has a separate digest. |
| [Balance comparisons](docs/qualification/archived.json) | Standard reproduced the [v1.0.0 baseline](docs/RELEASE-CHECKS.md) with 1,125 clears in 1,152 runs. Fresh seeds yielded 1,122 clears in 1,152 runs. These are automated pilots. |

## After v2.0.0

1. **Test the warning cues with people.** Use the [playtest guide](docs/PLAYTEST.md#qualification-record) to repeat the same section with sound off and on, then compare full and reduced motion. Save Run JSON for replay and Playtest JSON for observations.
2. **Compare the two trials separately.** Keep Standard as the default. Compare coordinated attacks and Pump Station demolition against Standard on the same route, weapon and difficulty. Record missed warnings, damage and the choices players saw before changing the rules.
3. **Measure physical hardware.** Check [input, sound, rendering and memory](#open-qualification) on actual controllers, phones, speakers and low-power machines. Keep WebGL mesh acceleration in the benchmark until image differences and sustained frame times have been reviewed.

## The twelve refinement missions

The [qualification report](docs/RSL-R012.md) used the proposed version number v1.1.0. The published release is **v2.0.0** and includes all twelve missions. The [first release](https://github.com/QSOLKCB/RailShooterLab/releases/tag/v1.0.0) remains available for comparisons.

| Mission | Status and scope |
| --- | --- |
| RSL-R001 — THE DECIDING TICK | [Implemented](docs/RSL-R001.md) · Compare verified recordings side by side, rewind and find the first changed input and its consequences. |
| RSL-R002 — THE ART OF IMPACT | [Implemented](docs/RSL-R002.md) · Hit confirmation, recoil, weapon presentation, environmental reactions, directional damage and reduced motion. |
| RSL-R003 — THE THINKING ENEMY | [Opt-in trial](docs/RSL-R003.md) · Coordinated decisions, formation spacing, defensive reactions, tactics and difficulty timing. |
| RSL-R004 — CONTROLLED DEMOLITION | [Opt-in trial](docs/RSL-R004.md) · Deterministic scenery damage, procedural debris, a bounded chain reaction and interactive cover at Pump Station. |
| RSL-R005 — THE VISUAL OFFENSIVE | [Implemented](docs/RSL-R005.md) · Environment geometry, depth, lighting, reflections, shadows, particles and explosions. Acceleration remains a benchmark experiment. |
| RSL-R006 — THE ARMOURY | [Implemented](docs/RSL-R006.md) · Eight Foundry finishes, projected firing points, animated previews and mod comparisons. Human balance checks remain open. |
| RSL-R007 — THE SOUND OF COMBAT | [Implemented](docs/RSL-R007.md) · Demolab synthesis techniques, environmental effects, adaptive stereo and deterministic offline rendering. Physical listening tests remain open. |
| RSL-R008 — THE SIX GUARDIANS | [Implemented](docs/RSL-R008.md) · Six distinct silhouettes, emitter and core states, attack clocks, phase navigation and six one-tick defence comparisons. |
| RSL-R009 — THE FLIGHT ENVELOPE | [Implemented](docs/RSL-R009.md) · Heading and bank cues, formations, bolt and mine warnings, timed repair gates, reach maps and four flight comparisons. |
| RSL-R010 — THE ARCADE CABINET | [Implemented](docs/RSL-R010.md) · Buffered presses, keyboard fine aim, touch options, standard pad, fullscreen alignment and tick display. Absolute mouse calibration remains experimental. |
| RSL-R011 — THE AGENT WORKBENCH | [Implemented](docs/RSL-R011.md) · Versioned local JSON, pilots, matched headless trials, replay inspection and an [SDK](docs/AGENT-SDK.md). Rust integration remains conditional. |
| RSL-R012 — THE FINAL QUALIFICATION | [Automated checks complete](docs/RSL-R012.md) · Replay, balance, adversarial tests, images, performance and offline packaging. [Physical playtests](docs/PLAYTEST.md) remain open. |

## Replay and combat checks

### Compare two runs in Review

- [x] Open a local Run JSON file using the existing [recording reader](site/src/tape.js). Apply the [CLI's](tools/replay.js) 16 MiB limit before parsing, replay to completion and verify the entire summary. Keep the active review intact if a file is incomplete, exceeds 72,000 ticks or contains an impossible purchase.
- [x] Compare two runs with matching game, route, rules, preset and speed. Allow different inputs and show the loadouts. Mark the first changed command **and** the first resulting change to damage, ammo, cooldown, score or objective state. Handle a shorter run ending before its partner.
- [x] Step back one tick, then advance again. Compare the result with uninterrupted playback. A run compared with itself must have no differences. Keep formats 1–3 on their original rules and label incompatible pairs before comparison.
- [x] Make two synthetic cases with the [pilot](tests/pilot.js). Delay cover by one tick around an incoming shot in Pier Zero. Move a Starwake roll across the end of its cooldown. Show the original warning, input and damage on the same timeline at 120 Hz.

[The deciding tick](docs/RSL-R001.md) documents the implementation, including the generated examples, a Pages-style local subpath and the disconnected standalone HTML. Personal recordings remain local. The v2.0.0 reader supports Run JSON versions 1–6.

### Check enemy decisions and weapon feedback

| Encounter | Refinement goal | Check it on the same inputs |
| --- | --- | --- |
| Pier Zero · Riot unit | Distinguish a blocked plate, an optic hit and a miss through shape and sound. | Shoot on both sides of the opening tick. Only damaging hits count towards accuracy. Check the pointer at the centre and corners during recoil, resizing and camera shake. |
| Pier Zero · Act II fuel | Give scenery an intact, damaged and spent state. Start with one fuel cell and keep debris cosmetic. | Trigger the blast while the VTOL is waiting to appear. A spent cell cannot explode again. Couriers stay safe from splash damage. |
| Starwake · Lancers and Bombers | Try spacing attack decisions to avoid overlapping warnings. Lock the chosen lane once it is announced. | Save the minimum escape gap, warning duration, damage and time unable to fire. Test a roll on either side of the safe window and check that departing ships stop firing. |
| Starwake · Eclipse | Give each mirrored danger band a distinct shape and pulse. | Follow the ship and sight separately. The beam must land where indicated. Try reduced motion and muted audio. |

[The Art of Impact](docs/RSL-R002.md) covers the riot opening boundary, impact sounds and shapes, a cosmetic rupture on the one-hit tank, recorded attack origins, recoil, reduced motion and locked Starwake warnings. Tracking precedes launch. From launch the landing markers stay fixed. Tests include both sides of a protection boundary and both Eclipse bands.

**Coordinated trial · RSL-R003** — The [first spacing test](tests/spacing.js) shrank the minimum horizontal gap on 8 of 15 paired paths. [The Thinking Enemy](docs/RSL-R003.md) tests a different approach on the same inputs. Only one gap shrank, yet Recruit hull loss rose from five points to eight. Expert warnings still overlap. The default schedule stays unchanged. Compare observed responses and missed cues with people before adopting a timing change.

**Pump Station trial · RSL-R004** — [Controlled Demolition](docs/RSL-R004.md) adds a damaged tank, one delayed blast, cosmetic fragments and a valve that can divert pressure into a one-use shutter. Review compares the two sides of the deadline at tick 600. The [opening traces](tests/pressure.js) compare both choices with the standard single blast. The experiment stays in one wave. Human reaction and strategy tests remain open.

**Rendering · RSL-R005** — [The Visual Offensive](docs/RSL-R005.md) adds wet-deck lighting, shadows, more detailed escorts and ice, and tick-based explosions. The [recorded windows](tests/benchmark.py) alternate which renderer goes first at each tick. [Warning probes](tests/visuals.py) cover both motion settings. The optional WebGL 2 mesh experiment stays in tests.

**Equipment · RSL-R006** — [The Armoury](docs/RSL-R006.md) compares the eight pinned profiles with both Review sizes, checks tracer alignment and adds local test fire. Players can preview all six ranks before starting and undo pending purchases while paused. All 576 [upgrade order trials](tests/orders.js) cleared under one defensive policy. Human choices, physical touch comfort and recognition during rapid swaps remain open. Keep the combat rules until those comparisons are available.

**Audio · RSL-R007** — [The Sound of Combat](docs/RSL-R007.md) compares Classic and a local Demolab adaptation on the same inputs. In Review → Sound check, Swift and the left sentry start together at tick 214. Ducking reduced competing audio by 6.07 dB RMS over the first 100 ms in this example. Mute, pause, seek and WAV checks passed in headless Chromium. Test whether players hear and locate the warning on physical speakers and headphones.

**Bosses · RSL-R008** — [The Six Guardians](docs/RSL-R008.md) follows each emitter through the last shielded volley, core exposure, first damage and final hit. Compare a defence one tick late on all six bosses. Kiln Walker’s shockwave lands after its shield breaks. The Citadel’s last beam is interrupted by the final hit. Existing rules and recordings retain their timing.

**Flight · RSL-R009** — [The Flight Envelope](docs/RSL-R009.md) compares the same steering samples at both motion settings. Review plots lateral and vertical escape routes, counts warning ticks outside beam lanes and follows repairs and formations. Test the last climb, mirrored crossing, mine and ring before changing the controls. The three Thrusters budgets kept all 703 shots on one recorded path. Only the second rank saved hull at that press interval.

**Controls · RSL-R010** — [The Arcade Cabinet](docs/RSL-R010.md) compares keyboard, mouse, touch and a simulated standard pad. The short keyboard press that missed input 216 now scores the same Pier Zero optic hit. All four traces dodge the first Starwake volley. Test the five-mark correction, stick drift, interrupted touch and focus recovery on physical equipment.

**Local agents · RSL-R011** — [The Agent Workbench](docs/RSL-R011.md) compares two seeded policies in Review. An [independent client](examples/agent.py) used only observations to reproduce both fixed pilots through [agent/1](docs/AGENT-SDK.md), including their first actions, complete recordings and final summaries. A rejected weapon left input zero available. The JavaScript implementation ran and verified a 48-run Osprey comparison in 1.182 s on the test host. Revisit Rust if a measured workload or a client integration warrants it.

**Final qualification · RSL-R012** — [The automated pass](docs/RSL-R012.md) covers the release and PR #13 archives, both distribution formats, 420 replay configurations, 9,000 stress cases, 27 stage images and a fresh 1,152-run balance set. [Playtest reports](docs/PLAYTEST.md) separate verified tick gaps, live browser intervals and player observations.

Keep presentation changes independent of the simulation. For altered combat rules, retain the old replay path and version the new rules before recording them.

### Recheck balance with people

The [v1.0.0 pilots](docs/RELEASE-CHECKS.md) favoured Swift for speed and Puffin for forgiving splash damage. On Expert, the basic Osprey pilot cleared 13 of 24 historical runs and 10 of 24 with fresh seeds. The defensive pilot cleared all 24 in both sets. Compare play styles before changing the firing interval.

1. Repeat the [balance sweep](tests/balance.js) by weapon, difficulty and policy. Compare first purchase, reinforcements, damage, clears and time. Change one parameter at a time.
2. Rotate weapon order for human runs through the same section. Record missed warnings, mistaken purchases and comfort on a physical mouse and touchscreen. Keep these results separate from synthetic clears.
3. Run the [stress checks](tests/stress.js) and [browser checks](tests/browser.py) before and after. Save a minimal replay for any regression and check that viewing it leaves local bests untouched.

## Further playtests and equipment

| Experiment | Starting point | Next measurement |
| --- | --- | --- |
| Armoury | Four weapons per game, four supply types and three two-rank tracks per game | Compare human clears against the [seeded trials](docs/RELEASE-CHECKS.md). Check whether new players spend their first point, how often they need reinforcements and whether Swift and Puffin dominate human runs. |
| Pier Zero | Six-lane waves, three bosses and cursor alignment at multiple sizes | Replay a final-second shot at several duck timings and compare blocks, hits and reloads. |
| Starwake | Twenty-four scheduled formations, reserve waves, three bosses and mirrored beam lanes | Repeat the three [cooldown trials](tests/flight.js) with human timings. Measure missed shots and damage before adding solid obstacles. |
| Input | Mouse, keyboard, split touch, standard Gamepad API and absolute pointer correction | Measure physical switch-to-display latency, calibration residuals, drift and multi-contact comfort on the same targets. |
| Rendering | Canvas 2D with software meshes, a bounded view cache and eight panoramas | Measure median and tail frame times on integrated GPUs and low-power CPUs. Repeat the RTX mesh experiment on integrated GPUs at the same tick and camera. |
| Replays | Local import, verified comparison and JSON export for the first ten minutes | Check long imports on low-memory phones and compare event navigation with human reviewers. |
| Sound | Combat stereo, mono, Classic and offline WAV | Compare warning recognition during bursts. Measure latency and recovery after switching tabs. |

## Open qualification

- Physical mouse and touchscreen latency, browser zoom, interrupted touch on real phones, speaker and headphone output, real device audio recovery, interactive Firefox and Safari sessions, low-power CPUs and integrated GPU frame pacing still need independent checks. Headless Chromium covered DPR and fullscreen transitions. Headless Firefox and WebKit covered the playtest workflow only.
- Compare full and reduced motion with sound off on physical phones and desktop displays. Check whether players recognise the plate, exposed optic, mirrored warning and expiring roll during overlapping fire. The new cues have only been checked in automated runs and frame captures.
- Run the [paired playtest](docs/RSL-R003.md#paired-playtest) on keyboard, pointer and touch. The level-flight check assumes pointer travel speed, one altitude and already committed shots. It cannot establish that a human saw a warning or that damage was inevitable. Investigate Recruit damage and Expert Osprey and Kingfisher losses before changing the default. Measure trial performance on physical devices.
- Play the [Pump Station fork](docs/RSL-R004.md#human-playtest) on physical devices with all four weapons. Check whether players recognise the valve, understand the shutter and have time to divert pressure while recovering from a shot. Scripted inputs and emulated touch cannot establish fairness. The standard tank remains a single blast. Destruction beyond the first Pump Station wave and combined tactics and demolition rules are untested proposals.
- Repeat the [visual checks](docs/CHECKS.md#rsl-r005-qualification) on integrated GPUs and low-power phones. Check moving dock approaches, Aurora Belt and paired Review for frame pacing and memory pressure. SwiftShader cannot establish a hardware advantage. Pixel samples cannot establish that a player recognised a threat.
- Human judgement of upgrade choices and difficulty remains outstanding.
- Import verification runs synchronously after file reading. Test responsiveness with two ten-minute files on small devices. Check prolonged memory use beyond the short benchmark.
- The [sound checks](docs/CHECKS.md#rsl-r007-qualification) verify offline PCM bytes. Live Web Audio scheduling, device resampling, slow playback and interruptions can change output. Check gaps on slow devices, stereo direction, mono clarity and listening fatigue during long bursts. Classic retains its random noise and has no deterministic export.
- Repeat the [guardian checks](docs/CHECKS.md#rsl-r008-qualification) on small physical screens and low-power hardware. Test whether players can recognise the second shot, read both overlapping timers, track the rotating guns and clear mirrored beams with audio muted. Measure missed warnings, reaction time and paired Review performance before retuning attacks. Synthetic clears leave human fairness open.
- Repeat the [flight checks](docs/CHECKS.md#rsl-r009-qualification) with people and on low-power displays. The route estimates assume pointer speed and one fixed axis. Mixed-axis movement, keyboard travel and future enemy shots can change the result. A late frame in paired mine playback reached 21.5 ms in headless Chromium. Check physical pacing and small-screen readability. Ice, debris and station structures remain scenery.
- Repeat the [cabinet checks](docs/CHECKS.md#rsl-r010-qualification) on physical controllers, a mouse-emulating gun, phones and a local cabinet. The automated pad uses injected standard samples. A press entirely between gamepad polls is invisible. Absolute calibration covers axis scale and offset only. Native gun protocols, off-screen input and controller-only browser permissions remain outside this test. Measure input-to-photon latency separately.
- Repeat the [agent checks](docs/CHECKS.md#rsl-r011-qualification) on slower machines. Generating and verifying a pair still runs on the browser main thread. The CLI accepts 16 MiB per request including both runs in a comparison. Use separate Review imports for larger pairs. The independent client uses Bun’s simulation. There is no second simulation implementation or Rust dependency.
- The [RSL-R012 checks](docs/CHECKS.md#rsl-r012-qualification) used a discrete RTX 5060 Ti for the experimental mesh path. Cold views improved, cached views were close and pixels differed. The shipping software path stays in place. Three paired ten-minute imports leave long-session memory and low-power responsiveness open.
- After the v2.0.0 deployment, the [Playtest report checks](tests/playtest.py) passed in headless Chromium 156 on the live Pages site and in the offline edition. Repeat the hosted checks in Firefox and Safari on physical devices.
