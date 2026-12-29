import { player, bandit } from './models.js'
import {
  at,
  arc,
  poly,
  line,
  box,
  disc,
  text,
  horizon,
  ramp,
  seed,
  glow,
  panel,
  stripes,
  ink,
  hot,
  blue,
  white,
  TAU,
} from './paint.js'
import { clamp, STEP, shipY, aiming, landing, boltRadius, beamRadius } from './sim.js'

const r = seed(123)
const field = Array.from({ length: 116 }, (_, id) => ({ id, a: r() * TAU, d: r(), depth: r() * 120 }))
function rock(c, p, x, y, z, t) {
  at(c, x, y, (19 + 26 * p.d) * z, 0.05 * t + p.a)
  const radius = [0.75, 1, 0.81, 0.89, 0.95, 0.8, 0.86, 1]
  for (let j = 0; j < 8; j++) {
    const u = (TAU * j) / 8,
      v = (TAU * (j + 1)) / 8
    poly(
      c,
      ['#444a70', '#555579', '#32395c', '#232d50', '#22243e', '#626180', '#9283a4', '#6a698b'][j],
      -0.35,
      0.18,
      radius[j] * Math.cos(u),
      radius[j] * Math.sin(u),
      radius[(j + 1) % 8] * Math.cos(v),
      radius[(j + 1) % 8] * Math.sin(v),
    )
  }
  c.restore()
}
function gate(c, x, y, k, t) {
  at(c, x, y, k, t * 0.035)
  arc(c, 0, 0, 410, '#111827', 47)
  arc(c, 0, 0, 395, '#5999bb', 4)
  for (let j = 0; j < 24; j++) {
    c.rotate(TAU / 24)
    panel(c, -43, -445, 86, 53, '#3a4867', '#849ebb')
    box(c, -34, -428, 68, 20, '#19273d')
    if (j % 3 === 0) {
      panel(c, -18, -510, 36, 125, '#65799b', '#c2deff')
      box(c, -7, -475, 14, 67, '#20314c')
      glow(c, 0, -388, 43, '#00eaff')
      box(c, -15, -391, 30, 6, white)
    } else stripes(c, -26, -423, 55, 7, '#fb965d', 11)
  }
  c.restore()
}
function route(c, s) {
  const t = s.rail,
    curve = 106 * Math.sin(t * 0.22),
    x = 628 + curve - (s.x - 640) * 0.085,
    y = 303 - (s.y - 294) * 0.15
  const tile = (s.classic ? [0, 1, 2, 2] : [0, 1, 1, 0, 2, 2, 3, 3, 3])[s.stage]
  horizon(c, 'skies', tile, curve * 0.25 - (s.x - 640) * 0.047, -(s.y - 289) * 0.077)
  box(c, 0, 0, 1280, 720, '#060b241c')
  if (s.stage === 0 || s.stage === 1) {
    // Escort convoy. Ships on the two outer rails pass independently.
    for (let i = 0; i < 4; i++) {
      const q = (t * 0.088 + i * 0.25) % 1
      const k = 0.21 / (1 - q * 0.96),
        d = i % 2 ? 1 : -1
      if (k > 2.35) continue
      at(c, x + d * 510 * k, y + (156 - 72 * i) * k, k, 0.16 * d)
      c.scale(d, 1)
      poly(c, '#121c37', -176, -20, 90, -46, 222, -19, 186, 51, -54, 19)
      poly(c, '#58749b', -176, -20, 92, -46, 222, -19, 81, -9)
      poly(c, '#334768', -176, -20, 99, -6, 165, 46, -80, 4)
      for (let n = 0; n < 8; n++) {
        panel(c, -71 + n * 27, -40 - n * 3, 25, 36, '#34405c', '#98bad3', 3)
        box(c, -67 + n * 27, -34 - n * 3, 17, 5, ink)
        box(c, -65 + n * 27, -29 - n * 3, 14, 2, blue)
      }
      panel(c, 53, -93, 65, 34, '#202e48', '#a1bfd8')
      box(c, 60, -84, 45, 4, blue)
      line(c, '#8994a7', 4, 76, -93, 76, -131)
      for (let n = 0; n < 3; n++) {
        disc(c, 135 + 30 * n, 5 + n * 3, 18, ink)
        glow(c, 135 + 30 * n, 5 + n * 3, 28, '#00bdff')
        disc(c, 135 + 30 * n, 5 + n * 3, 9, blue)
      }
      c.restore()
    }
  }
  const relay = s.stage === (s.classic ? 2 : 3)
  if (relay || s.stage === 7) {
    for (let j = 2; j >= 0; j--) {
      const p = (t % 4.4) / 4.4
      const k = 0.58 / (1 - p * 0.87 + j * 0.87)
      if (j === 0 || s.stage === 7) gate(c, x, y, k, t * (j % 2 ? 1 : -1))
    }
  }
  if (!s.classic && s.stage === 4) {
    for (let i = 0; i < 11; i++) {
      const q = (t * 0.18 + i / 11) % 1
      arc(c, x, y, 60 + 720 * q * q, '#e780ff46', q * 8, 0.29, t * 0.94 + i * 1.93)
    }
  }
  if (!s.classic && s.stage === 6) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 13; i++) {
        const q = (t * 0.21 + i / 13) % 1,
          k = 0.17 / (1 - q * 0.94)
        at(c, x + side * 322 * k, y + 223 * k, k, side * 0.22)
        poly(c, '#152f47', -83, 0, -55, -118, -7, -239, 58, -84, 90, 51, 0, 105)
        poly(c, '#477aa0', -83, 0, -55, -118, -7, -239, -34, -33, 0, 105)
        poly(c, '#4ec9ea', -7, -239, 58, -84, 56, 3, -34, -33)
        line(c, '#c8ffff', 4, -55, -118, -7, -239, 58, -84)
        c.restore()
      }
    }
  }
  for (let j = 0; j < 20; j++) {
    const z = 1 / (1 - ((t * 0.56 + j / 20) % 1) * 0.975)
    for (const d of [-1, 1]) {
      const xx = x + d * (94 + Math.sin(t + j * 0.29) * 10) * z,
        yy = y + 32 * z
      if (xx < 0 || xx > 1280) continue
      const len = 0.02 * z + 0.04
      line(c, '#46ddff7a', z * 1.1, xx, yy, xx + (xx - x) * len, yy + 32 * z * len)
      line(c, '#eefaffbd', z * 0.37, xx, yy, xx + (xx - x) * len, yy + 32 * z * len)
    }
  }
  for (const p of field) {
    const z = 15 / (120 - ((p.depth + t * 19) % 120))
    const d = (330 + 450 * p.d) * z
    const dx = Math.cos(p.a) * d,
      dy = Math.sin(p.a) * d * 0.74
    if (d > 1300) continue
    if (s.stage === 1 && p.id % 3 === 0) rock(c, p, x + dx, y + dy, z, t)
    else
      line(c, '#b2e8ff75', Math.min(2, z), x + dx, y + dy, x + dx * (1 + 0.04 * z), y + dy * (1 + 0.04 * z))
  }
  box(c, 0, 420, 1280, 320, ramp(c, 420, 320, '#060c1e00', '#060b23a8'))
}
const steel = '#788dae'
function interceptor(c, s, reduced) {
  at(c, s.x, shipY(s))
  player(c, s, reduced)
  if (s.roll || s.safe > 0.75) {
    const turn = reduced ? 0 : s.time * 16
    arc(c, 0, 0, 106, '#84faff', 3, 0.68, turn)
    arc(c, 0, 0, 120, '#18e2ff88', 10, 0.44, -turn)
    glow(c, 0, 0, 126, '#69ffff80')
  }
  c.restore()
}
function attacker(c, t) {
  at(c, t.x, t.y, t.r / 46, 0.32 * Math.sin(t.age * 2 + t.slot))
  bandit(c, t)
  c.restore()
}
function windup(c, s, t) {
  const fraction = t.intent
    ? (s.ticks - t.intent.start) / (t.intent.fireAt - t.intent.start)
    : 1 - (t.shot - t.age) / 0.65
  const color = t.kind === 'bomber' ? '#ffadfb' : '#ff8150'
  const radius = Math.max(30, t.r + 9)
  at(c, t.x, t.y)
  arc(c, 0, 0, radius, '#14091fbf', 7)
  arc(c, 0, 0, radius, color, 4, fraction)
  // Forked salvo vs. a central mine bracketed by two escorts.
  if (t.kind === 'lancer' || t.kind === 'bomber') {
    for (const d of [-1, 1]) {
      const x = d * 19
      poly(c, ink, x - 10, radius - 6, x, radius + 14, x + 10, radius - 6)
      poly(c, color, x - 6, radius - 4, x, radius + 8, x + 6, radius - 4)
    }
    if (t.kind === 'bomber') {
      disc(c, 0, radius + 2, 10, ink)
      arc(c, 0, radius + 2, 6, color, 4)
    }
  }
  c.restore()
}
function citadel(c, b) {
  at(c, b.x, b.y, 1)
  for (let d of [-1, 1]) {
    c.save()
    c.scale(d, 1)
    poly(c, '#0b1323', 0, -99, 303, -177, 440, -131, 340, -9, 395, 50, 0, 124)
    poly(c, '#596982', 0, -77, 299, -161, 415, -127, 280, -63, 159, 85, 0, 70)
    poly(c, '#25334b', 95, -78, 385, -130, 258, -62, 190, 31)
    poly(c, '#e25d32', 237, -44, 363, -110, 282, -3, 154, 78)
    for (let j = 0; j < 5; j++) {
      panel(c, 87 + j * 33, -100 - j * 5, 26, 63, '#1b2235', steel)
      box(c, 92 + j * 33, -55 - j * 5, 13, 5, hot)
    }
    line(c, blue, 4, 58, -103, 240, -145)
    c.restore()
  }
  disc(c, 0, 0, 122, ink)
  arc(c, 0, 0, 110, steel, 10)
  c.restore()
}
function dreadnought(c, s) {
  const { x, y } = s.boss
  const eclipse = s.act === 2,
    accent = eclipse ? '#53faff' : '#fc67ff'
  at(c, x, y)
  if (eclipse) {
    disc(c, 0, 0, 211, '#080d1b')
    arc(c, 0, 0, 209, accent, 4)
    glow(c, 0, 0, 266, '#0b6aadaa')
    for (let j = 0; j < 18; j++) {
      at(c, 0, 0, 1, (j * TAU) / 18 + s.time * 0.21)
      poly(c, '#303a57', -32, -151, -24, -236, 0, -260, 31, -180, 24, -132)
      poly(c, '#799bae', -32, -151, -24, -236, 0, -260, -12, -195)
      arc(c, 0, 0, 183, accent, 4, 0.036, -1.73)
      c.restore()
    }
  } else {
    for (const d of [-1, 1]) {
      c.save()
      c.scale(d, 1)
      poly(c, '#111323', 0, -129, 202, -52, 395, -171, 315, 32, 246, 129, 132, 173, 46, 94)
      poly(c, '#7c699e', 126, 5, 375, -145, 304, 32, 158, 139)
      poly(c, '#492566', 174, 9, 351, -116, 250, 62, 151, 97)
      line(c, accent, 6, 354, -111, 297, 24, 157, 139)
      for (let i = 0; i < 6; i++) panel(c, 50 + 19 * i, 36, 15, 100 - 9 * i, ink, accent)
      c.restore()
    }
  }
  c.restore()
  for (const a of s.targets) {
    if (!a.side || !a.hp) continue
    line(c, ink, 42, x, y, a.x, a.y)
    line(c, accent, 6, x, y, a.x, a.y)
  }
  disc(c, x, y, 108, ink)
  for (let j = 0; j < 9; j++) arc(c, x, y, 98, accent, 9, 0.083, (j * TAU) / 9 - s.time)
}
function warning(c, x, charge, horizontal, mirrored, reduced) {
  const length = horizontal ? 1280 : 720
  c.save()
  if (horizontal) c.transform(0, 1, 1, 0, 0, 0)
  const color = mirrored ? '#ffb0df' : '#ffd18a'
  // The outside edges stay fixed. Only the fill pulses, in counterphase.
  const pulse = reduced ? 0 : Math.sin(charge * TAU * 2) * (mirrored ? -1 : 1)
  c.globalAlpha = 0.21 + pulse * 0.08
  box(c, x - beamRadius, 0, 2 * beamRadius, length, mirrored ? '#fa258a' : '#ff3b09')
  c.globalAlpha = 0.7
  for (let y = 0; y < length; y += 52) {
    if (mirrored) line(c, color, 5, x - 20, y, x, y + 13, x + 20, y)
    else line(c, color, 5, x - 12, y + 15, x + 12, y)
  }
  c.globalAlpha = 1
  for (const d of [-1, 1]) {
    const edge = x + d * beamRadius
    box(c, edge - 3, 0, 6, length, '#0b0c1ac9')
    box(c, edge - 1, 0, 2, length, color)
    box(c, edge - 3, length * (1 - charge), 6, length * charge, color)
  }
  c.restore()
}
export function drawOrbit(c, s) {
  route(c, s)
}
export function orbitActors(c, s, reduced) {
  if (s.boss) s.act ? dreadnought(c, s) : citadel(c, s.boss)
  else for (const t of s.targets) if (t.hp > 0 && t.age >= 0) attacker(c, t)
  if (s.ring) {
    const { x, y, p } = s.ring,
      k = 0.3 + 0.7 * p
    at(c, 640 + (x - 640) * k, 315 + (y - 315) * k, k)
    arc(c, 0, 0, 106, '#103444', 14)
    arc(c, 0, 0, 106, '#70ffba', 7)
    text(c, '+2', 0, -66, 29, '#a6ffca')
    c.restore()
  }
  for (const b of s.bolts) {
    const r = 6 + b.p ** 3 * 18
    if (b.mine) arc(c, b.x, b.y, r + 10, '#f69eff', 5, 0.8, reduced ? 0 : s.time * 5)
    line(c, '#ff682e', r * 0.74, b.x, b.y, b.x - (b.tx - b.ox) * 0.11, b.y - (b.ty - b.oy) * 0.11)
    glow(c, b.x, b.y, r * 3, '#ff3100')
    disc(c, b.x, b.y, r, '#ff6336')
    disc(c, b.x, b.y, r * 0.6, white)
  }
  interceptor(c, s, reduced)
  if (s.pulse) {
    const p = 1 - s.pulse / 0.7
    if (reduced) arc(c, s.x, shipY(s), 133, blue, 4, 1 - p)
    else {
      arc(c, s.x, shipY(s), p * 1470, '#87f9ff', 9)
      glow(c, s.x, shipY(s), 300 + p * 600, '#52dfffaa')
    }
  }
}

