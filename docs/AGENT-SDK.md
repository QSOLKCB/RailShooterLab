# Local agent SDK

**railshooterlab.agent/1** controls the same 120 Hz simulation used by the arcade. Run it in a checkout with Bun. It uses local data and needs no server, account, package install or browser. The [Python example](../examples/agent.py) needs only the standard library and a Bun executable on PATH.

## First session

From the repository root, run the [nine example requests](../examples/agent.jsonl) or start the independent client.

```sh
bun tools/workbench.js < examples/agent.jsonl
uv run --offline --no-project python examples/agent.py
```

For an interactive session run `bun tools/workbench.js`. Send one UTF-8 JSON object per line on stdin. Flush the line and read one JSON reply from stdout before sending the next request. These four lines reproduce the first Pier Zero hit.

```jsonl
{"format":"railshooterlab.agent/1","op":"start","config":{"game":"pier"}}
{"format":"railshooterlab.agent/1","op":"advance","tick":0,"input":{"slot":4}}
{"format":"railshooterlab.agent/1","op":"advance","tick":0,"count":168,"input":{"x":640,"y":280}}
{"format":"railshooterlab.agent/1","op":"advance","tick":168,"input":{"x":339,"y":423,"fire":true}}
```

The second command deliberately selects a fifth weapon.

```json
{"format":"railshooterlab.agent/1","op":"advance","ok":false,"error":{"code":"input","message":"Invalid controls for this recording version."}}
```

Input 0 remains available. The third reply has `ok: true` and `result.state.tick` equal to 168. The fourth returns state 169 with one hit. Input *n* acts on state *n* and produces state *n + 1*. The last input of a run is `ticks - 1`. Its last observable state is `ticks`.

## Record and compare

In **Review → Agent Workbench** choose **Run pair**. A uses the basic policy. B uses the defensive policy. The browser offers full campaign, Act II and Act III at 100% speed with Standard, Coordinated or compatible Demolition rules. Each lane has separate exports.

- **Request JSON** saves the exact pilot request from generation, independent of later edits. Feed it to `bun tools/workbench.js < pilot-A.json`. A personal recording has no known recipe.
- **Run JSON** saves an ordinary recording. Reopen it in Review or pass its path to `bun tools/replay.js`.
- **Sample JSON** saves a complete `inspect` reply at this lane’s current state. Use **First action** or scrub the timeline to choose it. In independent playback the other lane keeps its position.

In JavaScript, use the synchronous [module](../tools/agent.js) directly. Save the following in the checkout root and run with Bun.

```js
import { createAgent, protocol } from './tools/agent.js'

const send = createAgent()
function ask(op, fields) {
  const reply = send({ format: protocol, op, ...fields })
  if (!reply.ok) throw Error(reply.error.code + ' · ' + reply.error.message)
  return reply.result
}
const settings = { config: { game: 'star', mode: 'Expert' }, seed: 6715, slot: 1 }
const a = ask('pilot', { ...settings, policy: 'basic' }).run
const b = ask('pilot', { ...settings, policy: 'defensive' }).run
const diff = ask('compare', { a, b })
console.log(diff)
const ticks = [diff.input, diff.state, diff.consequence]
for (const run of [a, b]) console.log(ask('inspect', { run, ticks }).samples)
```

The comparison gives input 1065, state 1066 and consequence 1455. Keep the original Run JSON when exact aim values matter. Different JavaScript engines can round trigonometry differently. See the [matched traces and timings](RSL-R011.md).

## Message contract

Every request needs `format` and `op`. Send plain JSON values, with no extra fields. An incompatible protocol requires a new format identifier. The campaign’s recording version is separate. The reply echoes the supported format and recognised operation (null if unknown), with either `ok: true, result` or `ok: false, error: {code, message}`. Use the code for branching. Messages are for people.

The [CLI](../tools/workbench.js) accepts at most 16 MiB per line excluding LF, including both runs in a comparison. It drains oversized lines, replies to invalid or empty lines and accepts a final line without LF. Use compact JSON. Requests contain recordings inline. There are no operations for reading paths, fetching URLs or executing controller code. For larger pairs use Review’s separate imports. The direct JavaScript module takes objects and has no line transport.

Send `describe` without other fields for the operations, limits, campaign names, weapon and mod lists, starts, speeds and presets. `config` is required for `start`, `pilot` and `sweep`.

| Config key | Values |
| --- | --- |
| game | Required. `pier` or `star` |
| mode | `Recruit`, `Arcade` (default), `Expert` |
| start | 0 full campaign (default), 3 Act II, 6 Act III, 1 Original |
| version | Original uses 1. Expanded campaigns accept 2, 3, 4 (default), 5 Coordinated. Only Pier Zero at 0 or 3 accepts 6 Demolition |
| speed | 70, 85, 100 (default), 115, 130. Playback metadata. The tick interval stays 1/120 s |

### Control a session

One process or `createAgent()` instance owns one session. Other operations such as `pilot` and `inspect` run separately.

