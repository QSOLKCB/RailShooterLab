# Rail Shooter Lab v2.0.0 — ONE TICK LATER

[![Release v2.0.0](https://img.shields.io/badge/release-v2.0.0-ff753d?style=flat-square)](https://github.com/QSOLKCB/RailShooterLab/releases/tag/v2.0.0)
[![Rail Shooter Lab CI on main](https://github.com/QSOLKCB/RailShooterLab/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/QSOLKCB/RailShooterLab/actions/workflows/check.yml?query=branch%3Amain)
[![Offline HTML · 2.58 MiB](https://img.shields.io/badge/offline_HTML-2.58_MiB-46d9ff?style=flat-square)](https://github.com/QSOLKCB/RailShooterLab/releases/download/v2.0.0/RailShooterLab.html)
[![Simulation · 120 Hz](https://img.shields.io/badge/simulation-120_Hz-ffb85e?style=flat-square)](#compare-two-runs)
[![Apache 2.0 licence](https://img.shields.io/badge/licence-Apache_2.0-d1d5db?style=flat-square)](LICENSE)

**[Play online](https://qsolkcb.github.io/RailShooterLab/)** · **[Download v2.0.0](https://github.com/QSOLKCB/RailShooterLab/releases/download/v2.0.0/RailShooterLab.html)** · [Verify the download](#release-downloads) · [Release notes](https://github.com/QSOLKCB/RailShooterLab/releases/tag/v2.0.0) · [Roadmap](ROADMAP.md)

Take cover between shots in **Pier Zero** or bank through incoming fire in **Starwake**. Both rail shooters run at 120 simulation ticks per second. Play through 18 stages with eight weapons and six bosses, then compare two runs to find the input that changed the outcome.

| [Pier Zero · Breakwater](#pier-zero) | [Starwake · Blue Orbit](#starwake) |
| --- | --- |
| ![The Swift S6 hits the left sentry as a second sentry charges a shot at sunset](docs/v2/breakwater.webp) | ![The Kingfisher K7 fires at a formation above the planet as a bolt closes in](docs/v2/blue-orbit.webp) |

**Try One Tick Later.** Open **Review → Pier Zero**. In run A, the pilot presses guard at input 2,004. In B, the pilot waits one tick longer. When the shot lands at tick 2,013, A blocks it and B loses the last armour point. Open the [Playtest report](#playtest-report) to see how 8.33 milliseconds made the difference. You can try this comparison offline.

[Compare runs](#compare-two-runs) · [Inspect weapons](#armoury) · [Study a boss](#the-six-guardians) · [Compare pilots](#agent-workbench) · [Agent SDK](docs/AGENT-SDK.md)

## Release downloads

| [v2.0.0 · ONE TICK LATER](https://github.com/QSOLKCB/RailShooterLab/releases/tag/v2.0.0) | Size | How to use it |
| --- | ---: | --- |
| [RailShooterLab.html](https://github.com/QSOLKCB/RailShooterLab/releases/download/v2.0.0/RailShooterLab.html) | 2,706,858 bytes | Open in a browser to play both games, review local runs and try the Agent Workbench. No server or installation required. |
| [SHA256SUMS](https://github.com/QSOLKCB/RailShooterLab/releases/download/v2.0.0/SHA256SUMS) | 86 bytes | Save alongside the HTML with both original filenames. |

On Linux, run this in the download folder. A matching file prints `RailShooterLab.html: OK`.

```sh
sha256sum --check SHA256SUMS
```

For a reproducible build, use the [v2.0.0 source](https://github.com/QSOLKCB/RailShooterLab/tree/v2.0.0) and Bun 1.3.6. The [live arcade](https://qsolkcb.github.io/RailShooterLab/) follows `main`. The [workflow](https://github.com/QSOLKCB/RailShooterLab/actions/workflows/check.yml) deploys to GitHub Pages after checks pass on `main`. Pull requests run the checks without deploying.

## Pick a route

Each act has two stages of combat and a boss. Clearing a boss refills armour or hull for the next act. Starwake launches with two novas. Resupply diamonds can add more.

| Act | Pier Zero | Starwake |
| --- | --- | --- |
| I | Breakwater → Freight Yard → **The Warden** | Blue Orbit → Debris Field → **The Citadel** |
| II | Pump Station → Casting Floor → **Kiln Walker** | Relay Ring → Gravity Well → **Parallax** |
| III | Polar Lift → Launch Vault → **Icebreaker** | Aurora Belt → Shard Tunnel → **Eclipse** |

Use the selector above the posters to start at **Act II** or **Act III**. These starts give you fresh resources and a separate high score. **Original** restores the first release’s encounters, rules and scoreboard with the new artwork. The selection applies to both games.

## Play

Choose a poster in the [arcade](https://qsolkcb.github.io/RailShooterLab/) or open the [offline edition](#release-downloads). Choose **Play** to start immediately or **Armoury** to try the weapons first.

### Run from source

Build the standalone HTML with Bun or serve the source directory with Python. The games need no additional packages.

```sh
bun tools/build.js
# Open build/RailShooterLab.html directly, or serve the source.
uv run --offline --no-project python -m http.server 8000 --directory site --bind 127.0.0.1
```

With the server running, open [localhost:8000](http://127.0.0.1:8000/). Select a game with the mouse or arrow keys and Enter. **P** or **Esc** pauses, **M** toggles audio and **F** toggles fullscreen in supported browsers. Switching tabs pauses the run. On a phone, turn the screen sideways for a larger view.

## The Arcade Cabinet

![Arcade selector with Pier Zero and Starwake, the route selector and the Review, Cabinet and Lab settings buttons](docs/v2/cabinet.webp)

Open **Cabinet** above the posters. The switches take effect immediately. The browser keeps them on this device when storage is available.

- **Standard gamepad** enables a live stick and button test. Press a button, release everything and centre the stick. Raise the dead zone if the dot drifts. Press **Start** to leave the test. Use the D-pad to switch posters or move up and down through controls, left and right to change a value, **A** to choose and **B** to go back. In Review, B returns to the arcade. Use the regular Review controls for inspection.
- **Separate touch fire** lets you drag to aim or steer without shooting. Hold **Fire** with another finger. **Reverse touch row** puts the buttons in the opposite order. For finer keyboard aiming in Pier Zero, hold **Shift** while moving.
- **Show input ticks** puts the current state, last action and sight coordinates below the game. A shot labelled **#216** uses input 216. Check state 217 in Review to see the result.
- **Calibrate** is for an absolute light gun that already behaves like a mouse. Set your window or fullscreen size, shoot the four marks and the centre, then choose **Use correction**. This affects **all mouse aim in Pier Zero**. The game draws the corrected sight. Choose **Reset aim** before returning to a normal mouse.

| Standard pad | Pier Zero | Starwake |
| --- | --- | --- |
| Left stick or D-pad | Aim | Steer |
| A or right trigger | Fire | Fire |
| B or left trigger | Hold for cover | Roll |
| X | Reload | Nova |
| Left / right bumper | Previous / next weapon | Previous / next weapon |
| Y | Armoury | Armoury |
| Start | Pause / resume | Pause / resume |

Original keeps its fixed equipment. Disconnecting a pad used in play pauses the game. Release controls before resuming. If the browser blocks gamepad access, the other controls still work. Fullscreen may require a click or **F**. [Cabinet tests and limitations](docs/RSL-R010.md) cover the simulated controller and mouse correction. Physical gamepad and light-gun trials are open.

## Armoury

Choose **Armoury** on either poster to preview the four weapons and pick a starting slot. The browser remembers that choice separately for each game. In a run, press **1–4** to select a weapon or cycle with **Q / E**, the mouse wheel or **Swap**. The **Original** route keeps its original equipment and scoring.

| Slot | Pier Zero | Starwake |
| --- | --- | --- |
| 1 | **Tern P4** · 10 rounds. Earn 100 extra points for each optic hit. | **Ibis I8** · Fast twin lasers for sustained fire on one target. |
| 2 | **Swift S6** · 18 rounds. Hold fire and sweep a line of sentries. | **Osprey R7** · Cover three lanes. Multiple beams crossing one enemy count once. |
| 3 | **Heron H8** · 6 rounds. Scatter damages nearby enemies and spares nearby couriers. | **Kingfisher K7** · Chain a direct hit to two more nearby targets. |
| 4 | **Peregrine S9** · 4 rounds. Pierce a closed riot plate or hit the optic for six damage. | **Puffin P6** · Plasma deals four damage on impact and two to nearby targets. |

Use the arrows to turn the selected model. **Test fire** shows one second of held fire against the opening wave. **Reduced** motion shows the first shot. Choose **Show model** to return. You can try all six mod ranks on the poster and use **Reset mods** to compare with stock. Only the starting weapon carries into a new run.

The interval is the number of 120 Hz ticks between shots while ready to fire. For example, Kingfisher takes 27 ticks, then 24 and 21 with Capacitor. Times exclude supply boosts, reloads and the game speed setting. See [all eight models and the timing checks](docs/RSL-R006.md).

| Pier Zero · Peregrine S9 | Starwake · Kingfisher K7 |
| --- | --- |
| ![Peregrine rail rifle with a preview of one Magazine and one Speed loader rank](docs/v2/peregrine.webp) | ![Kingfisher arc cannon with a preview of one Capacitor and one Thrusters rank](docs/v2/kingfisher.webp) |

**Mod points** come from kills. The counter shows your next milestone, up to six points per run. Choose **Armoury** in the header or pause menu, press **U** or tap **Mods**. Each point buys one rank. Each track has two ranks. **Undo last** removes the most recent queued rank before play resumes. Mods apply on the next simulation tick, carry between acts and reset on restart or act retry.

| Start | Pier Zero · kills per point | Starwake · kills per point |
| --- | --- | --- |
| Full campaign | First at 6, then every 12 | First at 10, then every 18 |
| Act II | First at 6, then every 8 | First at 10, then every 12 |
| Act III | First at 6, then every 4 | First at 10, then every 6 |

- **Pier Zero** adds two rounds to each magazine per rank of Magazine. Speed loader cuts 0.12 seconds from each reload per rank. Each weapon keeps its own rounds. A swap waits for an active reload to finish.
- **Starwake** reduces the base firing interval by 12% per Capacitor rank. Each Thrusters rank takes 0.35 seconds off the roll cooldown.
- **Plating** adds one point of health and one to maximum armour or hull per rank in either game.

**Supply diamonds** appear at each Pier Zero stop and every other scheduled Starwake formation. Shoot one at the port or fly your hull into one in space. You have up to five seconds. Overdrive cuts the firing interval by 40% for seven seconds. Shield absorbs one hit. Double damage doubles weapon damage for six seconds. Resupply restores up to two health and either refills all magazines or adds one nova.

## Pier Zero

![Pump Station demolition trial with the illuminated valve, a primed drum and a VTOL explosion](docs/v2/pump-station.webp)

*Pump Station, tick 530. In the [demolition trial](#try-controlled-demolition), shoot the lit valve for cover or let the drum explode.*

Clear three waves at each regular stop. A full warning ring means the enemy fires. Take cover to block the shot and refill the magazine. **Exposed** means cover has yet to cross the blocking threshold or you are rising. Each stop adds ten seconds and restores up to two armour points in the full campaign. Each new act starts with at least the preset’s initial time allowance.

**Reading a shot** · White cuts mark a hit. A gold diamond and rising chirp confirm an optic. A bracket and metallic clank mean the plate stopped the round. Two short dashes and a low tick mean a miss. A padlock means the core is shielded. Marks stay at the point of contact when you move your sight. The badge under your score distinguishes cover, a spent shield and lost armour.

- Shoot the glowing optic for two extra damage. **Marksmen** aim a laser and fire early. A **riot unit** blocks ordinary body shots until its shield opens. Aim at the highlighted optic when the plate is closed. A shot that only strikes the plate gets no hit credit. On the firing tick, a lethal shot stops the incoming attack.
- Stay down for the **VTOL**’s second shot, 0.38 seconds after the first. Spare the teal couriers. A direct hit costs four seconds and up to 500 points. Fuel blasts spare couriers and enemies still waiting to appear. In the first wave at Pump Station, the ruptured tank collapses into a spent base. It is safe as soon as it bursts.
- Destroy both guns on **The Warden**. **Kiln Walker** has a third gun above its core. Duck through its shockwave. **Icebreaker**’s paired cannons orbit the core and fire twice.

![Kiln Walker in the foundry with emitter A down and two locks protecting its core](docs/v2/kiln-walker.webp)

| Action | Mouse | Keyboard | Touch |
| --- | --- | --- | --- |
| Aim | Point | WASD or arrows | Touch the target |
| Fire | Click or hold | Hold Z | Tap or hold |
| Cover and reload | Hold right button | Hold Space or press R to reload | Hold Cover |

The last round automatically sends you into cover to reload. The clock keeps running while you hide. Mouse aim uses a centred browser cursor. Recoil moves the weapon, and camera shake moves the scenery. Targets and hit tests stay aligned with the cursor.

In **Lab settings → Motion**, choose **Follow system**, **Full** or **Reduced**. Reduced motion overrides camera shake, suppresses recoil and roll spin, and tones down blasts and damage flashes. It also holds the weather and Starwake scenery still within each stage. Pier Zero still travels between stops. It keeps attack timers, aim, steering and roll protection intact. Review follows this preference and keeps shake off.

## Starwake

![Starwake dodging a mine and a wave of attackers above the ice in Aurora Belt](docs/v2/aurora-belt.webp)

*Aurora Belt, tick 440. Open [Flight Envelope](#the-flight-envelope) and select **Belt mine** to compare two escape attempts.*

Fly through 24 scheduled formations across ten flight patterns. Each act has 40 ships before the boss. Down **8 on Recruit**, **12 on Arcade** or **16 on Expert**. If you fall short after wave eight, reinforcements keep coming until you meet the quota. The boss arrives at the next wave boundary. The counter resets after each boss. Original keeps its fixed route.

Aim with the sight ahead of the ship. Dodge with the ship itself. A roll gives 0.54 seconds of protection. The white dot marks the hull centre even between waves. The cyan chevron shows the requested direction while you steer. Watch the upper right for the formation name and reserve number. A nova clears incoming projectiles and damages exposed targets.

- **Lancers** show two wedges while tracking. **Bombers** add a round mine between the wedges. At launch their landing rings lock in place. A second ring marks the slow mine. In the second half of a shot’s flight, **EVADE** counts down to the first threat that can reach your current position after protection expires. A shield can still absorb it. Spiked pink mines travel more slowly than orange bolts. Look for gold fins on the weaving, one-hit **Darts**.
- Fly the hull dot inside a green repair ring’s outer guide when the clock expires. **In ring** means you’re lined up now. **Too far** means the ring is already out of reach at maximum steering speed. A pickup repairs up to two hull points and earns 400 points.
- **The Citadel** locks a vertical lane. **Parallax** marks your altitude, so climb or dive. **Eclipse** marks the original lane with slashes and its mirror with chevrons. The edges show the danger zone and fill as the beam charges. Leave the marked bands before they flash, then break the emitters to expose the core.

![Eclipse with the core exposed and two marked beam lanes still charging](docs/v2/eclipse.webp)

[The Art of Impact](docs/RSL-R002.md) compares the same shots and warnings before and after this refinement.

| Action | Mouse | Keyboard | Touch |
| --- | --- | --- | --- |
| Steer | Move | WASD or arrows | Drag |
| Fire | Hold left button | Hold Space or Z | Hold or drag |
| Roll | Right click | Shift | Roll |
| Nova | X on keyboard | X | Nova |

## The Flight Envelope

Open **Review → Flight Envelope**. **Parallax climb** starts one step before the sweep. A can still climb out. B waited one tick longer and will spend its shield. Step forward with **+**, or try **Eclipse crossing**, **Belt mine** and **Repair ring**. **Compare motion** puts A’s recording in both lanes with full and reduced motion. **Compare inputs** returns to the original pair.

Expand **Flight data** on any Starwake recording. The white dot shows the hull, the cyan trail covers the previous second and the blue box shows how far pointer steering can take you by the next arrival. Check **Level** for a left or right escape and **Altitude** for a climb or dive. Each estimate assumes the other coordinate stays fixed. Keyboard movement is slower. New shots or a change of direction can change the answer.

Choose a flight segment to revisit a formation’s busiest moment, check a repair or see how long you stayed outside a beam. [The Flight Envelope](docs/RSL-R009.md) includes the four experiments, movement limits and Thrusters comparison.

## The Six Guardians

Watch the letters on the emitters. **A** and **B** stay with their guns as they orbit. Act II adds **C** above the core. Each break cuts a lit connection and crosses out a letter. When the lock opens, shoot the exposed core. A charging shockwave or beam can still land after the shield drops.

The attack clock shows game seconds. In Pier Zero, **Take cover** changes to **Hold cover** once you are low enough to block. Stay down for Icebreaker’s second shot. In Starwake, move the hull dot out of the marked lane or roll through impact. **Outside beam** applies only to the beam. Keep watching for bolts.

1. Open **Review → Six Guardians** and pick a boss. Use **Last lock**, **Core open** and **Core hit** to step through the shield break in a full recorded run.
2. Pick **Icebreaker → Compare defence +1 tick**. Both pilots see the first shot. At tick 8,132 only A has ducked far enough to block the second. Jump to **Defence**, step once and play at ⅒× to see why.
3. Open **Guardian timeline** on your own recording to find emitter losses, warnings, impacts and interrupted attacks. **Inspect** shows the countdown in ticks. Enable **Sound** for the recorded cues or save **Events JSON** for local analysis.

See [the six comparisons and matched frames](docs/RSL-R008.md). All examples work offline.

## Agent Workbench

Open **Review → Agent Workbench → Run pair**. The default experiment puts two pilots in Starwake with the Osprey R7 on Expert, using seed 6715. Both fire at input 117. At input 1065 the defensive pilot buys Capacitor. Step forward to see its first rank. **Consequence** takes you to the first cooldown difference. **Damage Δ** takes you to the first difference in damage taken.

- **First action** finds the first combat command in each lane. **Sample JSON** includes that lane’s current state, previous and next inputs, events at this tick and the verified summary. Try it on an imported recording too.
- **Request JSON** saves the pilot settings for that run. Replay the request through the local CLI. **Run JSON** saves the recording for ordinary Review and replay verification.
- Try **Pier Zero → Act II → Demolition** with **Heron H8**, **Arcade** and seed **123**. At input 255 the basic pilot targets a heavy. The defensive pilot goes for a supply.

The [SDK guide](docs/AGENT-SDK.md) covers local control, matched trials and inspection. Try the [example requests](examples/agent.jsonl) or let an independent Python client fly both campaigns.

```sh
bun tools/workbench.js < examples/agent.jsonl
uv run --offline --no-project python examples/agent.py
```

The third example deliberately requests an invalid weapon. The next command still starts at input zero. [The engineering report](docs/RSL-R011.md) includes the outcomes and measurements. The pilots use simulated target coordinates. Their results cannot establish human reaction time or fairness.

## Try coordinated attacks

Choose **Lab settings → Playtest → Coordinated trial** before starting either expanded campaign. Look for **TRIAL** in play. The trial has separate best scores. Reloading the page or selecting **Original** restores **Standard**.

- **Pier Zero** · Two short bars mark an enemy waiting to charge. Attackers try to leave space between shots. A wounded heavy or riot unit can step aside once. The shot that provokes the move still lands.
- **Starwake** · Lancers can lead your bank. Bombers bracket the hull and leave a slower mine. Watch for the amber landing marks **before** launch. Once marked, a shot cannot track a turn. A specialist may hold fire if its volley would leave no level escape against the threats already committed.

Try **Review → Bomber lock** offline. At tick 517, A has one steering step left and B is already too late to escape at the same altitude. Advance one tick to compare hull damage. Select **Lock** to see where the Bomber aimed.

## Try controlled demolition

Select **Act II**, then **Lab settings → Playtest → Pier demolition**. Start **Pier Zero**. The trial changes the first wave at Pump Station. You can also reach it from the full campaign. It has separate best scores and uses standard enemy timing. Starwake stays on Standard.

1. Shoot the red tank. Tern and Swift crack it on the first normal hit. A second hit breaks it. Heron and Peregrine can break it in one.
2. Watch the valve to its left. Once the tank bursts you have **96 ticks** (0.8 game seconds) to shoot the lit wheel. A direct hit diverts the pressure to a shutter that blocks one exposed shot. Duck to save it. Reloads and weapon recovery still apply.
3. Leave the wheel alone to explode the drum instead. The blast can take out the heavy. Both blasts spare couriers and enemies waiting to appear. The drum and shutter expire with the wave.

Open **Review → Pump Station** and step back once from tick 600. Only A fires on the last available input. Choose **Shutter** to see the difference at tick 727. **Inspect** shows the blast radius and machinery states. [Controlled Demolition](docs/RSL-R004.md) includes matched frames and timing tests.

## Compare two runs

Choose **Review** from the arcade, or finish a run and select **Review** in Results. Try **One tick later** with either game to generate a pair offline. The two panes open on the deciding impact. Use **Input**, then **+**, to see what the simulation does with the command. Choose **Damage Δ** to return to the impact.

- **Open A** reads a local Run JSON. Drop one file on each pane or drop two on A. **Open B** accepts a different loadout or duration with the same game, start, recording rules, difficulty and speed. Remove B before changing A to an incompatible game. Each file must be at most 16 MiB and finish within 72,000 ticks. The entire result must match playback. A failed import keeps the existing review.
- Play linked, or choose **A only** or **B only** to hold the other pane. Relinking uses the active tick. The shorter run freezes at its end. Scrub, rewind, step or select a playback multiplier down to ⅒×. **First miss** finds the first volley without hit credit, including a stopped plate shot. The event filter and arrows reach individual attacks and boss phases.
- **Inspect** draws collision outlines and lists the sight, input samples, cooldowns and mod ranks. Input 0 produces state 1. **All differences** shows first changes by category and compares both final summaries. **Events JSON** exports local diagnostics including input samples at the displayed states. Use each pane's **Run JSON** to save a playable file.
- Review starts muted and uses a steady camera. Imported files stay in memory and never affect best scores. Verifying a summary establishes consistency with the rules. It cannot establish who played the run.

In Starwake, **Inspect** plots incoming shots at your current altitude. When the horizontal route closes, it checks for a climb or dive. Read down by impact tick. Red spans mark danger and the cyan line shows one possible route at pointer speed. New shots can change the route. If there is no horizontal path, you may still be able to change altitude, roll or use a nova.

See [The Deciding Tick](docs/RSL-R001.md) for the cover and roll examples and [The Thinking Enemy](docs/RSL-R003.md) for the steering experiment and how to compare standard and trial playtests.

## Playtest report

Open **Review → Pier Zero** and expand **Playtest report** below the timeline. Choose warning **#11 · S · T 1714** on both sides. Use **Guard** to find each press and **End** to compare the impact. Only A reaches **Protected** during this warning. Both players face the same sentry. At impact, A has reached **60%** cover and B has reached **53.3%**. Blocking requires more than **55%**.

![Warning 11 in paired Review at tick 2013. A blocks with one armour point remaining. B is still exposed and the run ends.](docs/v2/one-tick-later.webp)

- Use **Cabinet → Measure frame pacing** before a run to include live browser frame intervals. It lasts for this visit and skips pauses. Reopening a downloaded run cannot recover those intervals.
- After play, choose **Review → Playtest report → Add player observations**. Record missed warnings, comfort or independently measured reaction times. Leave unknowns blank. Built-in examples and generated pilots only show replay data.
- Save **Playtest JSON** for the local report and **Run JSON** for playback. Each lane has its own report. Unsaved notes disappear when you replace the recording or close Review.

The [playtest guide](docs/PLAYTEST.md) covers equipment and matched encounters. [The Final Qualification](docs/RSL-R012.md) includes the automated results and open hardware checks.

## The Sound of Combat

In **Lab settings → Sound**, choose **Combat stereo** (default), **Combat mono** or the original **Classic** effects. Combat places shots across the screen and lowers gunfire and scenery during warnings. Try **Test fire** in the Armoury to hear a weapon in isolation.

1. Open **Review → Sound check**, enable **Sound** and press **Play**. The synthetic Pier Zero run starts playing from half a second before the first warning. Listen for the switch to Swift, then the sentry on the left as the burst begins. Press **M** if the cabinet is muted.
2. Pause and choose **Warning**. The cue sheet shows the wind-up, shot and miss together at tick 214. Step back once to play through that tick. Compare **No ducking**, **Warnings only** and **Classic**. Seeking is silent. Slowing play lowers Combat pitch.
3. Try **Pump Station**. With both runs linked, open **Sound of Combat** and switch between **Listen to A** and **Listen to B**. At tick 600 the valve vents in A and the drum bursts in B. Independent playback follows the active recording.
4. **Save WAV** renders the displayed window locally at normal game speed, even with the cabinet muted. **Classic** is playback only. **Events JSON** includes the cue sheet. See [the listening experiment](docs/RSL-R007.md) for the measurements and [Bun commands](docs/CHECKS.md#rsl-r007-qualification) for complete soundtracks.

## Try an experiment

1. Start on **Arcade** at 100% game speed. Watch the first two attack rings in Pier Zero. Try finishing the first wave with two optic hits.
2. After a win or loss, choose **Review**. Drag the timeline and use **−** and **+** to move one simulation tick at a time. Check whether you were in cover when the incoming shot landed.
3. Save **Run JSON** before leaving the results screen. Change **Lab settings** to 70% speed and play again. Compare accuracy, shots blocked and the longest combo. The simulation still uses 120 steps per game second.
4. Verify a saved run from the repository root with `bun tools/replay.js path/to/run.json`. The command replays the recorded inputs, compares the entire result and exits with an error on a mismatch.

| Preset | Starting armour or hull | Dock timer | Enemy bolt travel |
| --- | ---: | ---: | ---: |
| Recruit | 9 | 78 s | 1.95 s |
| Arcade | 6 | 60 s | 1.52 s |
| Expert | 4 | 50 s | 1.18 s |

The game stores preferences and best scores for each game, route, preset and speed in browser storage when available. Run recordings stay in memory unless you export them. Runs up to and including 72,000 ticks support replay and review. Beyond ten simulation minutes, **Stats JSON** saves a non-playable summary.

## The Visual Offensive

In **Review → Pump Station**, pause at tick **530**. Follow the heavy’s red timer on the left while the fuel cell breaks and the VTOL explodes. Step past **600** to see the second blast or the raised shutter. Switch to **Reduced** and revisit the same ticks. In **Starwake**, look for the dark edges around incoming mines against the ice in Aurora Belt.

[Matched frames and measurements](docs/RSL-R005.md) show both campaigns at the same ticks before and after the changes. The new lighting, reflections and debris work offline with existing recordings. Both editions use Canvas 2D.

## Build a variation

- Change the six-lane wave strings or flight pattern order in [sim.js](site/src/sim.js). `S` marks a sentry, `H` a heavy, `D` a drone, `L` a marksman, `R` a riot unit, `V` a VTOL, `+` a courier and `X` a fuel cell.
- The two scenes use a Canvas 2D perspective renderer with procedural scenery and a local software pass for solid models. [dock.js](site/src/dock.js) projects dock props by depth. [orbit.js](site/src/orbit.js) draws the planet, gates and banking interceptor.
- The [input recorder](site/src/tape.js) stores changes to controls by tick. The [browser](site/src/main.js) and [Bun verifier](tools/replay.js) share the same simulation. Replaying checks consistency within a ruleset. Original exports use `railshooterlab.run/1`. Standard campaigns use `railshooterlab.run/4` with the starting stage (0, 3 or 6), zero-based weapon slots and one-tick mod purchases. Coordinated attacks use `railshooterlab.run/5` with `"tactics":"coordinated"`. Pier demolition uses `railshooterlab.run/6` with `"scenery":"pump-station"`. All earlier recordings keep their rules and old scores stay in local storage.

## Verification

The [v2.0.0 build and deployment](https://github.com/QSOLKCB/RailShooterLab/actions/runs/52496826615) passed 292 Bun tests and verified 84 recordings at five speeds. The [pre-release R012 report](docs/RSL-R012.md) covers the wider automated runs, including 9,000 seeded stress cases, 2,880 archived agent comparisons and 27 stage images. Its local build used a different Bun version. Verify the published HTML with the [release checksum](#release-downloads).

Standard retains the [v1.0.0 balance baseline](docs/RELEASE-CHECKS.md). [Coordinated attacks](#try-coordinated-attacks) and [Pier demolition](#try-controlled-demolition) are opt-in trials. The game uses Canvas 2D and software meshes. WebGL mesh acceleration remains a benchmark experiment.

[Repeat the checks](docs/CHECKS.md) · [Run a physical playtest](docs/PLAYTEST.md) · [See outstanding checks](ROADMAP.md#open-qualification)

## Inspirations and credits

[WEAPON-MODEL-FOUNDRY](https://github.com/QSOLKCB/WEAPON-MODEL-FOUNDRY/tree/4b53549ec576ed1c095efe66a33c7982f807aa0e) supplies eight original models. [The importer](tools/foundry.py) selects the source panels and boxes. [The renderer](site/src/foundry.js) builds the mirrored solids locally with game-specific colours and replaces grips and stocks with wing mounts for Starwake. Both editions include this geometry. No external model requests are needed.

The [software pass](site/src/mesh.js) uses the [3DLab triangle span walker](https://github.com/QSOLKCB/3DLab/blob/70b391ba1f1365edec0525ec76504e5c8eff4cdc/site/src/spans.js) with reciprocal depth and directional lighting. [GameTricks](https://github.com/QSOLKCB/GameTricks/tree/297dc59b725ed71bc5f12805278798793d66ae38) supplied the angle selection and independent weapon projection techniques. The [models](site/src/models.js) render into small, reusable views with a six-million-pixel cache limit. See [NOTICE](NOTICE) for sources and the eight original background paintings.

The [Combat synthesizer](site/src/synth.js) and [stereo mixer](site/src/mix.js) adapt phase sweeps, seeded noise and spatial mixing from [Demolab](https://github.com/QSOLKCB/Demolab/tree/a15ae17a4df1c488b1b60273304dfaeb9cd20cb8). All forty effects are generated locally.

The following projects informed the design through their published descriptions. Both campaigns use original code, artwork, encounter layouts and sound effects.

| Reference | Idea explored here |
| --- | --- |
| [hytztrk-ux/rust-cop](https://github.com/hytztrk-ux/rust-cop/tree/250136c9c294d372607494c0e0a5e865895795b7) | Limited ammunition and explosive scenery |
| [KnotEnvy/KnotzAxxon](https://github.com/KnotEnvy/KnotzAxxon/tree/b3b97933119dc814594f775021435e28184f097a) | Reading a flight path through industrial structures |
| [madhurjyabharadwaj/virtua-justice-rail-shooter](https://github.com/madhurjyabharadwaj/virtua-justice-rail-shooter/tree/e2790d7f54d5b7d53b5edf4e1ea241008eaa784b) | Visible attack timers and protected targets |
| [yogykwan/ArgonAssault](https://github.com/yogykwan/ArgonAssault/tree/3a6a77d479cc1fa3f288d11b76f6eb970d14a582) | Movement across a camera rail and tunable attack timing |
| [bop-del/meridian-line](https://github.com/bop-del/meridian-line/tree/bf4dc45a7d45c3f570650f2b8e8d6b189b6f94aa) | Procedural space scenery and browser controls |
| [tanuu5/nova-lancer](https://github.com/tanuu5/nova-lancer/tree/63b63953299994baa05ac27c15c6b836fff0179b) | Formation attacks, repair pickups and a multi-part boss |

[Apache License 2.0](LICENSE) · [Artwork and font credits](NOTICE) · [QSOL-IMC](https://github.com/QSOLKCB)
