import { test, expect } from 'bun:test'
import { weapons, maxHP, capacity, reloadTime, credits, supply } from '../site/src/arsenal.js'
import { create, step, presets, summary, shipY } from '../site/src/sim.js'
import { reader } from '../site/src/tape.js'
import { mesh } from '../site/src/mesh.js'
import { forge } from '../site/src/foundry.js'
import { pilot } from './pilot.js'

function advance(s, ticks, input = {}) {
  for (let n = 0; n < ticks; n++) step(s, input)
  return s
}
for (const [game, options] of Object.entries(weapons)) {
  for (const [slot, w] of options.entries()) {
    test(w.name + ' has solid geometry with a centred length and mirrored flanks', () => {
      const m = mesh()
      forge(m, w, 120)
      expect(m.faces.length).toBeGreaterThan(250)
      expect(m.faces.every((f) => Number.isInteger(f[3]))).toBe(true)
      const x = m.vertices.map((v) => v[0]),
        z = m.vertices.map((v) => v[2])
      expect(Math.min(...x)).toBeCloseTo(-Math.max(...x))
      expect(Math.min(...z)).toBeCloseTo(-60)
      expect(Math.max(...z)).toBeCloseTo(60)
    })
    for (const mode of Object.keys(presets)) {
      test(w.name + ' / ' + mode + ' spends all six points, clears and replays', () => {
        const run = pilot(game, mode, 12, 0, { slot, mods: true })
        const { inputs, ...expected } = run
        expect(run.cleared).toBe(true)
        expect(run.weapon).toBe(w.name)
        expect(run.upgrades).toEqual([2, 2, 2])
        expect(run.hits).toBeLessThanOrEqual(run.shots)
        if (game === 'pier') expect(run.powerups).toBe(9)
        const read = reader(JSON.parse(JSON.stringify(run)))
        expect(summary(read(run.ticks), 100)).toEqual(expected)
        const purchase = inputs.find(([_, i]) => i.buy)[0]
        expect(read(purchase).ranks).toEqual([0, 0, 0])
        expect(read(purchase + 1).ranks).toEqual([1, 0, 0])
        expect(summary(read(run.ticks), 100)).toEqual(expected)
      })
    }
  }
  test(game + ' still plays the unmodified run/2 campaign', () => {
    const run = pilot(game, 'Arcade', 24, 0, { version: 2 })
    const { inputs, ...expected } = run
    expect(run.format).toBe('railshooterlab.run/2')
    expect([run.score, run.ticks, run.damage]).toEqual(
      game === 'pier' ? [65145, 8308, 5] : [59320, 19609, 5],
    )
    expect(summary(reader(run)(run.ticks), 100)).toEqual(expected)
    inputs[0][1].slot = 1
    expect(() => reader(run)).toThrow()
  })
  test(game + ' checks the point budget and rank caps at the tick boundary', () => {
    const s = create(game)
    step(s, { buy: [1] })
    expect(s.ranks).toEqual([0, 0, 0])
    s.kills = game === 'pier' ? 6 : 10
    step(s, { buy: [2, 0] })
    expect(s.hp).toBe(s.tune.armour + 1)
    expect(credits(s)).toBe(0)
    s.kills = 100
    step(s, { buy: [2, 2, 0, 0, 1, 1] })
    expect(s.ranks).toEqual([2, 2, 2])
    expect(s.hp).toBe(maxHP(s))
    expect(credits(s)).toBe(0)
    if (game === 'pier') {
      expect(reloadTime(s)).toBeCloseTo(0.38)
      expect(s.ammo).toBe(14)
      step(s, { slot: 1 })
      expect(s.ammo).toBe(22)
    } else {
      step(s, { guard: true, fire: true })
      expect(s.cooldown).toBeCloseTo(1.15)
      expect(s.fireDelay).toBeCloseTo(0.095 * 0.76)
    }
  })
}

