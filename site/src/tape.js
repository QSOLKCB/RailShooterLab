// A new row starts at the zero-based tick where the controls changed.
// Keeping inputs instead of screenshots lets the two games share a scrubber.
import { step, create } from './sim.js'

export function record(tape, tick, input) {
  if (!tape) return null
  if (tick >= 120 * 600) return null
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
    input.bomb !== last.bomb
  )
    tape.push([tick, input])
  return tape
}

export function reader(run) {
  let s, row
  if (
    !(
      (run.format === 'railshooterlab.run/1' && !Object.hasOwn(run, 'start')) ||
      (run.format === 'railshooterlab.run/2' && [0, 3, 6].includes(run.start))
    ) ||
    !Number.isInteger(run.ticks) ||
    run.ticks < 1 ||
    run.ticks > 120 * 600 ||
    !Array.isArray(run.inputs) ||
    run.inputs.length > run.ticks ||
    run.inputs[0]?.[0] !== 0
  )
    throw Error('Missing or invalid rail recording')
  for (const [idx, [tick, input]] of run.inputs.entries()) {
    if (
      !Number.isInteger(tick) ||
      tick >= run.ticks ||
      (idx && tick <= run.inputs[idx - 1][0]) ||
      !['fire', 'guard', 'reload', 'bomb'].every((k) => typeof input[k] === 'boolean') ||
      ![input.dx, input.dy].every((n) => [-1, 0, 1].includes(n)) ||
      ((input.x !== undefined || input.y !== undefined) && ![input.x, input.y].every(Number.isFinite))
    )
      throw Error('Invalid controls on row ' + idx)
  }
  return (tick) => {
    if (!Number.isInteger(tick) || tick < 0 || tick > run.ticks) throw Error('Tick outside this run')
    if (!s || tick < s.ticks) {
      s = create(run.game, run.mode, run.format === 'railshooterlab.run/1' ? 1 : run.start)
      row = 0
    }
    while (s.ticks < tick) {
      if (s.end) throw Error('Inputs extend beyond game over')
      if (run.inputs[row + 1]?.[0] === s.ticks) row++
      step(s, run.inputs[row][1])
      s.events.length = 0
    }
    return s
  }
}
