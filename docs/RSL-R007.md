# RSL-R007 · The Sound of Combat

**Can the player pick out a warning when the next burst starts on the same tick?** In the synthetic Pier Zero run, the left sentry winds up as Swift fires. Giving the warning priority reduced the competing signal by 6.07 dB RMS over the first 100 ms. A listening test is still needed to find out how often players notice it.

The starting point was [PR #8](https://github.com/QSOLKCB/RailShooterLab/pull/8), merged at `b0e33508792baceab2212d4376f0b296ed701ab2`. The implementation and regression tests through `e46b0fde5aa8ea2795cddcd1b8c31a8c7c3cde7c` keep the two campaigns, 120 Hz simulation, scoring, bests and Run JSON formats 1–6 intact. The existing v1.0.0 [release evidence](RELEASE-CHECKS.md) stands.

## Reproduce the overlap

Open **Review → Sound check** on the source site or in the standalone file. The [local pilot](../site/src/examples.js) holds fire through a weapon change and hands aim back to the regular policy. This is a complete Arcade run with Swift equipped at the finish, 67,530 points in 7,055 ticks. No player data is needed.

1. From the opening position at state 154, enable **Sound** and press **Play**. **M** controls cabinet mute. Pause and use **Switch**, **Warning** and **Burst hit** to inspect the sequence.
2. Use **Previous cue** or **Next cue** to step by groups of simultaneous sounds. The sheet marks starts. Its readout gives the last group, state tick, first frame and screen pan. Seeking leaves playback stopped. Step back one tick to hear the start of the selected event.
3. Play the same interval in **Combat stereo**, **No ducking**, **Warnings only** and **Classic**. The sheet always describes Combat. Classic has no left charge sound. Its shot and miss still occur at the same tick.
4. Save the marked clip as a WAV or use **Events JSON** for the cue data. For a second experiment open **Pump Station**, expand **Sound of Combat** and switch the monitored recording. Only one pane plays at a time. A shorter lane goes quiet after its tail.

| State tick | Input | First stereo frame | What happens |
| ---: | ---: | ---: | --- |
| 196 | 195 | 78,000 | Tern switches to Swift |
| 214 | 213 | 85,200 | Sentry begins charging at L38, Swift fires and misses |
| 242 | 241 | 96,400 | First hit |

### Same recording at tick 214

| PR #8 · silent Review | RSL-R007 · cue sheet open |
| --- | --- |
| ![Prior Review with the Swift shot at tick 214](sound/sound-before.webp) | ![Combat cue sheet with the warning, rapid shot and miss together](sound/sound-check.webp) |

### Two outcomes at Pump Station

The tank cracks at 270 and ruptures at 504. Both mixes match through input 598. Input 599 produces the vent in A or the drum explosion in B, starting at frame 239,600. The screenshot monitors B over inputs 300–899.

![Pump Station at the valve deadline with lane B selected for sound](sound/sound-drum.webp)

## From a simulation tick to the speakers

The old cabinet called each distinct cue once per display frame. A second explosion in that frame could disappear. Random noise also prevented reproduction of a clip. Review already retained the raw simulation events but had no audio transport.

- [The observer](../site/src/combat.js) reads each resolved step before transient events are cleared. It takes charge and lock transitions from visible enemies, new launches from individual projectiles, hit locations from contact effects and blast positions from the resolved explosions. It never reads future inputs. Verification builds the same ordered plan as live play. Diagnostics retain the raw `sounds` and add `soundtrack` with cue, group, pan, state tick, frame and an optional Classic name.
- [The synthesizer](../site/src/synth.js) builds forty mono effects on demand. Each voice has its own seeded layers. Pier Zero uses surf, metallic contacts, a tank crack, a valve hiss and a drum blast. Starwake uses engine pulses, banking thrust, bolts, mines, nova and beam impacts. Each of the eight weapons has its own attack and decay. Alarms, incoming fire, damage, boss arrival and shield loss follow simulation state.
- [The mixer](../site/src/mix.js) places a cue at frame `(state tick − 1) × 400`. Every 120 Hz interval spans 400 stereo frames at 48 kHz. Pan runs from −80 to +80 across the playfield. The near ear starts on time. The far ear loses up to 40% amplitude and trails by up to 24 frames. Mono averages the channels before linked peak control at 27,000. This approximates horizontal position only.
- **Warnings** key a 2 ms attack, hold to 100 ms from onset, then release over 160 ms. The strongest overlapping envelope wins. At maximum, **Action** loses 132/256 of its amplitude and **Scene** loses 176/256. Warnings bypass that attenuation. All share the output ceiling. Solo modes retain the warning envelope. **No ducking** removes it.
- [The cabinet](../site/src/audio.js) schedules one contiguous Combat buffer per group of completed ticks. Game and Review speed scale duration and pitch. Classic uses the earlier Web Audio voices and random noise with per-event scheduling. Its pitch stays fixed. A 25 ms scheduling lead after an underrun, a reset above 200 ms of lead and a 64-source cap bound the queue. Pause, mute, blur, interruption, rate changes and seeking stop scheduled sources. The cabinet remembers the selected mix. New reviews start silent.
- **Failure cases** included the first stereo implementation placing both Heron contacts at the first hit. Fire through a closed riot plate with a second target 110 units to the left. Matching by contact result gives each cue its own pan. [The regression](../tests/sound.test.js) checks the two marks separately. A five-second cut could also split an event from its release. [The cue sheet](../site/src/desk.js) advances by half windows to keep the selected tick away from that cut.

## Demolab adaptation

The reference is QSOLKCB/Demolab `a15ae17a4df1c488b1b60273304dfaeb9cd20cb8`, Apache License 2.0, Trent Slade and contributors, QSOL-IMC. See [NOTICE](../NOTICE). The lab needs no Rust runtime, external samples or network access.

| Pinned file | Use in this lab |
| --- | --- |
| [dsp.rs](https://github.com/QSOLKCB/Demolab/blob/a15ae17a4df1c488b1b60273304dfaeb9cd20cb8/src/dsp.rs) and [foundry.rs](https://github.com/QSOLKCB/Demolab/blob/a15ae17a4df1c488b1b60273304dfaeb9cd20cb8/src/foundry.rs) | Adapted the seeded generator, integer phase sweeps, pulse layers and squared envelopes to JavaScript. Local patches use interpolated noise, parabolic tones, triangles and motor harmonics. |
| [mixer.rs](https://github.com/QSOLKCB/Demolab/blob/a15ae17a4df1c488b1b60273304dfaeb9cd20cb8/src/mixer.rs) | Adapted far-ear placement, keyed attenuation and linked peak control for the playfield and finite clip history. |
| [cartridge.rs](https://github.com/QSOLKCB/Demolab/blob/a15ae17a4df1c488b1b60273304dfaeb9cd20cb8/src/cartridge.rs) and [oscillator.rs](https://github.com/QSOLKCB/Demolab/blob/a15ae17a4df1c488b1b60273304dfaeb9cd20cb8/src/oscillator.rs) | Reviewed event ordering and harmonic limits. The existing Run JSON and a small finite patch bank suffice here. |

## Offline renders

Follow [the qualification commands](CHECKS.md#rsl-r007-qualification). [The CLI](../tools/sound.js) first verifies the complete recording. It renders at normal game speed regardless of the live speed or mute setting. The browser saves the displayed interval. The CLI streams complete runs in blocks of up to 600 ticks with one final second for releases. A binary search and the preceding 120 ticks cover every voice and warning envelope. The longest voice lasts 986 ms before spatial delay. Classic is playback only.

| Generated stereo PCM16 WAV | Bytes | SHA-256 |
| --- | ---: | --- |
| Sound check, first 600 inputs | 960,044 | `a658135d3f14f69727f37dc8668948c9f820ed1a36edf1fff2d45a8064ebc910` |
| Sound check, full | 11,480,044 | `5926dce8637e68125776c347308a3b1c3ac17aeda300530364989160b2f6d323` |
| [72,000-tick run](../tests/marathon.js), full | 115,392,044 | `4a2aebc56223d2769805a98ba69f7f1981c89f484297fb6c8b7688303d31e15b` |

The browser and Bun produced identical first clips. Cuts and backward seeks matched contiguous PCM in all six offline modes. Grouping the Combat steps in batches of 1, 2, 4, 13 and 19 ticks reproduced the same bytes.

## Measurements

For inputs 213–224, subtract the isolated warning from each full stereo render and compute RMS over both channels. The residual fell from −22.47 dBFS to −28.54 dBFS. The warning alone measured −19.07 dBFS left and −20.90 right. No samples reached the ceiling here. Other windows can reach it, so separately rendered groups need not add up exactly after peak control.

Headless Chromium 161.0.8219.4 on Linux rendered inputs 154–273 through OfflineAudioContext. The [comparison harness](../tests/sound-render.js) schedules the old voices at the same cue times and fixes Classic randomness for this check only. Exact float comparison failed by up to 2.98 × 10⁻⁸. The Web Audio tolerance is 10⁻⁶. The PCM hashes above remain exact. Combat at 48 kHz matched the reference scaled by the cabinet gain of 0.48. The renders have different overall levels.

| Web Audio render | Peak | RMS |
| --- | ---: | ---: |
| Classic, 48 kHz | 0.312566 | 0.027863 |
| Combat, 48 kHz | 0.287183 | 0.051871 |
| Combat, resampled to 44.1 kHz | 0.287006 | 0.051701 |

[Local mixer probes](../tests/mix.js) ran on Linux x86-64, Ryzen 9 5950X, Bun 1.4.5. Building all voices took 38.89 ms in this run, with 1,316,928 bytes of mono sample data. Times below are milliseconds per two-tick call over 1,500 calls per 600-tick window with voices cached. They exclude Web Audio, the game renderer and physical output. The cap column counts individual channel samples at the ceiling.

| Window · first input | Cues | Warnings | Peak | Cap | Median | p95 | p99 | Worst |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Swift · 0 | 55 | 3 | 21,126 | 0 | 0.0177 | 0.0411 | 0.0580 | 1.3044 |
| Drum B · 300 | 36 | 6 | 27,000 | 23 | 0.0144 | 0.0383 | 0.0535 | 0.5616 |
| Bomber A · 120 | 68 | 12 | 20,751 | 0 | 0.0200 | 0.0494 | 0.0650 | 0.5182 |
| Eclipse · 18,400 | 99 | 7 | 27,000 | 2 | 0.0313 | 0.0721 | 0.0904 | 0.4439 |

## Regression and remaining work

- Bun went from 218 passing tests to 227 with 16,951 assertions. The nine stress combinations passed 9,000 seeded cases. All 84 pilot files across the supported routes, difficulties and formats matched the merge byte for byte. Standard Arcade finished Pier Zero at 66,045 in 8,308 ticks and Starwake at 60,690 in 19,609 ticks.
- Standard, coordinated and demolition balance sweeps with 24 seeds and offset 12 matched the baseline, as did qualification, encounter, spacing and pressure outputs. The 576 upgrade-order rows matched the Armoury results. Standard Expert Osprey cleared 13/24 basic and 24/24 defensive trials. Swift and Puffin cleared 24/24 basic trials. Pilots cannot measure recognition or comfort.
- Chromium passed the campaign, cabinet, Review, precision, impact, tactics, demolition, visuals, Armoury and sound checks. Reverse seeks reproduced 27 sampled stage frames. Sound checks covered a project-relative HTTP path, a disconnected standalone file, absent Web Audio, simulated interruption, pause, mute, lane selection, speed, local downloads and rejection of a tampered score. The harness allows autoplay. Device permission prompts remain untested.
- The standalone file grew from 2,584,642 to 2,609,509 bytes (+24,867). Two working directories produced SHA-256 `92f1744cd422bf06d5e1b8a0a3500779a2b7de8af65195c28cf027c7c05f7902`. Live Pages deployment follows a separate merge decision.

### Listening test still open

Use physical stereo speakers, headphones and a mono device. Start at a comfortable low volume and match perceived levels before rotating mix order. Play the same lead-in without showing the cue sheet. Record the reported side, missed warnings, mistaken hits and fatigue after repeated bursts. Listen to each group in isolation, then repeat under full fire. Check Pump Station, Bomber lock and Eclipse, tab switching, device changes and slow playback. Measure end-to-end latency and gaps on low-power hardware. Resampling, dropped display frames and interruptions can affect live scheduling. Generated samples establish timing and levels only. Physical playback, Firefox and Safari remain unverified.
