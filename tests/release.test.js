import { expect, test } from 'bun:test'
import { create, step, vulnerable, presets, summary } from '../site/src/sim.js'
import { credits, nextPoint, weapons } from '../site/src/arsenal.js'
import { reader, record } from '../site/src/tape.js'
import { pilot } from './pilot.js'

function advance(s, n, input = {}) {
  for (let j = 0; j < n; j++) step(s, input)
  return s
}

for (const mode of Object.keys(presets)) {
  test('Exact dock clock / ' + mode, () => {
    const s = advance(create('pier', mode), 156)
    expect(s.phase).toBe('fight')
    advance(s, s.tune.clock * 120 - 1, { guard: true })
    expect(s.clock).toBeCloseTo(1 / 120, 10)
    expect(s.end).toBeNull()
    step(s, { guard: true })
    expect(s.end.reason).toBe('Time expired')
  })
  test('Skipping all formations cannot unlock any boss / ' + mode, () => {
    for (const start of [0, 3, 6]) {
      const s = create('star', mode, start)
      let launches = 0
      for (let j = 0; j < 6400 && !s.end; j++) {
        step(s, { x: 640 + 480 * Math.sin(s.time * 3.05), y: 282 + 192 * Math.cos(s.time * 2.45) })
        if (s.boss) throw Error('Skipped into a boss at ' + s.ticks)
        for (const b of s.bolts) {
          if (b.p >= 0.009) continue
          launches++
          if (b.ox < 0 || b.ox > 1280 || b.oy < 0 || b.oy > 720) throw Error('Offscreen shot ' + s.ticks)
        }
      }
      expect(launches).toBeGreaterThan(0)
      expect(s.end?.won === false || s.reserves > 0).toBe(true)
      expect(s.intercepts).toBe(0)
    }
  })
}

