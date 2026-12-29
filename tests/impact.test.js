import { expect, test } from 'bun:test'
import { create, step, shipY, presets, landing, canLaunch } from '../site/src/sim.js'
import { alerts } from '../site/src/orbit.js'
import { inspect } from '../site/src/inspect.js'
import { pilot } from './pilot.js'

function until(s, done) {
  while (!s.end && !done(s) && s.ticks < 72000) step(s)
  expect(done(s)).toBeTruthy()
  return s
}
const riot = s => s.targets.find(t => t.kind === 'R')
const marks = s => s.effects.filter(e => e.kind === 'contact' && e.volley === s.shots)
const defence = s => s.effects.filter(e => e.kind === 'defence')
const trigger = (s, t, slot = 0) => step(s, { x: t.x, y: t.y, fire: true, slot })

for (const mode of Object.keys(presets)) {
  test(mode + ' · last closed and first open riot inputs resolve against the visible plate', () => {
    const s = create('pier', mode, 6)
    let before
    until(s, () => {
      if (riot(s)?.charge >= 0.55) return true
      if (riot(s)?.charge > 0.5) before = structuredClone(s)
      return false
    })
    expect(before.ticks + 1).toBe(s.ticks)
    const optic = structuredClone(before), rail = structuredClone(before)
    const t = riot(before)
    trigger(before, t)
    expect([marks(before)[0].result, before.hits, t.hp]).toEqual(['plate', 0, 3])
    expect(before.events).toContain('plate')
    trigger(s, riot(s))
    expect([marks(s)[0].result, s.hits, riot(s).hp]).toEqual(['hit', 1, 2])
    expect(s.events).toContain('hit')
    trigger(rail, t, 3)
    expect([marks(rail)[0].result, rail.hits]).toEqual(['hit', 1])
    trigger(optic, { x: t.x, y: t.y - t.r * 0.85 })
    expect([marks(optic)[0].result, optic.critical, optic.hits]).toEqual(['optic', 1, 1])
    expect(optic.events).toContain('optic')
    step(optic, { x: 0, y: 0 })
    expect(marks(optic)[0].x).toBe(t.x)
    until(optic, s => !s.fireDelay)
    trigger(optic, { x: 0, y: 0 })
    expect(marks(optic).map(e => e.result)).toEqual(['miss'])
    expect(optic.events).toContain('miss')
    expect(optic.hits).toBe(1)
  })
}

test('scatter volley reports plate and damage separately without double credit', () => {
  const s = until(create('pier', 'Arcade', 6), s => riot(s)?.age >= 0)
  const t = riot(s)
  const other = { ...t, kind: 'H', x: t.x - 110, ox: t.x - 110 }
  s.targets = [t, other]
  trigger(s, t, 2)
  expect(marks(s).map(e => e.result)).toEqual(['plate', 'hit'])
  expect([s.shots, s.hits, t.hp, other.hp]).toEqual([1, 1, 3, 2])
})

test('fuel rupture happens once, protects waiting VTOL and restores on seek', () => {
  const run = pilot('pier', 'Arcade', 24, 3, {
    control: (s, i) => s.ticks < 400 ? { ...i, x: 520, y: 451, fire: s.ticks >= 270 } : i,
  })
  const { events, seek } = inspect(run)
  const fuel = events.filter(e => e.kind === 'fuel')
  expect(fuel.map(e => e.tick)).toEqual([271])
  const before = structuredClone(seek(270))
  expect(before.targets.find(t => t.kind === 'V').age).toBeLessThan(0)
  const after = structuredClone(seek(271))
  expect(after.targets.find(t => t.kind === 'V').hp).toBe(before.targets.find(t => t.kind === 'V').max)
  expect(after.effects.some(e => e.kind === 'rupture')).toBe(true)
  expect(seek(420).effects.some(e => e.kind === 'rupture')).toBe(false)
  seek(17)
  expect(seek(271)).toEqual(after)
})

test('simultaneous hits preserve the first source, shield and cover cannot report damage', () => {
  for (const shield of [false, true]) {
    const s = create('star')
    s.shield = shield
    const y = shipY(s)
    s.bolts = [250, 1000].map(ox => ({ ox, oy: 100, tx: s.x, ty: y, p: 0.999 }))
    step(s)
    expect(defence(s)).toMatchObject([{ x: 250, y: 100, playerY: y, result: shield ? 'shield' : 'damage' }])
    expect(s.damage).toBe(shield ? 0 : 1)
  }
  const s = create('pier')
  while (!s.blocked && !s.end) step(s, { guard: true })
  expect(defence(s)[0].result).toBe('cover')
  expect(s.damage).toBe(0)
})

