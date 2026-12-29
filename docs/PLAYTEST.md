# Local playtest guide

Use **Playtest JSON** to compare what a recording proves with what a player remembers. Save a separate **Run JSON** so you can check the same moment later. Both files stay local. Keep recordings, player notes and device information outside the repository.

## Run a matched session

1. Record the build revision or offline checksum, device class, display refresh rate, browser, input method, sound and motion settings locally. Keep the viewport, difficulty, route, speed and starting weapon fixed for a pair. Begin with Standard at 100%.
2. In **Cabinet** enable **Measure frame pacing** for this visit. Optionally enable **Show input ticks**. Record whether a test uses a real device or injected inputs. Follow the [cabinet procedure](RSL-R010.md#physical-cabinet-pass) for focus, interruptions and disconnects.
3. Try **Pier Zero → Full → Arcade → Tern P4**. Can the player recognise the first sentry warning, hit the optic, then catch a later volley in cover? Try **Starwake → Full → Arcade → Ibis I8**. Can the player follow the forward sight and move the hull or roll away from the first volley? Compare with [the synthetic traces](RSL-R010.md#two-matched-encounters). Let people play at their own pace.
4. After a win or defeat choose **Review**. Expand **Playtest report** below the timeline. Ask about missed cues, accidental purchases and comfort before revealing the replay. Mark the playback assessment after watching. Export the report and the run before closing Review. Only completed runs through 72,000 ticks support Review.
5. Change one condition. Repeat across players with different starting weapons. An example rotation is 1–2–3–4, then 2–3–4–1, 3–4–1–2 and 4–1–2–3. Alternate which condition comes first. Record dropped attempts separately. Keep the same section across weapons. Compare clears and damage across all attempts, and time among clears. Include failures in the totals.

### What the numbers mean

- **Uncredited shots** counts shots minus credited hits under the recorded rules. It includes some blocked impacts. **First mod** is the resulting state of the first purchase. **Reserves** counts reinforcement formations across all acts. The displayed kit is the initial slot. The summary gives the final weapon.
- **Warning** jumps to the first visible non-boss charge or specialist wind-up. **Guard** jumps to the first fresh guard input. **Protected** is the first covered or rolling state. **Moved 48** is the first displacement of 48 sight units from the hull position at the start. **End** includes interruptions, destroyed attackers and game over. One action can appear in several windows. A median of zero can mean cover was already active. A dash means no sample.
- At 120 Hz, input *n* produces state *n + 1*. Delays are counted from the warning’s first state. For example, the warning at 1714 and guard input 2004 are 290 simulation ticks apart. Players can already be moving, or a frame can display multiple ticks at once. To measure **reaction**, pick a warning before the test and time its first visible frame to the physical switch press with a separate camera or timer. Record the warning number, instrument and uncertainty alongside the local file. Measure switch-to-display latency separately.
- **Frame intervals** come from the live game’s animation callbacks before the 120 ms catch-up limit. Collection skips the first callback after starting or resuming. The bounded histogram uses 0.1 ms bins. The report gives count, median, p95, p99, maximum and number over 120 ms. Percentiles outside the histogram return null. Display refresh, rendering costs and device latency need separate measurements.
- **Saved aim error** is the largest distance from any of the five intended marks after applying the previously saved correction, in 1280 × 720 sight units. The fresh fit’s error can hide a uniform drift. With an absolute pointer, calibrate once, repeat the five marks, write down the saved error and cancel without saving. Repeat after play at the same size. Keep the original live report. Reopen the saved Run JSON to fill in any follow-up observations and export a second report. Keep both in the same local session folder. A mouse emulating absolute coordinates cannot establish native gun compatibility.

### Local data

Each `railshooterlab.playtest/1` file contains a verified simulation summary, replay measurements, warning windows and optional `frameIntervalsMs` and `selfReport`. Windows can include starting hull coordinates. No control tape or personal identifier is required. Origin describes how Review loaded the lane. A cabinet run can be driven by automation. An import can be synthetic. Neither origin proves a human played. Built-in examples and pilots offer no player fields. Player fields on imported or cabinet runs are optional, unverified and excluded from scoring. An empty field stays absent and a reported zero stays zero. The report cannot be used as a recording.

## Qualification record

Keep a local copy of this checklist per configuration. Record observed failures and attach the smallest local reproduction to the test notes. Mark untested cases explicitly. These are outstanding human checks.

| Condition | Evidence to collect |
| --- | --- |
| Both campaigns, all eight weapons | Attempts, misses, damage, duration, first point spent, purchases made by mistake, reserves and comfort by input device. Revisit Expert Osprey, Swift and Puffin |
| [Coordinated trial](RSL-R003.md#paired-playtest) and [Pump Station](RSL-R004.md#human-playtest) | Compare separately with Standard. Alternate order. Record missed locks, escape choices, noticed valve and shutter timing |
| [Six bosses](RSL-R008.md) and [flight](RSL-R009.md) | Test both motion modes with sound off. Ask which muzzle will fire and which route looks safe. Record missed warnings, protection and actual damage |
| [Sound](RSL-R007.md) | Compare stereo headphones, speakers, mono and mute. Record recognition and recovery after interruption |
| Physical mouse, keyboard, touch, controller and absolute pointer | Repeat the same targets before and after fullscreen or rotation. Record interruption, residual error, latency and comfort |
| Integrated GPU, low-power device, physical browsers | Frame pacing during dense scenes, two long imports, repeated seeks, memory pressure and local export. Include Firefox and Safari |

Keep results distinct from [automated qualification](RSL-R012.md). Escalate verified regressions before deciding on a release.
