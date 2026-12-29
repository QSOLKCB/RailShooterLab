import { exposure, incoming, repair } from './envelope.js'
import { left, right, sightTop, sightBottom, repairRadius } from './routes.js'
import { warning as guardianWarning } from './guardians.js'
import { conduits } from './guardian-art.js'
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
  surface,
  backdrop,
  ink,
  hot,
  blue,
  white,
  TAU,
} from './paint.js'
import { clamp, shipY, aiming, landing, boltRadius, beamRadius } from './sim.js'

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
// One local hull plate, shared by the four escorts. Draw the drives
// separately so the plumes follow each ship's distance and thrust.
let escort
function freighter() {
  const c = surface(840, 438)
  c.scale(2, 2)
  c.translate(184, 144)
  // Keel, docking collar and recessed hangar.
  poly(c, '#0d142d', -176, -20, 98, -46, 222, -19, 186, 51, 55, 44, 34, 60, -34, 26)
  poly(c, '#293c61', -140, -13, 149, 13, 183, 41, -40, 18)
  line(c, '#5d87ae', 3, -69, 6, -14, 22, 122, 38, 164, 35)
  poly(c, '#15203b', -176, -20, 98, -45, 222, -19, 84, -5, 103, 18, -78, 5)
  poly(c, '#7997b5', -176, -20, 98, -46, 222, -19, 81, -9)
  poly(c, '#415a7e', -176, -20, 83, -7, 113, 13, -117, -5)
  line(c, '#d2efff', 2, -175, -20, 93, -46, 186, -26)
  line(c, '#070f23', 6, -146, -14, 90, 2, 122, 30)
  for (let i = 0; i < 26; i++) {
    const x = -136 + i * 9
    box(c, x, -15 + i * 0.62, 5, 2, i % 4 ? '#a3f4ff' : '#ffb563')
    if (i % 3 === 0) line(c, '#132842', 2, x, -11 + i * 0.62, x + 14, -4 + i * 0.8)
  }
  poly(c, ink, -20, 13, 68, 22, 80, 34, -6, 24)
  line(c, blue, 2, -12, 15, 64, 23)
  // Bridge, antennae and armoured cargo modules.
  for (const x of [69, 82, 102]) {
    line(c, '#7995b4', 3, x, -84, x, x === 82 ? -135 : -113)
    disc(c, x, x === 82 ? -135 : -113, 2, white)
  }
  panel(c, 62, -94, 49, 57, '#334364', '#a1bfd8')
  panel(c, 45, -91, 84, 23, '#101932', '#cbeaff')
  for (let i = 0; i < 9; i++) box(c, 52 + i * 8, -84, 6, 4, blue)
  for (let n = 0; n < 8; n++) {
    at(c, -84 + n * 29, -40 - n * 3)
    panel(c, 0, 0, 28, 32, n % 3 ? '#4a6386' : '#9b5748', '#c6e5f4', 3)
    box(c, 3, 5, 21, 21, '#1b2b48')
    for (let i = 0; i < 3; i++) box(c, 6 + i * 6, 9, 3, 16, '#3c5270')
    box(c, 4, 5, 13, 2, blue)
    c.restore()
  }
  for (let i = 0; i < 3; i++) {
    at(c, 124 + 36 * i, 6 + i * 2)
    disc(c, 0, 0, 22, '#090e24')
    arc(c, 0, 0, 19, '#496793', 3, 0.6)
    disc(c, 0, 0, 13, '#1482cb')
    c.restore()
  }
  return c.canvas
}
function convoy(c, x, y, t) {
  escort ??= freighter()
  for (let i = 0; i < 4; i++) {
    const lane = t * 0.088 + i * 0.25
    const q = lane % 1, k = 0.21 / (1 - q * 0.96), d = i % 2 ? 1 : -1
    if (k > 2.35) continue
    at(c, x + d * 510 * k, y + (156 - 72 * i) * k, k, 0.16 * d)
    c.scale(d, 1)
    c.globalAlpha = (0.44 + 0.56 * q) * Math.min(1, q * 16, (2.35 - k) * 3)
    c.drawImage(escort, -184, -144, 420, 219)
    const thrust = 135 + Math.sin(t * 6 + i) * 9
    const trail = c.createLinearGradient(124, 6, 195 + thrust, 34)
    trail.addColorStop(0, '#54efffcc')
    trail.addColorStop(1, '#0d6dff00')
    for (let n = 0; n < 3; n++) {
      const u = 124 + 36 * n, v = 6 + 2 * n
      poly(c, trail, u, v - 10, u + thrust, v + 25, u, v + 10)
      glow(c, u, v, 32, '#00bdff')
      disc(c, u, v, 9, '#acffff')
    }
    c.restore()
  }
}
function ice(c, k) {
  poly(c, '#0c1c3e', -83, 0, -55, -118, -7, -239, 58, -84, 90, 51, 0, 105)
  poly(c, '#3079a1', -83, 0, -55, -118, -7, -239, -34, -33, 0, 105)
  poly(c, '#304f80', -7, -239, 58, -84, 56, 3, -34, -33)
  if (k < 0.38) return
  poly(c, '#51adcd', -7, -239, 58, -84, -22, -131, -55, -118)
  poly(c, '#88d7ec', -7, -239, -22, -131, -55, -118)
  poly(c, '#6cecff47', -83, 0, -25, -101, -34, -33, 57, -13, -8, 43)
  line(c, '#b6ffff', 3, -55, -118, -7, -239, 29, -155)
  line(c, '#6bdfff', 2, -34, -33, -7, -239)
  line(c, '#8fffffb3', 2, -62, -85, -26, -90, -17, -72, 38, -60)
}
// Wrap by world index so closer ice always occludes distant ice. Each
// cluster keeps its tilt and height as it comes out of the blue haze.
function belt(c, x, y, t) {
  const travel = t * 0.21 * 13
  for (const side of [-1, 1]) {
    for (let i = 4; i < 13; i++) {
      const id = i - Math.floor(travel)
      const q = (travel + id) / 13, k = 0.17 / (1 - q * 0.94)
      const h = Math.sin(id * 13.1 + side * 5)
      at(c, x + side * 322 * k, y + (223 + 11 * h) * k, k, side * (0.19 + h * 0.17))
      c.globalAlpha = Math.min(1, (q - 4 / 13) * 9) * (0.27 + 0.73 * q)
      c.scale(side, 0.88 + h * 0.34)
      ice(c, k)
      c.restore()
    }
  }
}
function route(c, s, reduced) {
  const t = reduced ? 2 : s.rail,
    curve = 106 * Math.sin(t * 0.22),
    x = 628 + curve - (reduced ? 0 : (s.x - 640) * 0.085),
    y = 303 - (reduced ? 0 : (s.y - 294) * 0.15)
  const tile = (s.classic ? [0, 1, 2, 2] : [0, 1, 1, 0, 2, 2, 3, 3, 3])[s.stage]
  const pan = reduced ? 0 : -(s.x - 640) * 0.047
  const tilt = reduced ? 0 : -(s.y - 289) * 0.077
  // Keep the overscan on the cached sky. Banking and rail travel move
  // the finished layer, never the reticle or projected enemies.
  backdrop(c, 'skies', tile, layer => {
    horizon(layer, 'skies', tile, 64, 36)
    box(layer, 0, 0, 1408, 792, ramp(layer, 0, 792, '#04091f66', '#060b241c', '#060b23c0'))
  }, -64 + curve * 0.25 + pan, -36 + tilt, 1408, 792)
  if (s.stage === 0 || s.stage === 1) convoy(c, x, y, t)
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
  if (!s.classic && s.stage === 6) belt(c, x, y, t)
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
function attacker(c, t, reduced) {
  const bank = Math.sin(t.age * 2 + t.slot) * (reduced ? 0.08 : 0.32)
  at(c, t.x, t.y, t.r / 46, bank)
  if (t.kind === 'dart') {
    // Twin swept fins mark a fast, one-hit target at either wingtip.
    for (const side of [-1, 1]) {
      poly(c, ink, side * 20, 0, side * 74, -60, side * 46, 13)
      poly(c, '#ffca68', side * 25, 0, side * 68, -51, side * 44, 6)
    }
  }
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
    // Twin launch rails extend from the armoured carrier wing.
    poly(c, '#101d32', 250, 22, 282, -116, 331, -178, 365, -161, 312, 88)
    poly(c, steel, 313, -138, 332, -160, 342, -152, 300, 62, 278, 40)
    line(c, '#ff7b38', 6, 356, -139, 317, 35, 301, 55)
    for (let j = 0; j < 7; j++) {
      const u = 332 - 6 * j, v = -119 + 25 * j
      line(c, ink, 11, u - 19, v, u + 6, v + 5)
      line(c, b.beam?.charge > j / 7 ? white : '#de592c', 4, u - 14, v, u + 3, v + 4)
    }
    line(c, blue, 4, 58, -103, 240, -145)
    line(c, '#8497bd', 3, 95, 96, 238, 80, 260, 57)
    c.restore()
  }
  disc(c, 0, 0, 122, ink)
  arc(c, 0, 0, 110, steel, 10)
  c.restore()
}
function dreadnought(c, s, reduced) {
  const { x, y } = s.boss
  const eclipse = s.act === 2,
    accent = eclipse ? '#53faff' : '#fc67ff'
  at(c, x, y)
  if (eclipse) {
    disc(c, 0, 0, 211, '#080d1b')
    arc(c, 0, 0, 209, accent, 4)
    glow(c, 0, 0, 266, '#0b6aadaa')
    for (let j = 0; j < 18; j++) {
      at(c, 0, 0, 1, (j * TAU) / 18 + (reduced ? 0 : s.time * 0.21))
      poly(c, '#303a57', -32, -151, -24, -236, 0, -260, 31, -180, 24, -132)
      poly(c, '#799bae', -32, -151, -24, -236, 0, -260, -12, -195)
      arc(c, 0, 0, 183, accent, 4, 0.036, -1.73)
      c.restore()
    }
    disc(c, 0, 0, 149, '#070d23')
    arc(c, 0, 0, 146, '#43619b', 6)
    for (const d of [-1, 1]) {
      c.save()
      c.scale(d, 1)
      // Two crescents around a dark disc match the paired beam.
      arc(c, 0, 0, 135, '#254576', 14, 0.41, -1.28)
      arc(c, 0, 0, 139, accent, 4, 0.4, -1.26)
      for (let j = -3; j <= 3; j++) {
        at(c, 0, 0, 1, j * 0.32)
        line(c, s.boss.beam ? '#ff99ce' : white, 4, 147, -11, 161, 0, 147, 11)
        c.restore()
      }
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
      poly(c, '#c7abff', 317, -56, 395, -171, 341, -46, 308, -7)
      poly(c, '#282141', 275, 70, 390, -27, 460, -60, 327, 81, 182, 149)
      poly(c, '#684b9a', 299, 76, 440, -49, 322, 71, 203, 139)
      line(c, '#ffe1ff', 3, 306, 52, 376, -8, 410, -25)
      for (let j = 0; j < 4; j++) {
        const u = 344 - j * 14, v = -98 + j * 20
        line(c, ink, 8, u - 29, v, u, v)
        line(c, accent, 3, u - 26, v, u - 3, v)
      }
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
  for (let j = 0; j < 9; j++) arc(c, x, y, 98, accent, 9, 0.083, (j * TAU) / 9 - (reduced ? 0 : s.time))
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
    box(c, edge - 5, 0, 10, length, '#0b0c1af2')
    box(c, edge - 1, 0, 2, length, color)
    box(c, edge - 3, length * (1 - charge), 6, length * charge, color)
  }
  c.restore()
}
function projectile(c, b, reduced) {
  const r = 6 + b.p ** 3 * 18
  const color = b.mine ? '#ffadfb' : '#ff682e'
  const angle = Math.atan2(b.ty - b.oy, b.tx - b.ox)
  at(c, b.x, b.y, 1, angle)
  if (b.mine) {
    for (let i = 0; i < 6; i++) {
      c.rotate(TAU / 6)
      poly(c, ink, r - 4, -7, r + 13, 0, r - 4, 7)
      poly(c, color, r, -4, r + 9, 0, r, 4)
    }
    arc(c, 0, 0, r + 9, ink, 6)
    arc(c, 0, 0, r + 9, color, 3, 0.78, reduced ? 0 : b.p * TAU)
  } else {
    const length = Math.min(65, Math.hypot(b.x - b.ox, b.y - b.oy), r * 5)
    poly(c, ink, 0, -r, -length, 0, 0, r)
    poly(c, color, 0, -r * 0.68, -length * 0.92, 0, 0, r * 0.68)
  }
  glow(c, 0, 0, r * 2.6, color)
  disc(c, 0, 0, r + 3, ink)
  disc(c, 0, 0, r, color)
  if (b.mine) disc(c, 0, 0, r * 0.8, '#630947')
  disc(c, 0, 0, r * 0.52, white)
  c.restore()
}

// The ring grows in depth around the *fixed* pickup point. Its outer
// guide, unlike the travelling rim, is the exact collection radius.
function repairGate(c, s, reduced) {
  const { x, y, p } = s.ring
  const r = repairRadius * (reduced ? 0.83 : 0.2 + 0.8 * p)
  at(c, x, y)
  disc(c, 0, 0, r, '#37ffaf18')
  arc(c, 0, 0, r, '#092131', 12)
  arc(c, 0, 0, r, '#57ffc6', 5)
  for (let i = 0; i < 8; i++) {
    c.rotate(TAU / 8)
    arc(c, 0, 0, r - 6, '#4dba92', 4, 0.055)
    poly(c, '#abffde', r - 2, -5, r + 8, 0, r - 2, 5)
  }
  c.restore()
}

function repairMark(c, s) {
  const { x, y, ticks, inside, wait } = repair(s)
  const color = wait == null ? '#a9bbca' : '#76ffbe'
  arc(c, x, y, repairRadius, '#071922db', 7)
  arc(c, x, y, repairRadius, color, 3, s.ring.p)
  for (let i = 0; i < 8; i++)
    arc(c, x, y, repairRadius, color, 6, 0.021, i * TAU / 8 - 0.066)
  const label = inside ? 'IN RING' : wait == null ? 'TOO FAR' : 'REPAIR'
  const row = Math.abs(s.y - (y - 135)) < 60 && Math.abs(s.x - x) < 155 ? y + 122 : y - 148
  panel(c, x - 90, row, 180, 27, ink, color)
  text(c, label + '  ' + seconds(ticks), x, row + 20, 18, color, 'center', true)
}

export function drawOrbit(c, s, reduced) {
  route(c, s, reduced)
}
export function orbitActors(c, s, reduced) {
  if (s.boss) {
    if (s.act) dreadnought(c, s, reduced)
    else citadel(c, s.boss)
    conduits(c, s, reduced)
  } else for (const t of s.targets) if (t.hp > 0 && t.age >= 0) attacker(c, t, reduced)
  if (s.ring && !s.end) repairGate(c, s, reduced)
  // A last core kill wins before the remaining bolts integrate.
  if (!s.end?.won) for (const b of s.bolts) projectile(c, b, reduced)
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
  if (s.end) return false
  if (s.ring) repairMark(c, s)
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
  let danger = s.boss?.beam ? guardianWarning(s).danger : false
  for (const b of s.bolts) {
    if (b.p < 0.5 && b.source !== 'lancer' && b.source !== 'bomber') continue
    const hit = landing(s, b)
    const risk = exposure(s, hit)
    const inside = risk.distance < 0
    const color = b.mine ? '#ffadfb' : '#ff793d'
    // Protection counts down before impact. A roll can still be active
    // now but expire one tick too soon for this arrival.
    if (risk.danger && b.p >= 0.5) danger = true
    arc(c, hit.x, hit.y, boltRadius, '#14091fa8', 5)
    arc(c, hit.x, hit.y, boltRadius, '#14091fe8', 8, b.p)
    arc(c, hit.x, hit.y, boltRadius, color, inside ? 4 : 3, b.p)
    for (let i = 0; i < 4; i++)
      arc(c, hit.x, hit.y, boltRadius, color, 5, 0.035, TAU * (i / 4 - 0.0175))
    if (b.mine) arc(c, hit.x, hit.y, boltRadius - 7, color, 2)
  }
  return danger
}
const seconds = ticks => (Math.ceil(ticks * 100 / 120) / 100).toFixed(2) + 's'

// The heading chevron indicates travel still requested by the last input.
// The sight itself remains at the gun convergence point.
export function heading(c, s, input) {
  if (!input) return
  const dx = input.x == null ? input.dx : clamp(input.x, left, right) - s.x
  const dy = input.y == null ? input.dy : clamp(input.y, sightTop, sightBottom) - s.y
  if (!dx && !dy) return
  at(c, s.x, s.y, 1, Math.atan2(dy, dx))
  for (const color of [ink, blue]) line(c, color, color === ink ? 9 : 4, 38, -10, 47, 0, 38, 10)
  c.restore()
}

export function hullStatus(c, s, danger) {
  if (s.end) return
  const y = shipY(s)
  if (s.roll || danger) {
    const bolt = danger && incoming(s)
    const beam = s.boss?.beam && guardianWarning(s)
    const next = beam?.danger && (!bolt || beam.ticks < bolt.ticks) ? beam : bolt
    const top = y > 518 || (beam && y > 450) ? y - 84 : y + 62
    const label = next ? 'EVADE  ' + (bolt === next ? next.name.toUpperCase() + ' ' : '') + seconds(next.ticks) : 'ROLL'
    const w = next ? label.length * 11 + 22 : 96
    const x = clamp(s.x, w / 2 + 5, 1275 - w / 2)
    panel(c, x - w / 2, top, w, 27, ink, danger ? hot : blue)
    text(c, label, x, top + 19, 18, danger ? '#ffb37a' : blue, 'center', true)
    if (s.roll) box(c, x - 40, top + 24, 80 * s.roll / 0.54, 3, blue)
  }
  // The hull point remains visible even between waves and on a bright roll.
  disc(c, s.x, y, 10, '#071022')
  disc(c, s.x, y, 5, s.roll ? blue : white)
  for (const d of [-1, 1]) {
    const color = danger ? '#ff9255' : blue
    const mid = d * Math.PI / 2 + (s.bank * 0.5)
    arc(c, s.x, y, 14, ink, 6, 0.18, mid - 0.09 * TAU)
    arc(c, s.x, y, 14, color, 3, 0.18, mid - 0.09 * TAU)
  }
}
