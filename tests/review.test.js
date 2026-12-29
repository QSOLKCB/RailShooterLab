import { create, step, landing, protectedByCover, shipY, vulnerable } from '../site/src/sim.js'
import { marathon } from './marathon.js'
import { expect, test } from 'bun:test'
import { pilot } from './pilot.js'
import { example } from '../site/src/examples.js'
import { compare, inputAt, inspect, compatible } from '../site/src/inspect.js'
import { readFile, verify, reader, maxBytes, maxTicks } from '../site/src/tape.js'

test('reject oversized files before reading and malformed JSON before playback', async () => {
  let read = false
  await expect(readFile({ size: maxBytes + 1, text() { read = true } })).rejects.toThrow('16 MiB')
  expect(read).toBe(false)
  await expect(readFile(new Blob([]))).rejects.toThrow('non-empty')
  await expect(readFile(new Blob(['{']))).rejects.toThrow('Invalid JSON')
})

const base = pilot('pier')
test('entire receipt, completion and strict row validation', () => {
  const i = base.inputs[0][1]
  for (const fields of [
    { score: base.score + 1 }, { upgrades: [0, 0, 0, 0] }, { extra: 'ignored?' },
    { game: '__proto__' }, { mode: 'Normal' }, { format: 'railshooterlab.stats/1' },
    { outcome: 'In progress' }, { cleared: false }, { weapon: '<script>' }, { seconds: 2 },
    { ticks: 0 }, { ticks: maxTicks + 1 }, { ticks: base.ticks + 1 },
    { ticks: 5, inputs: [[0, i]] }, { inputs: [[0, i], [0, i]] },
    { inputs: [[0, i], [2, i], [1, i]] }, { inputs: [[0, { ...i, extra: {} }]] },
    { inputs: [[0, { ...i, buy: [1] }], [1, i]] },
  ]) expect(() => verify({ ...base, ...fields })).toThrow()
  for (const key of Object.keys(base)) {
    const partial = { ...base }
    delete partial[key]
    expect(() => verify(partial)).toThrow()
  }
  for (const value of [null, [], false, 'run']) expect(() => verify(value)).toThrow()
})

test('comparison rejects mixed metadata before stepping', () => {
  for (const patch of [{ game: 'star' }, { start: 3 }, { format: 'railshooterlab.run/2' },
    { mode: 'Expert' }, { speed: 115 }])
    expect(() => compatible(base, { ...base, ...patch })).toThrow('Incompatible')
})

test('redundant rows and reordered JSON keys are equivalent, ignored inputs can differ alone', () => {
  const [first, ...rest] = base.inputs
  const copy = Object.fromEntries(Object.entries(first[1]).reverse())
  const b = { ...base, inputs: [first, [1, copy], ...rest] }
  verify(b)
  expect(compare(base, b).input).toBeNull()
  copy.reload = true // no reload during rail entry
  verify(b)
  expect(compare(base, b)).toMatchObject({ input: 1, state: null, consequence: null, final: [] })
  expect(inputAt(b, 0)).toEqual(first[1])
  expect(inputAt(b, 1)).toBe(copy)
  expect(inputAt(b, b.ticks)).toBeNull()
})

for (const game of ['pier', 'star']) {
  test(game + ' one-tick defence changes a loss to a full clear', () => {
    const { a, b, impact, input } = example(game)
    const pier = game === 'pier'
    const diff = compare(a, b)
    expect(diff).toMatchObject({ input, state: input + (pier ? 1 : 2), damage: impact, shared: impact })
    expect(diff.first[pier ? 'reload' : 'cooldown']).toEqual(diff.consequence)
    expect(diff.final).toContain('cleared')
    const left = inspect(a), right = inspect(b)
    expect([a.cleared, b.cleared]).toEqual([pier, !pier])
    expect([left.seek(impact).hp, right.seek(impact).hp]).toEqual(pier ? [1, 0] : [0, 1])
    expect(left.events.some(e => e.tick === impact && e.kind === (pier ? 'block' : 'impact'))).toBe(true)
    expect(right.events.some(e => e.tick < input && e.kind === 'warning')).toBe(true)
    for (let n = 0; n < impact; n++) {
      const { guard, ...x } = inputAt(a, n), { guard: other, ...y } = inputAt(b, n)
      expect(x).toEqual(y)
      expect(guard !== other).toBe(n === input || (!pier && n === input + 1))
    }
    const live = pier ? left : right
    const count = live.events.length
    const fresh = reader(live.run)
    for (const e of live.events.filter(e => ['boss', 'phase'].includes(e.kind))) {
      expect(live.seek(e.tick)).toEqual(fresh(e.tick))
      live.seek(e.tick - 1)
      expect(live.seek(e.tick)).toEqual(fresh(e.tick))
    }
    expect(live.events.length).toEqual(count)
    expect(inspect(JSON.parse(JSON.stringify(live.run))).sounds).toEqual(live.sounds)
    expect(live.sounds.every(e => e.frame48k === (e.tick - 1) * 400)).toBe(true)
    expect(live.events.filter(e => e.kind === 'boss')).toHaveLength(3)
  })
  for (const version of [1, 2, 3, 4, 5])
    test(game + ' imports version ' + version + ' and reuses private snapshots', async () => {
      const run = pilot(game, 'Arcade', 24, version === 1 ? 1 : 0, { version })
      const copy = await readFile(new Blob([JSON.stringify(run)]))
      const { seek } = inspect(copy)
      expect(compare(run, copy)).toEqual({ input: null, state: null, consequence: null,
        damage: null, first: {}, shared: run.ticks, final: [] })
      const clean = structuredClone(seek(1200))
      seek(1200).hp = -1
      seek(599)
      expect(seek(1200)).toEqual(clean)
    })
}

