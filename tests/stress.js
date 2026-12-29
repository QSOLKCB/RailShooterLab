import assert from 'node:assert/strict'
import { create, step, summary, presets, names } from '../site/src/sim.js'
import { maxHP, capacity, credits } from '../site/src/arsenal.js'
import { reader, record } from '../site/src/tape.js'
import { compare, inspect } from '../site/src/inspect.js'
import { drum, pressure } from '../site/src/pump.js'

let seed = 1983
function random(n) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return Math.floor((seed * n) / 4294967296)
}
const start = Number(Bun.argv[2] ?? 0)
const version = Bun.argv[3] == null ? undefined : Number(Bun.argv[3])
const totals = {}
for (let j = 0; j < 1000; j++) {
  const game = version === 6 ? 'pier' : Object.keys(names)[j % 2]
  const state = create(game, Object.keys(presets)[j % 3], start, version)
  let tape = [],
    input
  let change = 0
  const stop = 200 + random(5500)
  while (!state.end && state.ticks < stop) {
    if (state.ticks === change) {
      const t = state.targets[random(state.targets.length)]
      input = {
        dx: random(3) - 1,
        dy: random(3) - 1,
        fire: random(4) !== 0,
        guard: random(5) === 0,
        bomb: random(65) === 0,
        reload: random(9) === 0,
      }
      if (state.arsenal) {
        input.slot = random(4)
        if (credits(state) && !random(3)) {
          const rank = random(3)
          if (state.ranks[rank] < 2) input.buy = [rank]
        }
        if (state.supply && !random(5)) {
          input.x = state.supply.x
          input.y = state.supply.y - (game === 'star' ? 136 : 0)
          input.fire = true
        }
      }
      if (input.x == null && random(3))
        Object.assign(input, { x: t?.x ?? random(1280), y: t?.y ?? random(720) })
      // Drive the pressure branch often without changing the older seeds.
      if (pressure(state) && j % 5) {
        const aim = pressure(state) === 'primed' && j % 2 ? drum : state.targets.find(t => t.kind === 'X' && t.hp)
        if (aim) Object.assign(input, { x: aim.x, y: aim.y, fire: true, guard: false })
      }
      tape = record(tape, state.ticks, input)
      change += input.buy ? 1 : 1 + random(90)
    }
    step(state, input)
    state.events.length = 0
    assert(state.hp >= 0 && state.hp <= maxHP(state))
    assert(state.ammo >= 0 && state.ammo <= (game === 'pier' ? capacity(state) : 10))
    assert(state.hits <= state.shots && credits(state) >= 0)
    assert(Number.isFinite(state.x + state.y + state.score + state.clock))
  }
  const expected = summary(state, 100)
  const recorded = JSON.parse(JSON.stringify({ ...expected, inputs: tape }))
  const seek = reader(recorded)
  assert.deepEqual(seek(state.ticks), state)
  assert.deepEqual(summary(seek(state.ticks), 100), expected)
  seek(random(state.ticks))
  assert.deepEqual(seek(state.ticks), state)
  assert.deepEqual(summary(seek(state.ticks), 100), expected)
  // Exercise both playback cursors without advancing the historical RNG.
  const partner = state.end ? inspect(recorded).seek : reader(recorded)
  const pair = compare(recorded, { ...expected, inputs: tape })
  assert.deepEqual([pair.input, pair.state, pair.consequence, pair.final], [null, null, null, []])
  for (const tick of [stop % state.ticks, Math.max(0, state.ticks - 1), 0, state.ticks]) {
    assert.deepEqual(seek(tick), partner(tick))
  }
  assert.deepEqual(partner(state.ticks), state)
  // Perturb the final command only, so an earlier loss or an impossible
  // later purchase cannot invalidate this intentionally changed trace.
  const n = state.ticks - 1
  const changed = recorded.inputs.slice()
  if (changed.at(-1)[0] === n) changed.pop()
  const before = seek(n)
  const x = state.x > before.x || (state.x === before.x && state.x > 640) ? 70 : 1210
  changed.push([n, { ...input, x, y: 300 }])
  const other = { ...recorded, inputs: changed }
  const alternate = summary(reader(other)(state.ticks), 100)
  const delta = compare(recorded, { ...alternate, inputs: changed })
  assert.equal(delta.input, n)
  assert.equal(delta.state, state.ticks)
  assert.equal(delta.first.position, state.ticks)
  const key = game + ' / ' + expected.outcome
  totals[key] = (totals[key] || 0) + 1
  if (state.pump) for (const [event, tick] of Object.entries(state.pump))
    if (tick) totals[event] = (totals[event] || 0) + 1
}
console.log('1,000 seeded recordings matched after JSON round trip and seeking', totals)
