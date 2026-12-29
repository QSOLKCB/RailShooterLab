import { expect, test } from 'bun:test'
import { create, step, pick, summary, vulnerable } from '../site/src/sim.js'
import { drum, fuseTicks, pressure } from '../site/src/pump.js'
import { reader, verify } from '../site/src/tape.js'
import { compare, compatible, inspect } from '../site/src/inspect.js'
import { pilot } from './pilot.js'
import { demolition } from '../site/src/examples.js'

const tank = { x: 520, y: 451, fire: true }
const vent = { x: drum.x, y: drum.y, fire: true }
const actor = (s, kind) => s.targets.find(t => t.kind === kind)
function advance(s, tick, command) {
  while (!s.end && s.ticks < tick) step(s, command)
  expect(s.ticks).toBe(tick)
  return s
}
const station = (version = 6) => advance(create('pier', 'Arcade', 3, version), 270)

test('only the first Pump Station tank has two HP and an intermediate damage state', () => {
  for (const v of [2, 3, 4, 5, 6]) {
    const s = station(v)
    expect(actor(s, 'X').hp).toBe(v === 6 ? 2 : 1)
    step(s, tank)
    if (v !== 6) {
      expect(actor(s, 'X').hp).toBe(0)
      expect(s.pump).toBeUndefined()
      continue
    }
    expect([pressure(s), actor(s, 'X').hp, s.hits, s.kills]).toEqual(['cracked', 1, 1, 0])
    expect(pick(s, drum.x, drum.y)).toBeNull()
    advance(s, 480, { guard: true })
    expect(pressure(s)).toBe('cracked')
  }
})

test('instant rupture protects a waiting VTOL, scatter cannot ignite the valve or tank indirectly', () => {
  for (const slot of [0, 2, 3]) {
    const s = station()
    s.surge = slot === 0 ? 1 : 0
    step(s, { ...tank, slot })
    expect(pressure(s)).toBe('primed')
    expect(s.pump.crackTick).toBeNull()
    expect(vulnerable(actor(s, 'V'))).toBe(false)
    expect(actor(s, 'V').hp).toBe(actor(s, 'V').max)
    expect(s.kills).toBe(0)
    expect(pick(s, tank.x, tank.y)).toBeNull()
    expect(pick(s, drum.x + drum.r + 5, drum.y).kind).toBe('valve')
    expect(pick(s, drum.x + drum.r + 5.01, drum.y)).toBeNull()
    advance(s, s.ticks + fuseTicks, tank)
    expect([s.pump.burstTick, s.pump.ventTick, s.kills, s.damage]).toEqual([367, null, 1, 0])
    expect(actor(s, 'V').hp).toBe(2)
  }
  const s = station()
  step(s, { ...tank, x: 450, slot: 2 })
  expect(pressure(s)).toBe('intact')
})

test('both blasts exclude neutral, shielded and delayed actors and resolve only once', () => {
  const s = station()
  const add = (kind, patch) => {
    const t = { ...actor(s, 'X'), kind, x: 420, ox: 420, hp: 10, ...patch }
    s.targets.push(t)
    return t
  }
  const courier = add('+', {})
  const shielded = add('arm', { neutral: false, shielded: true })
  const waiting = add('V', { neutral: false, age: -3 })
  const ready = add('H', { neutral: false, age: -0.6 })
  step(s, { ...tank, slot: 3 })
  expect(ready.hp).toBe(10)
  const cosmetic = structuredClone(s)
  while (s.ticks < 580) {
    cosmetic.effects = []
    step(s, { ...vent, fire: s.ticks >= 367 })
    step(cosmetic, { ...vent, fire: cosmetic.ticks >= 367 })
  }
  expect([courier.hp, shielded.hp, waiting.hp, ready.hp]).toEqual([10, 10, 10, 6])
  expect([s.hits, s.penalties, s.kills, s.damage]).toEqual([1, 0, 1, 0])
  expect([s.pump.ruptureTick, s.pump.burstTick]).toEqual([271, 367])
  expect(pick(s, drum.x, drum.y)).toBeNull()
  expect(summary(s, 100)).toEqual(summary(cosmetic, 100))
  expect(s.targets).toEqual(cosmetic.targets)
})

test('a last-tick shot vents before the burst and before incoming fire', () => {
  for (const late of [false, true]) {
    const s = station()
    step(s, { ...tank, slot: 3 })
    advance(s, 366)
    const heavy = actor(s, 'H')
    heavy.charge = 1
    step(s, late ? {} : vent)
    if (late) {
      expect(pressure(s)).toBe('spent')
      expect([heavy.hp, s.blocked, s.kills, s.damage]).toEqual([0, 0, 1, 0])
      step(s, vent)
      expect(s.hits).toBe(1)
    } else {
      expect(pressure(s)).toBe('used')
      expect([heavy.hp, s.blocked, s.kills, s.damage]).toEqual([3, 1, 0, 0])
      expect(s.pump.blockTick).toBe(s.pump.ventTick)
      expect(s.hits).toBe(2)
    }
  }
})

