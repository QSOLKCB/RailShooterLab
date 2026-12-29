import { at, arc, line, panel, poly, text, ink, white, blue, TAU } from './paint.js'
import { clamp, shipY } from './sim.js'

const gold = '#ffdc73', red = '#ff795a'
const labels = { plate: 'PLATE ↑', optic: 'OPTIC', locked: 'LOCKED', courier: '−4 SEC' }
const areas = { shockwave: 'SHOCKWAVE', beam: 'BEAM', sweep: 'SWEEP' }
function tag(c, label, x, y, color) {
  const w = label.length * 11 + 22
  x = clamp(x, w / 2 + 6, 1274 - w / 2)
  panel(c, x - w / 2, y - 14, w, 28, '#090e1cf2', color, 5)
  text(c, label, x, y + 6, 18, color, 'center', true)
}

// Confirmation belongs to a volley. Keep the centre clear for the hardware
// pointer and outline the marks so they survive both a blast and a dark sky.
export function contacts(c, s, reduced) {
  for (const e of s.effects) {
    if (e.kind !== 'contact' || e.volley !== s.shots) continue
    const { x, y, result } = e
    const age = 1 - e.life / e.max
    const r = 26 + (reduced ? 0 : 9 * (1 - age) ** 3)
    at(c, x, y)
    c.globalAlpha = Math.min(1, e.life * 22)
    if (result === 'miss' || result === 'plate') {
      for (const d of [-1, 1]) {
        const a = d * r
        if (result === 'plate') {
          line(c, ink, 12, a, -17, a, 10, d * 9, 22)
          line(c, gold, 6, a, -17, a, 10, d * 9, 22)
        } else {
          line(c, ink, 7, a, 0, a + d * 13, 0)
          line(c, white, 3, a, 0, a + d * 13, 0)
        }
      }
    } else if (result === 'locked') {
      arc(c, 0, -7, 12, ink, 10, 0.5, Math.PI)
      arc(c, 0, -7, 12, blue, 5, 0.5, Math.PI)
      panel(c, -17, -7, 34, 24, ink, blue, 3)
    } else if (result === 'optic') {
      for (const edge of [ink, gold])
        line(c, edge, edge === ink ? 10 : 5, 0, -r, r, 0, 0, r, -r, 0, 0, -r)
      arc(c, 0, 0, 12, white, 3)
    } else {
      const color = result === 'courier' ? red : result === 'supply' ? blue : white
      for (let i = 0; i < 4; i++) {
        c.rotate(TAU / 4)
        line(c, ink, 10, 9, 9, r, r)
        line(c, color, 5, 9, 9, r, r)
      }
    }
    c.restore()
    const label = labels[result]
    if (label) tag(c, label, x, y + 49, result === 'locked' ? blue : result === 'courier' ? red : gold)
  }
}

export function feedback(c, s, pier) {
  const e = s.effects.findLast(e => e.kind === 'defence')
  if (!e) return
  const damage = e.result === 'damage'
  const color = damage ? red : blue
  const label = damage ? (pier ? '−1 ARMOUR' : '−1 HULL') :
    e.result === 'cover' ? 'BLOCKED' : e.result === 'shutter' ? 'SHUTTER' : 'SHIELD'
  const area = areas[e.source]
  // No invented direction for a corridor or a whole-screen shockwave.
  if (!area) {
    const angle = Math.atan2(e.y - e.playerY, e.x - e.playerX)
    at(c, pier ? 640 : s.x, pier ? 600 : shipY(s), 1, angle)
    const r = pier ? 95 : 61
    arc(c, 0, 0, r, ink, 13, 0.11, -0.055 * TAU)
    arc(c, 0, 0, r, color, 7, 0.11, -0.055 * TAU)
    poly(c, ink, r + 3, -18, r + 26, 0, r + 3, 18)
    poly(c, color, r + 5, -12, r + 21, 0, r + 5, 12)
    c.restore()
  }
  tag(c, area ? area + '  ' + label : label, 135, 110, color)
}
