import { W, H, STEP, clamp } from './sim.js'

// Hold a short press until the next input sample, even on a display frame
// with zero ticks. Releasing or cancelling one source leaves the others alone.
export function buttons() {
  const down = new Map(), edges = new Map()
  function set(map, id, action) {
    if (!map.has(action)) map.set(action, new Set())
    map.get(action).add(id)
  }
  function clear(map, id) {
    for (const ids of map.values()) ids.delete(id)
  }
  return {
    press(id, action) {
      if (down.get(action)?.has(id)) return
      set(down, id, action)
      set(edges, id, action)
    },
    release(id, cancel = false) {
      clear(down, id)
      if (cancel) clear(edges, id)
    },
    edge: action => !!edges.get(action)?.size,
    active: action => !!(down.get(action)?.size || edges.get(action)?.size),
    sampled: () => edges.clear(),
    reset() {
      down.clear()
      edges.clear()
    },
  }
}

// Keyboard and D-pad use the original digital commands. Sub-speed movements
// use one-tick destinations, so old players can read every new recording.
export function movement(s, keys, stick) {
  const dx = Number(keys.active('right')) - Number(keys.active('left'))
  const dy = Number(keys.active('down')) - Number(keys.active('up'))
  const pier = s.game === 'pier'
  const fine = pier && keys.active('shift')
  const analog = !dx && !dy && stick
  if (!analog && !fine) return { dx, dy }
  const distance = (pier ? 880 : 635) * STEP / (fine ? 3 : 1)
  return {
    dx: 0, dy: 0,
    x: clamp(s.x + (analog ? stick.x : dx) * distance, 0, W),
    y: clamp(s.y + (analog ? stick.y : dy) * distance, 0, H),
  }
}

// A desktop device must already report absolute mouse coordinates. Use a
// separate horizontal and vertical scale and offset on the sight plane.
export const marks = [[160, 90], [1120, 90], [1120, 630], [160, 630], [640, 360]]
const correct = (n, scale, offset) => n * scale + offset
export function validTrim(t) {
  return !!t && [t.sx, t.sy, t.tx, t.ty].every(Number.isFinite) &&
    Math.abs(t.sx - 1) <= .25 && Math.abs(t.sy - 1) <= .25 &&
    Math.abs(t.tx) <= W * .15 && Math.abs(t.ty) <= H * .15
}

export function calibrate(points) {
  if (points.length !== marks.length || points.some(p =>
    !Number.isFinite(p?.x) || !Number.isFinite(p?.y))) return null
  const [a, b, c, d] = points
  const left = (a.x + d.x) / 2, top = (a.y + b.y) / 2
  const sx = 960 / ((b.x + c.x) / 2 - left)
  const sy = 540 / ((c.y + d.y) / 2 - top)
  const trim = { sx, sy, tx: 160 - left * sx, ty: 90 - top * sy }
  if (!validTrim(trim)) return null
  // Withhold the centre from the fit. Reject rotation, inconsistent shots
  // and errors over 16 sight units before offering to save anything.
  const error = residual(points, trim)
  return error <= 16 ? { trim, error } : null
}

// Measure the active correction on a fresh set of marks before refitting.
export function residual(points, trim) {
  return Math.max(...points.map(({ x, y }, i) =>
    Math.hypot(correct(x, trim.sx, trim.tx) - marks[i][0], correct(y, trim.sy, trim.ty) - marks[i][1])))
}

export function position(e, b, trim) {
  if (!b.width || !b.height) return null
  const x = (e.clientX - b.x) * W / b.width, y = (e.clientY - b.y) * H / b.height
  return {
    x: clamp(trim ? correct(x, trim.sx, trim.tx) : x, 0, W),
    y: clamp(trim ? correct(y, trim.sy, trim.ty) : y, 0, H),
  }
}
