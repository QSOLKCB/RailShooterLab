import { expect, test } from 'bun:test'
import { create, step, presets, shipY, aiming, landing, arrivals, canLaunch } from '../site/src/sim.js'
import { route, stride } from '../site/src/routes.js'
import { tactics, specialist } from '../site/src/tactics.js'
import { reader, verify } from '../site/src/tape.js'
import { crossfire } from '../site/src/examples.js'
import { flightPlan } from '../site/src/flight-plan.js'
import { inspect, compare, compatible } from '../site/src/inspect.js'
import { responses } from '../tools/responses.js'
import { pilot } from './pilot.js'

test('the coordinated trial is explicit, separate from standard and unavailable on Original', () => {
  for (const game of ['pier', 'star']) {
    expect(create(game).version).toBe(4)
    expect(create(game, 'Arcade', 1).version).toBe(1)
    expect(() => create(game, 'Arcade', 1, 5)).toThrow()
    const run = pilot(game, 'Arcade', 24, 0, { version: 5 })
    expect(run.tactics).toBe('coordinated')
    expect(run.cleared).toBe(true)
    expect(() => compatible(run, pilot(game))).toThrow('rules')
    for (const tactics of [null, 'standard', 'COORDINATED', undefined])
      expect(() => reader({ ...run, tactics })).toThrow('coordinated')
    expect(() => verify({ ...run, format: 'railshooterlab.run/6' })).toThrow()
    expect(() => verify({ ...run, score: 1 })).toThrow('score')
  }
})

test('horizontal paths respect travel time, simultaneous hits, both edges and delayed steering', () => {
  const bolt = (x, ticks) => ({ x, ticks, y: 400 })
  for (const x of [70, 640, 1210]) {
    expect(route(x, 400, [bolt(x, 5)])).toBeNull()
    expect(route(x, 400, [bolt(x, 6)], 1)).toBeNull()
    expect(Math.abs(route(x, 400, [bolt(x, 6)])[0].x - x)).toBe(49)
  }
  const fork = [bolt(640, 6), bolt(689, 6)]
  expect(route(640, 400, fork)).toEqual([{ ticks: 6, x: 591 }])
  expect(route(640, 400, [...fork, bolt(591, 7)])).toBeNull()
  expect(route(640, 400, [bolt(640, 6), bolt(591, 7)])[0].x).toBe(689)
  expect(route(640, 400, [{ ...bolt(640, 4), horizontal: true, beam: true }])).toBeNull()
  expect(route(640, 400, [bolt(640, 4)], 0)).toBeNull()
  expect(route(640, 320, [bolt(640, 4)])).toEqual([{ ticks: 4, x: 640 }])
})

test('a non-lethal shot starts a bounded break after damage', () => {
  for (const version of [4, 5]) {
    const s = create('pier', 'Arcade', 3, version)
    while (s.ticks < 270) step(s)
    const t = s.targets.find(t => t.kind === 'H')
    step(s, { x: t.x, y: t.y, fire: true })
    expect(t.hp).toBe(t.max - 1)
    expect(t.x).toBe(t.ox + Math.sin(t.age * 2 + t.lane) * 15)
    for (let n = 1; n <= 48; n++) {
      step(s)
      const delta = t.x - t.ox - Math.sin(t.age * 2 + t.lane) * 15
      if (n === 24) expect(delta).toBeCloseTo(version === 5 ? -31 : 0)
      if (n === 48) expect(delta).toBeCloseTo(0)
    }
  }
})

