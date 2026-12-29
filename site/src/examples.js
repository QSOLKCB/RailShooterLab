// Choose the terminal attack of a stationary pilot. After the test the
// regular pilot takes over. No snapshots or state edits enter the tapes.
import { pilot } from './pilot.js'
import { create, step } from './sim.js'
import { reader } from './tape.js'

function recovery() {
  const s = create('star')
  step(s, { guard: true })
  while (s.cooldown > 0) step(s)
  return s.ticks - 1
}

export function example(game) {
  const pier = game === 'pier'
  let impact = Infinity, firstRoll = -1
  function run(press) {
    let fired = false
    return pilot(game, 'Arcade', 24, 0, {
      control(s, command) {
        if (s.ticks >= impact) return command
        // Spend one round so that ducking also engages the loader.
        const fire = pier && !fired && command.fire
        fired ||= fire
        const guard = pier ? s.ticks >= press : s.ticks === press || s.ticks === firstRoll
        return { ...command, ...(!pier && { x: 640, y: 300 }), fire, guard }
      },
    })
  }
  const probe = run(Infinity)
  impact = probe.ticks
  let input = impact - 1
  if (pier) {
    // Scan backwards to the last press that actually blocks the shot.
    while (input >= 0 && run(input).ticks === impact) input--
  } else {
    // Move the second press from the last unavailable tick to the first
    // eligible one. Leave a small gap before contact to see the roll.
    input -= 7
    firstRoll = input + 1 - recovery()
  }
  const a = run(input), b = run(input + 1)
  const early = reader(a)(impact), late = reader(b)(impact)
  if (pier ? !early.hp || late.hp || !early.blocked : early.hp || !late.hp || !late.roll)
    throw Error('No decisive defence found')
  return { a, b, input, impact }
}

// Fly into a committed Bomber flank, then steer away at the last successful
// input and one interval later. Neither recording edits simulation state.
export function crossfire() {
  const s = create('star', 'Arcade', 6, 5)
  let locked
  while (!s.end && !locked) {
    step(s, { x: 640, y: 300 })
    locked = s.decisions.find(d => d.action === 'lock' && d.source === 'bomber')
  }
  if (!locked) throw Error('No Bomber lock')
  const lock = s.ticks, { fireAt } = locked
  const { x, at: impact } = locked.lock.at(-1)
  const control = (tick, press) => ({
    x: tick < lock ? 640 : tick < press ? x : x + 120,
    y: 300, fire: false,
  })
  while (s.ticks < impact - 24 && !s.end) step(s, control(s.ticks, Infinity))
  let input = impact
  do {
    if (--input < s.ticks) throw Error('No steering boundary')
    const probe = structuredClone(s)
    while (probe.ticks < impact && !probe.end) step(probe, control(probe.ticks, input))
    if (!probe.damage) break
  } while (true)
  const run = press => pilot('star', 'Arcade', 24, 6, {
    version: 5,
    control: (state, i) => state.ticks < impact ? { ...i, ...control(state.ticks, press) } : i,
  })
  const a = run(input), b = run(input + 1)
  if (reader(a)(impact).damage || !reader(b)(impact).damage) throw Error('No decisive steering input')
  return { a, b, lock, fireAt, impact, input }
}
