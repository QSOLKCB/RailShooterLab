# Next experiments

## The refinement phase · After Double Feature

Keep both nine-stage campaigns playable offline. Start with the question a player asks when a run ends one hit short. **Which input changed the outcome, and could I see the threat in time?** The following changes are proposed for Pier Zero and Starwake.

### First · Compare two runs in Review

- [ ] Open a local Run JSON file using the existing [recording reader](site/src/tape.js). Apply the [CLI's](tools/replay.js) 16 MiB limit before parsing, replay to completion and verify the entire summary. Keep the active review intact if a file is incomplete, exceeds 72,000 ticks or contains an impossible purchase.
- [ ] Compare two runs with matching game, route, rules, preset and speed. Allow different inputs and show the loadouts. Mark the first changed command **and** the first resulting change to damage, ammo, cooldown, score or objective state. Handle a shorter run ending before its partner.
- [ ] Step back one tick, then advance again. Compare the result with uninterrupted playback. A run compared with itself must have no differences. Keep formats 1–3 on their original rules and label incompatible pairs before comparison.
- [ ] Make two synthetic cases with the [pilot](tests/pilot.js). Delay cover by one tick around an incoming shot in Pier Zero. Move a Starwake roll across the end of its cooldown. Show the original warning, input and damage on the same timeline at 120 Hz.

The first deliverable is a comparison that works from the Pages build and the standalone HTML with the network disconnected. Use generated examples for public fixtures. Keep personal recordings local.

### Next · Make enemy decisions and weapon feedback readable

| Encounter | Proposed change | Check it on the same inputs |
| --- | --- | --- |
| Pier Zero · Riot unit | Distinguish a blocked plate, an optic hit and a miss through shape and sound. | Shoot on both sides of the opening tick. Only damaging hits count towards accuracy. Check the pointer at the centre and corners during recoil, resizing and camera shake. |
| Pier Zero · Act II fuel | Give scenery an intact, damaged and spent state. Start with one fuel cell and keep debris cosmetic. | Trigger the blast while the VTOL is waiting to appear. A spent cell cannot explode again. Couriers stay safe from splash damage. |
| Starwake · Lancers and Bombers | Try spacing attack decisions to avoid overlapping warnings. Lock the chosen lane once it is announced. | Save the minimum escape gap, warning duration, damage and time unable to fire. Test a roll on either side of the safe window and check that departing ships stop firing. |
| Starwake · Eclipse | Give each mirrored danger band a distinct shape and pulse. | Follow the ship and sight separately. The beam must land where indicated. Try reduced motion and muted audio. |

Keep presentation changes independent of the simulation. For altered combat rules, retain the old replay path and version the new rules before recording them.

### Then · Recheck balance with people

The [release pilots](docs/RELEASE-CHECKS.md) favoured Swift for speed and Puffin for forgiving splash damage. On Expert, the Osprey cleared 13 of 24 fresh basic trials and all 24 defensive trials. Compare play styles before changing its firing interval again.

1. Repeat the [balance sweep](tests/balance.js) by weapon, difficulty and policy. Compare first purchase, reinforcements, damage, clears and time. Change one parameter at a time.
2. Rotate weapon order for human runs through the same section. Record missed warnings, mistaken purchases and comfort on a physical mouse and touchscreen. Keep these results separate from synthetic clears.
3. Run the [stress checks](tests/stress.js) and [browser checks](tests/browser.py) before and after. Save a minimal replay for any regression and check that viewing it leaves local bests untouched.

## Further playtests and equipment

| Experiment | Starting point | Next measurement |
| --- | --- | --- |
| Armoury | Four weapons per game, four supply types and three two-rank tracks per game | Compare human clears against the [seeded trials](docs/RELEASE-CHECKS.md). Check whether new players spend their first point, how often they need reinforcements and whether Swift and Puffin dominate human runs. |
| Pier Zero | Six-lane waves, three bosses and cursor alignment at multiple sizes | Replay a final-second shot at several duck timings and compare blocks, hits and reloads. |
| Starwake | Twenty-four scheduled formations, reserve waves, three bosses and mirrored beam lanes | Compare three roll cooldowns on one flight. Measure damage and lost firing time before adding solid obstacles. |
| Input | Pointer, keyboard and emulated touch | Check physical phones in both orientations, pointer interruption and simultaneous steering and roll. Investigate calibrated light-gun and gamepad support. |
| Rendering | Canvas 2D with software meshes, a bounded view cache and eight panoramas | Measure median and tail frame times on integrated GPUs and low-power CPUs. Compare a WebGL route against the same tick and camera. |
| Replays | Local review and JSON export for the first ten minutes | Add a browser recording importer and show the earliest difference between two runs. |
| Sound | Local Web Audio effects | Listen on speakers and headphones. Measure latency and recovery after switching tabs. |
