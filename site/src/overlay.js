import { port } from './guardians.js'
import { W, H, tall, targetRadius, boltRadius, landing, shipY, vulnerable } from './sim.js'
import { line, text, arc, blue, white } from './paint.js'
import { pressure, drum, tankReach } from './pump.js'

// Draw only on review canvases, above the HUD and outside camera shake.
export function overlay(c, s) {
  c.save()
  c.scale(c.canvas.width / W, c.canvas.height / H)
  const valve = pressure(s)
  if (valve) {
    const tank = s.targets.find(t => t.kind === 'X')
    if (tank.age >= 0 && (tank.hp || valve === 'primed')) {
      const origin = tank.hp ? tank : drum
      c.save()
      c.beginPath()
      c.rect(0, 140, W, 475)
      c.clip()
      c.setLineDash([9, 9])
      arc(c, origin.x, origin.y, tank.hp ? tankReach : drum.reach, '#ffe576', 3)
      c.restore()
    }
  }
  const labels = []
  for (const t of s.targets) {
    if (!t.hp) continue
    const radius = targetRadius(s, t)
    const color = vulnerable(t) ? '#ffe576' : '#acb8d2'
    c.strokeStyle = color
    c.lineWidth = 3
    if (!vulnerable(t)) c.setLineDash([8, 6])
    c.beginPath()
    c.ellipse(t.x, t.y, radius, radius * (tall(t) ? 1.44 : 1), 0, 0, Math.PI * 2)
    c.stroke()
    c.setLineDash([])
    if (tall(t) && t.kind !== 'X') {
      const y = t.y - t.r * 0.52
      const half = radius * Math.sqrt(1 - ((t.y - y) / (1.44 * radius)) ** 2)
      line(c, color, 2, t.x - half, y, t.x + half, y)
    }
    if (valve && t.neutral && t.age >= 0) continue // the pips and valve already label these targets
    const label = t.age < 0 ? 'WAIT' : t.shielded ? 'LOCK' :
      t.kind === 'R' && t.charge < 0.55 ? 'PLATE' : (s.boss ? port(t) : t.kind) + ' · ' + t.hp
    let y = t.y
    while (labels.some(p => Math.abs(p.x - t.x) < 124 && Math.abs(p.y - y) < 23)) y += 24
    labels.push({ x: t.x, y })
    text(c, label, t.x + 1, y + 7, 19, '#060912', 'center', true)
    text(c, label, t.x, y + 6, 19, white, 'center', true)
  }
  if (s.game === 'star') {
    line(c, blue, 2, s.x, s.y, s.x, shipY(s))
    arc(c, s.x, shipY(s), boltRadius, blue, 3)
    if (!s.end) for (const b of s.bolts) {
      const hit = landing(s, b)
      line(c, '#ffb8a0', 2, b.x, b.y, hit.x, hit.y)
      arc(c, hit.x, hit.y, boltRadius, '#ff9269', 3)
      text(c, '+' + hit.ticks, b.x, b.y - 26, 20, white, 'center', true)
    }
  }
  arc(c, s.x, s.y, 8, white, 3)
  c.restore()
}
