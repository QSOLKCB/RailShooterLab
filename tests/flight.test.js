import { expect, test } from 'bun:test'
import { inspect, compare, inputAt } from '../site/src/inspect.js'
import { flightPair, crossfire } from '../site/src/examples.js'
import { create, step, shipY, STEP, inBeam, landing, repairPeriod } from '../site/src/sim.js'
import { flightPlan } from '../site/src/flight-plan.js'
import { altitude, stride, climb } from '../site/src/routes.js'
import { incoming, exposure, repair, top, bottom } from '../site/src/envelope.js'
import { verify } from '../site/src/tape.js'
import { pilot } from './pilot.js'

for (const [scene, lock, input, impact, scores] of [
  ['mine', 337, 695, 701, [19310, 19310]],
  ['repair', 877, 1239, 1260, [59970, 59570]],
  ['sweep', 5688, 5825, 5837, [42130, 42130]],
  ['mirror', 5688, 5813, 5837, [21660, 21410]],
]) {
  const pair = flightPair(scene)
  const lanes = [pair.a, pair.b].map(run => inspect(JSON.parse(JSON.stringify(run))))
  test(scene + ' · last steering input and one tick late', () => {
    expect([pair.lock, pair.input, pair.impact]).toEqual([lock, input, impact])
    expect(lanes.every(l => l.run.cleared)).toBe(true)
    expect(lanes.map(l => l.run.score)).toEqual(scores)
    expect(compare(pair.a, pair.b)).toMatchObject({ input, state: input + 1 })
    for (let tick = input + 1; tick < impact; tick++)
      expect(inputAt(pair.a, tick)).toEqual(inputAt(pair.b, tick))

    const [early, late] = lanes.map(l => structuredClone(l.seek(impact - 1)))
    const [a, b] = lanes.map(l => l.seek(impact))
    if (scene === 'repair') {
      expect(repair(early)).toMatchObject({ ticks: 1, wait: 0, inside: false })
      expect(repair(late).wait).toBeUndefined()
      expect([a.pickups - b.pickups, a.score - b.score, a.hp - b.hp]).toEqual([1, 400, 1])
      expect(lanes.map(l => l.flight.find(e => e.start === lock).result)).toEqual(['collected', 'missed'])
      return
    }
    const path = flightPlan(early), missed = flightPlan(late)
    expect(missed.path).toBeNull()
    expect(missed.vertical.path).toBeNull()
    if (scene === 'sweep') {
      expect(path.vertical.wait).toBe(0)
      expect(path.path).toBeNull()
      expect([shipY(early), shipY(late), shipY(a), shipY(b)]).toEqual([363, 371, 355, 363])
      const alternative = structuredClone(early)
      step(alternative, { x: early.x, y: path.vertical.path[0].y - 136 })
      expect(alternative.shield).toBe(true)
    } else {
      expect(path.wait).toBe(0)
      expect(path.vertical.path).toBeNull()
      expect(Math.abs(a.x - b.x)).toBe(stride)
    }
    if (scene === 'mine') {
      expect(incoming(early)).toMatchObject({ ticks: 1, name: 'Mine' })
      expect([a.hp, b.hp]).toEqual([6, 5])
      expect(b.effects.some(e => e.source === 'mine' && e.result === 'damage')).toBe(true)
    } else {
      expect([a.shield, b.shield, a.hp, b.hp]).toEqual([true, false, 6, 6])
      expect(lanes.map(l => l.flight.find(e => e.start === lock).result)).toEqual(['clear', 'shield'])
      expect(inBeam(a, early.boss.beam)).toBe(false)
      expect(inBeam(b, early.boss.beam)).toBe(true)
    }
  })

  test(scene + ' · flight instruments are read-only and repeatable across checkpoints', () => {
    for (const l of lanes) {
      const read = verify(l.run), original = structuredClone(l.flight)
      for (const n of [input, impact, 0, impact - 1, lock, l.run.ticks, input]) {
        const s = l.seek(n), before = structuredClone(s)
        expect(flightPlan(s)).toEqual(flightPlan(read(n)))
        repair(s)
        incoming(s)
        expect(s).toEqual(before)
        if (n % 4 === 0)
          expect(Array.from(l.trail.slice(n / 2, n / 2 + 2))).toEqual([Math.fround(s.x), Math.fround(shipY(s))])
      }
      expect(l.flight).toEqual(original)
      expect(l.trail.byteLength).toBeLessThanOrEqual(144008)
    }
  })
}