for (const mode of Object.keys(presets)) {
  test(mode + ' dock reservations predict actual shots and leave the follow-up intact', () => {
    const s = create('pier', mode, 6, 5)
    const expected = [], seen = []
    let shifted = 0
    while (s.ticks < 2000) {
      step(s, { guard: true })
      for (const d of s.decisions) if (d.action === 'reserve') {
        expect(d.delay).toBeLessThanOrEqual(tactics[mode].spacing * 2)
        shifted += Number(d.delay > 0)
        expected.push([d.fireAt, d.source])
        if (d.source === 'V') expected.push([d.fireAt + 46, d.source])
      }
      for (const e of s.effects)
        if (e.kind === 'defence' && e.life === e.max) seen.push([s.ticks, e.source])
    }
    expect(shifted).toBeGreaterThan(0)
    expect(seen.sort()).toEqual(expected.filter(([tick]) => tick <= s.ticks).sort())
    expect(s.damage).toBe(0)
  })

  test(mode + ' launches match the frozen destination, time and origin across steering and reserves', () => {
    const s = create('star', mode, 6, 5)
    const tracking = new Map(), pending = new Map(), known = new WeakSet()
    let launched = 0
    while (s.ticks < 6200 && !s.end) {
      step(s, { x: 640 + 475 * Math.sin(s.time * 2.91), y: 320 + 151 * Math.cos(s.time * 2.37) })
      for (const t of s.targets) {
        if (!specialist(t) || !aiming(s, t)) continue
        if (!tracking.has(t)) tracking.set(t, s.ticks)
        const plan = t.intent
        if (!plan.lock || plan.lockAt !== s.ticks) continue
        expect(plan.fireAt - tracking.get(t)).toBe(78)
        expect(plan.fireAt - s.ticks).toBe(tactics[mode].lock)
        pending.set(t, structuredClone(plan))
      }
      for (const [t, plan] of pending) {
        if (s.ticks < plan.fireAt) {
          expect(t.intent.lock).toEqual(plan.lock)
          continue
        }
        expect(canLaunch(s, t)).toBe(true)
        expect([t.x, t.y]).toEqual([plan.launch.x, plan.launch.y])
        const salvo = s.bolts.filter(b => b.source === t.kind && b.ox === t.x && b.oy === t.y && !known.has(b))
        expect(salvo.length).toBe(plan.lock.length)
        for (const [i, b] of salvo.entries()) {
          const hit = landing(s, b), lock = plan.lock[i]
          expect([hit.x, hit.y, hit.ticks + s.ticks]).toEqual([lock.x, lock.y, lock.at])
          known.add(b)
        }
        pending.delete(t)
        launched++
      }
      for (const b of s.bolts)
        if (['bomber', 'lancer'].includes(b.source) && !known.has(b)) throw Error('Unannounced salvo')
      for (const t of tracking.keys()) if (!t.intent) tracking.delete(t)
      s.events.length = 0
    }
    expect(launched).toBeGreaterThan(15)
    expect(s.reserves).toBeGreaterThan(0)
  })
}

test('an escape certificate can be flown through the real collision resolver', () => {
  const s = create('star', 'Arcade', 6, 5)
  while (!s.end && !s.decisions.some(d => d.action === 'lock')) step(s)
  const threats = arrivals(s)
  expect(threats.length).toBeGreaterThan(2)
  const path = route(s.x, shipY(s), threats)
  // Keep only the attacker with an announced lock until its launch tick.
  const t = s.targets.find(t => t.intent?.lock)
  s.targets = [t]
  let previous = 0
  for (const at of path) {
    const count = at.ticks - previous
    expect(Math.abs(at.x - s.x)).toBeLessThanOrEqual(count * stride + 1e-8)
    for (let n = 0; n < count; n++) {
      step(s, { x: at.x })
      if (!t.intent) s.targets = []
    }
    previous = at.ticks
  }
  expect(s.damage).toBe(0)
  expect(s.dodged).toBeGreaterThanOrEqual(threats.length)
})

test('Bomber lock survives seeks, one extra steering tick changes the outcome', () => {
  const { a, b, input, impact, lock, fireAt } = crossfire()
  const first = inspect(a), second = inspect(b)
  expect([lock, fireAt, input, impact]).toEqual([306, 336, 512, 518])
  expect(compare(a, b)).toMatchObject({ input, state: input + 1, consequence: impact, damage: impact })
  expect(first.events.find(e => e.kind === 'lock').tick).toBe(lock)
  expect(first.windows.find(w => w.source === 'bomber')).toMatchObject({ start: 258, end: 336, moved: 312 })
  for (const n of [600, lock, fireAt, impact, input, 3600, impact - 1]) {
    const state = first.seek(n)
    expect(flightPlan(state)).toEqual(flightPlan(reader(a)(n)))
  }
  expect(flightPlan(first.seek(impact - 1)).wait).toBe(0)
  expect(flightPlan(second.seek(impact - 1)).path).toBeNull()
  expect([first.seek(impact).hp, second.seek(impact).hp]).toEqual([6, 5])
})

test('response comparison validates both receipts, held cover and fresh guard edges', () => {
  const play = version => pilot('pier', 'Arcade', 24, 6, {
    version, control: (s, i) => ({ ...i, fire: false, guard: s.ticks >= 320 && s.ticks < 400 }),
  })
  const standard = play(4), trial = play(5)
  for (const run of [standard, trial]) {
    const { windows } = inspect(run)
    expect(windows[0]).toMatchObject({ start: 310, guardInput: 320, protected: 329, guardHeld: false })
    expect(windows[1]).toMatchObject({ guardHeld: true, guardInput: null, protected: 359 })
  }
  expect(responses(standard, trial)[1].guardInput).toEqual({ count: 1, medianTicks: 10 })
  expect(() => responses(standard, { ...trial, score: -1 })).toThrow('score')
  expect(() => responses(standard, { ...trial, speed: 115 })).toThrow('speed')
  expect(() => responses(trial, standard)).toThrow('run/4')
})
