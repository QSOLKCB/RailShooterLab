// A new row starts at the zero-based tick where the controls changed.
// Keeping inputs instead of screenshots lets the two games share a scrubber.
import { step, create, names, presets, summary } from './sim.js'
import { supportsPump } from './pump.js'

export const speeds = [70, 85, 100, 115, 130]
export const maxTicks = 72_000
export const maxBytes = 16 * 1024 * 1024
const interval = 600
const controls = new Set(['x', 'y', 'dx', 'dy', 'guard', 'fire', 'reload', 'bomb', 'slot', 'buy'])

export function record(tape, tick, input) {
  if (!tape) return null
  if (tick >= maxTicks) return null
  const last = tape.at(-1)?.[1]
  if (
    !last ||
    input.x !== last.x ||
    input.y !== last.y ||
    input.dx !== last.dx ||
    input.dy !== last.dy ||
    input.fire !== last.fire ||
    input.guard !== last.guard ||
    input.reload !== last.reload ||
    input.bomb !== last.bomb ||
    input.slot !== last.slot ||
    input.buy ||
    last.buy
  )
    tape.push([tick, input])
  return tape
}

// Also used by local agents before accepting a command. Legacy XY values
// may be outside the sight plane. The simulation clamps the resulting motion.
export function validInput(input, version) {
  return !!input && typeof input === 'object' && !Array.isArray(input) &&
    Object.keys(input).every(key => controls.has(key)) &&
    (!('slot' in input) || (version >= 3 && [0, 1, 2, 3].includes(input.slot))) &&
    (!('buy' in input) || (version >= 3 && Array.isArray(input.buy) &&
      input.buy.length >= 1 && input.buy.length <= 6 && input.buy.every(rank => [0, 1, 2].includes(rank)))) &&
    ['fire', 'guard', 'reload', 'bomb'].every(k => typeof input[k] === 'boolean') &&
    [input.dx, input.dy].every(n => [-1, 0, 1].includes(n)) &&
    ((input.x === undefined && input.y === undefined) || [input.x, input.y].every(Number.isFinite))
}

export function reader(run, observe) {
  let s, row
  if (!run || typeof run.game !== 'string' || !Object.hasOwn(names, run.game))
    throw Error('Expected Run JSON for Pier Zero or Starwake.')
  if (typeof run.mode !== 'string' || !Object.hasOwn(presets, run.mode))
    throw Error('Unknown difficulty preset.')
  if (!speeds.includes(run.speed)) throw Error('Unsupported game speed.')
  if (!['railshooterlab.run/1', 'railshooterlab.run/2', 'railshooterlab.run/3',
    'railshooterlab.run/4', 'railshooterlab.run/5', 'railshooterlab.run/6'].includes(run.format))
    throw Error('Expected Run JSON v1–6. Stats and event exports cannot be replayed.')
  const version = Number(run.format.at(-1))
  if (version === 5 && run.tactics !== 'coordinated') throw Error('Expected coordinated tactics for run/5.')
  if (version === 6 && (run.scenery !== 'pump-station' || !supportsPump(run.game, run.start)))
    throw Error('Expected Pump Station demolition in Pier Zero, full campaign or Act II.')
  if (version === 1 ? Object.hasOwn(run, 'start') : ![0, 3, 6].includes(run.start))
    throw Error('Invalid route for this recording version.')
  if (!Number.isInteger(run.ticks) || run.ticks < 1 || run.ticks > maxTicks)
    throw Error('Recording duration must be 1–72,000 ticks.')
  if (!Array.isArray(run.inputs) || run.inputs.length > run.ticks || run.inputs[0]?.[0] !== 0)
    throw Error('Provide at most one input row per tick, beginning at tick 0.')
  for (const [idx, entry] of run.inputs.entries()) {
    if (!Array.isArray(entry) || entry.length !== 2) throw Error('Invalid row ' + idx)
    const [tick, input] = entry
    if (
      !Number.isInteger(tick) ||
      !validInput(input, version) ||
      (input.buy && tick + 1 < run.ticks && run.inputs[idx + 1]?.[0] !== tick + 1) ||
      tick >= run.ticks ||
      (idx && tick <= run.inputs[idx - 1][0])
    )
      throw Error('Invalid controls or tick order on row ' + idx)
  }
  // Five seconds per snapshot, at most 120 per reader. Keep the active
  // input row with each private clone so purchases cannot fire twice.
  const checkpoints = []
  let observed = 0
  return (tick) => {
    if (!Number.isInteger(tick) || tick < 0 || tick > run.ticks) throw Error('Tick outside this run')
    const index = Math.min(Math.floor(tick / interval), checkpoints.length)
    if (index && (tick < s.ticks || s.ticks < index * interval)) {
      const snapshot = checkpoints[index - 1]
      s = structuredClone(snapshot.state)
      row = snapshot.row
    } else if (!s || tick < s.ticks) {
      s = create(run.game, run.mode, version === 1 ? 1 : run.start, version)
      row = 0
    }
    while (s.ticks < tick) {
      if (s.end) throw Error('Inputs extend beyond game over')
      if (run.inputs[row + 1]?.[0] === s.ticks) row++
      const input = run.inputs[row][1]
      const spent = input.buy ? s.ranks.reduce((a, b) => a + b) : 0
      step(s, input)
      if (input.buy && s.ranks.reduce((a, b) => a + b) !== spent + input.buy.length)
        throw Error('Impossible mod purchase on row ' + row)
      if (observe && s.ticks > observed) {
        observe(s, input)
        observed = s.ticks
      }
      s.events.length = 0
      if (s.ticks === (checkpoints.length + 1) * interval)
        checkpoints.push({ state: structuredClone(s), row })
    }
    return s
  }
}

// Used by the browser and the CLI. Compare only against trusted, flat
// simulation output. Never stringify or traverse arbitrary nested file data.
export function verify(run, observe) {
  const seek = reader(run, observe)
  const s = seek(run.ticks)
  if (!s.end) throw Error('Incomplete run. A win or loss must occur on the final tick.')
  const result = summary(s, run.speed)
  for (const [key, value] of Object.entries(result)) {
    const recorded = run[key]
    const matches = Array.isArray(value)
      ? Array.isArray(recorded) && value.length === recorded.length && value.every((v, i) => v === recorded[i])
      : value === recorded
    if (!matches) throw Error('Replay disagrees with recorded ' + key + '.')
  }
  if (Object.keys(run).length !== Object.keys(result).length + 1)
    throw Error('Unexpected fields in recording summary.')
  return seek
}

export async function readFile(file) {
  if (!file?.size) throw Error('Choose a non-empty Run JSON file.')
  if (file.size > maxBytes) throw Error('Input exceeds 16 MiB.')
  const text = await file.text()
  try {
    return JSON.parse(text)
  } catch {
    throw Error('Invalid JSON. Choose a Run JSON download.')
  }
}
