# Rail Shooter Lab · v1.0.0 release checks

The candidate uses `railshooterlab.run/4`. The comparison baseline is [c37f7b5](https://github.com/QSOLKCB/RailShooterLab/commit/c37f7b511de9059ca095baddda23a125e24abec3), the first Foundry build. The [test instructions](CHECKS.md) cover the regular suite, offline package and browser setup. The checks below used Linux x86-64, Bun 1.3.6 and headless Chromium 133 and 158.

## Reproduced problems and corrections

| Case | What happened on the earlier build | Candidate behaviour |
| --- | --- | --- |
| Pier Zero · Act II fuel | Blowing the first fuel cell just after tick 270 killed the neighbouring VTOL during its spawn delay. | The blast checks visibility and vulnerability. |
| Riot plates | A blocked body shot flashed as a hit and increased accuracy. An open plate could close before a simultaneous player shot resolved. | Only a volley that connects earns hit credit. A lethal player shot on the firing tick prevents retaliation. An optic marker helps with closed plates. |
| Timing | The Arcade clock lasted 7,201 combat ticks. Roll could still be unavailable 222 ticks after use. | The clock expires at 7,200 combat ticks and base roll is available again at tick 222. |
| Six bosses | The shield indicator could lag the final emitter's destruction by one tick. | The full volley resolves against the shield, then the core unlocks immediately. |
| Starwake · avoidance | A pilot could skip every formation, kill only the ten boss parts and win even on Expert. Exiting ships could shoot off screen. | Each act requires 8, 12 or 16 formation kills. Reserve waves allow recovery. Exiting ships stop firing outside the visible attack area. |
| Input | A cancelled tap could consume an action. A drag that started outside the canvas could fire. | Cancelled presses are cleared. The cabinet requires a press inside the game before held fire can start. |
| Recordings | Invalid game or preset types, invalid speeds and impossible purchases could pass through the reader. A run longer than ten minutes could offer an unusable replay file. | Validate metadata, control rows and purchases. After 72,000 ticks offer statistics only. |

Earlier recordings retain their original simulation rules. Scores are separate for the new campaigns. The checks replayed four player-supplied files from formats 1 and 3 and saved campaign runs from formats 2 and 3. Player inputs are excluded from this repository.

## Balance experiment

[The trial driver](../tests/balance.js) tests both versions with identical seed sets. It samples visible targets every 28–46 ticks (about 233–383 ms), holds each aim and adds up to 38 horizontal and 32 vertical units of error on the 1280 × 720 sight plane. It knows target positions and attack timings. It does not edit the game state. The same decisions can lead to different later targets as the game changes.

- **Basic** uses one weapon, skips manual defence and buys no upgrades. Automatic reloads and incidental Starwake pickups still apply.
- **Defensive** also seeks dock supplies, takes cover or rolls on warnings and spends points in menu order. Neither policy fires novas.

Run from the repository root. Each command emits one JSON line per game, preset and policy. Times average successful clears only. Damage averages all attempts. The first two commands cover 12 tuning seeds per condition. The second pair uses 24 fresh seeds per condition.

```sh
bun tests/balance.js 3 12
bun tests/balance.js 4 12
bun tests/balance.js 3 24 12
bun tests/balance.js 4 24 12
```

### Expert · 24 fresh seeds per weapon and policy

| Game | Weapon | Basic wins before | Basic wins now | Defensive wins now | Defensive mean time now |
| --- | --- | ---: | ---: | ---: | ---: |
| Pier Zero | Tern P4 | 21 | 21 | 24 | 72.4 s |
| Pier Zero | Swift S6 | 24 | 24 | 24 | 64.7 s |
| Pier Zero | Heron H8 | 24 | 24 | 24 | 69.2 s |
| Pier Zero | Peregrine S9 | 24 | 24 | 24 | 70.6 s |
| Starwake | Ibis I8 | 17 | 17 | 24 | 159.2 s |
| Starwake | Osprey R7 | 1 | 13 | 24 | 161.0 s |
| Starwake | Kingfisher K7 | 17 | 18 | 24 | 161.6 s |
| Starwake | Puffin P6 | 24 | 24 | 24 | 157.2 s |

Both policies cleared every Recruit and Arcade trial on these fresh seeds. Across all three presets and both policies the candidate cleared 1,125 of 1,152 fresh trials. The baseline cleared 1,112. These are synthetic comparisons, not predictions of human win rates.

The nominal Swift interval increased from 89 to 116 ms, Heron fell from 390 to 340 ms and Osprey fell from 155 to 120 ms. Actual shots resolve on 120 Hz ticks. With defence, the Expert gap between the fastest and slowest average clear fell from 10.0 to 7.7 seconds in Pier Zero and from 11.6 to 4.4 seconds in Starwake. The final mod rank moved from stage 5 to 8 in Pier Zero and from 4 to 7 in Starwake. Shorter routes have closer milestones.

## Remaining playtests

The automated pilot still favours Swift for speed and Puffin for forgiving splash damage. Try the same section with each weapon on a physical mouse and touchscreen. Record missed shots, first mod purchase, reserve waves and whether incoming warnings are legible. The audio check measures synthesised samples. Speaker output and input latency need hardware checks. Firefox and Safari remain unverified.

## Follow-up after v1.0.0

The original evidence above remains the Double Feature release record. [RSL-R001](RSL-R001.md) repeats the version 4 sweep from the archived baseline and the refinement branch, including the 13/24 and 24/24 Osprey Expert results. A separate holdout set, replay comparison checks and headless measurements are listed there. The proposed v1.1.0 programme still requires human and physical device qualification.

[RSL-R002](RSL-R002.md) compares the impact and warning changes with the PR #3 merge. Both full pilot recordings, the aggregate balance sweep and the individual holdout rows matched. The schedule trial remains confined to tests.

[RSL-R003](RSL-R003.md) adds a separate run/5 playtest. The standard run/4 sweep still matches the PR #4 merge. The coordinated trial cleared 1,117 of 1,152 synthetic runs, including 9/24 basic and 24/24 defensive Expert Osprey runs. The default schedule and the v1.0.0 evidence above remain unchanged.

[RSL-R004](RSL-R004.md) introduces run/6 for the optional Pump Station trial. The standard and coordinated sweeps matched the PR #5 merge. The run/6 Pier Zero sweep matched standard Pier Zero at 573/576 clears. These pilots avoid fuel cells, so a separate 36-run comparison exercises both the pressure burst and the shutter. No default rules or release thresholds changed.

[RSL-R005](RSL-R005.md) changes the presentation of both campaigns. All three balance sweeps matched the PR #6 merge byte for byte. The report compares warning contrast, recorded frame times and a test-only WebGL 2 bake. The moving dock approach cost more in the headless comparison. SwiftShader and emulated touch leave physical GPU performance and human recognition open. The v1.0.0 evidence above remains unchanged.

## RSL-R006 · Development checks

[The Armoury](RSL-R006.md) adds eight model comparisons, isolated test fire and upgrade previews. Standard and both trial sweeps matched the PR #7 merge byte for byte. Expert Osprey again cleared 13/24 basic and 24/24 defensive runs. All 576 defensive Expert [upgrade order trials](../tests/orders.js) cleared. That policy cannot establish a human preference or justify retuning the weapons. Physical controls, recognition during swaps and listening tests remain open. The historical release evidence above stands.

## RSL-R007 · Development checks

[The Sound of Combat](RSL-R007.md) adds local stereo and mono effects, a Classic comparison and verified offline WAV rendering. Against the PR #8 merge, 84 complete pilot recordings and all three 24-seed sweeps matched byte for byte. Expert Osprey remained at 13/24 basic and 24/24 defensive clears. Recording formats 1–6 retain their rules.

The [sound checks](CHECKS.md#rsl-r007-qualification) matched browser and CLI PCM and measured competing audio during the first Swift burst. Headless Chromium covered interruption, mute, pause and seek. Hearing the warning, identifying its direction and recovering after physical output changes still need listening tests. These are development results. The v1.0.0 evidence above remains unchanged.

## RSL-R008 · Development checks

[The Six Guardians](RSL-R008.md) adds visible boss phases and six one-tick comparisons. Both the PR #9 merge and this build verified the two full tours and all twelve comparison recordings. The 84 pilot recordings and three balance sweeps matched the merge byte for byte. Standard Expert Osprey again cleared 13/24 basic and 24/24 defensive runs. No combat rules or release thresholds changed. The headless timings leave physical frame pacing, legibility, listening and human reactions for separate qualification.

## RSL-R009 · Development checks

[The Flight Envelope](RSL-R009.md) preserves steering and combat rules. The PR #10 archive and this checkout verified all eight new flights. The 84 pilot files, three 24-seed balance sweeps and 192 holdout rows matched byte for byte. Expert Osprey again cleared 13/24 basic and 24/24 defensive runs. All three roll cooldowns retained 703 shots on one synthetic flight. The second Thrusters rank saved one hull point at the tested cadence. Human recognition, physical controls and device frame pacing remain open.

## RSL-R010 · Development checks

[The Arcade Cabinet](RSL-R010.md) fixes lost between-tick taps. The PR #11 reader and the current reader verified the same 32 new browser recordings. Mouse, keyboard, emulated touch and injected standard pad inputs agreed on the Pier optic and block and the Starwake hit and dodge. All 84 pilot comparisons and three 24-seed sweeps matched the merge. Expert Osprey cleared 13/24 basic and 24/24 defensive runs. Physical latency, calibration, browser permissions and human play remain open. The published release evidence stands.

## RSL-R011 · Development checks

[The Agent Workbench](RSL-R011.md) reproduced 2,880 archived trial summaries, including losses, across Standard, Coordinated and Demolition. Standard Expert Osprey cleared 13/24 basic and 24/24 defensive runs on seeds 6713–6736. An independent client reproduced both fixed pilots through the local interface after an invalid command. The game rules, recording formats and published release evidence stand. These synthetic checks leave human play and physical hardware qualification open.

## RSL-R012 · Final qualification

[The automated pass](RSL-R012.md) matched the published Standard sweep byte for byte. The original seeds cleared 1,125/1,152. A separate set on the same rules cleared 1,122/1,152. Expert Osprey cleared 10/24 basic and 24/24 defensive runs on that new set. The comparisons leave combat rules and the two opt-in trials unchanged. The [archive runner](CHECKS.md#rsl-r012-qualification) checks both historical baselines. Its synthetic outputs are separate from [human and equipment observations](PLAYTEST.md). A release decision remains open. No new version is published here.
