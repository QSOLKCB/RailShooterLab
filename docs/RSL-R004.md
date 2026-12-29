# RSL-R004 · Controlled Demolition

**One more shot at the valve, or let the heavy take the blast?** In the first wave of Pump Station, pressure from the ruptured tank reaches a second drum. Shoot its lit valve to divert the pressure and raise a shutter. Wait, and the drum bursts.

Select **Act II → Lab settings → Playtest → Pier demolition**, then start Pier Zero. The same encounter works on the full route. The trial is off by default. It uses standard enemy timing, has its own best scores and resets on reload or when choosing Original or Act III. Starwake remains standard while this option is selected. Choose **Coordinated trial** separately for RSL-R003.

The starting point was the [PR #5 merge](https://github.com/QSOLKCB/RailShooterLab/commit/a029d3af676aca250054168b59ff8d3ae3c89243), `a029d3af676aca250054168b59ff8d3ae3c89243`. Gameplay and Review through `db69353ffd9e57a8c7a6a9a7886b41bbff4c0ab8` use the existing simulation, local artwork, Canvas 2D and Web Audio. All new geometry and effects are local code. No asset imports, licence changes, runtime packages or changes to the other campaigns and bosses were needed.

## Identical commands, different rules

The two captures below use the same Tern P4 controls at state 530. The first tank hit landed on state 270, before the VTOL was visible. In the standard game that used up the tank. In the trial it cracked the casing. The next hit at 504 caught the now-visible VTOL and lit the valve.

| PR #5 · Standard | RSL-R004 · Pier demolition |
| --- | --- |
| ![Spent tank and live VTOL after a standard single blast](demolition/pump-rules-4.webp) | ![Lit vent, ruptured tank and destroyed VTOL on the same inputs](demolition/pump-rules-6.webp) |

## The last valve input

Choose **Review → Pump Station** on either distribution. [The example generator](../site/src/examples.js) watches the heavy's charge and observes the pressure deadline through a live probe. It builds two complete Arcade recordings with the same opening and cover commands. The vent attempt differs by one tick. The regular pilot takes over after the sentry fires.

| Tick | A · Divert pressure | B · Let the drum burst |
| --- | --- | --- |
| 270 | Tank cracks | Same |
| 504 | Tank ruptures, valve opens | Same |
| Input 599 | Shoot valve | Wait |
| State 600 | Shutter raised, heavy alive, score 120 | Drum kills heavy, score 560 |
| Input 600 | Release fire | Shoot the spent wheel and miss |
| 621 | Normal cover stops heavy fire | Heavy already gone |
| 727 | Shutter stops sentry, 6 armour | Sentry hits, 5 armour |
| Wave clear | 804 | 747 |
| Icebreaker defeated | 6,316 ticks, 51,180 points | 6,196 ticks, 49,435 points |

![Paired Review ten ticks after the valve decision with shutter raised on A and the heavy destroyed on B](demolition/valve-comparison.webp)

Use **Last input** to inspect the remaining tick or **Shutter** to jump to the later damage difference. **Inspect** shows the tank, drum, shutter and an arc at the blast radius. Select **fuel** for damage, rupture, vent, burst and wave events. The **block** filter distinguishes cover from the shutter. **Events JSON** includes the actual sampled distance, result and damage by target at each trial blast. This matters when a later shot, scatter or wave removal changes what is on screen.

## Simulation contract

- **Damage** · The first Act II tank has two HP. Tern and Swift normally take two hits. Heron, Peregrine and double damage can rupture it immediately. Only direct hits affect the tank or valve. A Heron shot can also hit nearby enemies with its usual scatter. A spent target cannot give hit credit again.
- **Pressure** · The [120 Hz simulation](../site/src/sim.js) samples current target centres strictly inside 365 units at the tank and 230 at the drum. Each blast deals four damage to visible, vulnerable enemies. Both exclude couriers, waiting and shielded actors and neutral scenery. Only the tank primes the drum. The chain stops there. Neither blast damages the player.
- **Deadline** · [The fuse](../site/src/pump.js) lasts 96 ticks, or 0.8 seconds at 100% speed. The player's volley resolves before the drum, then surviving attackers can fire. Input 599 produces state 600. A valid shot at 599 vents in time. Holding cover, reloading, empty magazines and firing recovery still prevent firing. Game speed changes wall time. Pause stops the simulation.
- **Cover** · Ducking takes priority. Existing invulnerability also preserves the shutter. The shutter intercepts one otherwise exposed shot before a supply shield, then breaks. It gives no reload, extra health or continuing immunity. A wave clear retires the mechanism, including a pending fuse or unused shutter. Game over stops further ticks.
- **Effects** · [The manifold and shutter](../site/src/pump-view.js) use the same sight plane as hit testing. A cracked casing loses a lit pip. The countdown ring surrounds the wheel, a vent has a distinct synthesised cue, and the shutter shows its remaining use. Fourteen seeded fragments follow parabolic paths and settle on the dock. They have no collision data. Reduced motion places them at rest and removes shutter travel and smoke drift. In the first frame checks the weapon covered the shutter lettering. Moving the shutter left kept the indication visible in the comparison.
- **Recording** · Only run/6 accepts this trial, with `"scenery":"pump-station"` and start 0 or 3 in Pier Zero. Input encoding, 16 MiB and 72,000-tick limits stay the same. Verification checks six transition fields, each a tick or null. They are `crackTick`, `ruptureTick`, `burstTick`, `ventTick`, `blockTick` and `clearTick`. The simulator derives them from inputs. Review links only matching rules. A reader checkpoint at 600 captures opposite outcomes in this example.

## What the pilots measured

The [qualification commands](CHECKS.md#rsl-r004-qualification) compare three openings on all four Pier Zero weapons and all three presets. The [driver](../tests/pressure.js) fires at the tank at input 270 and again at 336 for the two light weapons under both rules. Only the shutter policy adds a valve shot, 72 ticks after the last tank command. Controls otherwise stay idle until input 900. The table totals all four weapons per preset at state 900.

| Preset | Armour lost, standard | Armour lost, burst | Armour lost, shutter | Shutter blocks |
| --- | ---: | ---: | ---: | ---: |
| Recruit | 4 | 4 | 2 | 4 |
| Arcade | 8 | 6 | 4 | 4 |
| Expert | 8 | 8 | 6 | 4 |
| Total | 20 | 18 | 12 | 12 |

The standard openings earned zero points by tick 900. Burst earned 4,080 across twelve runs and shutter earned 2,760. All 36 synthetic runs eventually cleared. On the Tern and Swift traces the moving heavy was inside the first blast at 337. The [boundary regression](../tests/demolition.test.js) checks states 328, 329, 364 and 365. The centre entered range at 329 and left at 365. In the one-tick demonstration that shot lands much later, so the drum has a real target. The strong weapons can instead spend the first blast while the VTOL is still protected.

The ordinary balance pilot aims at enemies and avoids neutral cells. Its run/6 Pier Zero results matched all six standard aggregate rows, 573/576 wins including 21/24 basic Expert Tern. The standard run/4 and coordinated run/5 sweeps matched the archived baseline at 1,125 and 1,117 wins out of 1,152 respectively. The 192 holdout rows and 36 R003 encounter rows also matched. These comparisons check for collateral changes. They cannot establish whether the valve is easy to recognise or which strategy players prefer.

## Qualification

- Local Bun 1.4.5 ran 198 tests with 15,884 assertions, up from 188 baseline tests. Nine seeded 1,000-case stress sequences passed. The demolition Act II sequence included 922 ruptures, 489 secondary bursts, 400 vents and 290 shutter blocks. Some sequences end early or clear the wave with a pending fuse. No full-route random stress case triggered the tank. The targeted Act II traces exercise it directly.
- Across both games, all presets and supported starts, 78 generated pilot recordings for versions 1–5 matched the PR #5 checkout byte for byte and verified. The standard full Arcade scores remained 66,045 and 60,690. All four example pairs, both run/6 route pilots, the maximum-duration replay and the Foundry source check passed.
- Browser, cabinet, precision, Review, impact, tactics and [demolition](../tests/demolition.py) suites passed in Chromium. The new suite checks desktop mouse over project-relative HTTP and emulated touch on the disconnected standalone file. It exercises pause during pressure, new and existing scores, Starwake isolation, imports, exports and a forged burst tick. Seven displayed frames on the burst path matched after rewinding on each distribution. The 25 sound effects were checked with offline samples.
- Two builds from different working directories matched. Standalone HTML grew from 2,549,999 to 2,564,395 bytes (+14,396).

### Frame measurements

[Benchmark](../tests/benchmark.py), repeat pass in headless Chromium 161.0.8219.4, Linux x86-64, Ryzen 9 5950X, GPU disabled. Viewport 1280 × 800. Canvas 2D uses 1280 × 720 or two 960 × 540 panes. Each row gives median / p95 / p99 / worst in milliseconds, including readback for 120 frames after 12 warm-ups. Reverse seek uses 100 samples.

The first three rows use the same input prefixes at the same ticks under different rules, so actor and effect counts differ. The remaining windows use standard recordings on both builds.

| Window | PR #5 | RSL-R004 |
| --- | --- | --- |
| Tank · A 470–589 | 9.8 / 12.1 / 12.8 / 13.1 | 10.1 / 11.6 / 12.1 / 13.0 |
| Burst · B 590–709 | 9.1 / 11.7 / 11.9 / 12.1 | 8.3 / 10.6 / 12.1 / 14.9 |
| Shutter · A 620–739 | 8.2 / 13.4 / 14.1 / 16.2 | 8.4 / 9.9 / 11.3 / 13.5 |
| Dock | 8.7 / 11.0 / 12.8 / 13.2 | 8.9 / 11.0 / 12.9 / 13.0 |
| Walker | 7.3 / 8.3 / 8.7 / 10.1 | 8.0 / 8.8 / 11.1 / 12.0 |
| Formation | 6.5 / 9.2 / 9.7 / 10.2 | 6.7 / 9.8 / 12.1 / 13.4 |
| Eclipse | 6.7 / 9.1 / 11.8 / 12.4 | 6.6 / 8.0 / 10.9 / 11.4 |
| Blasts | 5.4 / 6.3 / 9.1 / 9.1 | 5.6 / 7.4 / 10.5 / 12.0 |
| Switch | 6.3 / 7.6 / 11.4 / 22.3 | 6.2 / 8.1 / 10.7 / 19.7 |
| Paired | 8.6 / 10.2 / 11.8 / 12.5 | 8.7 / 9.8 / 11.8 / 12.2 |
| Reverse seek | 0.3 / 1.1 / 1.6 / 1.6 | 0.3 / 1.0 / 1.2 / 1.4 |

Pump Station simulation p95 was 0.1 ms across these samples. Draw plus readback dominated. Post-collection heap ended at 2,495,292 bytes before and 2,592,280 after. These short runs cannot quantify a leak, display pacing or physical GPU performance.

## Human playtest

Alternate Standard and Pier demolition at 100% speed with each weapon. Try both choices in the trial, then repeat with sound off and reduced motion. Record whether the valve was noticed, whether the heavy was still in range and whether reload or recovery consumed the opportunity. Keep observations separate from the verified timelines. No human playtest, physical touch or speaker verification, Firefox, Safari, low-power device or live Pages check is claimed. See [open qualification](../ROADMAP.md#open-qualification).
