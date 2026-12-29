import { shipY } from './sim.js'
import { flightPlan } from './flight-plan.js'
import { exposure, repair, top, bottom } from './envelope.js'
import { left, right, stride, climb, beamRadius, boltRadius, repairRadius } from './routes.js'
import { blue, white, ink, line, disc, arc, box } from './paint.js'
import { manoeuvres } from './examples.js'

const $ = id => document.getElementById(id)

// This is the region of reachable hull centres. A prior firing command,
// target position or forward sight never becomes a collision point.
function scope(c, s, trail, plan, ring, horizon) {
  const x = s.x, y = shipY(s)
  c.setTransform(1, 0, 0, 1, -left, -top)
  box(c, left, top, right - left, bottom - top, '#050b15')
  for (let u = 140; u < right; u += 100) line(c, '#213648', 2, u, top, u, bottom)
  for (let v = 250; v < bottom; v += 50) line(c, '#213648', 2, left, v, right, v)
  if (horizon) {
    const dx = stride * horizon, dy = climb * horizon
    box(c, x - dx, y - dy, dx * 2, dy * 2, '#26afff33')
  }
  for (const hit of plan?.threats ?? []) {
    const near = hit.ticks === horizon
    const color = hit.mine ? '#fda8fb' : '#ff854e'
    const fill = near ? color + '8f' : color + '30'
    if (hit.beam) {
      const a = hit.horizontal ? left : hit.x - beamRadius
      const b = hit.horizontal ? hit.y - beamRadius : top
      const w = hit.horizontal ? right - left : beamRadius * 2
      const h = hit.horizontal ? beamRadius * 2 : bottom - top
      box(c, a, b, w, h, fill)
      c.strokeStyle = color
      c.lineWidth = 4
      c.strokeRect(a, b, w, h)
    } else {
      disc(c, hit.x, hit.y, boltRadius, fill)
      arc(c, hit.x, hit.y, boltRadius, color, near ? 8 : 4)
      if (hit.mine) arc(c, hit.x, hit.y, boltRadius - 13, color, 5)
    }
  }
  if (ring) {
    arc(c, ring.x, ring.y, repairRadius, '#76ffbe', 6)
    line(c, '#76ffbe', 8, ring.x - 17, ring.y, ring.x + 17, ring.y)
    line(c, '#76ffbe', 8, ring.x, ring.y - 17, ring.x, ring.y + 17)
  }
  const start = Math.max(0, Math.ceil((s.ticks - 120) / 4))
  let u = trail[start * 2], v = trail[start * 2 + 1]
  for (let i = start + 1; i * 4 <= s.ticks; i++) {
    const a = trail[i * 2], b = trail[i * 2 + 1]
    line(c, blue, 6, u, v, a, b)
    if (!(i % 5)) disc(c, a, b, 8, blue)
    u = a
    v = b
  }
  line(c, blue, 6, u, v, x, y)
  if (horizon) {
    c.strokeStyle = blue
    c.lineWidth = 4
    c.strokeRect(x - horizon * stride, y - horizon * climb, 2 * horizon * stride, 2 * horizon * climb)
  }
  disc(c, x, y, 9, ink)
  disc(c, x, y, 6, white)
}

function heading(path, axis, origin) {
  if (!path) return 'No arrivals'
  if (!path.path) return 'No route found'
  if (path.stay) return 'Clear at rest'
  const first = path.path.find(p => p[axis] !== origin)
  const name = axis === 'x' ? ['Left', 'Right'] : ['Climb', 'Dive']
  return name[Number(first[axis] > origin)] + (path.wait ? ' within ' + path.wait + (path.wait === 1 ? ' tick' : ' ticks') : ' now')
}

function card(parent, lane) {
  const pane = document.createElement('div')
  pane.className = 'scope'
  pane.innerHTML = '<canvas role="img"></canvas><div><strong></strong><output></output><output></output><output></output></div>'
  parent.append(pane)
  const canvas = pane.querySelector('canvas')
  canvas.width = right - left
  canvas.height = bottom - top
  const c = canvas.getContext('2d')
  const title = pane.querySelector('strong')
  const [status, horizontal, vertical] = pane.querySelectorAll('output')
  return () => {
    const s = lane.state
    const plan = flightPlan(s), ring = repair(s)
    const first = plan?.threats.reduce((a, b) => a.ticks <= b.ticks ? a : b)
    const pickup = ring && (!first || ring.ticks < first.ticks)
    const horizon = pickup ? ring.ticks : first?.ticks
    scope(c, s, lane.trail, plan, ring, horizon)
    const bank = Math.round(s.bank * 100)
    title.textContent = lane.id + ' · Bank ' + (bank ? (bank > 0 ? 'R ' : 'L ') + Math.abs(bank) + '%' : 'level')
    let label = s.end ? 'Flight ended' : 'No committed threat'
    if (pickup) label = 'Repair +' + horizon + ' · ' + (ring.inside ? 'in range' :
      ring.wait == null ? 'out of reach' : ring.wait ? 'move within ' + ring.wait + (ring.wait === 1 ? ' tick' : ' ticks') : 'move now')
    else if (first) {
      const hits = plan.threats.filter(t => t.ticks === horizon)
      const margin = Math.min(...hits.map(t => exposure(s, t).distance))
      const name = hits.length > 1 ? 'Group' : first.beam ? first.horizontal ? 'Sweep' : 'Beam' : first.mine ? 'Mine' : 'Bolt'
      label = name + ' +' + horizon + ' · ' + Math.abs(margin).toFixed(1) + (margin < 0 ? ' inside' : ' clear')
    }
    status.textContent = label
    horizontal.textContent = 'Level · ' + heading(plan, 'x', s.x)
    vertical.textContent = 'Altitude · ' + heading(plan?.vertical, 'y', shipY(s))
    canvas.setAttribute('aria-label', title.textContent + '. ' + label + '. Hull at ' +
      Math.round(s.x) + ', ' + Math.round(shipY(s)))
  }
}

// A chapter is a measured part of the recording. A route is a forecast
// from this tick alone. Neither advances the reader or takes control.
export function instruments(lanes, jump, button) {
  const select = $('leg'), tracks = $('tracks')
  select.onchange = null
  select.replaceChildren(new Option('Jump to flight segment…', ''))
  tracks.replaceChildren()
  $('legMarks').replaceChildren()
  $('legStats').textContent = ''
  const choices = []
  for (const lane of lanes) for (const event of lane.flight ?? []) {
    const { start, name } = event
    select.add(new Option(lane.id + ' · ' + start + ' · ' + name, choices.length))
    choices.push(event)
  }
  select.onchange = () => {
    $('legMarks').replaceChildren()
    $('legStats').textContent = ''
    if (!select.value) return
    const e = choices[Number(select.value)]
    button('legMarks', 'Start', e.start)
    button('legMarks', 'Peak fire', e.busy)
    button('legMarks', 'End', e.end)
    const outside = e.kind === 'beam' ? e.outside + '/' + (e.end - e.start) + ' warning ticks outside · ' : ''
    $('legStats').textContent = e.kind === 'formation' ? 'Peak projectiles · ' + e.peak : outside + e.result
    jump(e.start)
  }
  const cards = lanes.filter(l => l.flight).map(l => card(tracks, l))
  return () => {
    if ($('envelope').open) for (const draw of cards) draw()
  }
}

export function lessons(load) {
  for (const [key, name] of Object.entries(manoeuvres)) {
    const button = document.createElement('button')
    button.textContent = name
    button.dataset.flight = key
    button.onclick = () => load(key)
    $('lessons').append(button)
  }
}