test('A reserve wave can unlock the boss without an act restart', () => {
  const s = create('star', 'Recruit')
  // Exercise the actual flight clock and steering path up to the first extra wave.
  for (let n = 0; n < 5514; n++)
    step(s, { x: 640 + 480 * Math.sin(s.time * 3.05), y: 282 + 192 * Math.cos(s.time * 2.45) })
  expect(s.reserves).toBe(1)
  expect(s.stage).toBe(1)
  expect(s.intercepts).toBe(0)
  expect(s.drops).toBe(4)
  for (let n = 0; n < 5 * 678 && !s.boss && !s.end; n++) {
    const t = s.targets.find(vulnerable)
    step(s, { x: t?.x ?? 640, y: t?.y ?? 300, fire: !!t, slot: 3 })
    s.events.length = 0
  }
  expect(s.intercepts).toBeGreaterThanOrEqual(s.goal)
  expect(s.wave).toBe(8)
  expect(s.stage).toBe(2)
  expect(s.drops).toBe(4)
  expect(s.boss.shields).toBe(2)
})
test('A fuel cell cannot kill a VTOL during its spawn delay', () => {
  const s = advance(create('pier', 'Arcade', 3), 270)
  const fuel = s.targets.find((t) => t.kind === 'X'),
    vtol = s.targets.find((t) => t.kind === 'V')
  expect(vulnerable(fuel)).toBe(true)
  expect(vtol.age).toBeLessThan(0)
  step(s, { x: fuel.x, y: fuel.y, fire: true })
  expect(fuel.hp).toBe(0)
  expect(vtol.hp).toBe(vtol.max)
  expect(s.kills).toBe(0)
})
test('Closed plates give no hit credit and a lethal shot on the firing tick wins', () => {
  const s = advance(create('pier', 'Arcade', 6), 340)
  const riot = s.targets.find((t) => t.kind === 'R')
  s.targets = [riot]
  riot.charge = 0
  const trigger = { fire: true, x: riot.x, y: riot.y }
  step(s, trigger)
  expect([s.hits, s.shots, s.hit, riot.hp]).toEqual([0, 1, 0, 3])
  s.fireDelay = 0
  riot.age = riot.delay + 1
  riot.hp = 1
  riot.charge = 0.9999
  s.hp = 1
  step(s, trigger)
  expect([s.hits, s.shots, s.hp, s.kills]).toEqual([1, 2, 1, 1])
  expect(s.end).toBeNull()
})
test('Roll and nova become available on their nominal ticks', () => {
  const s = create('star')
  step(s, { guard: true, bomb: true })
  advance(s, 83)
  expect(s.pulse).toBeGreaterThan(0)
  step(s, { bomb: true })
  expect(s.novas).toBe(2)
  advance(s, 137)
  expect(s.cooldown).toBeGreaterThan(0)
  step(s, { guard: true })
  expect(s.roll).toBe(0.54)
})
for (const game of ['pier', 'star']) {
  test(game + ' exposes the core on the final emitter tick, never mid-volley', () => {
    const run = pilot(game, 'Arcade', 12, 0, { slot: game === 'pier' ? 2 : 3, mods: true }),
      read = reader(run)
    let exposed = 0
    for (let i = 1; i <= run.ticks; i++) {
      const s = read(i)
      if (!s.boss) continue
      const live = s.targets.filter((t) => t.hp && t.side).length
      const core = s.targets.find((t) => !t.side)
      if (s.boss.shields !== live || core.shielded !== !!live) throw Error('Stale shield at ' + i)
      if (!live && exposed === s.act) {
        expect(core.hp).toBe(core.max)
        exposed++
      }
    }
    expect(exposed).toBe(3)
  })
  test(game + ' preserves the published Foundry rules, including slot changes and purchases', () => {
    const run = pilot(game, 'Arcade', 24, 0, { version: 3 })
    const { inputs, ...report } = run
    expect([run.score, run.ticks, run.hits, run.damage]).toEqual(
      game === 'pier' ? [66045, 8308, 201, 5] : [60690, 19609, 537, 2],
    )
    expect(summary(reader(run)(run.ticks), 100)).toEqual(report)
    const old = pilot(game, 'Arcade', 12, 0, { version: 3, mods: true, slot: 1 })
    expect(old.ticks).toBe(game === 'pier' ? 5571 : 20131)
    expect(reader(old)(old.ticks).ranks).toEqual([2, 2, 2])
  })
  for (const start of [3, 6])
    for (const [slot, w] of weapons[game].entries())
      for (const mode of Object.keys(presets)) {
        test(w.name + ' / ' + mode + ' / late start ' + start + ' reaches all six ranks and clears', () => {
          const run = pilot(game, mode, 12, start, { slot, mods: true })
          const { inputs, ...report } = run,
            read = reader(run)
          expect(run.cleared).toBe(true)
          expect(run.upgrades).toEqual([2, 2, 2])
          expect(summary(read(run.ticks), 100)).toEqual(report)
          expect(credits(read(0))).toBe(0)
          expect(nextPoint(read(0))).toBe(game === 'pier' ? 6 : 10)
        })
      }
}
test('Reject impossible replay metadata and malformed rows at load time', () => {
  const base = pilot('pier')
  for (const mismatch of [
    { mode: ['Arcade'] },
    { game: ['pier'] },
    { speed: 0 },
    { speed: '100' },
    { speed: 73 },
    { speed: null },
    { inputs: [[0, null]] },
    { inputs: [[0, base.inputs[0][1], 42]] },
  ]) {
    expect(() => reader({ ...base, ...mismatch })).toThrow()
  }
  expect(() => create('star', 'Arcade', 6, 1)).toThrow()
  expect(() => create('pier', 'Arcade', 1, 4)).toThrow()
})
test('An unearned one-tick purchase cannot be silently ignored by the verifier', () => {
  const run = pilot('star')
  const first = run.inputs[0][1]
  const seek = reader({
    ...run,
    inputs: [
      [0, { ...first, buy: [1] }],
      [1, first],
    ],
  })
  expect(() => seek(1)).toThrow('Impossible mod purchase')
})
test('At the ten-minute boundary the last legal tick can still be sought', () => {
  const s = create('star', 'Recruit')
  let inputs = []
  for (let n = 0; n < 72000; n++) {
    const input = {
      dx: 0,
      dy: 0,
      fire: false,
      guard: false,
      bomb: false,
      reload: false,
      x: 640 + 480 * Math.sin((n / 120) * 3.05),
      y: 282 + 192 * Math.cos((n / 120) * 2.45),
    }
    inputs = record(inputs, n, input)
    step(s, input)
    s.events.length = 0
    if (s.end) break
  }
  expect(s.ticks).toBe(72000)
  const data = JSON.stringify({ ...summary(s, 100), inputs })
  expect(data.length).toBeLessThan(16 * 1024 * 1024)
  const read = reader(JSON.parse(data))
  expect(read(72000)).toEqual(s)
  expect(record(inputs, 72000, {})).toBeNull()
})
