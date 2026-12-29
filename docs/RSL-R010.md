# RSL-R010 · The Arcade Cabinet

**Can a quick tap hit the same optic as a mouse click?** On the [PR #11 merge](https://github.com/QSOLKCB/RailShooterLab/pull/11), pressing and releasing Z between two game frames lost the shot. The same player position now earns 220 points with a key, a click, a touch or a sampled gamepad button.

Baseline `b418df411339a4a9501afbce1049f74b8e615fe9`. Implementation and tests through `2de1d9dd703bb0d12fea722132aba28f7703f3ab`. These are synthetic Arcade runs at 120 Hz. [Reproduction commands](CHECKS.md#rsl-r010-qualification) build the archived reader and compare it with the current one. No simulation, enemy behaviour, weapon, scoring or recording rules changed.

## Set up a local cabinet

Open **Cabinet** above the posters. Try the stick and both triggers before starting a run. The inner circle marks the dead zone and the dot shows the response after filtering. In this capture both fire and defence are held. Start returns to the game selector. [Controls](../README.md#the-arcade-cabinet) lists the bindings.

![Controller test with two buttons active and the stick above and right of centre](cabinet/station-pad.webp)

The [selector before](cabinet/station-before.webp) clipped the Review label on desktop. A width rule meant for icon buttons overrode the wider control. The [updated selector](cabinet/station-after.webp) keeps labels on wide displays and accessible icon buttons on narrow ones. The [browser test](../tests/station.py) checks header and button overflow at seven widths from 320 to 1280 CSS pixels.

**Show input ticks** adds a strip below the game. Tick is the state on screen. The middle label retains the latest newly pressed action with its zero-based input index. XY is the rounded sight position. A command may fall during reload or cooldown. Use Review to inspect the consequence. This frame shows state 228 after input 216.

![Calibrated Pier Zero sight at 332 by 372 after the optic shot](cabinet/station-hit.webp)

## Two matched encounters

The driven browser visits a local `/RailShooterLab/` path and opens the standalone file with networking disabled. Each uses a fresh context per control path. The run continues without further intervention until defeat, so the normal results and download checks apply. These are deliberately short input sequences.

| Game | Command | Resulting state | PR #11 keyboard | Current results for all four paths |
| --- | --- | --- | --- | --- |
| Pier Zero | Fire 216 | 217 | No shot | One optic hit, 220 points |
| Pier Zero | Cover 540–575 | 562 | One block | One block, run ends at 2362 |
| Starwake | Fire 360 | 361 | No shot | One hit, no kill |
| Starwake | Roll 444 | 459 | One dodge | One dodge, run ends at 1841 |

- **Pier Zero** starts at (640, 350). At input 168 hold left for 42 ticks and down for the first three. The D-pad repeats those directions. The pointer paths tap (332, 372) directly. All four sights round to the same point at 217. The old keyboard run ended at 2013 with zero points. Both old pointer runs ended at 2362 with 220.
- **Starwake** stays at sight (640, 300). Space and release occur between steps. The test pad presses and releases across a poll that advances zero ticks. The hit leaves the target alive. Score and duration alone would miss this regression. Compare the shot and hit counts.
- Input rows differ because steering to a target takes time. Each game's complete result summary matched across devices and both editions. The PR #11 build had no gamepad path. Its reader verified every new tape.

### Sampling and interruptions

The old keyboard code only checked which keys remained down. [Button handling](../site/src/controls.js) now tracks both the held sources and new presses per action. A normal release retains the press through the next sample. Cancellation removes just that source. Play, pause, focus loss and restart clear pending commands. Held fire and cover continue. Roll, nova and manual reload require new presses. Multiple transitions of one action within one simulation interval still collapse to a single boolean.

The [controller](../site/src/gamepad.js) is opt-in. It polls the first connected standard mapping and keeps its port until loss. Controls must be neutral at startup and after interruptions. Removal during active pad play pauses the run. An unavailable API, blocked access or nonstandard mapping leaves the other controls available. A held trigger and its matching face button share an action. A press invisible to every poll cannot be recovered.

Full stick travel on one axis matches the keyboard rate, 880 sight units per simulation second on the pier or 635 in flight. The dead zone is radial, with a linear response outside it. Shift reduces Pier keyboard travel to one third. Fine and analog movement use ordinary one-tick XY destinations. Digital travel keeps the existing integer directions. The [cabinet](../site/src/main.js) passes these commands to the same recorder and simulation. No hardware IDs, device samples or calibration data go into Run JSON.

| Game speed | Driven display Hz | First input after one second and a pause | Ticks of B held for one frame |
| ---: | ---: | ---: | ---: |
| 70% | 60 | 84 | 1 |
| 85% | 144 | 102 | 1 |
| 100% | 60 | 120 | 2 |
| 115% | 144 | 138 | 1 |
| 130% | 60 | 156 | 2 |

Storage was denied. Each short keyboard fire and left press lasted one tick at the listed input. The first test assumed that a frame-long gamepad hold would always last one tick too. At 100% the exported trace had B active at 120 and 121. That matches two 120 Hz steps per 60 Hz frame. The test now checks elapsed simulation steps and retention through a zero-step frame separately.

**Separate touch fire** allows steering with one contact, firing with another and rolling with a third. This disconnected capture uses the reversed row. After cancellation the next sample at 384 had no destination or held actions. The check also interrupted a pending key press with window blur.

![Starwake with three emulated contacts and Fire plus Roll at input 372](cabinet/station-touch.webp)

## Absolute mouse experiment

Set the intended display size first. **Calibrate** uses the playable rectangle and waits for four corner marks and a centre check. A change to the rectangle restarts sampling. Each accepted point uses the press coordinates and requires a completed primary mouse release.

![The first of five alignment marks in the actual game rectangle](cabinet/station-marks.webp)

The [alignment panel](../site/src/station.js) fits independent scale and translation per axis from the four outer marks. The centre does not contribute to the fit. Reject a scale outside 0.75–1.25, translations above 15% of an axis, or a maximum error above 16 units on the 1280 × 720 sight plane. **Use correction** stores only the four coefficients in local preferences. Cancel and failed samples preserve the previous fit. **Reset aim** restores the native mouse sight. An active correction applies to every Pier Zero mouse event, including a regular mouse on the same machine.

The test injects raw coordinates (0.91x + 25, 0.89y + 36). On a 1190 × 758 viewport at DPR 1.25 it fits the marks, rejects five repeated centre shots, reloads and repeats shots before, during and after fullscreen. The largest absolute error on either axis of the three recorded shots was below 0.00004 sight units on both builds under test (project mount and standalone). That measures numerical recovery of a synthetic transform. It says nothing about sensor accuracy. The existing 135 mouse and 18 touch samples also stayed within 0.51 CSS pixels at the tested centres and edges.

## Engineering checks

- Local Bun 1.4.5 passed 258 tests on the archive and 270 here. Nine 1,000-case stress batches covered the four standard starts and both trials. All 84 matched pilot recordings, three balance sweeps, 192 holdout rows, 576 upgrade orders and 102 pressure, spacing and encounter rows matched byte for byte. Expert Osprey still cleared 13/24 basic and 24/24 defensive cases.
- Both CLI versions agreed on the results of 32 new browser exports and all ten earlier comparison pairs. The standard full campaign pilots still scored 66,045 in Pier Zero and 60,690 in Starwake. Reverse-order seeks across 27 original and expanded stage frames reproduced the same pixels.
- Headless Chromium 161.0.8219.4 on Linux with GPU disabled exercised both editions. The offline file grew from 2,657,266 to 2,681,327 bytes (+24,061) with the same Bun. A second build from another working directory matched. No new runtime dependency or external asset is required.

## Physical cabinet pass

1. Record the browser, OS, device, refresh rate, display mode, DPR, game speed and connection type. Enter fullscreen by click or F. Browser policies may also require a user gesture for sound or access to controllers.
2. Repeat the two targets with a physical keyboard, mouse, phone and standard controller. Measure missed presses and switch-to-visible-response latency with an independent clock or camera. Compare the exported ticks separately. Test unplugging while holding fire and resuming with a button still down.
3. Calibrate a mouse-emulating gun in its final mounting position. Check independent points near every edge and the centre, repeat after a display change and report the residuals. Rotation, nonlinear distortion, off-screen triggers and native peripheral protocols are outside this fit.
4. Check both orientations, handedness, focus order, multi-contact reach, mute and reduced motion with people. Keep recordings local. Physical tests, human comfort, Firefox, Safari and live Pages verification remain open.
