// Drawing primitives shared by the two cabinets. The sprites use local coordinates.
export const TAU = Math.PI * 2
export const ink = '#101520',
  blue = '#64edff',
  hot = '#ff5729',
  white = '#fff6de'
export function seed(n) {
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296
}
export function surface(w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas.getContext('2d')
}
export function box(c, x, y, w, h, color) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}
export function poly(c, color, ...pts) {
  c.fillStyle = color
  c.beginPath()
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1])
  c.closePath()
  c.fill()
}
export function line(c, color, width, ...pts) {
  c.strokeStyle = color
  c.lineWidth = width
  c.beginPath()
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1])
  c.stroke()
}
export function disc(c, x, y, r, color, ry = r) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, r, ry, 0, 0, TAU)
  c.fill()
}
export function arc(c, x, y, r, color, width, part = 1, start = -Math.PI / 2) {
  c.strokeStyle = color
  c.lineWidth = width
  c.beginPath()
  c.arc(x, y, r, start, start + TAU * part)
  c.stroke()
}
export function ramp(c, y, h, ...colors) {
  let g = c.createLinearGradient(0, y, 0, y + h)
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
  return g
}
export function glow(c, x, y, r, color) {
  let g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  box(c, x - r, y - r, 2 * r, 2 * r, g)
}
export function text(c, str, x, y, size, color = white, align = 'center', mono = false) {
  c.textAlign = align
  c.fillStyle = color
  c.font = mono ? 'bold ' + size + 'px monospace' : size + 'px Russo, sans-serif'
  c.fillText(str, x, y)
}
export function at(c, x, y, k = 1, a = 0) {
  c.save()
  c.translate(x, y)
  c.rotate(a)
  c.scale(k, k)
}
export function stripes(c, x, y, w, h, color, step) {
  for (let j = 0; j < w - step; j += step)
    poly(
      c,
      color,
      x + j,
      y + h,
      x + j + h * 0.5,
      y,
      x + j + step * 0.5 + h * 0.5,
      y,
      x + j + step * 0.5,
      y + h,
    )
}
export function panel(c, x, y, w, h, fill, edge, r = 6) {
  poly(
    c,
    fill,
    x + r,
    y,
    x + w - r,
    y,
    x + w,
    y + r,
    x + w,
    y + h - r,
    x + w - r,
    y + h,
    x + r,
    y + h,
    x,
    y + h - r,
    x,
    y + r,
  )
  if (edge) line(c, edge, 2, x, y + r, x + r, y, x + w - r, y, x + w, y + r)
}

// Two views suffice for a paired review. Only cache complete panoramas
// at game resolutions, before camera motion, lighting transients and actors.
const backgrounds = new Map()
export function backdrop(c, id, variant, paint, x = 0, y = 0, w = 1280, h = 720) {
  const img = document.getElementById(id)
  const width = Math.round(w * c.canvas.width / 1280)
  const height = Math.round(h * c.canvas.height / 720)
  if (!img.complete || !img.naturalWidth || width * height > 1760 * 990) {
    at(c, x, y)
    paint(c)
    c.restore()
    return
  }
  const key = [id, variant, width, height].join('/')
  if (!backgrounds.has(key)) {
    if (backgrounds.size === 2) backgrounds.delete(backgrounds.keys().next().value)
    const layer = surface(width, height)
    layer.scale(width / w, height / h)
    paint(layer)
    backgrounds.set(key, layer.canvas)
  }
  c.drawImage(backgrounds.get(key), x, y, w, h)
}

// Four distant environment plates per atlas. Sample inside the seam by
// three texels, leaving space around the view for lateral parallax.
export function horizon(c, id, tile, dx, dy) {
  const img = document.getElementById(id)
  if (!img.naturalWidth || !img.complete) {
    box(c, -64 + dx, -36 + dy, 1408, 792, ramp(c, 0, 720, '#0b1631', '#49576d', '#162032'))
    return
  }
  const w = img.naturalWidth / 2,
    h = img.naturalHeight / 2
  c.drawImage(
    img,
    w * (tile % 2) + 3,
    h * Math.floor(tile / 2) + 3,
    w - 6,
    h - 6,
    -64 + dx,
    -36 + dy,
    1408,
    792,
  )
}
