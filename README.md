# Rail Shooter Lab

**[Play Rail Shooter Lab](https://qsolkcb.github.io/RailShooterLab/)** · [Offline HTML](https://qsolkcb.github.io/RailShooterLab/RailShooterLab.html) · [SHA256SUMS](https://qsolkcb.github.io/RailShooterLab/SHA256SUMS)

**Two original arcade games with a shared 120 Hz clock and frame-by-frame review.** Shoot your way down an industrial pier in **Pier Zero** or fly through an orbital blockade in **Starwake**. Both run locally in a browser, including graphics, fonts and sound effects.

![The game selector with Pier Zero and Starwake](docs/arcade.webp)

## Play

Open the [arcade](https://qsolkcb.github.io/RailShooterLab/) and choose **Pier Zero** or **Starwake**. For offline play, right-click **Offline HTML** above, choose **Save link as** and open `RailShooterLab.html` in your browser. To verify the download, save **SHA256SUMS** in the same directory and run `sha256sum -c SHA256SUMS`.

The [GitHub Actions workflow](https://github.com/QSOLKCB/RailShooterLab/actions/workflows/check.yml) publishes both editions to GitHub Pages after the tests, replays and reproducible build checks pass on `main`. Pull requests run the checks without deploying.

From a checkout, either build that file with Bun or serve the source directly with Python. No package installation is needed for the games.

```sh
bun tools/build.js
# Open build/RailShooterLab.html directly, or serve the source.
uv run --offline --no-project python -m http.server 8000 --directory site --bind 127.0.0.1
```

With the server running, open [localhost:8000](http://127.0.0.1:8000/). Select a game with the mouse or arrow keys and Enter. **P** or **Esc** pauses, **M** toggles audio and **F** toggles fullscreen in supported browsers. Switching tabs pauses the run. On a phone, turn the screen sideways for a larger view.

## Pier Zero

![A firefight in the freight yard](docs/pier.webp)

You have ten rounds. The red machine on the left is about to fire, a fuel cell is close enough to take it out, and a medical courier is flying past. Do you risk the shot or duck?

Clear three waves at each of four stops. A full warning ring means the enemy fires. Duck early enough to block the shot and refill the magazine. Aim for a machine’s red optic to deal triple damage. A direct hit on a teal courier costs four seconds and up to 500 points. Fuel blasts spare couriers.

Each cleared area adds ten seconds and restores one armour point up to your starting maximum. At the final stop, shoot out the Warden’s two guns to expose its core.

| Action | Mouse | Keyboard | Touch |
| --- | --- | --- | --- |
| Aim | Point | WASD or arrows | Touch the target |
| Fire | Click or hold | Hold Z | Tap or hold |
| Cover and reload | Hold right button | Hold Space or press R to reload | Hold Cover |

The last round automatically sends you into cover to reload. The clock keeps running while you hide.

## Starwake

![Chase view above the planet in Blue Orbit](docs/star.webp)

Take a twin-engine interceptor through Blue Orbit, the Debris Field and the Relay Ring. Twelve formations use six flight patterns. An enemy can escape past your ship, so choose between chasing its score and avoiding the next volley.

The sight sits ahead of the ship. Put the sight on a target to fire and move the **ship** out of the red impact circles. A roll gives 0.54 seconds of protection. Fly through a green ring to repair up to two hull points. Each nova clears incoming bolts and damages active targets. Save one for the Citadel if you can.

During the final encounter, leave the marked lane before the beam fires. Destroy both emitters, then attack the exposed core.

| Action | Mouse | Keyboard | Touch |
| --- | --- | --- | --- |
| Steer | Move | WASD or arrows | Drag |
| Fire | Hold left button | Hold Space or Z | Hold or drag |
| Roll | Right click | Shift | Roll |
| Nova | X on keyboard | X | Nova |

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

The game stores preferences and best scores for each game, preset and speed in browser storage when available. Run recordings stay in memory unless you export them. After ten simulation minutes a run keeps its statistics but loses its recording and review controls.

## Build a variation

- Change the six-lane wave strings or flight pattern order in [sim.js](site/src/sim.js). `S` marks a sentry, `H` a heavy, `D` a drone, `+` a courier and `X` a fuel cell.
- The two scenes use a Canvas 2D perspective renderer with procedural scenery and vector actors. [dock.js](site/src/dock.js) projects dock props by depth. [orbit.js](site/src/orbit.js) draws the planet, gates and banking interceptor.
- The [input recorder](site/src/tape.js) stores changes to controls by tick. The [browser](site/src/main.js) and [Bun verifier](tools/replay.js) share the same simulation. Replaying checks consistency within a ruleset. A changed ruleset may produce different results.

See [verification and limitations](docs/CHECKS.md) and [future experiments](ROADMAP.md).

## Inspirations and credits

These projects informed the design through their published descriptions. Both campaigns use original code, artwork, encounter layouts and sound effects.

| Reference | Idea explored here |
| --- | --- |
| [hytztrk-ux/rust-cop](https://github.com/hytztrk-ux/rust-cop/tree/250136c9c294d372607494c0e0a5e865895795b7) | Limited ammunition and explosive scenery |
| [KnotEnvy/KnotzAxxon](https://github.com/KnotEnvy/KnotzAxxon/tree/b3b97933119dc814594f775021435e28184f097a) | Reading a flight path through industrial structures |
| [madhurjyabharadwaj/virtua-justice-rail-shooter](https://github.com/madhurjyabharadwaj/virtua-justice-rail-shooter/tree/e2790d7f54d5b7d53b5edf4e1ea241008eaa784b) | Visible attack timers and protected targets |
| [yogykwan/ArgonAssault](https://github.com/yogykwan/ArgonAssault/tree/3a6a77d479cc1fa3f288d11b76f6eb970d14a582) | Movement across a camera rail and tunable attack timing |
| [bop-del/meridian-line](https://github.com/bop-del/meridian-line/tree/bf4dc45a7d45c3f570650f2b8e8d6b189b6f94aa) | Procedural space scenery and browser controls |
| [tanuu5/nova-lancer](https://github.com/tanuu5/nova-lancer/tree/63b63953299994baa05ac27c15c6b836fff0179b) | Formation attacks, repair pickups and a multi-part boss |

[Apache License 2.0](LICENSE) · [Artwork and font credits](NOTICE) · [QSOL-IMC](https://github.com/QSOLKCB)
