import { arrivals, shipY } from './sim.js'
import { altitude, steering, boltRadius, beamRadius, left, right } from './routes.js'

// A read-only slice of the recorded state. Never feed this recommendation
// into live controls. New shots or a change in altitude invalidate the path.
export function flightPlan(s) {
  if (s.game !== 'star' || s.end) return null
  const threats = arrivals(s)
  // The leading entries correspond one-to-one with live projectiles.
  s.bolts.forEach((b, index) => {
    if (b.mine) threats[index].mine = true
  })
  const plan = steering(s.x, shipY(s), threats)
  return plan && { ...plan, threats, vertical: altitude(s.x, shipY(s), threats) }
}

function svg(tag, attributes) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value)
  return el
}

// Rows are actual arrival samples. Keep simultaneous hits on the same row.
// Draw only the horizontal section intersecting the current hull altitude.
export function chart(parent, s, plan) {
  if (!plan) return
  const { threats, path, wait, stay } = plan
  const info = document.createElement('div')
  info.className = 'routeNote'
  info.textContent = 'Level flight · ' + (!path ? 'No horizontal path found' : stay ?
    'Hold position' : wait ? 'Start steering within ' + wait + ' ticks' : 'Steer now')
  const first = path?.find(p => p.x !== s.x)
  if (first) info.textContent += ' · ' + (first.x > s.x ? 'Right' : 'Left') +
    ' to x ' + Math.round(first.x) + ' by +' + first.ticks
  const vertical = plan.vertical
  if (!path && vertical.path) {
    const move = vertical.path.find(p => p.y !== shipY(s))
    if (move) info.textContent += ' · ' + (move.y < shipY(s) ? 'Climb' : 'Dive') +
      ' to hull y ' + Math.round(move.y) + ' by +' + move.ticks
  }
  const times = [...new Set(threats.map(t => t.ticks))].sort((a, b) => a - b)
  const x = value => 66 + (value - left) * 550 / (right - left)
  const y = ticks => 14 + (times.indexOf(ticks) + 1) * 21
  const graph = svg('svg', { viewBox: '0 0 626 ' + (28 + 21 * times.length),
    role: 'img', 'aria-label': info.textContent + '. Impact times in ticks. Red danger spans and cyan steering path.' })
  const line = (ax, ay, bx, by, stroke, width) => graph.append(svg('line', {
    x1: ax, y1: ay, x2: bx, y2: by, stroke, 'stroke-width': width,
  }))
  for (const tick of [0, ...times]) {
    const label = svg('text', { x: 5, y: y(tick) + 5, fill: '#cadaef', 'font-size': 15 })
    label.textContent = tick ? '+' + tick : 'NOW'
    graph.append(label)
    line(x(left), y(tick), x(right), y(tick), '#273649', 3)
  }
  for (const t of threats) {
    const dy = Math.abs(t.y - shipY(s))
    if ((t.horizontal && dy >= beamRadius) || (!t.beam && dy >= boltRadius)) continue
    const span = t.beam ? beamRadius : Math.sqrt(boltRadius ** 2 - dy ** 2)
    const lo = t.horizontal ? left : Math.max(left, t.x - span)
    const hi = t.horizontal ? right : Math.min(right, t.x + span)
    if (lo < hi) line(x(lo), y(t.ticks), x(hi), y(t.ticks), '#ff7459', 10)
  }
  let previous = { x: s.x, ticks: 0 }
  for (const target of [previous, ...(path ?? [])]) {
    const ticks = target.ticks
    line(x(previous.x), y(previous.ticks), x(target.x), y(ticks), '#62ecff', 3)
    graph.append(svg('circle', { cx: x(target.x), cy: y(ticks), r: 4, fill: '#ecffff' }))
    previous = target
  }
  parent.prepend(info, graph)
}
