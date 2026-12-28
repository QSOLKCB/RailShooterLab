# RSL-R001 · The deciding tick

## Starting point

The clean checkout at `f3cfdb8e45644ef490a27aa9febc0728641d1df0` fast-forwarded to **17f862ad5ee6ed3abf39e1f9ba619d68152ddac8**. Only ROADMAP.md differs from the published [v1.0.0 DOUBLE FEATURE](https://github.com/QSOLKCB/RailShooterLab/releases/tag/v1.0.0) at `04d35d0040df13b5b9a322e530a56b60d766b1f9`. No AGENTS.md was present. The independent baseline used a git archive in a fresh directory, leaving the existing build recordings alone.

## Audit before implementation

- [Simulation](../site/src/sim.js) has two expanded nine-stage routes with three bosses apiece, late starts at 3 and 6, plus Original (five dock stops or four flight sectors). Formats 1, 2, 3 and 4 select distinct rules. Recruit, Arcade and Expert start with 9, 6 and 4 health. Warning multipliers are 1.32, 1 and 0.76. Speed 70, 85, 100, 115 or 130% scales real time entering the 120 Hz accumulator. Frame debt beyond 120 ms is discarded. Commands between frames are sampled together, except for latched presses. A replay measures ticks, not device latency.
- The [cabinet](../site/src/main.js) maps client coordinates through the canvas rectangle into 1280 × 720, independently of backing width (960, 1280 or 1600) and DPR. The native cursor hotspot is 16,16. Targets and HUD render outside the scenery shake transform. The baseline four-size mouse check passed. Captured pointers can leave this rectangle. A lost capture clears held contacts but could leave a pending tap. Inspect this separately from ordinary pointer-up.
- [Weapons](../site/src/arsenal.js) have distinct delays, shared recovery on switch, retained clips and queued reload swaps. Both games have three two-rank tracks and four rotating supplies. Pier uses nearest normalised ellipse distance with an optic threshold. Flight tests the hull 136 below the sight. Projectile resolution advances past the nominal destination on fractional travel ticks, while the baseline warning uses the destination. Cover text can say IN COVER at 0.20 although protection requires more than 0.55.
- Pier fires before retaliation in version 4. Marksmen charge faster, VTOLs and Icebreaker arms echo after 0.38 s and Kiln Walker adds a slam. Starwake locks bolts to current positions, brackets with Lancers and uses double travel time for mines. Citadel, Parallax and Eclipse lock vertical, horizontal and mirrored bands. Boss shields synchronise after each volley. Beam resolution precedes player fire, surviving bolts resolve after it. No enemy reads future commands.
- [Canvas](../site/src/view.js) composites painted skies, projected scenery, locally lit and depth-tested meshes, effects and HUD. The [mesh cache](../site/src/mesh.js) evicts in insertion order above six million pixels. Cold bakes allocate depth, colour and transformed vertices. The hot path still creates gradients, filtered arrays, volley maps and effects. [Web Audio](../site/src/audio.js) uses 19 oscillator/envelope cues, a shared random noise buffer and per-frame deduplication. This discards repeated same-frame events.
- [Review](../site/src/tape.js) previously read only the last local run. The CLI checked completion and the entire summary separately. Backward seeking reset to tick zero. A 100-seek descending Starwake sequence from tick 19,500 measured 6.4 ms median and 9.3 ms p95 in headless Chromium, enough to justify bounded snapshots for two lanes.
- Bun 1.4.5 passed 141 tests and the default 1,000 stress cases. Both HTTP and disconnected file Playwright runs passed, plus cabinet checks for all five speeds, storage denial, 19 virtual effects and mute. The offline file measured 2,479,872 bytes. The 24-seed sweep reproduced the [release findings](RELEASE-CHECKS.md). No human playtest was conducted.

## Related work inspected

Read-only local Git objects from QSOLKCB, Trent Slade and contributors, Apache-2.0 in each root LICENSE. These are design references. No new source or assets were vendored. [NOTICE](../NOTICE) retains the actual distribution revisions, modifications and font licences.

| Repository and inspected revision | Paths | Technique and decision |
| --- | --- | --- |
| GameTricks `0923b7586de550862efeb8092495b272f4a80062` | src/spatial.js, src/viewmodel.js | Retain discrete angles and independent weapon lens. Keep camera transforms away from the sight. |
| 3DLab `9533cace1defff4ac7218d7da3663557d6254698` | site/src/spans.js, site/src/lighting-render.js | Reused span workspace, static depth baking and fixed-tick capture. Keep current actor lighting. |
| 2DLab `271b0f1d7bd1f051cd83b57dab7267ec71bd7c35` | src/actions.mjs, src/action-stage.mjs, src/combat.mjs | Draw active collision zones from the combat model after compositing. |
| Demolab `e61cb2d97d7ef1ef9f01a303575438a6fad02389` | src/dsp.rs, src/mixer.rs | Seeded noise, frame-indexed stereo events and metered mixing. Separate event time from sample production. |
| WEAPON-MODEL-FOUNDRY `cd66bebd8e733009b1faa4d29d464a539ad51101` | handoff/002A/model.py, art/{tern,swift,heron,peregrine,ibis,osprey,kingfisher,puffin}.json | Mirrored panels, bevels and material roles. The importer verified all eight pinned hashes and the generated subset. |
| VANILLAJS `ce4dbdf87586abd0bf74005e687de9568bb7d53a` | demos/arcade-combat-lab/replay.js | Bound input before parsing, replay from reset, reject trailing commands and compare the receipt. |
| PhaseOne `ef4878c1a17a3562379dc45ac30e4d7e9429f608` | src/native/replay.c | Distinguish initial state from the first post-input snapshot. |
| BlackSector `6dc9d1eb3ccb7d05cc3de028a9505c9271a73c27` | scripts/compare_shift_frames.py | Compare fixed snapshots with an explicit readback barrier. |
| Outruin3D `45e51d7d9cab14cd90cfb1d0f5726ab7b9a0826e` | src/render.js | Reuse uploaded geometry, retire stale buffers. No WebGL dependency introduced. |
| CorpoWars3d `5701949e4ef7047b715db808b777450c3bf49d53` | src/software-renderer.js | Clip polygons crossing the near plane. Current actor spheres stay in front. |
| Vehicular-Warfare `1c1085ba2edae2e78cb77f67794c1e110da3e08c` | tools/archived-replays.mjs | Exercise archived formats through the actual browser runtime. |
