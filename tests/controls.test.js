import { expect, test } from 'bun:test'
import { buttons, calibrate, marks, movement, position, validTrim } from '../site/src/controls.js'
import { controller, stick } from '../site/src/gamepad.js'
import { preferences } from '../site/src/station.js'
import { create, step, summary } from '../site/src/sim.js'
import { record, verify, maxBytes, maxTicks } from '../site/src/tape.js'

test('release retains one sample, repeated downs do not retrigger and cancel is per source', () => {
  const keys = buttons()
  keys.press('Z', 'fire')
  keys.press(2, 'fire')
  keys.release(2, true)
  keys.release('Z')
  expect(keys.active('fire')).toBe(true)
  keys.sampled()
  expect(keys.active('fire')).toBe(false)
  keys.press(3, 'guard')
  keys.sampled()
  keys.press(3, 'guard')
  expect(keys.active('guard')).toBe(true)
  expect(keys.edge('guard')).toBe(false)
  keys.press(4, 'guard')
  expect(keys.edge('guard')).toBe(true)
  keys.release(4, true)
  expect(keys.edge('guard')).toBe(false)
  expect(keys.active('guard')).toBe(true)
  keys.press(5, 'bomb')
  keys.reset()
  expect(keys.active('guard') || keys.active('bomb')).toBe(false)
})

test('five point fit with held-out centre, independent axes and clamped canvas edges', () => {
  const points = marks.map(([x, y]) => ({ x: 25 + .91 * x, y: 36 + .89 * y }))
  const { trim, error } = calibrate(points)
  expect(error).toBeLessThan(1e-9)
  for (const width of [311.25, 640, 959.5, 1599.75, 2560]) {
    const bounds = { x: 53.5, y: 88, width, height: width * 9 / 16 }
    for (const [x, y] of [...marks, [0, 0], [1280, 720], [332, 372]]) {
      const aim = position({
        clientX: bounds.x + (25 + .91 * x) * width / 1280,
        clientY: bounds.y + (36 + .89 * y) * width / 1280,
      }, bounds, trim)
      expect(aim.x).toBeCloseTo(x, 8)
      expect(aim.y).toBeCloseTo(y, 8)
    }
  }
  expect(position({}, { width: 0, height: 42 })).toBeNull()
  points[4].x += 25
  expect(calibrate(points)).toBeNull()
  expect(calibrate(points.slice(1))).toBeNull()
  expect(calibrate(Array(5).fill(points[1]))).toBeNull()
  expect(calibrate(points.reverse())).toBeNull()
})

test('ignore corrupt saved controls, out-of-range corrections and foreign fields', () => {
  expect(preferences({ pad: 1, mirror: 'true', zone: -10, trim: [], separate: {}, sample: 1 }))
    .toEqual(preferences())
  for (const t of [null, NaN, -1, .7, 1.5, '1'])
    expect(validTrim({ sx: t, sy: 1, tx: 0, ty: 0 })).toBe(false)
  const trim = { sx: 1, sy: 1, tx: 12, ty: -6 }
  expect(preferences({ trim: { ...trim, private: true } }).trim).toEqual(trim)
})

function fake(index = 0) {
  return { index, connected: true, mapping: 'standard', axes: [0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }
}

test('pad must cross neutral at startup, reset, reconnect and replacement', () => {
  const pad = controller()
  const first = fake(), other = fake(1)
  const poll = () => pad.read(() => [null, first, other], .2)
  first.buttons[0].pressed = true
  expect(poll().ready).toBe(false)
  first.buttons[0].pressed = false
  first.axes[0] = .3
  expect(poll().ready).toBe(false)
  first.axes[0] = .19
  expect(poll().ready).toBe(true)
  first.buttons[0].pressed = true
  expect(poll().pressed).toEqual(['fire'])
  expect(poll().pressed).toEqual([])
  first.buttons[7].value = .7
  first.buttons[0].pressed = false
  expect(poll().released).toEqual([])
  pad.reset()
  expect(poll().ready).toBe(false)
  first.buttons[7].value = .1
  expect(poll().ready).toBe(true)
  other.buttons[9].pressed = true
  expect(poll().pressed).toEqual([])
  first.connected = false
  expect(poll()).toMatchObject({ lost: true, ready: false })
  other.buttons[9].pressed = false
  expect(poll().ready).toBe(true)
  expect(pad.read(() => { throw Error('denied') }, .2)).toMatchObject({ lost: true })
  other.mapping = ''
  expect(poll().status).toContain('Standard')
})

test('radial dead zone rejects drift and bounds diagonals, keyboard precision moves one third', () => {
  expect(stick(NaN, -1, .2)).toBeNull()
  expect(stick(0, -.2, .2)).toBeNull()
  expect(stick(.6, 0, .2).x).toBeCloseTo(.5)
  expect(stick(1, 1, .2).y).toBeCloseTo(Math.SQRT1_2)
  const s = create('pier', 'Arcade', 0, 4), keys = buttons()
  keys.press('D', 'right')
  step(s, movement(s, keys, { x: -1, y: 0 }))
  const fast = s.x - 640
  keys.press('Shift', 'shift')
  step(s, movement(s, keys))
  expect(s.x - 640 - fast).toBeCloseTo(fast / 3)
})

for (const game of ['pier', 'star']) {
  for (const version of game === 'pier' ? [1, 4, 5, 6] : [1, 4, 5]) {
    test(game + ' run/' + version + ' · analog travel stays readable after rewinds', () => {
      const s = create(game, 'Expert', version === 1 ? 1 : 0, version)
      const keys = buttons()
      const inputs = []
      while (!s.end && s.ticks < maxTicks) {
        const angle = s.ticks * .04
        record(inputs, s.ticks, {
          ...movement(s, keys, stick(Math.cos(angle), Math.sin(angle), .2)),
          fire: false, guard: false, reload: false, bomb: false,
        })
        step(s, inputs.at(-1)[1])
        s.events.length = 0
      }
      const run = { ...summary(s, 100), inputs }
      const read = verify(JSON.parse(JSON.stringify(run)))
      read(95)
      expect(summary(read(s.ticks), 100)).toEqual(summary(s, 100))
      expect(JSON.stringify(inputs).length * maxTicks / inputs.length).toBeLessThan(maxBytes)
    })
  }
}