test('blast samples distinguish the moving heavy crossing the radius from the delayed drum hit', () => {
  for (const tick of [328, 329, 364, 365]) {
    const s = station()
    step(s, tank)
    advance(s, tick - 1)
    step(s, tank)
    const sample = s.effects.find(e => e.splash).splash.find(t => t.kind === 'H')
    const inside = tick === 329 || tick === 364
    expect(sample.distance < 365).toBe(inside)
    expect(sample.damage).toBe(inside ? 3 : 0)
    advance(s, tick + fuseTicks)
    const drum = s.effects.find(e => e.splash)
    expect(drum.splash.some(t => t.kind === 'H' && t.damage === 3)).toBe(!inside)
  }
})

test('a blocked or reloading shooter cannot vent a primed drum', () => {
  for (const field of ['reload', 'cover', 'fireDelay']) {
    const s = station()
    step(s, { ...tank, slot: 3 })
    advance(s, 366)
    s[field] = 0.5
    step(s, vent)
    expect([pressure(s), s.shots]).toEqual(['spent', 1])
  }
})

test('a shutter protects once, after cover and safety, before a supply shield', () => {
  const s = station()
  step(s, { ...tank, slot: 2 })
  advance(s, 350)
  step(s, vent)
  expect(pressure(s)).toBe('raised')
  s.shield = true
  const heavy = actor(s, 'H')
  s.cover = 1
  heavy.charge = 1
  step(s, { guard: true })
  expect([pressure(s), s.blocked]).toEqual(['raised', 1])
  s.cover = 0
  s.safe = 0.5
  heavy.charge = 1
  step(s)
  expect([pressure(s), s.blocked]).toEqual(['raised', 1])
  s.safe = 0
  heavy.charge = 1
  step(s)
  expect([pressure(s), s.blocked, s.shield]).toEqual(['used', 2, true])
  heavy.charge = 1
  step(s)
  expect([s.shield, s.blocked, s.damage]).toEqual([false, 2, 0])
})

test('clearing the wave retires both pending pressure and unused cover', () => {
  for (const divert of [false, true]) {
    const s = station()
    step(s, { ...tank, slot: 2 })
    advance(s, 323)
    if (divert) step(s, vent)
    for (const t of s.targets) if (!t.neutral) t.hp = 0
    step(s)
    expect(pressure(s)).toBeNull()
    expect(s.pump.clearTick).toBe(s.ticks)
    advance(s, 500)
    expect([s.wave, s.pump.blockTick, s.pump.burstTick, s.kills]).toEqual([1, null, null, 0])
    expect(actor(s, 'valve')).toBeUndefined()
  }
})

test('trial rules require an eligible recording and verified demolition timings', () => {
  const run = pilot('pier', 'Arcade', 24, 3, { version: 6 })
  expect(run.format).toBe('railshooterlab.run/6')
  expect(run.scenery).toBe('pump-station')
  expect(verify(run)(run.ticks).end.won).toBe(true)
  for (const [game, start] of [['pier', 1], ['pier', 6], ['star', 0], ['star', 3]]) {
    expect(() => create(game, 'Arcade', start, 6)).toThrow()
    expect(() => reader({ ...run, game, start })).toThrow()
  }
  for (const v of [4, 5]) expect(() => compatible(run, pilot('pier', 'Arcade', 24, 3, { version: v }))).toThrow('rules')
  for (const change of [{ format: 'railshooterlab.run/7' }, { scenery: null }, { tactics: 'coordinated' },
    { ventTick: 9 }, { burstTick: 500 }, { crackTick: -1 }]) expect(() => verify({ ...run, ...change })).toThrow()
})

test('a single late command crosses both the pressure deadline and a replay checkpoint', () => {
  const { a, b, input, impact, crackTick, ruptureTick, burstTick } = demolition()
  expect([crackTick, ruptureTick, input, burstTick, impact]).toEqual([270, 504, 599, 600, 727])
  expect(compare(a, b)).toMatchObject({ input, state: burstTick, consequence: burstTick,
    damage: impact, first: { scenery: burstTick, score: burstTick, health: impact } })
  for (const run of [a, b]) {
    const { seek, events } = inspect(JSON.parse(JSON.stringify(run)))
    expect(events.filter(e => e.kind === 'fuel').map(e => e.tick)).toEqual([270, 504, 600, run.clearTick])
    expect(events.find(e => e.deadline)).toMatchObject({ deadline: 600, radius: 365 })
    expect(events.find(e => e.deadline).targets.find(t => t.kind === 'V')).toMatchObject({ damage: 2, result: 'hit' })
    expect(events.find(e => e.shutter)?.tick).toBe(run === a ? 727 : undefined)
    expect(pressure(seek(599))).toBe('primed')
    expect(pressure(seek(600))).toBe(run === a ? 'raised' : 'spent')
    expect(seek(727).hp).toBe(run === a ? 6 : 5)
    for (const n of [728, 601, 599, 600, 6000, 600, 505, 270, 269, 0, 600, run.ticks])
      expect(seek(n)).toEqual(reader(run)(n))
    expect(compare(run, structuredClone(run)).first).toEqual({})
  }
})
