import { expect, test } from 'bun:test'
import { guardianPair, guardianRun } from '../site/src/examples.js'
import { port, warning } from '../site/src/guardians.js'
import { compare, inputAt, inspect } from '../site/src/inspect.js'
import { STEP, step, beamRadius, inBeam, protectedByCover, shipY, vulnerable } from '../site/src/sim.js'
import { reader, verify } from '../site/src/tape.js'
import { pilot } from './pilot.js'

const pier = inspect(guardianRun('pier')), star = inspect(guardianRun('star'))
const core = s => s.targets.find(t => t.kind === 'B')

// Completed states, except for the last safe input. These numbers pin
// the evidence in the report. The tour itself discovers the boundaries.
const fixtures = [
  [pier, 0, 1845, 2381, 2419, 2695, 2140, 2149],
  [pier, 1, 4912, 5197, 5216, 5530, 5240, 5249],
  [pier, 2, 7782, 8248, 8267, 8686, 8123, 8132],
  [star, 0, 5514, 5953, 6001, 6445, 6232, 6233],
  [star, 1, 11959, 12469, 12505, 13009, 12677, 12678],
  [star, 2, 18523, 19009, 19045, 19609, 19241, 19242],
]

for (const [lane, act, entry, open, hit, down, input, impact] of fixtures) {
  const f = lane.encounters[act]
  const cue = (tick, name) => lane.soundtrack.some(e =>
    e.tick === tick && e.cue === name && e.frame48k === (tick - 1) * 400)

  test(f.name + ' · last shielded volley, exposed core and final hit survive rewind', () => {
    const { seek, run } = lane
    const other = reader(JSON.parse(JSON.stringify(run)))
    expect([f.entry, f.breach, f.open, f.hit, f.down]).toEqual([entry, open, open, hit, down])
    expect(cue(entry, 'boss')).toBe(true)
    expect(cue(open, 'exposed')).toBe(true)
    expect(cue(down, 'blast')).toBe(true)
    expect(f.ports.length).toBe(act === 1 ? 3 : 2)
    for (const { tick, id } of f.ports) {
      const arm = n => seek(n).targets.find(t => port(t) === id)
      expect(arm(tick - 1).hp).toBeGreaterThan(0)
      expect(arm(tick).hp).toBe(0)
      expect(cue(tick, 'blast')).toBe(true)
    }
    expect(vulnerable(core(seek(open - 1)))).toBe(false)
    const first = core(seek(open))
    expect(vulnerable(first)).toBe(true)
    expect(first.hp).toBe(first.max)
    expect(core(seek(hit - 1)).hp).toBe(first.max)
    expect(core(seek(hit)).hp).toBeLessThan(first.max)
    expect(core(seek(down - 1)).hp).toBeGreaterThan(0)
    const after = seek(down)
    expect(after.boss).toBeNull()
    expect(warning(after)).toBeUndefined()
    if (after.end) {
      const copy = structuredClone(after)
      step(copy, { fire: true, bomb: true })
      expect(copy).toEqual(after)
    } else {
      expect(after.act).toBe(act + 1)
      expect(after.bolts).toHaveLength(0)
    }
    for (const tick of [entry, down, hit, open - 1, open, entry - 1, down - 1, down]) {
      const state = seek(tick)
      warning(state)
      expect(state).toEqual(other(tick))
    }
  })

  test(f.name + ' · last defence input and one tick late', () => {
    const pair = guardianPair(lane, f)
    const { a, b } = pair
    expect([pair.input, pair.impact]).toEqual([input, impact])
    expect(a.cleared && b.cleared).toBe(true)
    const delta = compare(a, b)
    expect(delta.input).toBe(input)
    expect(delta.state).toBe(input + 1)
    expect(inputAt(a, input).guard).toBe(true)
    expect(inputAt(b, input).guard).toBe(false)
    expect(inputAt(b, input + 1).guard).toBe(true)
    for (let n = input; n <= impact; n++) {
      expect({ ...inputAt(a, n), guard: false }).toEqual({ ...inputAt(b, n), guard: false })
    }
    const readA = verify(a), readB = verify(b)
    expect(warning(readB(impact - 1)).ticks).toBe(1)
    const x = readA(impact), y = readB(impact)
    if (lane === pier) {
      expect(protectedByCover(x)).toBe(true)
      expect(protectedByCover(y)).toBe(false)
      expect(x.blocked).toBe(y.blocked + 1)
    } else {
      expect(x.roll).toBeGreaterThan(0)
      expect(y.roll).toBe(0)
      expect(x.dodged).toBe(y.dodged + 1)
    }
    if (lane === star && act !== 2) {
      expect([pair.shield, x.shield, y.shield, x.hp]).toEqual([true, true, false, y.hp])
    } else {
      expect(delta.damage).toBe(impact)
      expect(x.hp).toBe(y.hp + 1)
    }
  })
}

