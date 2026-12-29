import { equipped, capacity, credits, maxHP, powers, nextPoint } from './arsenal.js'
import { contacts, feedback } from './impact.js'
import { cannons, muzzle } from './models.js'
import { drawDock, dockActors, foreground } from './dock.js'
import { explosion, sparksPerBlast, spill } from './blast.js'
import { pressure } from './pump.js'
import { drawOrbit, orbitActors, alerts, hullStatus } from './orbit.js'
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
import { stages, bossStage, W, H, shipY, pick, aiming, beamRadius, clamp } from './sim.js'

function core(c, s) {
  if (s.boss) {
    const { x, y, shields } = s.boss,
      color = shields ? blue : '#ff5721'
    disc(c, x, y, 80, '#0d1424')
    for (let j = 0; j < 16; j++) {
      const a = (j * TAU) / 16 + s.time * 0.32
      arc(c, x, y, 75, j % 2 ? '#445069' : '#8390a6', 8, 0.048, a)
      arc(c, x, y, 75, color, 3, 0.012, a)
    }
    glow(c, x, y, 85, color)
    arc(c, x, y, 66, color, 4, 0.74, s.time * 3)
    arc(c, x, y, 54, color, 6, 0.82, -s.time * 2)
    if (shields) {
      panel(c, x - 17, y - 4, 34, 25, blue, white)
      arc(c, x, y - 4, 11, white, 5, 0.5, Math.PI)
    } else disc(c, x, y, 33, white)
  }
}
function markers(c, s, pier, reduced) {
  for (const t of s.targets) {
    if (s.boss && !pier && t.side && t.hp) {
      const { x, y } = t
      disc(c, x, y, 60, '#15233c')
      for (let j = 0; j < 10; j++)
        arc(c, x, y, 55, j % 2 ? '#42587b' : '#aac2dc', 10, 0.08, (j * TAU) / 10 - s.time)
      arc(c, x, y, 50, '#788897', 6)
      glow(c, x, y, 55, '#ff4718')
      disc(c, x, y, 24, '#ffe682')
      disc(c, x, y, 14, white)
    }
    if (t.hp && t.blink > 0) glow(c, t.x, t.y, t.r * 1.35, '#fffbe3')
  }
  contacts(c, s, reduced)
  for (const t of s.targets) {
    if (!t.hp || t.age < 0 || t.neutral || t.shielded) continue
    const { x, y, r } = t
    if (pier || s.boss) {
      const late = t.charge > 0.68,
        color = late ? '#ff3c21' : '#ffc360'
      const R = r + 15 + (1 - t.charge) * 10
      arc(c, x, y, R, '#0d0e178f', 6)
      arc(c, x, y, R, '#0d0e17ed', 10, t.charge)
      arc(c, x, y, R, color, 5, t.charge)
      for (let i = 0; i < 4; i++) arc(c, x, y, R, color, 3, 0.038, (i * TAU) / 4 - 0.12)
      if (t.intent && t.intent.start > s.ticks) {
        for (const dx of [-5, 5]) line(c, '#ffdf80', 6, x + dx, y - R - 9, x + dx, y - R + 9)
      }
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
function effects(c, s, pier, reduced) {
  const sparks = reduced ? 0 : sparksPerBlast(s.effects)
  for (const e of s.effects) {
    if (e.kind === 'shot' && (e.slot !== s.slot || e.volley !== s.shots)) continue
    if (e.kind === 'defence' || e.kind === 'contact' || e.kind === 'rupture') continue
    const { x, y } = e,
      t = 1 - e.life / e.max
    c.save()
    c.globalAlpha = Math.min(1, (1 - t) * 2)
    if (e.kind === 'sweep') {
      box(c, 0, y - beamRadius, W, beamRadius * 2, '#ff4c32ae')
      if (!reduced) box(c, 0, y - 70 * (1 - t), W, 140 * (1 - t), white)
    } else if (e.kind === 'beam') {
      box(c, x - beamRadius, 0, beamRadius * 2, H, '#ff3a22b0')
      if (!reduced) box(c, x - 66 * (1 - t), 0, 132 * (1 - t), H, '#ffe072ce')
      if (!reduced) box(c, x - 36 * (1 - t), 0, 72 * (1 - t), H, white)
    } else if (e.kind === 'text') {
      const rise = reduced ? 0 : t * 70
      text(c, e.text, x + 2, y - rise + 2, 24, ink)
      text(c, e.text, x, y - rise, 24, e.color)
    } else if (e.kind === 'explosion') {
      explosion(c, e, pier, reduced, sparks)
    } else if (e.kind === 'incoming') {
      line(c, '#ff4b2b', 13, x, y, 640, 670)
      line(c, white, 4, x, y, 640, 670)
      glow(c, x, y, 160, '#ff4e1e')
    } else if (e.kind === 'burst') {
      arc(c, x, y, reduced ? e.size : 8 + t * e.size, e.color, 6 * (1 - t))
      glow(c, x, y, e.size, e.color + '59')
    } else if (e.kind === 'link') {
      let ax = e.ox,
        ay = e.oy
      const jitter = seed(reduced ? 1 : 1 + Math.floor(s.time * 25))
      for (let i = 1; i <= 9; i++) {
        const bx = e.ox + ((x - e.ox) * i) / 9 + (i === 9 ? 0 : 24 * jitter() - 12),
          by = e.oy + ((y - e.oy) * i) / 9 + (i === 9 ? 0 : 24 * jitter() - 12)
        line(c, e.color, 8, ax, ay, bx, by)
        line(c, white, 3, ax, ay, bx, by)
        ax = bx
        ay = by
      }
    } else if (e.kind === 'shot') {
      const emit = (ox, oy) => {
        const width = pier ? [6, 4, 10, 8][e.slot] : [5, 4, 7, 11][e.slot]
        if (!reduced && t < 0.5) glow(c, ox, oy, 38, e.color)
        line(c, e.color, width, ox, oy, x, y)
        line(c, white, 2, ox, oy, x, y)
      }
      if (pier) emit(...muzzle(s, reduced))
      else
        for (const d of [-1, 1]) {
          const [dx, dy] = cannons(s, d, reduced)
          emit(s.x + dx, shipY(s) + dy)
        }
      glow(c, x, y, 42, e.color)
    }
    c.restore()
  }
}
const dark = '#090e1ce0'
function cargo(c, s, pier) {
  const { x, y, kind, life } = s.supply
  const { color, symbol, name } = powers[kind]
  const r = pier ? 39 : 58
  at(c, x, y)
  glow(c, 0, 0, r * 1.7, color + '77')
  arc(c, 0, 0, r, ink, 9)
  arc(c, 0, 0, r, color, 5, life / 5)
  poly(c, dark, -30, 0, 0, -30, 30, 0, 0, 30)
  text(c, symbol, 0, 10, 28, color)
  const label = (pier ? 'SHOOT' : 'FLY IN') + '  /  ' + name.toUpperCase()
  const width = label.length * 10 + 26
  panel(c, -width / 2, -r - 38, width, 28, dark, color)
  text(c, label, 0, -r - 18, 16, color, 'center', true)
  c.restore()
}
function loadout(c, s, pier) {
  const w = equipped(s),
    x = pier ? 327 : 903,
    width = pier ? 292 : 342
  const available = credits(s),
    rank = s.ranks.reduce((a, b) => a + b)
  const info = available
    ? 'MOD POINTS  +' + available
    : rank === 6
      ? 'MAX RANK'
      : 'NEXT MOD  ' + s.kills + '/' + nextPoint(s)
  panel(c, x, 628, width, 65, dark, w.color)
  text(c, '0' + (s.slot + 1), x + 16, 656, 22, w.color, 'left')
  text(c, w.name.toUpperCase(), x + 61, 656, 21, white, 'left')
  text(c, info, x + 16, 681, 17, available ? '#ffe176' : '#c1cada', 'left', true)
  for (let i = 0; i < 6; i++) box(c, x + width - 101 + i * 14, 670, 10, 10, i < rank ? w.color : '#455369')
  const active = [
    s.boost ? 'FAST ' + Math.ceil(s.boost) + 's' : '',
    s.shield ? 'SHIELD' : '',
    s.surge ? '×2 ' + Math.ceil(s.surge) + 's' : '',
  ].filter(Boolean)
  if (active.length) {
    panel(c, 27, 587, 282, 34, dark, '#ffe176')
    text(c, active.join('  '), 168, 610, 17, '#ffe176', 'center', true)
  }
}
function hud(c, s, pier, mouse, reduced) {
  const tint = pier ? '#ff8547' : blue
  const stage = stages(s)[s.stage]
  box(c, 0, 0, W, 115, ramp(c, 0, 115, '#050815e6', '#05081500'))
  box(c, 0, 608, W, 112, ramp(c, 608, 112, '#05081500', '#050815cf'))
  panel(c, 27, 22, 215, 62, dark, tint)
  text(c, String(s.score).padStart(6, '0'), 47, 65, 34, white, 'left')
  text(c, '×' + Math.max(s.combo, 1), 222, 63, 24, tint, 'right')
  if (s.chain) box(c, 36, 77, (197 * s.chain) / 2.7, 3, tint)
  if (s.goal && s.phase === 'flight') {
    const ready = s.intercepts >= s.goal,
      color = ready ? '#85ffc6' : s.reserves ? '#ffce55' : blue
    panel(c, 257, 30, 174, 44, dark, color)
    text(
      c,
      ready ? 'QUOTA MET' : 'DOWN ' + s.intercepts + ' / ' + s.goal,
      344,
      59,
      18,
      color,
      'center',
      true,
    )
  }
  panel(c, 446, 22, 388, 56, dark, tint)
  text(c, '0' + (s.stage + 1) + '  /  ' + stage.toUpperCase(), 640, 58, 24)
  if (s.phase === 'boss' || s.boss) {
    const sum = (k) => s.targets.reduce((n, t) => n + t[k], 0)
    box(c, 450, 73, (380 * sum('hp')) / sum('max'), 5, hot)
  } else
    box(
      c,
      450,
      73,
      (380 *
        (s.stage +
          (pier ? s.wave / 3 : Math.max(0, s.wave - (s.stage - (s.classic ? 0 : s.act * 3)) * 4) / 4))) /
        stages(s).length,
      5,
      tint,
    )
  if (s.version === 5 || s.pump) {
    panel(c, 857, 31, 128, 37, dark, '#ffde7b')
    text(c, s.pump ? 'DEMOLITION' : 'TRIAL', 921, 56, 20, '#ffde7b', 'center', true)
  }
  panel(c, 1008, 22, 207, 62, dark, tint)
  text(c, pier ? 'TIME' : 'WAVE', 1022, 62, 19, '#ccd4e4', 'left', true)
  const main = pier
    ? s.clock.toFixed(1)
    : s.boss
      ? 'BOSS'
      : s.classic
        ? s.wave + ' / 12'
        : s.reserves
          ? 'EXTRA'
          : s.act * 8 + s.wave + ' / 24'
  text(c, main, 1196, 65, 29, pier && s.clock < 10 ? hot : white, 'right')
  panel(c, 27, 628, 282, 65, dark, tint)
  text(c, pier ? 'ARMOUR' : 'HULL', 44, 654, 18, white, 'left', true)
  if (s.arsenal) loadout(c, s, pier)
  const w = 245 / maxHP(s)
  for (let i = 0; i < maxHP(s); i++)
    box(c, 45 + w * i, 665, w - 4, 14, i < s.hp ? (s.hp < 3 ? hot : tint) : '#3e4655')
  if (pier) {
    panel(c, 1001, 628, 244, 65, dark, tint)
    text(c, 'MAG', 1019, 654, 18, white, 'left', true)
    const unit = 210 / capacity(s)
    for (let i = 0; i < capacity(s); i++)
      box(c, 1019 + unit * i, 664, unit * 0.8, 14, i < s.ammo ? tint : '#3e4655')
    text(c, s.ammo + ' / ' + capacity(s), 1225, 654, 18, white, 'right', true)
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
  const valve = pressure(s)
  if (valve === 'primed') msg = 'Shoot valve for cover or let it burst'
  if (!msg && valve === 'intact') msg = 'Break the red tank to prime the valve'
  if (!msg && valve === 'cracked') msg = 'Tank cracked   /   One more hit'
  if (!msg && valve === 'raised') msg = 'Shutter stops one exposed shot'
  if (!msg && s.time < 4.5 && s.start < 3)
    msg = pier ? 'Shoot red   /   Spare teal medics' : 'Hold fire   /   Dodge the red bolts'
  if (!pier && s.goal && s.time < 4.5 && !s.notice) msg = 'Down ' + s.goal + ' ships this act'
  if (s.phase === 'ride' && bossStage(s)) msg = 'Inbound   /   ' + stage
  if (
    s.slot !== 3 &&
    !msg &&
    s.phase === 'fight' &&
    s.targets.some((t) => t.kind === 'R' && t.hp > 0 && t.age >= 0 && t.charge < 0.55)
  )
    msg = 'Riot shield   /   Aim above plate'
  if (!pier && !s.notice && (s.bolts.length || s.targets.some(t => aiming(s, t)))) msg = ''
  if (s.boss?.beam)
    msg = s.boss.beam.horizontal
      ? 'Move up or down'
      : s.boss.beam.twin && s.boss.beam.x !== 640
        ? 'Clear both lanes'
        : 'Clear lane'
  if (!msg && s.boss?.shields && !s.boss.beam) msg = 'Emitters left   /   ' + s.boss.shields
  if (s.boss?.slam > 0) msg = 'SHOCKWAVE   /   HOLD COVER'
  if (msg) {
    const alarm = s.boss?.beam || s.boss?.slam
    const bottom = s.boss && s.act > 0
    const y = bottom && (pier || shipY(s) < 480) ? 568 : 92
    panel(c, 380, y, 520, 43, alarm ? '#931e16e8' : dark)
    text(c, msg.toUpperCase(), 640, y + 29, 21, alarm ? white : tint)
  }
  if (!s.end && s.cover < 0.5) {
    const x = s.x,
      y = s.y,
      aim = pick(s, x, y)
    if (s.game === 'star' && s.slot === 1) {
      for (const offset of [-104, 104]) arc(c, x + offset, y, 14, blue, 2)
    }
    const plated = aim?.kind === 'R' && aim.charge < 0.55 && s.slot !== 3 && y >= aim.y - aim.r * 0.52
    if (plated) {
      // Mark the exposed optic when the pointer is over the closed plate.
      arc(c, aim.x, aim.y - aim.r * 0.85, 17, '#ffe685', 3)
    }
    const color = aim?.kind === 'valve' ? blue : aim?.kind === '+' ? '#4fffc8' : aim ? '#ff5a30' : pier ? white : blue
    if (mouse) return
    const r = (pier ? 19 : 25) + (reduced ? 0 : s.kick * 54)
    arc(c, x, y, r, ink, 5)
    arc(c, x, y, r, color, 2)
    for (let i = 0; i < 4; i++) {
      at(c, x, y, 1, (i * TAU) / 4)
      line(c, ink, 5, 0, r - 7, 0, r + 9)
      line(c, color, 2, 0, r - 7, 0, r + 9)
      c.restore()
    }
    disc(c, x, y, 4, ink)
    disc(c, x, y, 2.5, color)
  }
}
function scene(c, s, shake, reduced) {
  c.save()
  c.scale(c.canvas.width / W, c.canvas.height / H)
  const pier = s.game === 'pier'
  const force = shake && !reduced ? s.flash * 20 + s.kick * 18 : 0
  c.save()
  if (force) {
    c.translate(Math.sin(s.time * 178) * force, Math.sin(s.time * 229) * force)
    c.translate(-10, -6)
    c.scale(1.016, 1.017)
  }
  if (pier) drawDock(c, s, reduced)
  else drawOrbit(c, s, reduced)
  // Only the scenery shakes. Projected targets, warnings, tracers and
  // the cursor all share the same unmodified 1280 x 720 sight plane.
  c.restore()
  if (pier && !reduced) spill(c, s.effects)
  if (s.supply) cargo(c, s, pier)
  if (pier) dockActors(c, s, reduced)
  else orbitActors(c, s, reduced)
  effects(c, s, pier, reduced)
  if (s.flash > 0 && !reduced) {
    const g = c.createRadialGradient(640, 360, 180, 640, 360, 650)
    g.addColorStop(0, '#fe000000')
    g.addColorStop(1, '#ff1d0b94')
    c.globalAlpha = clamp(s.flash * 4, 0, 1)
    box(c, 0, 0, W, H, g)
    c.globalAlpha = 1
  }
  core(c, s)
  markers(c, s, pier, reduced)
  if (pier) foreground(c, s, reduced)
  feedback(c, s, pier)
}

export function renderSample(c, s, reduced) {
  // A bench model can have unearned mods. Keep all campaign counters,
  // especially credit balances and score, out of the test view.
  scene(c, s, false, reduced)
  const color = equipped(s).color
  panel(c, 26, 22, 495, 74, dark, color)
  text(c, 'TEST FIRE   /   ' + s.shots + (s.shots === 1 ? ' SHOT' : ' SHOTS'), 53, 73, 37, color, 'left')
  c.restore()
}

export function render(c, s, shake = true, mouse = false, reduced = false) {
  scene(c, s, shake, reduced)
  const pier = s.game === 'pier'
  const danger = !pier && alerts(c, s, reduced)
  hud(c, s, pier, mouse, reduced)
  if (!pier) hullStatus(c, s, danger)
  c.restore()
}