| Operation | Additional fields | Result |
| --- | --- | --- |
| start | config | `{state}` at tick 0. A successful start replaces the previous session |
| observe | None | `{state}` without advancing |
| advance | tick, input, optional count | `{state, events}`. Tick must match the current state. Count defaults to 1 and allows 1–600 within the 72,000-tick budget |
| finish | None | `{run, firstAction}` after victory or defeat. Replays and checks the final summary |

Each `advance` supplies a complete command. Omitted buttons are false. Both axes default to zero. Hold the command for count ticks or until the run ends, whichever comes first. Read the returned tick before sending another command. A purchase applies on the first tick only. Send one tick for a roll or nova pulse, then release the button. Long holds can trigger actions again when ready. The game enforces cooldowns, ammunition and protection. A valid input can have no effect.

| Input key | Meaning |
| --- | --- |
| dx, dy | Each −1, 0 or 1. Positive is right or down |
| x, y | Optional pair of finite sight coordinates on the 1280 × 720 simulation plane. Absolute aim takes priority. The simulation clamps movement |
| fire, guard, reload, bomb | Booleans. Guard covers in Pier Zero and rolls in Starwake. Bomb activates a nova |
| slot | Weapon index 0–3 in `describe` order. Requires version 3 or later |
| buy | Array of 1–6 mod indices 0–2 in purchase order. Requires version 3 or later. Credits and the two-rank cap are checked for the whole batch before stepping |

The [observation](../site/src/workbench.js) includes tick, phase, zero-based stage, location, wave, outcome (null during play), score, damage, shots, hits, kills, combo, sight, hp, shield, safe and fireDelay. Targets have a tracking id, kind, centre, radius `r`, hp, neutral, vulnerable, charge and aiming. Track the id across samples and check vulnerability before firing. Targets waiting to appear are omitted. The client sees simulated positions, with no need to interpret pixels.

- Pier Zero adds ammo, cover, protected, reload, clock and Pump Station pressure.
- Starwake adds hull position, roll, cooldown, bombs, goal, intercepts, committed arrivals and repair ring. Aim with sight and dodge with hull.
- Arsenal versions add slot, nextSlot, ranks, credits, supply, boost and surge. A boss observation includes shields and the current warning. Countdown fields named `ticks` count simulation steps. Timers such as reload and fireDelay are in seconds.
- Advance events are `{tick, cues}` for steps with simulation cues, stamped at the resulting state. For the annotated Review timeline use `inspect`.

### Generate, inspect and compare

| Operation | Additional fields | Result |
| --- | --- | --- |
| pilot | config, optional slot, policy and policy-specific options below | `{run, firstAction}` with a verified recording |
| sweep | config, seed, count, optional slot and order | `{results}` for basic then defensive. Each row contains policy, wins and trials. Trials give seed, firstAction tick or null and all summary fields |
| inspect | run, optional ticks | `{summary, firstAction, samples}`. Request 0–32 states from 0 through run.ticks. Order and duplicates are preserved |
| compare | a, b | Both complete recordings must verify and match game, route, version, difficulty and speed |

- `fixed` is the default [pilot](../site/src/pilot.js). Optional `interval` is 1–600 ticks, default 24. It retains the same vulnerable target when possible.
- `basic` and `defensive` use the [qualification pilot](../site/src/seeded.js), require the arsenal and a uint32 `seed`, and default to slot 0. The seed determines aim error and the 28–46 tick decision intervals. Defensive adds purchases, cover, rolls and dock supply targeting. Its optional `order` is a permutation of [0, 1, 2] giving mod priority. Built-in pilots stop at 36,000 ticks.
- A sweep requests 1–24 consecutive seeds starting at `seed` without wrapping. For the Expert Osprey baseline use the last line of [agent.jsonl](../examples/agent.jsonl). To retrieve any trial’s inputs send `pilot` with the same settings, policy and individual seed.
- `firstAction` outside a sweep is `{tick, input}` or null. It identifies the first fire, guard, reload, bomb or purchase command, regardless of readiness. Mere movement and weapon choice are excluded.
- An inspection sample contains `state`, `previous` (command n−1), `next` (command n) and Review `events` at state n. Missing boundary commands are null. Live observations never include a future command.
- Comparison returns first differing `input`, `state`, `consequence` and cumulative `damage` ticks or null, `first` by category, the differing final summary keys in `final` and the shorter duration in `shared`. [Review](../site/src/inspect.js) excludes position, cover, roll, weapon and upgrades from the consequence clock. A difference alone cannot establish causality.

### Recover from errors

| Codes | Recovery |
| --- | --- |
| json, size | Fix line encoding, JSON syntax or length |
| format, operation, fields | Check the envelope and supported keys for this operation |
| config, policy, slot, interval, seed, order, count | Select compatible settings and stay within bounds |
| session, ended, incomplete | Start a session, finish an ended run or continue to a terminal state |
| tick, input, purchase | Observe again and correct the command, sample indices or spending. A rejected command consumes no time or credits |
| recording, timeout | Supply compatible, verified Run JSON or try a pilot that can finish in budget |

The [client example](../examples/agent.py) handles an invalid slot, generates controls from observations and checks the whole recording against the fixed pilot only after finishing. Run the [qualification checks](CHECKS.md#rsl-r011-qualification) when integrating a client.