test('swapping keeps separate magazines, shot recovery and a pending reload', () => {
  const s = advance(create('pier'), 200)
  step(s, { slot: 3, fire: true })
  expect(s.ammo).toBe(3)
  step(s, { slot: 1, fire: true })
  expect(s.ammo).toBe(capacity(s))
  expect(s.shots).toBe(1)
  step(s, { slot: 3, reload: true })
  expect(s.ammo).toBe(3)
  step(s, { slot: 0 })
  expect(s.slot).toBe(3)
  advance(s, 80)
  expect(s.slot).toBe(0)
  step(s, { slot: 3 })
  expect(s.ammo).toBe(4)
})
test('scatter hits nearby hostiles and spares couriers, hidden targets and locked cores', () => {
  const s = advance(create('pier'), 210)
  const a = s.targets[0]
  const add = (extra) => {
    const t = { ...a, x: a.x + 100, ox: a.x + 100, ...extra }
    s.targets.push(t)
    return t
  }
  const targets = [
    add({}),
    add({ kind: '+', neutral: true }),
    add({ age: -0.5 }),
    add({ kind: 'B', shielded: true }),
  ]
  step(s, { slot: 2, fire: true, x: a.x, y: a.y })
  expect(a.hp).toBe(0)
  expect(targets.map((t) => t.hp)).toEqual([1, 2, 2, 2])
  expect(s.hits).toBe(1)
})
test('Peregrine passes riot armour, volley effects count a shot once', () => {
  const s = advance(create('pier'), 220)
  const a = s.targets[0]
  Object.assign(a, { kind: 'R', hp: 3, charge: 0 })
  step(s, { slot: 3, fire: true, x: a.x, y: a.y })
  expect(a.hp).toBe(0)
  for (const [slot, hp] of [
    [0, [2, 2, 3, 2, 2]],
    [1, [2, 2, 3, 1, 2]],
    [2, [2, 2, 2, 1, 1]],
    [3, [2, 2, 0, 0, 2]],
  ]) {
    const star = advance(create('star'), 320)
    star.x = 696
    star.y = 283
    step(star, { slot, fire: true })
    expect(star.targets.map((t) => t.hp)).toEqual(hp)
    expect([star.hits, star.shots]).toEqual([1, 1])
  }
})
test('timed boosts expire and missed supplies vanish', () => {
  const s = advance(create('pier', 'Recruit'), 210)
  const shoot = () => step(s, { x: s.supply.x, y: s.supply.y, fire: true })
  shoot()
  expect(s.boost).toBe(7)
  advance(s, 24)
  step(s, { fire: true })
  expect(s.fireDelay).toBeCloseTo(0.156 * 0.6)
  advance(s, 24)
  s.drops = 2
  supply(s)
  shoot()
  advance(s, 24)
  const t = s.targets[0]
  step(s, { fire: true, x: t.x, y: t.y })
  expect(t.hp).toBe(0)
  supply(s)
  advance(s, 850, { guard: true })
  expect([s.boost, s.surge, s.supply, s.powerups]).toEqual([0, 0, null, 2])
})
test('hull collects shield and resupply, absorbed hit costs no hull and a third nova is counted', () => {
  const s = create('star')
  s.drops = 1
  supply(s)
  s.x = s.supply.x
  s.y = s.supply.y
  step(s)
  expect(s.shield).toBe(false)
  s.y = s.supply.y - 136
  step(s)
  expect(s.shield).toBe(true)
  s.bolts = [{ ox: 300, oy: 100, tx: s.x, ty: shipY(s), p: 0.999 }]
  step(s)
  expect(s.shield).toBe(false)
  expect(s.damage).toBe(0)
  s.drops = 3
  supply(s)
  step(s)
  expect(s.bombs).toBe(3)
  expect(summary(s, 100).novasUsed).toBe(0)
  advance(s, 185, { bomb: true })
  expect(summary(s, 100).novasUsed).toBe(3)
})
test('current format rejects invalid slots and malformed or multi-tick purchases', () => {
  const run = pilot('pier')
  for (const fields of [
    { slot: 4 },
    { slot: '1' },
    { buy: [] },
    { buy: [3] },
    { buy: Array(7).fill(1) },
    { buy: [2] },
  ]) {
    const input = { ...run.inputs[0][1], ...fields }
    expect(() => reader({ ...run, inputs: [[0, input]] })).toThrow()
  }
})
