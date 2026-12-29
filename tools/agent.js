// Local, synchronous JSON SDK. One private simulation per client.
import { names, presets, starts, step, summary, W, H } from '../site/src/sim.js'
import { credits, weapons, tracks } from '../site/src/arsenal.js'
import { record, validInput, verify, speeds, maxTicks, maxBytes } from '../site/src/tape.js'
import { inspect, compare } from '../site/src/inspect.js'
import {
  campaign, fields, firstAction, observe, protocol, report, requireValue, runPilot, sample, sweep,
} from '../site/src/workbench.js'

export { protocol }
const maxHold = 600
const maxSamples = 32
const operations = ['describe', 'pilot', 'sweep', 'inspect', 'compare', 'start', 'observe', 'advance', 'finish']

function describe() {
  return {
    hz: 120, width: W, height: H, operations: [...operations], speeds: [...speeds],
    modes: Object.keys(presets), starts: { ...starts }, versions: [1, 2, 3, 4, 5, 6],
    policies: ['fixed', 'basic', 'defensive'], maxTicks, maxBytes, maxHold, maxSamples,
    games: Object.entries(names).map(([game, name]) => ({
      game, name, weapons: weapons[game].map(w => w.name), tracks: tracks[game].map(t => t[0]),
    })),
  }
}

function validated(fn) {
  try {
    return fn()
  } catch (error) {
    requireValue(false, 'recording', error.message)
  }
}

function complete(run) {
  validated(() => verify(run))
  return { run, firstAction: firstAction(run) }
}

function replay({ run, ticks = [] }) {
  requireValue(Array.isArray(ticks) && ticks.length <= maxSamples && ticks.every(t =>
    Number.isInteger(t) && t >= 0 && Number.isInteger(run?.ticks) && t <= run.ticks), 'tick', 'Choose up to 32 states inside this run.')
  const lane = validated(() => inspect(run))
  return report(lane, ticks.map(tick => sample(lane, lane.seek(tick))))
}

function advance({ state: s, inputs }, { tick, count = 1, input }) {
  requireValue(!s.end, 'ended', 'The run has ended. Use finish or start.')
  requireValue(tick === s.ticks, 'tick', 'Expected input ' + s.ticks + '.')
  requireValue(Number.isInteger(count) && count >= 1 && count <= maxHold && tick + count <= maxTicks,
    'count', 'Use 1–600 ticks within the 72,000 tick budget.')
  requireValue(input && typeof input === 'object' && !Array.isArray(input), 'input', 'Expected an input object.')
  const command = { dx: 0, dy: 0, fire: false, guard: false, reload: false, bomb: false, ...input }
  requireValue(validInput(command, s.version), 'input', 'Invalid controls for this recording version.')
  // Validate the entire purchase against the pre-step budget. A rejected
  // request cannot partially spend a credit, switch weapons or consume time.
  if (command.buy) {
    const ranks = [...s.ranks]
    requireValue(command.buy.length <= credits(s) && command.buy.every(n => ++ranks[n] <= 2),
      'purchase', 'Insufficient credits or rank limit reached.')
    command.buy = [...command.buy]
  }
  const { buy, ...held } = command
  const events = []
  for (let n = 0; n < count && !s.end; n++) {
    const i = n === 0 ? command : held
    record(inputs, s.ticks, i)
    step(s, i)
    if (s.events.length) events.push({ tick: s.ticks, cues: [...s.events] })
    s.events.length = 0
  }
  return { state: observe(s), events }
}

export function createAgent() {
  let session
  function execute(request) {
    const { op } = request
    const only = (...keys) => fields(request, ['format', 'op', ...keys])
    switch (op) {
      case 'describe':
        only()
        return describe()
      case 'pilot':
        return complete(runPilot(request))
      case 'sweep':
        return sweep(request)
      case 'inspect':
        only('run', 'ticks')
        return replay(request)
      case 'compare':
        only('a', 'b')
        return validated(() => {
          verify(request.a)
          verify(request.b)
          return compare(request.a, request.b)
        })
      case 'start':
        only('config')
        session = { ...campaign(request.config), inputs: [] }
        return { state: observe(session.state) }
    }
    requireValue(session, 'session', 'Send start before controlling a run.')
    if (op === 'advance') {
      only('tick', 'count', 'input')
      return advance(session, request)
    }
    only()
    const { state, inputs, speed } = session
    if (op === 'observe') return { state: observe(state) }
    requireValue(state.end, 'incomplete', 'Only a completed run can be exported.')
    return complete({ ...summary(state, speed), inputs: structuredClone(inputs) })
  }

  return request => {
    const op = operations.includes(request?.op) ? request.op : null
    const header = { format: protocol, op }
    try {
      requireValue(request?.format === protocol, 'format', 'Expected ' + protocol + '.')
      requireValue(op, 'operation', 'Unknown operation. Send describe for the supported list.')
      return { ...header, ok: true, result: execute(request) }
    } catch (error) {
      if (!error.code) throw error
      return { ...header, ok: false, error: { code: error.code, message: error.message } }
    }
  }
}
