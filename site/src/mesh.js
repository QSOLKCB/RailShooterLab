// Actor-local software pass. 3DLab's scanline walker and reciprocal depth,
// GameTricks' independent viewmodel lens and angle-indexed impostors.
// All models fit in a sphere in front of the near plane. +Y down, +Z away.
import { Spans } from './spans.js'
import { surface, TAU } from './paint.js'
import { clamp } from './sim.js'
export function mesh() {
  const vertices = [],
    faces = []
  // Convex end caps with optional intermediate bevel rings.
  function solid(rings, color, bevel = color) {
    const base = vertices.length,
      n = rings[0].length,
      last = n * (rings.length - 1)
    vertices.push(...rings.flat())
    const tri = (i, j, k, tint = color) => faces.push([base + i, base + j, base + k, tint])
    for (let i = 1; i < n - 1; i++) {
      tri(0, i, i + 1)
      tri(last, last + i + 1, last + i)
    }
    for (let row = 0; row < last; row += n) {
      const tint = row === 0 || row + n === last ? bevel : color
      for (let i = row; i < row + n; i++) {
        const j = i + 1 === row + n ? row : i + 1
        tri(i, j, n + i, tint)
        tri(j, n + j, n + i, tint)
      }
    }
  }
  function part(x, y, z, w, h, d, color, round = 0) {
    const a = w / 2,
      b = h / 2,
      e = Math.min(a, b) * 0.32
    const path = round
      ? Array.from({ length: round }, (_, i) => [
          a * Math.cos((i * TAU) / round),
          b * Math.sin((i * TAU) / round),
        ])
      : [
          [-a + e, -b],
          [a - e, -b],
          [a, -b + e],
          [a, b - e],
          [a - e, b],
          [-a + e, b],
          [-a, b - e],
          [-a, -b + e],
        ]
    solid(
      [-1, 1].map((sign) => path.map(([u, v]) => [x + u, y + v, z + (sign * d) / 2])),
      color,
    )
  }
  // Convex plates defined in the horizontal (X,Z) or screen (X,Y) plane.
  function plate(color, y, h, ...path) {
    solid(
      [-1, 1].map((d) => path.map(([x, z]) => [x, y + (d * h) / 2, z])),
      color,
    )
  }
  function badge(color, z, h, ...path) {
    solid(
      [-1, 1].map((d) => path.map(([x, y]) => [x, y, z + (d * h) / 2])),
      color,
    )
  }
  return { vertices, faces, part, plate, badge, solid }
}
const spans = new Spans()
const channel = (x) => clamp(Math.round(x), 0, 255)
export function raster(m, w, h, yaw, pitch, bank, focal, distance) {
  const c = surface(w, h),
    pixels = c.createImageData(w, h),
    data = pixels.data
  const zbuf = new Float32Array(w * h)
  const co = Math.cos(yaw),
    si = Math.sin(yaw),
    cb = Math.cos(bank),
    sb = Math.sin(bank),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch)
  const projected = m.vertices.map(([x, y, z]) => {
    const xx = x * cb - y * sb,
      yy = y * cb + x * sb
    const u = xx * co + z * si,
      a = z * co - xx * si
    const v = yy * cp - a * sp,
      q = a * cp + yy * sp,
      iz = 1 / (distance + q)
    return [w / 2 + focal * u * iz - 0.5, h / 2 + focal * v * iz - 0.5, iz, u, v, q]
  })
  for (const [i, j, k, rgb] of m.faces) {
    const a = projected[i],
      b = projected[j],
      e = projected[k]
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      ex = e[0] - a[0],
      ey = e[1] - a[1],
      det = dx * ey - dy * ex
    if (Math.abs(det) < 1e-7) continue
    const p = b[3] - a[3],
      q = b[4] - a[4],
      r = b[5] - a[5],
      u = e[3] - a[3],
      v = e[4] - a[4],
      t = e[5] - a[5]
    let nx = q * t - r * v,
      ny = r * u - p * t,
      nz = p * v - q * u
    const f = -Math.sign(det) / Math.hypot(nx, ny, nz)
    nx *= f
    ny *= f
    nz *= f
    const sky = (1 - ny) * 0.5,
      light = Math.max(0, -nx * 0.45 - ny * 0.76 - nz * 0.47)
    const rim = Math.max(0, nx * 0.88 - ny * 0.55 + nz * 0.3) ** 3
    const spec = Math.max(0, -nx * 0.26 - ny * 0.44 - nz * 0.86) ** 19 * 90
    const unlit = rgb > 0xffffff
    const tone = unlit ? 1 : 0.23 + 0.44 * sky + 0.75 * light
    const red = channel(((rgb >> 16) & 255) * tone + (unlit ? 0 : spec + rim * 126))
    const green = channel(((rgb >> 8) & 255) * tone + (unlit ? 0 : spec + rim * 164 + sky * 5))
    const blue = channel((rgb & 255) * tone + (unlit ? 0 : spec + rim * 199 + sky * 11))
    const dzdx = ((b[2] - a[2]) * ey - (e[2] - a[2]) * dy) / det,
      dzdy = ((e[2] - a[2]) * dx - (b[2] - a[2]) * ex) / det
    spans.set(a[0], a[1], b[0], b[1], e[0], e[1])
    for (let y = Math.max(0, Math.ceil(spans.y)); y <= Math.min(h - 1, spans.bottom); y++) {
      spans.row(y, w)
      let index = y * w + spans.left,
        z = a[2] + (y - a[1]) * dzdy + (spans.left - a[0]) * dzdx
      for (let x = spans.left; x <= spans.right; x++, index++, z += dzdx) {
        if (z <= zbuf[index]) continue
        zbuf[index] = z
        const pos = index * 4
        data[pos] = red
        data[pos + 1] = green
        data[pos + 2] = blue
        data[pos + 3] = 255
      }
    }
  }
  c.putImageData(pixels, 0, 0)
  return c.canvas
}
// Bound the bitmap cache even when reviewing multiple games and orientations.
const bank = new Map()
let used = 0
export function baked(id, build) {
  if (!bank.has(id)) {
    const img = build()
    used += img.width * img.height
    while (used > 6_000_000 && bank.size) {
      const [key, old] = bank.entries().next().value
      used -= old.width * old.height
      bank.delete(key)
    }
    bank.set(id, img)
  }
  return bank.get(id)
}
export function atlasView(angle, count) {
  const index = Math.round((angle * count) / TAU)
  return ((index % count) + count) % count
}