test('locked core warns without credit, mirrored beam stays locked after crossing', () => {
  const { events, seek } = inspect(pilot('star', 'Arcade', 24, 6))
  const s = seek(events.find(e => e.kind === 'boss').tick)
  const core = s.targets.find(t => t.shielded)
  s.x = core.x
  s.y = core.y
  s.fireDelay = 0
  const hits = s.hits
  trigger(s, core)
  expect(marks(s)[0].result).toBe('locked')
  expect(s.events).toContain('locked')
  expect(s.hits).toBe(hits)
  s.x = 320
  until(s, s => s.boss.beam)
  expect(s.boss.beam.x).toBe(320)
  s.bolts = []
  s.safe = 0
  s.shield = false
  s.x = 960
  until(s, s => !s.boss.beam)
  expect(defence(s).at(-1)).toMatchObject({ source: 'beam', x: 960, result: 'damage' })
})

test('launcher visibility and fixed arrival under steering', () => {
  const s = create('star', 'Arcade', 6)
  until(s, s => s.bolts.some(b => b.source === 'lancer' || b.source === 'bomber'))
  const b = s.bolts.find(b => b.source === 'lancer' || b.source === 'bomber')
  const hit = landing(s, b)
  const t = s.targets.find(t => t.x === b.ox && t.y === b.oy)
  expect(canLaunch(s, t)).toBe(true)
  expect(canLaunch(s, { ...t, y: 510 + t.r })).toBe(false)
  for (let n = 0; n < hit.ticks; n++) step(s, { x: 100, y: 110 })
  expect([b.x, b.y]).toEqual([hit.x, hit.y])
  expect(s.bolts.includes(b)).toBe(false)
})

test('shielded mirrored beam and roll protection on the last and first unprotected tick', () => {
  const { events, seek } = inspect(pilot('star', 'Arcade', 24, 6))
  const lock = events.find(e => e.twin)
  const s = seek(lock.tick)
  expect(s.boss.beam.x).toBe(lock.x)
  until(s, s => s.boss.beam.charge + 1 / 150 >= 1 - 1e-10)
  for (const [roll, shield, result] of [[2 / 120, false, null], [1 / 120, false, 'damage'], [0, true, 'shield']]) {
    const trial = structuredClone(s)
    trial.bolts = []
    trial.safe = 0
    trial.roll = roll
    trial.shield = shield
    trial.x = 1280 - lock.x
    step(trial)
    expect(trial.boss.beam).toBeNull()
    const cue = defence(trial).find(e => e.life === e.max)
    expect(cue?.result ?? null).toBe(result)
    if (result) expect(cue.x).toBe(trial.x)
  }
})

test('fuel does not hit a courier inside splash radius, debris cannot damage armour', () => {
  const s = until(create('pier', 'Arcade', 3), s => s.ticks === 270)
  const tank = s.targets.find(t => t.kind === 'X')
  const courier = { ...tank, kind: '+', ox: tank.x + 122, oy: tank.y }
  s.targets.push(courier)
  trigger(s, tank)
  expect(Math.hypot(tank.x - courier.x, tank.y - courier.y)).toBeLessThan(365)
  expect(courier.hp).toBe(1)
  expect(s.penalties).toBe(0)
  until(s, s => !s.effects.some(e => e.kind === 'rupture'))
  expect(s.damage).toBe(0)
})

test('diagnostics preserve contact coordinates and historical plate scoring', () => {
  for (const version of [3, 4]) {
    const run = pilot('pier', 'Arcade', 24, 6, {
      version, control: (s, i) => s.ticks < 500 ? { ...i, x: 1135, y: 451, fire: s.ticks === 450 } : i,
    })
    const { events, seek } = inspect(run)
    expect(events.find(e => e.kind === 'shot').contacts).toEqual([{ result: 'plate', x: 1135, y: 451 }])
    expect(seek(451).hits).toBe(version === 3 ? 1 : 0)
    const credit = events.find(e => e.kind === 'hit' && e.tick === 451)
    expect(credit?.label).toBe(version === 3 ? 'Legacy plate credit' : undefined)
  }
})

test('bolt warning accounts for protection expiring before the arrival sample', () => {
  const s = create('star')
  const c = { beginPath() {}, arc() {}, stroke() {} }
  s.bolts = [{ ox: 120, oy: 230, tx: s.x, ty: shipY(s), p: 0.99 }]
  const { ticks } = landing(s, s.bolts[0])
  for (const counter of ['roll', 'safe']) {
    for (const left of [ticks, ticks + 1]) {
      const trial = structuredClone(s)
      trial[counter] = left / 120
      const evade = alerts(c, trial, true)
      expect(evade).toBe(left === ticks)
      for (let n = 0; n < ticks; n++) step(trial)
      expect(!!trial.damage).toBe(evade)
    }
  }
})