test('the reachable rectangle is the real pointer and touch clamp on both axes', () => {
  for (const version of [1, 2, 3, 4, 5]) {
    const s = create('star', 'Arcade', version === 1 ? 1 : 0, version)
    step(s, { x: 0, y: 0 })
    expect([s.x, s.y]).toEqual([640 - stride, 300 - climb])
    for (let i = 0; i < 100; i++) step(s, { x: 0, y: 0 })
    expect([s.x, shipY(s)]).toEqual([70, top])
    for (let i = 0; i < 160; i++) step(s, { x: 1280, y: 720 })
    expect([s.x, shipY(s)]).toEqual([1210, bottom])
  }
  const s = create('star')
  step(s, { dx: 1, dy: -1 })
  expect([s.x, s.y]).toEqual([640 + 635 * STEP, 300 - 635 * STEP])
})

test('vertical planner respects lane walls, overlapping hits and the last possible dive', () => {
  const lane = { ticks: 12, beam: true, x: 540, y: top }
  const sweep = { ...lane, horizontal: true }
  const bolt = { ticks: 12, x: 540, y: top + 110 }
  expect(altitude(540, top, [lane]).path).toBeNull()
  expect(altitude(540, top, [sweep])).toEqual({ wait: 0, path: [{ ticks: 12, y: top + 92 }] })
  expect(altitude(540, top, [sweep, bolt]).path).toBeNull()
  expect(altitude(540, bottom, [{ ...sweep, y: bottom }]).path).toEqual([{ ticks: 12, y: bottom - 92 }])
  expect(altitude(540, top, [{ ...bolt, x: 620 }]).stay).toBe(true)
})

test('strict repair boundary and diagonal reach match collection at the actual tick', () => {
  for (const [dx, dy] of [[121, 0], [120.99, 0], [89, 88], [86, 87]]) {
    const s = create('star')
    s.ring = { x: s.x + dx, y: shipY(s) + dy, p: 1 - STEP / repairPeriod }
    const mark = repair(s)
    expect(mark.ticks).toBe(1)
    step(s, { x: s.ring.x, y: s.ring.y - 136 })
    expect(s.pickups).toBe(Number(mark.wait === 0))
  }
})

test('the closest unprotected bolt takes priority over a later mine, regardless of insertion order', () => {
  const s = create('star')
  const bolt = { ox: 640, oy: 436, tx: 640, ty: 436, p: 0.95 }
  const mine = { ...bolt, mine: true }
  s.bolts = [mine, bolt]
  expect(incoming(s).ticks).toBe(landing(s, bolt).ticks)
  s.safe = (landing(s, bolt).ticks + 1) * STEP
  expect(incoming(s).name).toBe('Mine')
  s.roll = 0.54
  expect(incoming(s)).toBeUndefined()
  expect(exposure(s, { x: 688, y: 436, ticks: 1 }).distance).toBe(0)
})

test('beam exposure counts warning states, separates other damage and records interrupted fire', () => {
  const lane = inspect(pilot('star'))
  const beams = lane.flight.filter(e => e.kind === 'beam')
  expect(beams.map(e => e.outside)).toEqual([94, 0, 35, 126, 0, 0, 52, 0, 94])
  expect(beams.map(e => e.result)).toEqual([
    'clear', 'shield', 'stopped', 'clear', 'shield', 'immune', 'shield', 'damage', 'clear',
  ])
  for (const e of beams) {
    let outside = 0
    for (let n = e.start; n < e.end; n++) {
      const s = lane.seek(n)
      if (!inBeam(s, s.boss.beam)) outside++
    }
    expect(outside).toBe(e.outside)
  }
  expect(lane.flight.filter(e => e.kind === 'formation')).toHaveLength(24)
  expect(inspect(pilot('star', 'Arcade', 24, 1)).flight.filter(e => e.kind === 'formation')).toHaveLength(12)
  expect(inspect(pilot('pier')).flight).toBeUndefined()
})

test('coordinated commitments, reserves and an early loss work without campaign assumptions', () => {
  const lock = crossfire()
  const plan = flightPlan(inspect(lock.a).seek(lock.lock))
  expect(plan.threats.some(t => t.mine)).toBe(true)
  const run = pilot('star', 'Arcade', 24, 6, {
    control: (s, i) => ({ ...i, x: 640 + 475 * Math.sin(Math.min(53, s.time) * 2.91),
      y: 320 + 151 * Math.cos(Math.min(53, s.time) * 2.37), fire: false }),
  })
  const { flight, seek } = inspect(run)
  expect(flight.some(e => e.name.startsWith('Reserve 1 ·'))).toBe(true)
  expect(flightPlan(seek(run.ticks))).toBeNull()
})
