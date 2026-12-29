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
