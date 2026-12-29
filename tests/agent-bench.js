// Headless, synthetic inputs only. Include replay verification in every
// run. Alternate order and separate the JSON round trip from raw simulation.
import assert from 'node:assert/strict'
import { cpus } from 'node:os'
import { resolve } from 'node:path'
import { createAgent, protocol } from '../tools/agent.js'

const base = resolve(Bun.env.RSL_COMPARE || '.', 'site/src')
const { pilot } = await import(resolve(base, 'pilot.js'))
const { verify } = await import(resolve(base, 'tape.js'))
const send = createAgent()
const roundTrip = text => {
  const response = JSON.parse(JSON.stringify(send(JSON.parse(text))))
  assert(response.ok)
  return response.result
}
const clock = fn => {
  const start = performance.now()
  const result = fn()
  return { result, ms: performance.now() - start }
}
function stats(samples) {
  samples.sort((a, b) => a - b)
  const percentile = n => +samples[Math.ceil(samples.length * n) - 1].toFixed(3)
  return { median: percentile(.5), p95: percentile(.95), worst: percentile(1) }
}

console.log(JSON.stringify({ bun: Bun.version, cpu: cpus()[0].model, samples: 21, unit: 'ms' }))
for (const game of ['pier', 'star']) {
  const config = { game }
  const request = JSON.stringify({ format: protocol, op: 'pilot', config })
  const { run, firstAction } = roundTrip(request)
  const ticks = [run.ticks, 0, firstAction.tick + 1, firstAction.tick]
  const replay = JSON.stringify({ format: protocol, op: 'inspect', run, ticks })
  const tasks = {
    direct() {
      const tape = pilot(game)
      verify(tape)
      return tape
    },
    agent: () => roundTrip(request).run,
    inspect: () => roundTrip(replay),
  }
  const samples = { direct: [], agent: [], inspect: [] }
  const order = Object.keys(tasks)
  for (let n = -3; n < 21; n++) {
    for (const key of order.reverse()) {
      const { result, ms } = clock(tasks[key])
      if (key === 'inspect') {
        assert.deepEqual(result.firstAction, firstAction)
        assert.deepEqual(result.samples.map(s => s.state.tick), ticks)
      } else assert.deepEqual(result, run)
      if (n >= 0) samples[key].push(ms)
    }
  }
  console.log(JSON.stringify({ game, ticks: run.ticks, rows: run.inputs.length,
    direct: stats(samples.direct), agent: stats(samples.agent), inspect: stats(samples.inspect) }))
}

const sweep = JSON.stringify({ format: protocol, op: 'sweep', config: { game: 'star', mode: 'Expert' },
  seed: 6713, count: 24, slot: 1 })
const { result, ms } = clock(() => roundTrip(sweep))
const wins = result.results.map(row => row.wins)
assert.deepEqual(wins, [13, 24])
console.log(JSON.stringify({ trials: 48, wins, ms: +ms.toFixed(3) }))
