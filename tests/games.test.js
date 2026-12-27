import { describe, test, expect } from 'bun:test'
import { create, step, summary, vulnerable, pick, presets, shipY } from '../site/src/sim.js'
import { record, reader } from '../site/src/tape.js'
import { pilot } from './pilot.js'

function ticks(s, n, i = {}) {
  for (let k = 0; k < n; k++) step(s, i)
}
for (const game of ['pier', 'star'])
  describe(game, () => {
    for (const mode of Object.keys(presets)) {
      test(mode + ' plays to completion and scrubs back to the same outcome', () => {
        const run = pilot(game, mode)
        const { inputs, ...metrics } = run
        expect(metrics.cleared).toBe(true)
        expect(metrics.area).toBe(9)
        expect(metrics.score).toBeGreaterThan(10000)
        expect(metrics.hits).toBeLessThanOrEqual(metrics.shots)
        const seek = reader(JSON.parse(JSON.stringify(run)))
        expect(summary(seek(run.ticks), 100)).toEqual(metrics)
        expect(seek(0).score).toBe(0)
        expect(seek(run.ticks - 1).end).toBeNull()
        expect(summary(seek(run.ticks), 100)).toEqual(metrics)
      })
    }
    test('idle players lose and game over freezes the simulation', () => {
      const s = create(game)
      ticks(s, 120 * 90)
      expect(s.end?.won).toBe(false)
      const before = structuredClone(s)
      step(s, { fire: true, bomb: true })
      expect(s).toEqual(before)
    })
    test('all three cores stay locked until every live emitter is down', () => {
      const run = pilot(game),
        seek = reader(run)
      const shieldCounts = new Map()
      for (let t = 0; t < run.ticks; t += 7) {
        const s = seek(t)
        if (!s.boss) continue
        const core = s.targets.find((t) => t.kind === 'B')
        expect(vulnerable(core)).toEqual(s.boss.shields === 0)
        const record = shieldCounts.get(s.stage) || []
        expect(s.boss.shields).toBeLessThanOrEqual(record.at(-1) ?? 3)
        if (record.at(-1) !== s.boss.shields) record.push(s.boss.shields)
        shieldCounts.set(s.stage, record)
      }
      expect([...shieldCounts]).toEqual([
        [2, [2, 1, 0]],
        [5, [3, 2, 1, 0]],
        [8, [2, 1, 0]],
      ])
    })
  })
test('ducking blocks incoming shots but cannot stall the clock', () => {
  const s = create('pier')
  ticks(s, 120 * 10, { fire: true, guard: true })
  expect(s.blocked).toBeGreaterThan(0)
  expect(s.damage).toBe(0)
  expect(s.shots).toBe(0)
  ticks(s, 120 * 60, { guard: true })
  expect(s.end.reason).toBe('Time expired')
})
test('aiming for the optic clears an armoured unit in one shot', () => {
  const s = create('pier')
  ticks(s, 200)
  const a = s.targets[0]
  expect(a.hp).toBe(2)
  step(s, { fire: true, x: a.x, y: a.y - a.r * 0.85 })
  expect(s.critical).toBe(1)
  expect(s.ammo).toBe(9)
  expect(a.hp).toBe(0)
  step(s, { reload: true })
  ticks(s, 80)
  expect(s.ammo).toBe(10)
})
test('the last round forces a reload behind cover', () => {
  const s = create('pier')
  ticks(s, 200)
  ticks(s, 175, { fire: true, x: 640, y: 300 })
  expect(s.ammo).toBe(0)
  ticks(s, 76)
  expect(s.ammo).toBe(10)
})
test('medics penalise direct hits and survive a nearby fuel explosion', () => {
  const s = create('pier')
  ticks(s, 220)
  const [med, fuel] = s.targets
  med.kind = '+'
  med.hp = 1
  med.neutral = true
  fuel.kind = 'X'
  fuel.neutral = true
  fuel.hp = 1
  fuel.x = med.x + 160
  const bad = structuredClone(s.targets[0])
  bad.neutral = false
  bad.kind = 'S'
  bad.x = med.x + 60
  s.targets.push(bad)
  const spare = structuredClone(bad)
  spare.x = 1040
  spare.ox = 1040
  s.targets.push(spare)
  step(s, { fire: true, x: fuel.x, y: fuel.y })
  expect(med.hp).toBe(1)
  expect(bad.hp).toBe(0)
  ticks(s, 20)
  const time = s.clock
  step(s, { fire: true, x: med.x, y: med.y })
  expect(s.penalties).toBe(1)
  expect(time - s.clock).toBeGreaterThan(4)
})
test('roll avoids impact, has a cooldown, and cannot be chained immediately', () => {
  const s = create('star')
  const hit = () => s.bolts.push({ p: 0.999, ox: 100, oy: 55, tx: s.x, ty: shipY(s) })
  hit()
  step(s, { guard: true })
  expect(s.dodged).toBe(1)
  expect(s.damage).toBe(0)
  ticks(s, 70)
  hit()
  step(s, { guard: true })
  expect(s.damage).toBe(1)
})
test('nova clears hostile shots and has a two-use budget', () => {
  const s = create('star')
  ticks(s, 400)
  expect(s.bolts.length).toBeGreaterThan(0)
  step(s, { bomb: true })
  expect(s.bolts.length).toBe(0)
  expect(s.kills).toBe(5)
  ticks(s, 120)
  step(s, { bomb: true })
  ticks(s, 120)
  step(s, { bomb: true })
  expect(s.bombs).toBe(0)
  expect(s.pulse).toBe(0)
})
test('repairs use the ship position and cap at maximum hull', () => {
  const s = create('star')
  s.hp--
  s.ring = { x: s.x, y: shipY(s), p: 0.999 }
  step(s)
  expect(s.hp).toBe(s.tune.armour)
  expect(s.pickups).toBe(1)
})
test('recordings validate tick boundaries, inputs and maximum duration', () => {
  const run = pilot('pier')
  const seek = reader(run)
  expect(() => seek(run.ticks + 1)).toThrow()
  expect(() => reader({ ...run, inputs: [] })).toThrow()
  run.inputs[1][0] = 0
  expect(() => reader(run)).toThrow()
  expect(record([], 72000, {})).toBeNull()
  expect(() => create('demo')).toThrow()
  expect(pick(create('star'), 100, 200)).toBe(null)
})
test('Citadel fires down the lane it marked, leaving time to escape', () => {
  const run = pilot('star', 'Arcade', 24, 1)
  const seek = reader(run)
  const warning = seek(120 * 71)
  expect(warning.boss.beam).toBeTruthy()
  const { x } = warning.boss.beam
  const dodge = structuredClone(warning)
  for (const s of [warning, dodge]) {
    s.bolts = []
    s.safe = 0
    s.roll = 0
    s.x = x
  }
  ticks(warning, 40)
  ticks(dodge, 40, { x: x > 640 ? 120 : 1140 })
  expect(warning.damage).toBe(dodge.damage + 1)
})
