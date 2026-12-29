import { expect, test } from 'bun:test'
import { pacing, playtest, timing } from '../site/src/playtest.js'
import { calibrate, marks, residual } from '../site/src/controls.js'
import { example } from '../site/src/examples.js'
import { inspect } from '../site/src/inspect.js'
import { pilot } from './pilot.js'
import { responses } from '../tools/responses.js'
import { runPilot, protocol } from '../site/src/workbench.js'
import { verify } from '../site/src/tape.js'

test('record actual frame intervals before catch-up and keep long stalls visible', () => {
  const meter = pacing()
  for (const bad of [-3, NaN, Infinity]) meter.add(bad)
  expect(meter.result()).toBeNull()
  for (let n = 1; n <= 100; n++) meter.add(n === 100 ? 3401.7 : n + .01)
  expect(meter.result()).toEqual({ count: 100, median: 50, p95: 95, p99: 99, max: 3401.7, over120: 1 })
  for (let n = 0; n < 10; n++) meter.add(1200)
  expect(meter.result().p95).toBeNull()
  expect(meter.result().max).toBe(3401.7)
})

test('saved sight residual exposes a shift that a fresh fit would conceal', () => {
  const points = marks.map(([x,y]) => ({ x: x + 24, y: y - 16 }))
  const { trim } = calibrate(points)
  expect(residual(points, trim)).toBe(0)
  const shifted = points.map(({ x,y }) => ({ x: x + 6, y: y - 8 }))
  expect(residual(shifted, trim)).toBe(10)
  expect(calibrate(shifted).error).toBe(0)
})

test('missing action, already protected, held press and median are distinct', () => {
  const windows = [{ start: 1, protected: 1 }, { start: 7, protected: null }, { start: 11, protected: 14 }]
  expect(timing(windows, 'guardInput')).toEqual({ count: 0, medianTicks: null })
  expect(timing(windows, 'protected')).toEqual({ count: 2, medianTicks: 1.5 })
  const lane = inspect(example('pier').a)
  expect(playtest(lane).windows).toContainEqual(expect.objectContaining({
    start: 1714, guardInput: 2004, protected: 2013, guardHeld: false,
  }))
})

for (const game of ['pier', 'star']) {
  test(game + ' · local report matches the paired CLI without disturbing verification or exposing controls', () => {
    const runs = [4, 5].map(version => pilot(game, 'Arcade', 24, 0, { version }))
    for (const [n, expected] of responses(...runs).entries()) {
      const lane = inspect(runs[n])
      const before = structuredClone(lane.seek(601))
      const report = playtest({ ...lane, origin: 'import' })
      expect(report).toMatchObject({ origin: 'import', selfReport: null, frameIntervalsMs: null,
        replay: { warnings: expected.windows, guardInput: expected.guardInput,
          protection: expected.protection, heldAtStart: expected.heldAtStart } })
      if (game === 'star') expect(report.replay.moved48).toEqual(expected.moved48)
      expect(report.summary).not.toHaveProperty('inputs')
      expect(lane.seek(601)).toEqual(before)
      expect(JSON.parse(JSON.stringify(report))).toEqual(report)
    }
  })
}

test('count each reserve once and report the starting weapon after later switches', () => {
  const run = pilot('star', 'Arcade', 24, 6, {
    control: (s, i) => ({ ...i, slot: s.ticks === 0 ? 3 : 1, x: 640 + 475 * Math.sin(Math.min(53, s.time) * 2.91),
      y: 320 + 151 * Math.cos(Math.min(53, s.time) * 2.37), fire: false }),
  })
  const lane = inspect(run)
  expect(lane.reserves).toBeGreaterThan(0)
  expect(lane.reserves).toBe(lane.flight.filter(e => e.name.startsWith('Reserve ')).length)
  expect(playtest(lane).replay.initialWeapon).toBe('Puffin P6')
  expect(run.weapon).toBe('Osprey R7')
})

test('both workbench encounters reproduce the first purchase and warning samples', () => {
  for (const [game, start, mode, version, seed, slot, tick] of [
    ['pier', 3, 'Arcade', 6, 123, 2, 615], ['star', 0, 'Expert', 4, 6715, 1, 1066],
  ]) {
    const recipe = { format: protocol, op: 'pilot', policy: 'defensive', config: { game, mode, version, start }, slot, seed }
    const lane = inspect(runPilot(recipe))
    const report = playtest({ ...lane, origin: 'pilot', recipe })
    expect(report.pilot).toEqual({ seed, policy: 'defensive' })
    expect(report.replay.firstPurchase).toBe(tick)
    expect(report.replay.warnings).toBe(19)
    expect(report.replay.firstDamage).toBe(game === 'pier' ? null : 12746)
  }
})

test('playtest reports cannot be imported as Run JSON and tampering cannot reach a report', () => {
  const run = pilot('pier', 'Arcade', 24, 1)
  const report = playtest(inspect(run))
  expect(report.replay.initialWeapon).toBeNull()
  expect(() => verify(report)).toThrow()
  expect(() => inspect({ ...run, hits: run.hits + 1 })).toThrow()
})