test('the core lock follows each format, including the delayed legacy indicator', () => {
  for (const game of ['pier','star']) for (const version of [1,2,3,4,5,6]) {
    if (version === 6 && game === 'star') continue
    const { encounters, seek } = inspect(pilot(game, 'Arcade', 24, version === 1 ? 1 : 0, { version }))
    expect(encounters).toHaveLength(version === 1 ? 1 : 3)
    for (const f of encounters) {
      expect(f.open - f.breach).toBe(version < 4 ? 1 : 0)
      expect(core(seek(f.open - 1)).shielded).toBe(true)
      expect(core(seek(f.open)).shielded).toBe(false)
      expect(core(seek(f.open)).hp).toBe(core(seek(f.open)).max)
    }
  }
})

test('interrupted warnings are distinct from impacts, including an early defeat', () => {
  const cancelled = star.encounters[0].attacks.at(-1)
  expect(cancelled).toEqual({ name: 'Lane beam', start: 6354, due: 6503, stopped: 6445 })
  const ordinary = inspect(pilot('pier'))
  expect(ordinary.encounters[2].attacks[0]).toMatchObject({ start: 7822, due: 7868, stopped: 7851 })
  const run = pilot('pier', 'Expert', 24, 0, { control: (s, i) => s.boss ? { ...i, fire: false } : i })
  const { encounters, seek } = inspect(run)
  const loss = encounters.at(-1)
  expect(loss.loss).toBe(run.ticks)
  expect(loss.open).toBeUndefined()
  expect(loss.down).toBeUndefined()
  expect(loss.attacks.every(a => a.impact || a.stopped)).toBe(true)
  expect(warning(seek(run.ticks))).toBeUndefined()
})

test('the projected time matches actual warning resolution across all difficulty presets', () => {
  for (const game of ['pier', 'star']) for (const mode of ['Recruit', 'Arcade', 'Expert']) {
    const lane = inspect(pilot(game, mode))
    for (const f of lane.encounters) {
      for (const a of f.attacks) {
        expect(a.impact ?? a.stopped).toBeLessThanOrEqual(a.due)
        if (!a.impact) continue
        expect(a.impact).toBe(a.due)
        const before = lane.seek(a.impact - 1)
        expect(warning(before).ticks).toBe(1)
        const state = lane.seek(a.impact)
        expect(state.effects.some(e => ['incoming','beam','sweep'].includes(e.kind) && e.life === e.max)).toBe(true)
      }
    }
  }
})

test('beam warnings test the exact hull edge and the last protected sample', () => {
  for (const f of star.encounters) {
    const s = structuredClone(star.seek(f.attacks[0].impact - 1))
    const beam = s.boss.beam
    for (const mirror of beam.twin ? [false, true] : [false]) {
      const x = mirror ? 940 : 340
      beam.x = 340
      beam.y = 365
      s.safe = s.roll = 0
      s.shield = false
      s.bolts = []
      for (const distance of [beamRadius - 1, beamRadius]) {
        s.y = beam.y + (beam.horizontal ? distance : 0) - 136
        s.x = x + (beam.horizontal ? 0 : distance)
        const inside = distance < beamRadius
        expect(inBeam(s, beam)).toBe(inside)
        expect(warning(s).danger).toBe(inside)
        const next = structuredClone(s)
        step(next)
        expect(next.damage - s.damage).toBe(Number(inside))
      }
      s.x = x
      s.y += beam.y - shipY(s)
      for (const duration of [STEP, 2 * STEP]) {
        const trial = structuredClone(s)
        trial.roll = duration
        expect(warning(trial).danger).toBe(duration === STEP)
        step(trial)
        expect(trial.damage - s.damage).toBe(Number(duration === STEP))
      }
    }
  }
})

test('Kiln keeps the shockwave deadline visible behind cover and a faster gun', () => {
  const s = structuredClone(pier.seek(5145))
  expect(s.reload).toBeGreaterThan(0)
  expect(warning(s)).toMatchObject({ name: 'Shockwave', ticks: 104, action: 'Hold cover' })
  const gun = s.targets.find(t => t.hp && t.side)
  gun.charge = 0.999
  expect(warning(s)).toMatchObject({ name: 'B · Fire', ticks: 1, wave: 104, action: 'Hold cover' })
  step(s, { guard: true })
  expect(warning(s)).toMatchObject({ name: 'Shockwave', ticks: 103, action: 'Hold cover' })
})
