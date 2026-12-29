import { test, expect } from 'bun:test'
import { createAgent, protocol } from '../tools/agent.js'
import { requests } from '../tools/workbench.js'
import { pilot } from './pilot.js'
import { trial } from './balance.js'
import { verify, maxBytes } from '../site/src/tape.js'
import { inputAt } from '../site/src/inspect.js'
import { marathon } from './marathon.js'

const request = (op, fields = {}) => ({ format: protocol, op, ...fields })
function client() {
  const send = createAgent()
  function ask(op, fields, error) {
    const response = send(request(op, fields))
    if (error) {
      expect(response).toMatchObject({ ok: false, format: protocol, error: { code: error } })
      return
    }
    if (!response.ok) throw Error(JSON.stringify(response))
    return response.result
  }
  return ask
}

test('strict version and operation, isolated sessions and plain data only', () => {
  const send = createAgent()
  for (const value of [null, [], {}, { op: 'start' }, { format: 'railshooterlab.agent/2' }])
    expect(send(value).error.code).toBe('format')
  for (const op of [null, 'constructor', 'eval', ['start']])
    expect(send(request(op)).error.code).toBe('operation')
  const call = client()
  const info = call('describe')
  expect(info).toMatchObject({ hz: 120, maxTicks: 72000, maxHold: 600, maxBytes })
  info.speeds.length = 0
  expect(call('describe').speeds).toHaveLength(5)
  call('observe', {}, 'session')
  call('start', { config: { game: 'pier' } })
  client()('observe', {}, 'session')
  call('start', { config: { game: 'star', control: 'throw Error()' } }, 'fields')
  call('start', { config: { game: 'star', version: 6 } }, 'config')
  call('start', { config: { game: 'pier', start: 6, version: 6 } }, 'config')
  call('start', { config: { game: 'pier', speed: 99 } }, 'config')
  call('start', { config: { game: 'pier', mode: ['Expert'] } }, 'config')
  call('start', { config: { game: 'star', start: 1, version: 4 } }, 'config')
  expect(call('observe').state.game).toBe('pier')
})

test('reject the entire command before acting, preserve held input boundaries', () => {
  const call = client()
  const { state } = call('start', { config: { game: 'pier' } })
  for (const input of [null, [], 1, { dx: 2 }, { x: 0 }, { x: Infinity, y: 1 },
    { slot: 4 }, { fire: 1 }, { buy: [] }, { buy: [3] }, { bomb: 'true' },
    { target: 2 }, JSON.parse('{"__proto__":{"fire":true}}')]) {
    call('advance', { tick: 0, input }, 'input')
  }
  for (const count of [null, -1, 0, 1.5, 601]) call('advance', { tick: 0, count, input: {} }, 'count')
  call('advance', { tick: 0, count: 300, input: { dx: 1, slot: 3, fire: true, buy: [0] } }, 'purchase')
  call('advance', { tick: 1, input: {} }, 'tick')
  call('finish', {}, 'incomplete')
  expect(call('observe').state).toEqual(state)
  const next = call('advance', { tick: 0, count: 168, input: {} })
  expect(next.state.targets).toHaveLength(1) // second sentry is waiting
  expect(next.state.targets[0]).toMatchObject({ kind: 'S', vulnerable: true })
  const original = structuredClone(next.state)
  next.state.targets[0].hp = 0
  next.state.supply.x = 0
  next.state.ranks[0] = 2
  call('advance', { tick: 0, input: {} }, 'tick')
  expect(call('observe').state).toEqual(original)
  const shot = call('advance', { tick: 168, input: { fire: true, x: 339, y: 423 } })
  expect(shot.events[0].tick).toBe(169)
  expect(shot.state.hits).toBe(1)
  expect(call('advance', { tick: 169, count: 40, input: {} }).state.shots).toBe(1)
})

