// Presentation only. A cold seek and a live frame use the same origin,
// age and velocities. No retained particles or simulation RNG.
import { at, arc, box, disc, glow, line, seed, TAU, white } from './paint.js'

export function sparksPerBlast(effects) {
  let count = 0
  for (const e of effects) if (e.kind === 'explosion' && !e.fuel) count++
  return count ? Math.min(24, Math.floor(96 / count)) : 0
}

// Project light onto the deck before actors occlude it. Keep the pool on
// the sight plane, independent of the shaken background and camera zoom.
export function spill(c, effects) {
  for (const e of effects) {
    if (e.kind !== 'explosion') continue
    at(c, e.x, Math.max(478, e.y + 68 * e.size), e.size)
    c.globalAlpha = (e.life / e.max) ** 2
    c.scale(1, 0.43)
    glow(c, 0, 0, 220, '#ff5420')
    glow(c, 0, 18, 106, '#ffb535')
    for (let i = 0; i < 12; i++) {
      const w = 72 - i * 5
      box(c, 23 * Math.sin(i * 9) - w / 2, 16 * i, w, 5, '#ffef918f')
    }
    c.restore()
  }
}

export function explosion(c, e, pier, reduced, sparks) {
  const { x, y, size } = e
  const t = 1 - e.life / e.max
  // Tank casings have their own ground impact and fragments.
  if (e.fuel || reduced) {
    arc(c, x, y, reduced ? 35 : 20 + 123 * Math.sqrt(t), '#ffce4b', 5)
    glow(c, x, y, 59, '#ff6424')
    return
  }
  const rand = seed(Math.round(x * 997 + y * 31))
  const wave = Math.sqrt(t)
  at(c, x, y, size)
  glow(c, 0, 0, 156, pier ? '#ff4114' : '#fb4e33')
  if (pier) {
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 + rand()
      const u = Math.cos(a) * 40 * wave, v = Math.sin(a) * 40 * wave - t * 48
      disc(c, u, v, 16 + 18 * t, '#311c2e8a')
      glow(c, u, v + 12, 28, '#f6541e')
      c.save()
      c.globalAlpha *= (1 - t) ** 3
      disc(c, u, v, 16 + 18 * t, '#ffdc68')
      c.restore()
    }
  } else {
    // Edge-on plasma front. No gravity in orbit.
    c.save()
    c.scale(1, 0.26)
    arc(c, 0, 0, 16 + 192 * wave, '#96ffff', 4)
    glow(c, 0, 0, 218, '#48baff')
    c.restore()
  }
  arc(c, 0, 0, 8 + wave * 95, '#ffdf76aa', 3)
  for (let i = 0; i < sparks; i++) {
    const a = rand() * TAU, speed = 65 + 175 * rand()
    const vx = Math.cos(a) * speed, vy = Math.sin(a) * speed
    const u = vx * t, v = vy * t + (pier ? 107 * t * t : 0)
    const length = 0.05 + rand() * 0.1
    line(c, i % 4 ? '#ffb22e' : '#342039', 3 + rand() * 4, u, v,
      u - vx * length, v - (vy + (pier ? 214 * t : 0)) * length)
    disc(c, u, v, 2.3, white)
  }
  const heat = (1 - t) ** 2
  glow(c, 0, 0, 98 * heat, '#fff998')
  disc(c, 0, 0, 44 * heat, white)
  c.restore()
}
