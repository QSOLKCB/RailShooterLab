import { expect, test } from 'bun:test'
import { explosion, sparksPerBlast, spill } from '../site/src/blast.js'
import { demolition } from '../site/src/examples.js'
import { verify } from '../site/src/tape.js'

// Record drawing commands without a browser. Gradients are represented
// by their arguments and stops, independent of Canvas colour management.
function commands(effects, pier, reduced) {
  const trace = []
  const c = new Proxy({}, {
    get(target, key) {
      if (key in target) return target[key]
      return (...args) => {
        trace.push([key, ...args])
        if (key === 'createRadialGradient') return c
      }
    },
    set(target, key, value) {
      trace.push([key, value === c ? 'gradient' : value])
      target[key] = value
      return true
    },
  })
  if (pier && !reduced) spill(c, effects)
  for (const e of effects) {
    if (e.kind !== 'explosion') continue
    c.globalAlpha = 1
    explosion(c, e, pier, reduced, sparksPerBlast(effects))
  }
  for (const row of trace) for (const v of row) if (typeof v === 'number' && !Number.isFinite(v))
    throw Error('Non-finite geometry')
  return trace
}

test('a salvo shares a bounded streak budget and the tank keeps its own fragments', () => {
  const fuel = { kind: 'explosion', x: 520, y: 451, size: 1, fuel: true, life: 0.3, max: 0.56 }
  const e = { ...fuel, fuel: false }
  expect(sparksPerBlast([fuel, { kind: 'shot' }])).toBe(0)
  for (const n of [1, 4, 5, 8, 12]) {
    const effects = [fuel, ...Array(n).fill(e)]
    const sparks = commands(effects, true, false).filter(([op]) => op === 'lineTo').length / 2
    expect(sparks).toBe(n * sparksPerBlast(effects))
    expect(sparks).toBeLessThanOrEqual(96)
  }
  expect(commands([e], false, false)).not.toEqual(commands([e], true, false))
  expect(commands([e], false, false)).not.toEqual(commands([{ ...e, x: e.x + 1 }], false, false))
})

test('a Pump Station rewind recreates the burst without retaining debris or changing the receipt', () => {
  const read = verify(demolition().b)
  const effects = read(614).effects
  const original = structuredClone(effects)
  const burst = commands(effects, true, false)
  const reduced = commands(effects, true, true)
  expect(reduced.some(([op]) => op === 'lineTo')).toBe(false)
  expect(effects).toEqual(original)
  read(0)
  expect(commands(read(614).effects, true, false)).toEqual(burst)
  expect(commands(read(634).effects, true, false)).not.toEqual(burst)
})
