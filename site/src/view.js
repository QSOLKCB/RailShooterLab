import { drawDock, foreground } from './dock.js'
import { drawOrbit } from './orbit.js'
import {
  at,
  arc,
  poly,
  line,
  box,
  disc,
  text,
  ramp,
  seed,
  glow,
  panel,
  ink,
  hot,
  blue,
  white,
  TAU,
} from './paint.js'
import { stops, sectors, W, H, shipY, pick, clamp } from './sim.js'

function markers(c, s, pier) {
  if (s.boss) {
    const { x, y, shields } = s.boss,
      color = shields ? blue : '#ff5721'
    disc(c, x, y, 80, '#0d1424')
    glow(c, x, y, 85, color)
    arc(c, x, y, 66, color, 4, 0.74, s.time * 3)
    arc(c, x, y, 54, color, 6, 0.82, -s.time * 2)
    if (shields) {
      panel(c, x - 17, y - 4, 34, 25, blue, white)
      arc(c, x, y - 4, 11, white, 5, 0.5, Math.PI)
    } else disc(c, x, y, 33, white)
  }
  for (const t of s.targets) {
    if (!t.hp || t.age < 0 || t.neutral || t.shielded) continue
    const { x, y, r } = t
    if (s.boss && !pier && t.side) {
      disc(c, x, y, 60, '#15233c')
      arc(c, x, y, 50, '#788897', 6)
      glow(c, x, y, 55, '#ff4718')
      disc(c, x, y, 24, '#ffe682')
      disc(c, x, y, 14, white)
    }
    if (t.blink > 0) glow(c, x, y, r * 1.35, '#fffbe3')
    if (pier || s.boss) {
      const late = t.charge > 0.68,
        color = late ? '#ff3c21' : '#ffc360'
      const R = r + 15 + (1 - t.charge) * 10
      arc(c, x, y, R, '#0d0e178f', 6)
      arc(c, x, y, R, color, 5, t.charge)
      for (let i = 0; i < 4; i++) arc(c, x, y, R, color, 3, 0.038, (i * TAU) / 4 - 0.12)
      if (late) {
        disc(c, x, y - R, 14, '#f1301c')
        text(c, '!', x, y - R + 8, 22)
      }
    }
    if (s.boss || t.max > 2) {
      box(c, x - r * 0.59, y + r + 21, r * 1.18, 7, ink)
      box(c, x - r * 0.59, y + r + 21, (r * 1.18 * t.hp) / t.max, 5, '#ff6c38')
    }
  }
}
function effects(c, s, pier) {
  for (const e of s.effects) {
    const { x, y } = e,
      t = 1 - e.life / e.max
    c.save()
    c.globalAlpha = Math.min(1, (1 - t) * 2)
    if (e.kind === 'beam') {
      box(c, x - 91, 0, 182, H, '#ff3a22b0')
      box(c, x - 66 * (1 - t), 0, 132 * (1 - t), H, '#ffe072ce')
      box(c, x - 36 * (1 - t), 0, 72 * (1 - t), H, white)
    } else if (e.kind === 'text') {
      text(c, e.text, x + 2, y - t * 70 + 2, 24, ink)
      text(c, e.text, x, y - t * 70, 24, e.color)
    } else if (e.kind === 'explosion') {
      const rnd = seed(79)
      glow(c, x, y, 165 * e.size, '#ff4317')
      for (let i = 0; i < 26; i++) {
        const a = rnd() * TAU,
          r = (18 + rnd() * 175) * e.size * Math.sqrt(t)
        const u = Math.cos(a) * r,
          v = Math.sin(a) * r + t * t * 62
        line(c, i % 3 ? '#ffce4b' : ink, 6 * rnd() + 1, x + u, y + v, x + u * 0.81, y + v * 0.81)
      }
      arc(c, x, y, 8 + Math.sqrt(t) * 95 * e.size, '#ffdf76', 4)
      disc(c, x, y, (1 - t) * e.size * 41, white)
    } else if (e.kind === 'incoming') {
      line(c, '#ff4b2b', 13, x, y, 640, 670)
      line(c, white, 4, x, y, 640, 670)
      glow(c, x, y, 160, '#ff4e1e')
    } else if (e.kind === 'shot') {
      const emit = (ox, oy) => {
        line(c, e.color, 7, ox, oy, x, y)
        line(c, white, 2, ox, oy, x, y)
      }
      if (pier) emit(782 + (x - 640) * 0.28, 548 + (y - 350) * 0.09)
      else for (const d of [-1, 1]) emit(s.x + d * 103, shipY(s) + d * s.bank * -47)
      glow(c, x, y, 42, e.color)
    }
    c.restore()
  }
}
const dark = '#090e1ce0'
function hud(c, s, pier) {
  const tint = pier ? '#ff8547' : blue
  const stage = pier ? stops[s.stage] : sectors[s.stage]
  box(c, 0, 0, W, 115, ramp(c, 0, 115, '#050815e6', '#05081500'))
  box(c, 0, 608, W, 112, ramp(c, 608, 112, '#05081500', '#050815cf'))
  panel(c, 27, 22, 215, 62, dark, tint)
  text(c, String(s.score).padStart(6, '0'), 47, 65, 34, white, 'left')
  text(c, '×' + Math.max(s.combo, 1), 222, 63, 24, tint, 'right')
  if (s.chain) box(c, 36, 77, (197 * s.chain) / 2.7, 3, tint)
  panel(c, 446, 22, 388, 56, dark, tint)
  text(c, '0' + (s.stage + 1) + '  /  ' + stage.toUpperCase(), 640, 58, 24)
  if (s.phase === 'boss' || s.boss) {
    const sum = (k) => s.targets.reduce((n, t) => n + t[k], 0)
    box(c, 450, 73, (380 * sum('hp')) / sum('max'), 5, hot)
  } else box(c, 450, 73, 380 * (pier ? (s.stage + s.wave / 3) / 5 : Math.min(1, s.time / 68.55)), 5, tint)
  panel(c, 1008, 22, 207, 62, dark, tint)
  text(c, pier ? 'TIME' : 'WAVE', 1022, 62, 19, '#ccd4e4', 'left', true)
  const main = pier ? s.clock.toFixed(1) : s.stage === 3 ? 'BOSS' : s.wave + ' / 12'
  text(c, main, 1196, 65, 29, pier && s.clock < 10 ? hot : white, 'right')
  panel(c, 27, 628, 282, 65, dark, tint)
  text(c, pier ? 'ARMOUR' : 'HULL', 44, 654, 18, white, 'left', true)
  const w = 245 / s.tune.armour
  for (let i = 0; i < s.tune.armour; i++)
    box(c, 45 + w * i, 665, w - 4, 14, i < s.hp ? (s.hp < 3 ? hot : tint) : '#3e4655')
  if (pier) {
    panel(c, 1001, 628, 244, 65, dark, tint)
    text(c, 'MAG', 1019, 654, 18, white, 'left', true)
    for (let i = 0; i < 10; i++) box(c, 1019 + 21 * i, 664, 17, 14, i < s.ammo ? tint : '#3e4655')
    text(c, s.ammo + ' / 10', 1225, 654, 18, white, 'right', true)
  } else {
    panel(c, 362, 655, 215, 38, dark, tint)
    text(c, 'NOVA  ' + s.bombs, 471, 681, 19, tint)
    panel(c, 600, 655, 258, 38, dark, tint)
    text(
      c,
      s.cooldown ? 'ROLL   ' + s.cooldown.toFixed(1) + 's' : 'ROLL READY',
      729,
      681,
      19,
      s.cooldown ? '#a7afc6' : tint,
    )
  }
  let msg = s.notice ? s.banner : ''
  if (s.time < 4.5) msg = pier ? 'Shoot red   /   Spare teal medics' : 'Hold fire   /   Dodge the red bolts'
  if (s.phase === 'ride' && s.stage === 4) msg = 'Inbound   /   The Warden'
  if (!msg && s.boss && s.boss.shields) msg = 'Destroy both emitters'
  if (msg) {
    panel(c, 380, 92, 520, 43, dark)
    text(c, msg.toUpperCase(), 640, 121, 21, tint)
  }
  if (!s.end && s.cover < 0.5) {
    const x = s.x,
      y = s.y,
      aim = pick(s, x, y)
    const color = s.hit
      ? '#ffffff'
      : aim?.neutral && aim.kind === '+'
        ? '#4fffc8'
        : aim
          ? '#ff5a30'
          : pier
            ? white
            : blue
    const r = (pier ? 19 : 25) + s.kick * 54
    arc(c, x, y, r, ink, 5)
    arc(c, x, y, r, color, 2)
    for (let i = 0; i < 4; i++) {
      at(c, x, y, 1, (i * TAU) / 4)
      line(c, ink, 5, 0, r - 7, 0, r + 9)
      line(c, color, 2, 0, r - 7, 0, r + 9)
      if (s.hit) line(c, white, 4, 6, 6, 17, 17)
      c.restore()
    }
    disc(c, x, y, 4, ink)
    disc(c, x, y, 2.5, color)
  }
}
export function render(c, s, shake = true) {
  c.save()
  c.scale(c.canvas.width / W, c.canvas.height / H)
  const pier = s.game === 'pier'
  const force = shake ? s.flash * 20 + s.kick * 18 : 0
  c.save()
  if (force) {
    c.translate(Math.sin(s.time * 178) * force, Math.sin(s.time * 229) * force)
    c.translate(-10, -6)
    c.scale(1.016, 1.017)
  }
  if (pier) drawDock(c, s)
  else drawOrbit(c, s)
  markers(c, s, pier)
  effects(c, s, pier)
  if (pier) foreground(c, s)
  c.restore()
  if (s.flash > 0) {
    const g = c.createRadialGradient(640, 360, 180, 640, 360, 650)
    g.addColorStop(0, '#fe000000')
    g.addColorStop(1, '#ff1d0bc0')
    c.globalAlpha = clamp(s.flash * 4, 0, 1)
    box(c, 0, 0, W, H, g)
    c.globalAlpha = 1
  }
  hud(c, s, pier)
  c.restore()
}
