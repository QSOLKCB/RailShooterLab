// wmf-art/1 profile extrusion adapted from handoff/002A/model.py.
// X points towards the stock, Y up. A positive depth offset means a
// mirrored pair. Our local camera looks down +Z with Y down.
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
const profiles = new Map()
function profile(w) {
  if (!profiles.has(w.name)) {
    const shapes = parts[w.name].map(expand)
    const xs = shapes.flatMap((shape) => shape[3].map((p) => p[0]))
    const lo = Math.min(...xs),
      hi = Math.max(...xs)
    profiles.set(w.name, { shapes, lo, hi })
  }
  return profiles.get(w.name)
}
// Centre the length about the mount so all barrels end at z + length/2.
export function forge(m, w, length, x = 0, y = 0, z = 0, bank = 0) {
  const { shapes, lo, hi } = profile(w)
  const unit = length / (hi - lo),
    mid = (hi + lo) / 2
  const co = Math.cos(bank),
    si = Math.sin(bank)
  const palette = {
    coat:
      { 'Tern P4': 0xe3dfcc, 'Swift S6': 0x4f7991, 'Heron H8': 0xd16432, 'Peregrine S9': 0x9394b4 }[
        w.name
      ] ?? 0xb1c7d7,
    edge: 0x84959b,
    ink: 0x303d48,
    dark: 0x101821,
    steel: 0xbccdd1,
    rubber: 0x20282e,
    white: 0x1ffffff,
    signal: 0x1000000 + parseInt(w.color.slice(1), 16),
  }
  for (const [role, offset, d, path] of shapes) {
    for (const center of offset ? [offset, -offset] : [0]) {
      m.solid(
        [-0.5, 0.5].map((side) =>
          path.map(([u, v]) => {
            const dx = -(center + side * d) * unit,
              dy = -v * unit
            return [x + dx * co - dy * si, y + dy * co + dx * si, z + (mid - u) * unit]
          }),
        ),
        palette[role],
      )
    }
  }
}
export function previewModel(w) {
  return baked('profile-' + w.name, () => {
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
    return raster(m, 512, 332, -1.24, 0.14, 0, 825, 760)
  })
}
