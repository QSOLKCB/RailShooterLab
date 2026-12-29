# RSL-R012 — The Final Qualification

**Automated qualification passed. Human qualification is open.** The release balance sweep reproduced 1,125 wins in 1,152 attempts. A separate sample on the same rules yielded 1,122 wins. No weapon, progression, attack, scoring or recording rules changed. Coordinated attacks and Pump Station demolition remain opt-in. Publishing v1.1.0 still requires a separate decision.

[Repeat the checks](CHECKS.md#rsl-r012-qualification) · [Local playtest guide](PLAYTEST.md) · [Archive results](qualification/archived.json) · [Performance data](qualification/performance.json)

| Reference | Commit |
| --- | --- |
| Double Feature v1.0.0 | `04d35d0040df13b5b9a322e530a56b60d766b1f9` |
| PR #13 merge, starting main | `8c9ec23f12a509a29abbf00b2772622dfba9db87` |
| Candidate runtime and archive runner tested together | `c81da35a128ac039065eea3324b59e3d2044bbd9` |
| Additional GPU and calibration tests through | `79a5101fdb7c8cb7ddb1f5e8160e75f6994c2bac` |

## Which warning led to the action?

Open **Review → Pier Zero → Playtest report**. Select **#11 · S · T 1714** in both lanes. Jump to **Guard**. The inputs are 2004 and 2005. At state 2013 A has 60% cover and blocks. B reaches 53.3% and loses the last armour point. There is no protection jump for B in that window. The input also falls in a second warning that started at 1763. Counting both windows as separate human reactions would double-count the press.

[Before · same tick on PR #13](qualification/playtest-before.webp)

![Two Pier Zero replays at state 2013 with guard delays of 290 and 291 ticks from the same warning](qualification/playtest-pair.webp)

The [report](../site/src/playtest.js) uses the existing verified Review events and the same response calculation as [the paired CLI](../tools/responses.js). It counts reinforcement formations across acts and reports the starting weapon separately from the final one. Live animation frame intervals require an explicit Cabinet switch. Optional observations are local to one lane and disappear when it is replaced or Review closes. Built-in examples and pilots have no player fields. A report cannot authenticate a score, a device or a person.

**Two repeatable comparisons.** Use **Review → Agent Workbench**. Both use speed 100%. These pilots know target coordinates. The timing samples describe their recorded actions.

| Encounter | Basic | Defensive |
| --- | --- | --- |
| Expert Starwake · Osprey R7 · Standard · seed 6715 | Moved 48 units in 9 of 13 specialist windows. Median 30 ticks. Defeat at 13,248 | Moved in 10 of 19. Median 13.5 ticks. First mod at 1066. Clear at 19,357 |
| Arcade Pier Zero · Heron H8 · Act II Demolition · seed 123 | Protected in 8 of 20 windows. Median zero ticks. Five damage | Protected in 4 of 19. Median 21.5 ticks. First mod at 615. Zero damage |

Protection can already be active at the start of a window. A window can end because the enemy was destroyed. The coverage percentages alone cannot rank a defence.

## Balance

The [archive runner](../tools/qualify.py) extracted three committed trees into temporary directories and rebuilt each standalone edition twice. On seeds 6713–6736 the entire Standard sweep matched v1.0.0 and PR #13 byte for byte. The Expert Osprey results stayed at 13/24 basic and 24/24 defensive. Coordinated cleared 1,117/1,152 and Pier-only Demolition cleared 573/576, both matching PR #13. The agent comparison matched all 2,880 individual summaries, including defeats. The 192 previous holdouts, 576 upgrade orders and 102 encounter, pressure and spacing rows also matched.

**Separate Standard sample · seeds 7701–7724.** Both policies cleared every Recruit and Arcade run. Expert accounted for all 30 losses, all under basic control. The times are averages among clears. Damage includes losses. First purchase is the mean resulting state among defensive buyers. The [machine-readable report](qualification/archived.json) includes every preset, weapon and policy.

| Expert weapon | Basic wins | Defensive wins | Basic / defensive damage | Defensive time (s) | First purchase tick |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tern P4 | 19 | 24 | 6.12 / 1.17 | 72.06 | 658.50 |
| Swift S6 | 24 | 24 | 3.58 / 0.58 | 64.11 | 650.67 |
| Heron H8 | 24 | 24 | 5.71 / 0.92 | 69.12 | 645.62 |
| Peregrine S9 | 24 | 24 | 3.12 / 0.46 | 69.93 | 635.92 |
| Ibis I8 | 19 | 24 | 5.12 / 1.04 | 159.24 | 1025.79 |
| Osprey R7 | 10 | 24 | 5.83 / 1.88 | 161.09 | 995.88 |
| Kingfisher K7 | 18 | 24 | 5.75 / 1.67 | 161.51 | 951.92 |
| Puffin P6 | 24 | 24 | 4.75 / 0.88 | 157.34 | 913.38 |

Swift and Puffin again had the fastest defensive means in their games. Every defensive run bought all six ranks. Neither policy needed reinforcements in this sample. A separate test with deliberate avoidance triggered reserves. Osprey’s basic result changed by three wins when only the seeds changed. Preserve the different play styles until people try the same sections.

## Regression and offline evidence

- Linux x86-64, Bun 1.4.5. The baseline passed 284 tests. The candidate passed 292 tests with 18,271 assertions. Nine 1,000-case stress conditions covered Standard, Original, Coordinated and Demolition with all valid starts, including deliberately changed final commands.
- The [compatibility check](../tests/compatibility.js) verified 84 fixed pilot recordings under all five speed settings, with a rewind across a checkpoint. The release reader accepted its 60 supported tapes and the PR #13 reader all 84. The files matched their respective archived pilots. Additional checks covered both guardian tours, 14 pairs, independent agent control, PCM fixtures and pinned Foundry assets. CI now runs the 420-case check without needing historical archives.
- The Chromium suites covered the two campaigns, all speeds, interruption, storage denial, pointer mapping, emulated touch, injected pad inputs, muted and reduced-motion scenes, audio, all six bosses and Review. In a synthetic five-point retest a uniform shift of +6 and −8 produced **10.0** sight units of saved error even though the fresh fit reported **0.0**. Cancelling preserved the saved correction.
- The [report tests](../tests/playtest.py) passed over project-relative HTTP and local files in headless Chromium 161.0.8219.4, Firefox 153.0 and WebKit 26.5. These included both lanes, a legacy import, invalid replacements, form isolation, local downloads and widths 320–1440. A driven 100 ms clock excluded pauses. No unexpected requests, page exceptions or console errors occurred in these runs. Firefox and WebKit used Playwright 1.62.0 matching the locally installed browsers. WebKit needed two missing libraries in a temporary bundle. Its offline switch rejected the file itself, so the harness allowed the local file and blocked network routes. This leaves real Safari and airplane-mode testing open.
- [Pixel comparisons](../tests/final.py) matched 27 distinct Arcade stage frames forward and in reverse across project-relative HTTP, disconnected HTML and the archived PR #13 HTML within one Chromium build. This covers 18 expanded stages and nine Original stage views. No cross-engine pixel equality is assumed.
- The standalone grew from 2,695,278 bytes to 2,705,814 (+10,536). The v1.0.0 archive produced 2,479,872. Rebuilding the candidate from another directory reproduced SHA-256 `d4a622f7abdbb3748b0f21e5e6f223989068ed089bd17f8059fb921463ba19b3`. This is the local Bun build. Check the checksum supplied with the CI artifact separately.

## Rendering and replay measurements

AMD Ryzen 9 5950X, headless Chromium 161.0.8219.4, GPU disabled for the Canvas benchmark. Same browser, independent module graphs, alternating order at each tick, 1280 × 800 viewport, 1280 × 720 internal or two 960 × 540 panes. Each cell is median / p95 / p99 / worst in ms from the repeat pass, including pixel readback. Each scene had 12 warm-ups and 120 timed frames. Reverse seeks had 100 samples. The [raw data](qualification/performance.json) includes both passes, 24 scenes, simulation and draw costs, visible targets, bolts, effects, sparks, heap samples and separate agent timings.

| Window | PR #13 | Candidate |
| --- | --- | --- |
| Dock | 5.5 / 7.8 / 8.2 / 10.0 | 5.5 / 7.9 / 8.0 / 9.6 |
| Formation | 5.9 / 8.2 / 8.7 / 11.3 | 5.9 / 8.2 / 8.4 / 8.7 |
| Icebreaker | 6.1 / 8.6 / 8.9 / 9.1 | 6.0 / 8.8 / 9.0 / 9.0 |
| Eclipse pair | 8.0 / 8.6 / 12.1 / 25.1 | 7.9 / 8.5 / 12.0 / 12.0 |
| Mine pair | 8.5 / 9.0 / 9.6 / 9.6 | 8.5 / 9.1 / 9.8 / 9.8 |
| Reverse seek | 0.3 / 0.8 / 1.5 / 1.8 | 0.3 / 1.0 / 1.8 / 2.1 |

The first candidate pass reached 23.2 ms in the Eclipse pair. Tail variation between passes precludes a performance gain claim. Three offline cycles each opened two identical 72,000-tick, 8,349,931-byte Starwake files, sought across the last input and closed Review. File change to verified status took 180.8–232.5 ms per import. Collected JavaScript heap measured 1,043,356 bytes initially and 3,761,324, 3,870,872 and 3,949,620 after the three closes. The upward trend warrants longer low-memory testing. Three cycles cannot distinguish cache warming from a leak.

### Hardware-backed mesh experiment

The [isolated WebGL test](../tests/acceleration.py) compared the shipping software mesh bake with the experimental bake in the same browser on an NVIDIA GeForce RTX 5060 Ti, driver 595.112.07. Chromium reported ANGLE OpenGL ES 3.2 and ANGLE Vulkan 1.4.329. These are headless device measurements. The separate SwiftShader run uses software. Rendering, Canvas composition and readback all contribute to the timings.

Median ms for 24 alternating samples per route at 1280 × 720. Each cell compares software mesh / WebGL. The RTX columns use the repeat after the other suites finished. The first measurements overlapped other work and are retained in the raw data.

| Scene | OpenGL cold | Vulkan cold | Vulkan cached | SwiftShader cold |
| --- | ---: | ---: | ---: | ---: |
| Pump | 16.2 / 9.8 | 16.1 / 8.7 | 8.2 / 8.2 | 13.4 / 17.6 |
| Dock | 15.1 / 9.1 | 15.6 / 8.5 | 7.7 / 7.8 | 11.2 / 15.0 |
| Fleet | 16.6 / 11.0 | 16.5 / 9.1 | 8.4 / 8.3 | 14.0 / 26.0 |
| Eclipse | 12.0 / 9.1 | 12.0 / 8.3 | 8.4 / 8.4 | 9.1 / 10.1 |

Cold cases reset the view cache. The RTX reduced cold costs, while the cached medians were close. For Pump, Dock, Fleet and Eclipse respectively, 197, 0, 19 and 4 pixels differed by more than eight levels in a colour channel on both hardware paths. Keep the experiment out of the game until integrated GPU tests, sustained workloads and visual review justify a change.

## Release decision

The candidate has reproducible automated evidence. No human participants, physical switching or aiming measurements, phone comfort trials, speaker or headphone listening, physical display pacing, integrated GPU or production Pages check was performed for this candidate. The next step is the [qualification record](PLAYTEST.md#qualification-record) and [open equipment list](../ROADMAP.md#open-qualification). Keep v1.0.0 published and the existing tags in place pending a separate release decision.