// Draw after blasts, tracers and novas. Landing uses the same last integration
// sample as collision, including any overshoot on older recording formats.
export function alerts(c, s, reduced) {
  if (s.boss?.beam) {
    const { x, y, charge, horizontal, twin } = s.boss.beam
    warning(c, horizontal ? y : x, charge, horizontal, false, reduced)
    if (twin && x !== 640) warning(c, 1280 - x, charge, false, true, reduced)
  }
  for (const t of s.targets) {
    if (!aiming(s, t)) continue
    windup(c, s, t)
    // Segmented amber sights are commitments, not yet flying bolts.
    for (const h of t.intent?.lock ?? []) {
      at(c, h.x, h.y)
      const remaining = (t.intent.fireAt - s.ticks) / (t.intent.fireAt - t.intent.lockAt)
      for (let i = 0; i < 4; i++) {
        c.rotate(TAU / 4)
        arc(c, 0, 0, boltRadius, ink, 9, 0.14, -0.07 * TAU)
        arc(c, 0, 0, boltRadius, '#ffdb75', 4, 0.14, -0.07 * TAU)
      }
      if (h.mine) arc(c, 0, 0, boltRadius - 8, '#ffadfb', 3)
      line(c, ink, 8, -17, 0, 17, 0)
      line(c, '#ffdb75', 4, -16, 0, -16 + remaining * 32, 0)
      c.restore()
    }
  }
  let danger = false
  const y = shipY(s)
  for (const b of s.bolts) {
    if (b.p < 0.5 && b.source !== 'lancer' && b.source !== 'bomber') continue
    const hit = landing(s, b)
    const inside = Math.hypot(hit.x - s.x, hit.y - y) < boltRadius
    const color = b.mine ? '#ffadfb' : '#ff793d'
    // Protection counts down before impact. A roll can still be active
    // now but expire one tick too soon for this arrival.
    if (inside && b.p >= 0.5 && Math.max(s.safe, s.roll) <= hit.ticks * STEP + 1e-10) danger = true
    arc(c, hit.x, hit.y, boltRadius, '#14091fbf', 6)
    arc(c, hit.x, hit.y, boltRadius, color, inside ? 4 : 2, b.p)
    for (let i = 0; i < 4; i++)
      arc(c, hit.x, hit.y, boltRadius, color, 5, 0.035, TAU * (i / 4 - 0.0175))
    if (b.mine) arc(c, hit.x, hit.y, boltRadius - 7, color, 2)
  }
  return danger
}
export function hullStatus(c, s, danger) {
  const y = shipY(s)
  if (s.roll || danger) {
    const top = y > 522 || (s.boss?.beam && y > 450) ? y - 84 : y + 62
    panel(c, s.x - 48, top, 96, 27, ink, danger ? hot : blue)
    text(c, danger ? 'EVADE' : 'ROLL', s.x, top + 20, 18, danger ? white : blue)
    if (s.roll) box(c, s.x - 40, top + 24, 80 * s.roll / 0.54, 3, blue)
  }
  if (s.roll || s.bolts.length || s.boss?.beam || s.targets.some(t => t.hp && t.intent?.lock)) {
    disc(c, s.x, y, 8, ink)
    disc(c, s.x, y, 5, s.roll ? blue : white)
  }
}
