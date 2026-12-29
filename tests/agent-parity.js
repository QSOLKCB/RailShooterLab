// Compare the public sweep endpoint with a trusted, independent archive.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { createAgent, protocol } from '../tools/agent.js'

const base = Bun.env.RSL_COMPARE
assert(base, 'Set RSL_COMPARE to an archived checkout with tests/balance.js')
const { trial } = await import(resolve(base, 'tests/balance.js'))
const send = createAgent()
for (const version of [4, 5, 6]) {
  for (const game of version === 6 ? ['pier'] : ['pier', 'star']) {
    for (const mode of ['Recruit', 'Arcade', 'Expert']) {
      for (let slot = 0; slot < 4; slot++) {
        const config = { game, mode, version }
        const response = send({ format: protocol, op: 'sweep', config, slot, seed: 6713, count: 24 })
        assert(response.ok, response.error?.message)
        for (const [index, { policy, wins, trials }] of response.result.results.entries()) {
          assert.equal(policy, index ? 'defensive' : 'basic')
          assert.equal(trials.length, 24)
          assert.equal(wins, trials.filter(r => r.cleared).length)
          for (const [i, { seed, firstAction, ...result }] of trials.entries()) {
            assert.equal(seed, 6713 + i)
            assert(Number.isInteger(firstAction) && firstAction < result.ticks)
            const { fullRankStage, ...expected } = trial(game, mode, slot, version, 12 + i, !!index)
            assert.deepEqual(result, expected)
          }
          console.log(JSON.stringify({ ...config, slot, policy, wins, verified: trials.length }))
        }
      }
    }
  }
}