for (const game of ['pier', 'star']) {
  const call = client()
  const config = { game }
  test(game + ' · live stepper reproduces fixed pilot, overshoot stops at end, export stays private', () => {
    const reference = pilot(game)
    let { state } = call('start', { config })
    for (const [n, [tick, input]] of reference.inputs.entries()) {
      let left = (reference.inputs[n + 1]?.[0] ?? reference.ticks + 10) - tick
      while (left > 0 && !state.outcome) {
        const count = Math.min(600, left)
        state = call('advance', { tick: state.tick, count, input }).state
        left -= count
      }
    }
    expect(state.tick).toBe(reference.ticks)
    const result = call('finish')
    expect(result.run).toEqual(reference)
    expect(result.firstAction.tick).toBe(game === 'pier' ? 168 : 96)
    result.run.inputs.length = 0
    call('advance', { tick: state.tick, input: {} }, 'ended')
    expect(call('finish').run).toEqual(reference)
    expect(call('pilot', { config }).run).toEqual(reference)
  })

  test(game + ' · seeded tapes match the balance harness, including order and single-tick purchases', () => {
    for (const assist of [false, true]) {
      const order = [2, 1, 0]
      const { run } = call('pilot', { config, policy: assist ? 'defensive' : 'basic', seed: 6715, slot: 1,
        ...(assist && { order }) })
      const { inputs, ...summary } = run
      const { fullRankStage, ...old } = trial(game, 'Arcade', 1, 4, 14, assist, null, order)
      expect(summary).toEqual(old)
      verify(JSON.parse(JSON.stringify(run)))
      if (assist) {
        expect(inputs.find(([, i]) => i.buy)[1].buy).toEqual([2])
        for (const [i, [tick, command]] of inputs.entries())
          if (command.buy || (game === 'star' && command.guard))
            expect(inputs[i + 1][0]).toBe(tick + 1)
      }
    }
  })

  test(game + ' · inspect legacy, standard and trial states in arbitrary order', () => {
    for (const version of game === 'pier' ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5]) {
      const { run } = call('pilot', { config: { game, version, start: version === 1 ? 1 : 3, speed: 85 } })
      const { samples, summary } = call('inspect', { run, ticks: [run.ticks, 601, 0, 600, 601] })
      expect(summary.speed).toBe(85)
      expect(samples[0].next).toBeNull()
      expect(samples[0].events.some(e => e.kind === 'end')).toBe(true)
      expect(samples[1]).toEqual(samples[4])
      expect(samples[1].previous).toEqual(inputAt(run, 600))
      expect(samples[1].next).toEqual(inputAt(run, 601))
      expect(samples[2].previous).toBeNull()
      expect(samples[2].state.tick).toBe(0)
      if (version < 3) expect(samples[1].state.slot).toBeUndefined()
    }
  })
}

test('multiple pending purchases are atomic, one purchase never repeats during a hold', () => {
  const call = client(), config = { game: 'pier' }
  const run = pilot('pier')
  let { state } = call('start', { config })
  while (!state.credits) {
    state = call('advance', { tick: state.tick, count: 24, input: inputAt(run, state.tick) }).state
  }
  expect(state.credits).toBe(1)
  call('advance', { tick: state.tick, input: { buy: [2, 1] } }, 'purchase')
  expect(call('observe').state).toEqual(state)
  const input = { buy: [2] }
  const result = call('advance', { tick: state.tick, count: 30, input })
  input.buy[0] = 0
  expect(result.state.ranks).toEqual([0, 0, 1])
  state = result.state
  while (!state.outcome) state = call('advance', { tick: state.tick, count: 600, input: {} }).state
  expect(call('finish').run.upgrades).toEqual([0, 0, 1])
})

