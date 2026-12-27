import { test, expect } from 'bun:test'
import { create, step, shipY, summary, stages } from '../site/src/sim.js'
import { reader } from '../site/src/tape.js'
import { pilot } from './pilot.js'
import { atlasView } from '../site/src/mesh.js'

for (const game of ['pier', 'star']) {
  test(game + ' Original reproduces the first published arcade pilot', () => {
    const run = pilot(game, 'Arcade', 24, 1)
    const { inputs, ...metrics } = run
    expect(run.format).toBe('railshooterlab.run/1')
    expect(run.start).toBeUndefined()
    expect([run.ticks, run.score, run.kills, run.hits, run.damage]).toEqual(
      game === 'pier' ? [4556, 39690, 47, 111, 1] : [9157, 27810, 63, 214, 1],
    )
    expect(summary(reader(run)(run.ticks), 100)).toEqual(metrics)
  })
  test(game + ' full campaign visits every stage, boss and enemy', () => {
    const run = pilot(game),
      read = reader(run)
    const areas = new Set(),
      units = new Set(),
      bosses = new Set()
    for (let tick = 0; tick < run.ticks; tick += 12) {
      const s = read(tick)
      areas.add(stages(s)[s.stage])
      if (s.boss) bosses.add(s.stage)
      for (const t of s.targets) {
        if (t.age >= 0 && t.hp > 0) units.add(t.kind)
        if (!Number.isFinite(t.x + t.y + t.r + t.hp)) throw Error('Invalid coordinates at ' + tick)
      }
    }
    expect(areas.size).toBe(9)
    expect([...bosses]).toEqual([2, 5, 8])
    expect([...units].sort()).toEqual(
      (game === 'pier'
        ? ['H', 'S', 'D', 'X', '+', 'R', 'L', 'V', 'B', 'arm']
        : ['B', 'arm', 'wing', 'ace', 'bomber', 'dart', 'lancer']
      ).sort(),
    )
  })
  for (const start of [3, 6])
    test(game + ' late start ' + start + ' can clear, seek and replay', () => {
      const run = pilot(game, 'Expert', 24, start)
      const { inputs, ...metric } = run
      expect(run.cleared).toBe(true)
      expect(run.start).toBe(start)
      const seek = reader(run)
      expect(seek(0).stage).toBe(start)
      expect(summary(seek(run.ticks), 100)).toEqual(metric)
      expect(seek(1).hp).toBe(4)
      expect(summary(seek(run.ticks), 100)).toEqual(metric)
    })
}
test('reject unknown, missing and cross-version starts', () => {
  const run = pilot('pier')
  for (const start of [1, 2, '3', 99, undefined]) expect(() => reader({ ...run, start })).toThrow()
  expect(() => reader({ ...run, format: 'railshooterlab.run/1' })).toThrow()
  expect(() => reader({ ...run, format: 'railshooterlab.run/5' })).toThrow()
  expect(() => create('pier', 'Arcade', 2)).toThrow()
})
function encounter(game, check) {
  const run = pilot(game)
  const seek = reader(run)
  for (let k = 0; k < run.ticks; k += 6) {
    const s = seek(k)
    if (check(s)) return s
  }
  throw Error('Encounter never appeared')
}
test('riot armour blocks the body but leaves the optic open', () => {
  const s = encounter('pier', (s) => s.targets.some((t) => t.kind === 'R' && t.age >= 0))
  const t = s.targets.find((t) => t.kind === 'R')
  s.fireDelay = s.cover = s.reload = 0
  s.ammo = 10
  step(s, { x: t.x, y: t.y, fire: true })
  expect(t.hp).toBe(3)
  s.fireDelay = 0
  step(s, { x: t.x, y: t.y - t.r * 0.85, fire: true })
  expect(t.hp).toBe(0)
})
test('VTOL follow-up can be blocked independently', () => {
  const s = encounter('pier', (s) => s.targets.some((t) => t.kind === 'V' && t.age >= 0))
  const t = s.targets.find((t) => t.kind === 'V')
  t.age = t.delay
  t.charge = 0.999
  s.targets = [t]
  s.cover = 1
  const blocked = s.blocked
  for (let i = 0; i < 49; i++) step(s, { guard: true })
  expect(s.blocked - blocked).toBe(2)
})
test('Kiln Walker telegraphs a shockwave that respects cover', () => {
  const s = encounter('pier', (s) => s.boss?.slam > 0.9)
  s.cover = 0
  s.reload = 0
  s.safe = 0
  for (const t of s.targets) t.charge = 0
  const covered = structuredClone(s)
  for (let k = 0; k < 20; k++) {
    step(s)
    step(covered, { guard: true })
  }
  expect(s.damage).toBe(covered.damage + 1)
  expect(covered.blocked).toBe(s.blocked + 1)
})
for (const act of [1, 2])
  test(act === 1 ? 'Parallax locks ship height' : 'Eclipse hits the reflected lane', () => {
    const s = encounter('star', (s) => s.act === act && s.boss?.beam?.charge > 0.8)
    const { beam } = s.boss
    s.bolts = []
    s.roll = s.safe = 0
    s.shield = false
    if (act === 1) s.y = beam.y - 136
    else s.x = 1280 - beam.x
    const escape = structuredClone(s)
    const outside =
      act === 1 ? { y: shipY(s) > 410 ? 90 : 490 } : { x: Math.abs(beam.x - 640) > 100 ? 640 : 100 }
    for (let k = 0; k < 36; k++) {
      step(s)
      step(escape, outside)
    }
    expect(s.damage).toBe(escape.damage + 1)
  })
test('atlas directions wrap on either side of a full roll', () => {
  expect(atlasView(-Math.PI / 2, 96)).toBe(72)
  expect(atlasView(2 * Math.PI, 96)).toBe(0)
})
