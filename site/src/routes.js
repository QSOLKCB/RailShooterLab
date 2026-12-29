// Horizontal steering at the current hull altitude. Only committed arrivals
// matter. Travel between them is free because bolts collide on the final tick.
// Keep a pixel of clearance for the steering trace at tangent boundaries.
export const left = 70, right = 1210, stride = 9
export const boltRadius = 48, beamRadius = 91

function expand(bands, distance) {
  const merged = []
  for (const [lo, hi] of bands) {
    const a = Math.max(left, lo - distance), b = Math.min(right, hi + distance)
    const last = merged.at(-1)
    if (last && last[1] >= a) last[1] = b
    else merged.push([a, b])
  }
  return merged
}

function exclude(bands, a, b) {
  const free = []
  for (const [lo, hi] of bands) {
    if (lo <= a) free.push([lo, Math.min(hi, a)])
    if (hi >= b) free.push([Math.max(lo, b), hi])
  }
  return free
}

// Input times are ticks after the displayed state. A null result means no
// certified horizontal path under these assumptions. Vertical steering,
// rolls, invulnerability, novas and shooting a launcher are excluded.
export function route(x, y, threats, wait = 0) {
  let bands = [[x, x]], elapsed = 0
  const layers = []
  for (const hit of threats.slice().sort((a, b) => a.ticks - b.ticks)) {
    let radius = beamRadius + 1
    if (hit.horizontal) {
      if (Math.abs(hit.y - y) < radius) return null
      continue
    }
    if (!hit.beam) {
      const dy = y - hit.y
      if (Math.abs(dy) >= boltRadius + 1) continue
      radius = Math.sqrt((boltRadius + 1) ** 2 - dy ** 2)
    }
    bands = expand(bands, stride * Math.max(0, hit.ticks - Math.max(wait, elapsed)))
    bands = exclude(bands, hit.x - radius, hit.x + radius)
    if (!bands.length) return null
    elapsed = hit.ticks
    if (layers.at(-1)?.ticks === elapsed) layers.pop()
    layers.push({ ticks: elapsed, bands })
  }
  // Backtrack through reachable sets, including simultaneous impacts.
  const path = []
  let goal = x
  for (let i = layers.length - 1; i >= 0; i--) {
    const layer = layers[i]
    let nearest, distance = Infinity
    for (const [lo, hi] of layer.bands) {
      const at = Math.max(lo, Math.min(hi, goal))
      if (Math.abs(at - goal) < distance) {
        nearest = at
        distance = Math.abs(at - goal)
      }
    }
    path.push({ ticks: layer.ticks, x: nearest })
    goal = nearest
  }
  return path.reverse()
}
