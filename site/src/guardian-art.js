// Boss hardware lives in sight coordinates. Moving parts are driven by
// simulation time or charge, so rewinding needs no animation history.
import { at, arc, box, disc, glow, ink, blue, white, hot, line, panel, poly, text, TAU } from './paint.js'
import { guardians, warning, port } from './guardians.js'
import { stages, echoDelay } from './sim.js'

const steel = '#a2afbf', dark = '#070e1c', gold = '#ffda76'
const finishes = { pier: ['#ff8750', '#ffa846', '#89edff'], star: ['#ff9256', '#ff8afc', '#61e6ff'] }
const accent = s => finishes[s.game][s.act]
const seconds = ticks => (Math.ceil(ticks * 100 / 120) / 100).toFixed(2) + 's'

// A lit conduit joins each surviving gun to the shield. Damaged mounts
// stay on the chassis, with no targeting ring or active barrel.
export function conduits(c, s, reduced) {
  const { x, y } = s.boss
  for (const t of s.targets) {
    if (!t.side) continue
    const span = Math.hypot(t.x - x, t.y - y)
    at(c, x, y, 1, Math.atan2(t.y - y, t.x - x))
    panel(c, 70, -16, span - 58, 32, dark, '#626f82')
    box(c, 72, -8, span - 72, 16, t.hp ? '#1b5065' : ink)
    if (t.hp) {
      box(c, 72, -2, span - 72, 4, blue)
      for (let i = 90 + (reduced ? 0 : 30 - s.ticks % 30); i < span - 24; i += 30)
        line(c, white, 3, i + 7, -7, i, 0, i + 7, 7)
    } else {
      disc(c, span, 0, 38, dark)
      for (let j = 0; j < 6; j++) {
        const a = TAU * j / 6
        arc(c, span, 0, 32, j % 2 ? '#674535' : '#474854', 10, 0.12, a)
        line(c, '#a85736', 3, span + 14 * Math.cos(a), 14 * Math.sin(a),
          span + 22 * Math.cos(a + 0.6), 22 * Math.sin(a + 0.6))
      }
    }
    c.restore()
  }
}

// The padlock follows the published shield state, including the one-tick
// difference in legacy recordings. Never infer vulnerability from a flash.
export function reactor(c, s, reduced) {
  const { x, y, shields } = s.boss
  const color = shields ? blue : '#ff612a', metal = accent(s)
  const time = reduced ? 0 : s.phaseTime
  at(c, x, y)
  disc(c, 0, 0, 85, dark)
  for (let j = 0; j < 12; j++) {
    const a = j * TAU / 12
    arc(c, 0, 0, 78, j % 2 ? '#465168' : steel, 8, 0.071, a)
    arc(c, 0, 0, 78, metal, 3, 0.046, a)
  }
  const ports = s.targets.length - 1
  for (let j = 0; j < ports; j++) {
    const live = s.targets[j].hp > 0
    arc(c, 0, 0, 68, live || !shields ? color : '#354359', 5, 1 / ports - 0.027, TAU * j / ports - 1.53)
  }
  // Interlocking blades retreat to expose the incandescent centre.
  for (let j = 0; j < 8; j++) {
    at(c, 0, 0, 1, TAU * j / 8 + time * (shields ? 0.24 : -0.65))
    const r = shields ? 22 : 43
    poly(c, shields ? '#2a526a' : '#933927', -25, -57, 15, -60, 27, -r, -2, -r + 5)
    line(c, shields ? '#84c0dd' : '#ffb55c', 3, -25, -57, -2, -r + 5, 23, -r)
    c.restore()
  }
  glow(c, 0, 0, 72, color + 'c8')
  if (shields) {
    disc(c, 0, 0, 33, dark)
    arc(c, 0, 0, 31, blue, 3)
    arc(c, 0, -4, 11, white, 6, 0.5, Math.PI)
    panel(c, -17, -5, 34, 24, blue, white, 4)
    disc(c, 0, 4, 4, dark)
    box(c, -2, 4, 4, 10, dark)
  } else {
    disc(c, 0, 0, 40, '#b52513')
    arc(c, 0, 0, 38, gold, 4)
    disc(c, 0, 0, 26 + 2 * Math.sin(time * 11), white)
    for (let j = 0; j < 4; j++) {
      c.rotate(TAU / 4)
      poly(c, dark, -10, -52, 10, -52, 0, -32)
      poly(c, white, -5, -49, 5, -49, 0, -40)
    }
  }
  c.restore()
}

