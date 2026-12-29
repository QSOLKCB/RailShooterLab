// wmf-art/1 profile extrusion adapted from handoff/002A/model.py.
// X points towards the stock, Y up. A positive depth offset means a
// mirrored pair. Our local camera looks down +Z with Y down.
import { weapons } from './arsenal.js'
import { parts } from './foundry-data.js'
import { mesh, baked, raster } from './mesh.js'

function expand([kind, role, ...args]) {
  if (kind === 'panel') return [role, ...args]
  const [x, y, z, w, h, d, c, k] = args,
    a = w / 2,
    b = h / 2
  const outline = c
    ? [
        [-a + c, -b],
        [a - c, -b],
        [a, -b + c],
        [a, b - c],
        [a - c, b],
        [-a + c, b],
        [-a, b - c],
        [-a, -b + c],
      ]
    : [
        [-a, -b],
        [a, -b],
        [a, b],
        [-a, b],
      ]
  return [role, z, d, outline.map(([u, v]) => [x + u + k * v, y + v])]
}
// Trim and sight positions use the same units as the pinned art. The
// fork emits between its prongs and the Ibis through the leading vane.
const finishes = {
  'Tern P4':       { coat: 0xcabd9e, trim: 0xf8dfac, sight: [0.81, 1.63], port: 0.19 },
  'Swift S6':      { coat: 0x29667b, trim: 0x81b6bc, sight: [-0.2, 0.93], port: 0.05 },
  'Heron H8':      { coat: 0xb4401d, trim: 0xee8950, sight: [0.17, 1.64], port: 0 },
  'Peregrine S9':  { coat: 0x68639a, trim: 0xb1acd7, sight: [-0.17, 1.3], port: 0.025 },
  'Ibis I8':       { coat: 0x197491, trim: 0x93e7eb, sight: [0.07, 1.64], port: -0.44 },
  'Osprey R7':     { coat: 0xd16a21, trim: 0xffce73, sight: [0.32, 1.64], port: 0.04 },
  'Kingfisher K7': { coat: 0x634294, trim: 0xcfa1fe, sight: [0.19, 1.64], port: 0 },
  'Puffin P6':     { coat: 0x267558, trim: 0x85d998, sight: [0.19, 1.64], port: 0.05 },
}
const profiles = new Map()
function profile(w) {
  if (!profiles.has(w.name)) {
    const shapes = parts[w.name].map(expand)
    const xs = shapes.flatMap((shape) => shape[3].map((p) => p[0]))
    const lo = Math.min(...xs), hi = Math.max(...xs)
    const { coat, trim, sight, port } = finishes[w.name]
    const count = weapons[w.rounds ? 'pier' : 'star'].findIndex(item => item.name === w.name) + 1
    const palette = {
      coat, edge: 0x54637a, ink: 0x253049, dark: 0x0b1122,
      steel: 0x9baec2, rubber: 0x151b25, white: 0x1ffffff,
      signal: 0x1000000 + parseInt(w.color.slice(1), 16),
    }
    // Insets on broad shells catch the key light. Keep thin markings,
    // glass and paired appliqués flat to avoid subpixel geometry.
    const panels = shapes.map(([role, offset, d, path]) => {
      const bevel = !offset && d >= 0.38 && (role === 'coat' || role === 'ink')
      const u = path.reduce((sum, p) => sum + p[0], 0) / path.length
      const v = path.reduce((sum, p) => sum + p[1], 0) / path.length
      const inset = bevel ? path.map(([x, y]) => [x + (u - x) * 0.075, y + (v - y) * 0.075]) : path
      const rings = [[-0.5, inset], [0.5, inset]]
      if (bevel) rings.splice(1, 0, [-0.39, path], [0.39, path])
      const edge = role === 'coat' ? trim : palette.edge
      return { rings, offset, d, color: palette[role], edge: bevel ? edge : palette[role] }
    })
    profiles.set(w.name, { panels, count, mid: (lo + hi) / 2, span: hi - lo, sight, port, palette })
  }
  return profiles.get(w.name)
}
// Local Y and Z before the camera and mount transforms.
export function ports(w, length) {
  const { mid, span, sight, port } = profile(w)
  const k = length / span
  return { muzzleY: -port * k, lampY: -(sight[1] + 0.065) * k, lampZ: (mid - sight[0]) * k }
}
export function forge(m, w, length, x = 0, y = 0, z = 0, bank = 0) {
  const { panels, count, mid, span, sight, palette } = profile(w)
  const unit = length / span, co = Math.cos(bank), si = Math.sin(bank)
  function point(u, v, depth) {
    const dx = -depth * unit, dy = -v * unit
    return [x + dx * co - dy * si, y + dy * co + dx * si, z + (mid - u) * unit]
  }
  for (const { rings, offset, d, color, edge } of panels) {
    for (const center of offset ? [offset, -offset] : [0]) {
      m.solid(rings.map(([side, path]) =>
        path.map(([u, v]) => point(u, v, center + side * d))), color, edge)
    }
  }
  // One, two, three or four recessed lights identify the slot by shape
  // as well as colour. Keep the lamps inside the original length.
  const [u, v] = sight
  function strip(a, b, left, right, height, color) {
    m.solid([left, right].map(d => [
      point(a, v - 0.01, d), point(b, v - 0.01, d), point(b, v + height, d), point(a, v + height, d),
    ]), color)
  }
  strip(u - 0.17, u + 0.17, -0.21, 0.21, 0.035, palette.dark)
  for (let i = 0; i < count; i++) {
    const a = -0.18 + 0.38 * i / count
    strip(u - 0.12, u + 0.12, a, a + 0.26 / count, 0.065, palette.signal)
  }
}
export const views = 24
export function previewModel(w, turn = null) {
  // Keep the original thumbnail lens. Use one slightly wider lens
  // throughout the turn so even the nearest grip clears the frame.
  const index = turn === null ? 0 : (turn % views + views) % views
  const focal = turn === null ? 825 : 760
  return baked('profile-' + w.name + '-' + focal + '-' + index, () => {
    const m = mesh()
    forge(m, w, 380)
    // Fit the sight and grip before applying the preview lens.
    const ys = m.vertices.map((v) => v[1]),
      lo = Math.min(...ys),
      hi = Math.max(...ys)
    const scale = Math.min(1, 241 / (hi - lo))
    for (const v of m.vertices) {
      v[0] *= scale
      v[1] = (v[1] - (lo + hi) / 2) * scale
      v[2] *= scale
    }
    const yaw = -1.24 + index * 2 * Math.PI / views
    return raster(m, 512, 332, yaw, 0.14, 0, focal, 760)
  })
}
