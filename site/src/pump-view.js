// Pump Station machinery. Every pose is a function of the displayed tick.
// Fragments settle on the dock and never enter collision or replay storage.
import { at, arc, box, disc, glow, line, panel, poly, seed, stripes, text, blue, ink, white, TAU } from './paint.js'
import { drum, fuseTicks, pressure, remaining } from './pump.js'

const ember = '#ff7635', yellow = '#ffda63', steel = '#8296ab'

export function casing(c, t) {
  if (t.hp === 1) {
    poly(c, '#5d271e', -32, -40, -4, -28, -9, -10, 19, 22, 33, 27, 33, 44, -32, 34)
    line(c, ink, 12, -31, -35, -5, -13, -17, 1, 9, 9, 2, 19, 32, 31)
    line(c, yellow, 4, -31, -35, -5, -13, -17, 1, 9, 9, 2, 19, 32, 31)
    glow(c, -12, 0, 41, ember)
  }
  panel(c, -45, -84, 90, 20, ink, steel, 4)
  for (let i = 0; i < 2; i++) box(c, -38 + 41 * i, -79, 35, 10, i < t.hp ? yellow : '#49333a')
}

function fragments(c, elapsed, reduced) {
  const rand = seed(411)
  for (let i = 0; i < 14; i++) {
    const v = 160 + rand() * 235
    // Positive root of -v*t + g*t²/2 = floor height.
    const rest = (v + Math.sqrt(v * v + 2 * 1040 * 52)) / 1040
    const t = reduced ? rest : Math.min(rest, elapsed)
    const x = (i % 2 ? 1 : -1) * (51 + rand() * 145) * t
    const y = -v * t + 520 * t * t
    at(c, x, y, 0.55 + rand() * 0.7, t < rest ? i + t * 9 : rand() - 0.5)
    poly(c, i % 3 ? '#352535' : '#ac5534', -11, 4, -4, -6, 12, -3, 5, 6)
    line(c, t < rest ? yellow : steel, 2, -11, 4, -4, -6, 12, -3)
    c.restore()
  }
}

export function manifold(c, s, reduced) {
  const state = pressure(s)
  if (!state) return
  const live = state === 'primed'
  const tank = s.targets.find(t => t.kind === 'X')
  if (!tank || tank.age < 0) return
  at(c, drum.x, drum.y)
  const pipe = [39, 21, 69, 21, 84, 38, tank.x - drum.x, 38]
  line(c, ink, 21, ...pipe)
  line(c, steel, 13, ...pipe)
  line(c, live ? yellow : '#435066', 7, ...pipe)
  for (let x = 93; x < 164; x += 31) line(c, ink, 5, x, 27, x, 49)
  disc(c, 0, 55, 83, '#101522bd', 17)
  if (state === 'spent') {
    const age = (s.ticks - s.pump.burstTick) / 120
    fragments(c, age, reduced)
    poly(c, ink, -48, 44, -54, -15, -20, 19, 10, -7, 24, 16, 52, -11, 46, 44)
    line(c, ember, 4, -54, -15, -20, 19, 10, -7, 24, 16, 52, -11)
    if (age < 1) {
      c.globalAlpha = 1 - age
      for (let j = 0; j < 5; j++) {
        const drift = reduced ? 0 : age * 93
        disc(c, 20 * Math.sin(j * 5) - drift / 4, -j * 10 - drift, 18 + j * 5, '#271d2bbf')
      }
    }
  } else {
    panel(c, -43, -47, 86, 97, '#374253', steel, 13)
    for (const d of [-1, 1]) {
      box(c, d * 43 - 5, -29, 10, 62, ink)
      box(c, d * 43 - 4, -28, 6, 39, steel)
    }
    disc(c, 0, 0, 43, ink)
    const trim = live ? blue : s.pump.ventTick ? '#45768a' : steel
    arc(c, 0, 0, 34, trim, 6)
    for (let j = 0; j < 5; j++) {
      at(c, 0, 0, 1, TAU * j / 5)
      line(c, trim, 7, 0, 0, 0, -33)
      c.restore()
    }
    disc(c, 0, 0, 13, trim)
    disc(c, 0, 0, 7, ink)
    if (live) {
      arc(c, 0, 0, 50, ink, 10)
      arc(c, 0, 0, 50, yellow, 7, remaining(s) / fuseTicks)
      panel(c, -61, -93, 122, 32, ink, blue)
      text(c, 'VENT', 0, -69, 23, blue)
      glow(c, 0, 0, 53, blue)
    }
  }
  panel(c, -51, 39, 102, 19, ink, steel, 3)
  stripes(c, -45, 44, 96, 10, live ? yellow : steel, 16)
  c.restore()
}

export function shutter(c, s, reduced) {
  const state = pressure(s)
  if (state !== 'raised' && state !== 'used') return
  const up = state === 'raised'
  const elapsed = s.ticks - (up ? s.pump.ventTick : s.pump.blockTick)
  if (!up && elapsed > 48) return
  const progress = reduced ? 1 : Math.min(1, elapsed / 10)
  const lift = up ? 1 - (1 - progress) ** 2 : 1 - progress
  at(c, 410, 672 - 105 * lift)
  panel(c, -170, 0, 340, 205, '#172435', steel, 16)
  panel(c, -158, 9, 316, 52, '#2b4055', up ? blue : ember)
  for (const d of [-1, 1]) {
    const x = d * 128
    for (const dx of [-23, 23]) disc(c, x + dx, 34, 4, ink)
    stripes(c, x - 15, 25, 44, 17, up ? blue : steel, 16)
  }
  text(c, up ? 'SHUTTER  /  1' : 'SHUTTER SPENT', 0, 42, 20, up ? blue : white)
  if (!up) {
    disc(c, 0, 4, 19, ink, 12)
    line(c, ember, 4, -20, 1, 0, 12, 18, 0)
  }
  c.restore()
}