test('cover label and the Act II fuel cell follow the authoritative thresholds across seeks', () => {
  const i = { dx: 0, dy: 0, x: 520, y: 451, guard: false, fire: false, bomb: false, reload: false }
  const read = reader({ ...base, start: 3, inputs: [[0, i], [270, { ...i, fire: true }],
    [310, { ...i, guard: true }]] })
  const fuel = s => s.targets.find(t => t.kind === 'X')
  expect(vulnerable(fuel(read(270)))).toBe(true)
  expect(fuel(read(271)).hp).toBe(0)
  expect(read(271).targets.find(t => t.kind === 'V').hp).toBe(2)
  expect(read(310).effects.filter(e => e.kind === 'explosion')).toHaveLength(1)
  expect(protectedByCover(read(318))).toBe(false)
  expect(protectedByCover(read(319))).toBe(true)
  expect(read(319).damage).toBe(0)
  expect(fuel(read(269)).hp).toBe(1)
  expect(fuel(read(310)).hp).toBe(0)
})

for (const mode of ['Recruit', 'Arcade', 'Expert']) {
  test('landing warning predicts the exact integrated point / ' + mode, () => {
    for (const version of [1, 2, 3, 4, 5]) {
      const s = create('star', mode, version === 1 ? 1 : 0, version)
      while (!s.bolts.length) step(s)
      const b = s.bolts[0], hit = landing(s, b)
      while (s.bolts.includes(b)) step(s)
      expect([b.x, b.y]).toEqual([hit.x, hit.y])
    }
  })
}

test('nova breaks both emitters but a simultaneous shot cannot hit the locked core', () => {
  const run = pilot('star')
  const boss = inspect(run).events.find(e => e.kind === 'boss')
  const s = reader(run)(boss.tick + 30)
  for (const arm of s.targets.filter(t => t.side)) arm.hp = 1
  const core = s.targets.find(t => !t.side)
  s.x = core.x
  s.y = core.y
  s.fireDelay = 0
  step(s, { bomb: true, fire: true })
  expect([s.boss.shields, core.shielded, core.hp]).toEqual([0, false, core.max])
  expect(s.bolts).toHaveLength(0)
})

test('lethal beam precedes final fire, roll protects and victory preempts a pending bolt', () => {
  const run = pilot('star'), review = inspect(run)
  const s = review.seek(review.events.filter(e => e.label === 'Core exposed').at(-1).tick)
  const core = s.targets.find(t => !t.side)
  s.hp = core.hp = 1
  s.safe = s.roll = s.cooldown = s.fireDelay = 0
  s.shield = false
  s.x = core.x
  s.y = core.y
  s.boss.beam = { x: s.x, charge: 0.999 }
  s.boss.nextBeam = Infinity
  const guard = structuredClone(s), win = structuredClone(s)
  step(s, { fire: true })
  expect(s.end.won).toBe(false)
  expect(core.hp).toBe(1)
  step(guard, { fire: true, guard: true })
  expect(guard.end.won).toBe(true)
  win.boss.beam = null
  win.bolts = [{ ox: 0, oy: 0, tx: win.x, ty: shipY(win), p: 0.999 }]
  step(win, { fire: true })
  expect([win.end.won, win.hp]).toEqual([true, 1])
  const frozen = structuredClone(win)
  step(win)
  expect(win).toEqual(frozen)
})

test('a legal clear on tick 72,000 survives the file reader and all checkpoint intervals', async () => {
  const file = new Blob([JSON.stringify(marathon())])
  const run = await readFile(file)
  expect(run.ticks).toBe(72000)
  expect(run.cleared).toBe(true)
  const seek = verify(run)
  const final = structuredClone(seek(72000))
  for (let n = 72000; n > 0; n -= 600) expect(seek(n - 1).end).toBeNull()
  expect(seek(72000)).toEqual(final)
})
