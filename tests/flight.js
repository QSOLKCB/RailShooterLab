// One flight path, three legal Thruster budgets. Use the same sampled
// inputs even after taking damage, including rejected roll presses.
import assert from 'node:assert/strict'
import { credits, rollCooldown } from '../site/src/arsenal.js'
import { inspect, inputAt } from '../site/src/inspect.js'
import { pilot } from './pilot.js'

const reference = pilot('star')
const { flight } = inspect(reference)
for (const event of flight) console.log(JSON.stringify(event))

for (const rank of [0, 1, 2]) {
  const run = pilot('star', 'Arcade', 24, 0, {
    control(s) {
      const buy = s.ranks[1] < rank && credits(s)
      return { ...inputAt(reference, s.ticks), guard: s.ticks % 170 === 15, ...(buy ? { buy: [1] } : {}) }
    },
  })
  assert.equal(run.ticks, reference.ticks)
  const { events, seek } = inspect(run)
  const count = label => events.filter(e => e.label === label).length
  const fire = tick => {
    const { x, y, guard, fire } = inputAt(run, tick)
    return { x, y, guard, fire }
  }
  for (let n = 0; n < run.ticks; n++) {
    const { x, y, fire: trigger } = inputAt(reference, n)
    assert.deepEqual(fire(n), { x, y, guard: n % 170 === 15, fire: trigger })
  }
  const end = seek(run.ticks)
  assert.equal(end.ranks[1], rank)
  console.log(JSON.stringify({
    rank, cooldown: Math.round(rollCooldown(end) * 120), ticks: run.ticks,
    buys: events.filter(e => e.kind === 'upgrade').map(e => e.tick),
    rolls: count('Roll active'), unavailable: count('Roll unavailable'),
    shots: run.shots, hits: run.hits, damage: run.damage, score: run.score,
  }))
}
