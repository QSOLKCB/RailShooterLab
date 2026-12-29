// Generate recordings in memory. Only load code from trusted local archives.
// Set both paths for bidirectional replay with Double Feature and the PR #13 merge.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pilot } from './pilot.js'
import { verify, speeds } from '../site/src/tape.js'
import { summary } from '../site/src/sim.js'
import { compare } from '../site/src/inspect.js'

async function archive(path, version) {
  const { pilot } = await import(resolve(path, 'tests/pilot.js'))
  const { reader } = await import(resolve(path, 'site/src/tape.js'))
  const { summary } = await import(resolve(path, 'site/src/sim.js'))
  return { pilot, reader, summary, version, checked: 0 }
}
const archives = []
if (Bun.env.RSL_RELEASE) archives.push(await archive(Bun.env.RSL_RELEASE, 4))
if (Bun.env.RSL_COMPARE) archives.push(await archive(Bun.env.RSL_COMPARE, 6))

let recordings = 0, verified = 0
const modes = ['Recruit', 'Arcade', 'Expert']
assert.deepEqual(speeds, [70, 85, 100, 115, 130])
for (const version of [1, 2, 3, 4, 5, 6]) {
  const starts = version === 1 ? [1] : version === 6 ? [0, 3] : [0, 3, 6]
  for (const game of version === 6 ? ['pier'] : ['pier', 'star']) {
    for (const start of starts) for (const mode of modes) {
      const make = fn => JSON.stringify(fn(game, mode, 24, start, { version }))
      const json = make(pilot)
      const run = JSON.parse(json)
      assert.equal(run.format, 'railshooterlab.run/' + version)
      assert.equal(run.start ?? 1, start)
      recordings++
      for (const speed of speeds) {
        // Speed changes wall time only. Check the end and a backward seek.
        const sample = { ...run, speed }
        const read = verify(sample)
        const { inputs, ...expected } = sample
        read(601)
        read(599)
        assert.deepEqual(summary(read(run.ticks), speed), expected)
        verified++
      }
      for (const base of archives) {
        if (version > base.version) continue
        const original = make(base.pilot)
        assert.equal(original === json, true, [game, mode, start, version].join('/'))
        const prior = JSON.parse(original)
        verify(prior)
        const { inputs, ...expected } = run
        const state = base.reader(run)(run.ticks)
        assert(state.end)
        assert.deepEqual(base.summary(state, run.speed), expected)
        assert.deepEqual(compare(run, prior).final, [])
        base.checked++
      }
    }
  }
}
assert.equal(recordings, 84)
assert.equal(verified, 420)
for (const base of archives) assert.equal(base.checked, base.version === 4 ? 60 : 84)
console.log(JSON.stringify({ recordings, verified, archives: archives.map(({ version, checked }) => ({ version, checked })) }))