// A vertical slit, a horizontal stack and a split lens identify the
// three Starwake beam patterns even with the motion setting reduced.
export function lens(c, s, t, reduced) {
  at(c, t.x, t.y, t.r / 60)
  disc(c, 0, 0, 60, dark)
  for (let j = 0; j < 10; j++) {
    const a = j * TAU / 10 - (reduced ? 0 : s.phaseTime * t.side)
    arc(c, 0, 0, 53, j % 2 ? '#42587b' : steel, 10, 0.083, a)
  }
  arc(c, 0, 0, 45, accent(s), 3)
  glow(c, 0, 0, 46, '#ff4612')
  if (s.act === 1) c.rotate(TAU / 4)
  for (const d of [-1, 1]) {
    panel(c, d * 25 - 7, -24, 14, 48, '#3b2738', accent(s))
    const x = s.act === 2 ? d * 11 : d * 4
    disc(c, x, 0, 10, '#ffd15b', 30)
    disc(c, x, 0, 6, white, 22)
  }
  c.restore()
}

export function badge(c, t) {
  const x = t.x, y = t.y + t.r + 10
  const echo = t.echo > 0
  panel(c, x - 45, y - 9, 90, 25, dark, echo ? gold : steel, 5)
  text(c, port(t), x - 30, y + 10, 18)
  box(c, x - 14, y, 50, 7, '#59364a')
  box(c, x - 14, y, 50 * t.hp / t.max, 7, hot)
  if (echo) {
    arc(c, x, t.y, t.r + 6, dark, 10)
    arc(c, x, t.y, t.r + 6, gold, 6, 1 - t.echo / echoDelay)
  }
}

// This strip stays above the playfield, including during cover and reload.
// The attack clock and the state of the shield have separate space.
export function guardianHUD(c, s) {
  const color = accent(s)
  panel(c, 255, 22, 740, 62, '#080e1bf7', color)
  text(c, stages(s)[s.stage].toUpperCase(), 274, 50, 23, white, 'left')
  if (!s.boss) {
    text(c, 'CORE DOWN', 274, 72, 18, gold, 'left', true)
    text(c, 'MISSION CLEAR', 974, 63, 26, color, 'right')
    return
  }
  const core = s.targets.find(t => !t.side)
  const state = core.shielded ? 'CORE LOCKED' : 'CORE OPEN  ' + core.hp + '/' + core.max
  text(c, state, 274, 73, 18, core.shielded ? blue : gold, 'left', true)
  const count = s.targets.length - 1
  for (let i = 0; i < count; i++) {
    const t = s.targets[i], x = 589 + (i - (count - 1) / 2) * 65
    panel(c, x - 29, 30, 58, 46, t.hp ? '#213348' : '#141b27', t.hp ? color : '#46536a', 4)
    text(c, port(t), x, 56, 21, t.hp ? white : '#97a6bf')
    if (t.hp) {
      box(c, x - 21, 63, 42, 6, dark)
      box(c, x - 21, 63, 42 * t.hp / t.max, 6, color)
    } else line(c, '#d3806b', 4, x - 19, 68, x + 19, 36)
  }
  const attack = warning(s)
  if (attack) {
    const tint = attack.danger ? '#ffac64' : white
    panel(c, 704, 28, 282, 50, attack.danger ? '#6d251e' : '#182942')
    text(c, attack.name.toUpperCase(), 714, 49, 18, tint, 'left', true)
    text(c, seconds(attack.ticks), 972, 49, 19, white, 'right', true)
    text(c, attack.action.toUpperCase(), 714, 70, 18, white, 'left')
    if (attack.wave) text(c, 'WAVE ' + seconds(attack.wave), 972, 70, 18, gold, 'right', true)
    box(c, 704, 76, 282 * attack.progress, 4, attack.danger ? hot : blue)
  } else {
    text(c, guardians[s.game][s.act].move.toUpperCase(), 975, 48, 18, color, 'right', true)
    text(c, s.end ? 'RUN ENDED' : core.shielded ? 'BREAK EMITTERS' : 'HIT THE CORE', 975, 72, 20, white, 'right')
  }
  if (!core.shielded) {
    box(c, 260, 80, 428, 4, '#65333b')
    box(c, 260, 80, 428 * core.hp / core.max, 4, hot)
  }
}