test('malformed pilot, inspection, replay and comparison cannot replace the live run', () => {
  const call = client(), config = { game: 'star' }
  const { state } = call('start', { config })
  for (const [key, value, code] of [
    ['seed', 0x100000000, 'seed'], ['order', [0, 1, 1], 'order'], ['slot', -1, 'slot'],
    ['policy', 'custom', 'policy'], ['control', 'code', 'fields'], ['seed', '12', 'seed'],
  ]) call('pilot', { config, policy: 'defensive', seed: 4, [key]: value }, code)
  call('pilot', { config, interval: 0 }, 'interval')
  call('pilot', { config, seed: 6715 }, 'fields')
  call('pilot', { config: { game: 'pier', start: 1 }, slot: 0 }, 'slot')
  call('sweep', { config, count: 25, seed: 0 }, 'count')
  call('sweep', { config, count: 2, seed: 0xffffffff }, 'seed')
  const run = pilot('star')
  for (const ticks of [[-1], [1.2], [run.ticks + 1], Array(33).fill(1)])
    call('inspect', { run, ticks }, 'tick')
  const altered = { ...run, score: run.score + 1 }
  call('inspect', { run: altered, ticks: [0] }, 'recording')
  call('compare', { a: run, b: altered }, 'recording')
  call('compare', { a: run, b: pilot('pier') }, 'recording')
  expect(call('compare', { a: run, b: run }).first).toEqual({})
  expect(call('observe').state).toEqual(state)
})

test('Expert Osprey · matched pilot decisions, outcomes and distinct difference clocks', () => {
  const call = client()
  const fields = { config: { game: 'star', mode: 'Expert' }, seed: 6715, slot: 1 }
  const pair = ['basic', 'defensive'].map(policy => call('pilot', { ...fields, policy }))
  const [a, b] = pair.map(r => r.run)
  expect(pair[0].firstAction).toEqual(pair[1].firstAction)
  expect(pair[0].firstAction.tick).toBe(117)
  expect([a.score, b.score, a.ticks, b.ticks]).toEqual([37080, 60840, 13248, 19357])
  expect(call('compare', { a, b })).toMatchObject({ input: 1065, state: 1066, consequence: 1455, damage: 11121 })
  const { results } = call('sweep', { ...fields, seed: 6713, count: 3 })
  expect(results.map(r => r.wins)).toEqual([2, 3])
  expect(results[0].trials[2].score).toBe(a.score)
})

test('last recordable state can be sampled, rewound and reproduced', () => {
  const run = marathon()
  const { samples } = client()('inspect', { run, ticks: [72000, 0, 71999, 72000] })
  expect(samples[0]).toEqual(samples[3])
  expect(samples[0].state.outcome).toBe(run.outcome)
  expect(samples[2].next.fire).toBe(true)
})

test('framing splits multibyte chunks and drains bad or oversized lines before resuming', async () => {
  const text = Buffer.from('{"k":"é"}\r\n\n')
  const lines = []
  for await (const row of requests([text.subarray(0, 7), text.subarray(7), Buffer.from([255, 10]),
    Buffer.alloc(maxBytes, 32), Buffer.from('1\n{}')])) lines.push(row)
  expect(lines[0].data).toEqual({ k: 'é' })
  expect(lines.slice(1, 4).map(l => l.reply.error.code)).toEqual(['json', 'json', 'size'])
  expect(lines[4].data).toEqual({})
})

test('CLI replies on stdout, keeps its session after an error and flushes a large final line', () => {
  const config = { game: 'pier' }
  const lines = [request('start', { config }), null, request('observe'), request('pilot', { config, interval: 1 })]
  const result = Bun.spawnSync([process.execPath, 'tools/workbench.js'], {
    stdin: Buffer.from(lines.map(r => r ? JSON.stringify(r) : '{').join('\n')),
  })
  expect(result.exitCode).toBe(0)
  expect(result.stderr.length).toBe(0)
  const responses = result.stdout.toString().trim().split('\n').map(s => JSON.parse(s))
  expect(responses.length).toBe(4)
  expect(responses[0].result).toEqual(responses[2].result)
  expect(responses[1].error.code).toBe('json')
  verify(responses[3].result.run)
})
