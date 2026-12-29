// Horizontal steering at the current hull altitude. Only committed arrivals
// matter. Travel between them is free because bolts collide on the final tick.
// Keep a pixel of clearance for the steering trace at tangent boundaries.
export const left = 70, right = 1210, stride = 9
export const sightTop = 86, sightBottom = 492, sightLead = 136, climb = 8
export const boltRadius = 48, beamRadius = 91, repairRadius = 112
const level = { min: left, max: right, speed: stride }
const vertical = { min: sightTop + sightLead, max: sightBottom + sightLead, speed: climb }

function expand(bands, distance, { min, max }) {
  const merged = []
  for (const [lo, hi] of bands) {
    const a = Math.max(min, lo - distance), b = Math.min(max, hi + distance)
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
export function route(x, y, threats, wait = 0, axis = level) {
  let bands = [[x, x]], elapsed = 0
  const layers = []
  for (const hit of threats.slice().sort((a, b) => a.ticks - b.ticks)) {
    bands = expand(bands, axis.speed * Math.max(0, hit.ticks - Math.max(wait, elapsed)), axis)
    if (hit.horizontal) {
      if (Math.abs(hit.y - y) < beamRadius + 1) return null
    } else if (hit.beam || Math.abs(y - hit.y) < boltRadius + 1) {
      const radius = hit.beam ? beamRadius + 1 : Math.sqrt((boltRadius + 1) ** 2 - (y - hit.y) ** 2)
      bands = exclude(bands, hit.x - radius, hit.x + radius)
    }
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

// Latest whole-tick pause before a certified path must begin. Reachable
// sets shrink monotonically as the start is postponed.
export function steering(x, y, threats, axis = level) {
  if (!threats.length) return null
  const path = route(x, y, threats, 0, axis)
  if (!path) return { path: null }
  if (path.every(p => p.x === x)) return { path, stay: true }
  let lo = 0, hi = path.at(-1).ticks
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2)
    if (route(x, y, threats, mid, axis)) lo = mid
    else hi = mid
  }
  return { path: route(x, y, threats, lo, axis), wait: lo }
}

// Exchange axes for a climb or dive at fixed X. A lane beam now cuts
// the entire route when inside it. A sweep leaves two altitude bands.
export function altitude(x, y, threats) {
  const alongY = threats.map(t => ({
    ticks: t.ticks, x: t.y, y: t.x, beam: t.beam, horizontal: t.beam && !t.horizontal,
  }))
  const plan = steering(y, x, alongY, vertical)
  if (plan?.path) plan.path = plan.path.map(({ ticks, x }) => ({ ticks, y: x }))
  return plan
}
