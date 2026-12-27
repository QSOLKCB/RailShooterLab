import {
  at,
  arc,
  poly,
  line,
  box,
  disc,
  text,
  surface,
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
import { clamp, shipY } from './sim.js'

// Six octaves of seeded value noise on a lit sphere, evaluated once per session.
function planet() {
  const r = seed(372),
    n = 640,
    c = surface(n, n),
    img = c.createImageData(n, n)
  const grid = Float32Array.from({ length: 65536 }, r)
  function noise(x, y) {
    let a = Math.floor(x),
      b = Math.floor(y),
      i = (a & 255) + (b & 255) * 256
    x -= a
    y -= b
    x *= x * (3 - 2 * x)
    y *= y * (3 - 2 * y)
    return (
      (grid[i] * (1 - x) + grid[(i + 1) & 65535] * x) * (1 - y) +
      (grid[(i + 256) & 65535] * (1 - x) + grid[(i + 257) & 65535] * x) * y
    )
  }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = (2 * i) / n - 1,
        y = (2 * j) / n - 1,
        d = x * x + y * y
      if (d > 1) continue
      const z = Math.sqrt(1 - d),
        light = clamp(0.23 + y * 0.08 - x * 0.68 - z * 0.46 - 1.04 * y, 0.03, 1)
      let v = 0
      for (let k = 1; k <= 32; k *= 2) v += noise((x + z * 0.5) * k * 7, (y - z * 0.4) * k * 18) / k ** 0.54
      const cloud = clamp((v - 1.39) * 2.4, 0, 1),
        limb = (1 - z) ** 4,
        o = (j * n + i) * 4
      img.data[o] = (13 + cloud * 150 + limb * 140) * light
      img.data[o + 1] = (58 + cloud * 125 + limb * 307) * light
      img.data[o + 2] = (142 + cloud * 104 + limb * 354) * light
      img.data[o + 3] = 255
    }
  c.putImageData(img, 0, 0)
  return c.canvas
}
function skyMap() {
  const c = surface(1550, 970),
    r = seed(527)
  box(c, 0, 0, 1550, 970, ramp(c, 0, 810, '#090c21', '#112748', '#0d1022'))
  for (let i = 0; i < 230; i++) {
    const x = r() * 1600,
      y = 530 - x * 0.3 + (r() - 0.5) * 220
    glow(c, x, y, r() * 243, ['#3b25ab1b', '#8075bb17', '#008bf01c'][i % 3])
  }
  for (let i = 0; i < 1920; i++) {
    let x = r() * 1550,
      y = r() * 970,
      j = r() ** 6
    if (j > 0.91) glow(c, x, y, 9, '#78bfffaf')
    box(c, x, y, j * 2 + 0.55, j * 2 + 0.55, ['#ffffffaa', '#ffe3b56b', '#b7ddffd9'][i % 3])
  }
  return c.canvas
}
let planetImg, sky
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
  sky ??= skyMap()
  planetImg ??= planet()
  const t = s.rail,
    curve = 106 * Math.sin(t * 0.22),
    x = 628 + curve - (s.x - 640) * 0.085,
    y = 303 - (s.y - 294) * 0.15
  c.drawImage(sky, -210 + curve * 0.22 - (s.x - 640) * 0.095, -145 - (s.y - 294) * 0.12)
  const px = 15 + Math.sin(t * 0.052) * 360 + curve * 0.19,
    py = 1005 - 107 * Math.cos(t * 0.1)
  glow(c, px, py, 942, '#04adff')
  arc(c, px, py, 741, '#20acf4', 9)
  arc(c, px, py, 738, '#a7faff', 4)
  c.drawImage(planetImg, px - 740, py - 740, 1480, 1480)
  const sun = 972 + curve * 0.8
  glow(c, sun, 181, 240, '#62caff99')
  glow(c, sun, 181, 70, '#caffff')
  disc(c, sun, 181, 8, white)
  disc(c, sun, 181, 170, '#acffff76', 1.2)
  if (s.stage === 2) {
    const p = (t % 4.4) / 4.4
    gate(c, x, y, 0.58 / (1 - p * 0.87), t)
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
const hull = '#e9f2ff',
  steel = '#788dae'
function interceptor(c, s) {
  const roll = s.roll ? TAU * (1 - s.roll / 0.54) : 0
  at(c, s.x, shipY(s), 1, 0.1 * s.bank)
  // Rotate the wing and engine mount coordinates about the longitudinal axis.
  const angle = -0.57 * s.bank + roll,
    co = Math.cos(angle),
    si = Math.sin(angle)
  const engine = (x, y) => {
    const tail = 77 + Math.sin(s.time * 68) * 10
    poly(c, '#00baff70', x - 14, y, x, y + tail * 1.7, x + 14, y)
    poly(c, blue, x - 9, y, x, y + tail, x + 9, y)
    poly(c, white, x - 6, y, x, y + tail * 0.72, x + 6, y)
  }
  for (let side of [-1, 1]) engine(side * 34 * co, side * 34 * si + 35)
  for (let side of [-1, 1]) {
    c.save()
    c.transform(co * side, si * side, 0, 1, 0, 0)
    poly(c, '#253653', 8, -33, 124, 30, 134, 52, 40, 42, 10, 52)
    poly(c, hull, 10, -44, 114, 23, 130, 45, 43, 31, 10, 46)
    poly(c, steel, 43, -7, 98, 21, 130, 45, 44, 30)
    poly(c, '#ed3b30', 58, -14, 73, -5, 91, 38, 80, 37)
    poly(c, '#273657', 32, 12, 48, 8, 63, 31, 43, 33)
    line(c, '#b1e4ff', 3, 51, -16, 114, 24)
    box(c, 108, 3, 6, 37, steel)
    box(c, 108, 0, 6, 12, hot)
    panel(c, 15, -9, 38, 57, '#425878', '#a8c3dc')
    box(c, 20, -4, 5, 38, '#d9ecff')
    box(c, 41, -8, 7, 42, ink)
    poly(c, hull, 23, 19, 41, -39, 49, -31, 43, 20)
    poly(c, '#e13926', 32, 9, 41, -39, 47, -31)
    c.restore()
  }
  poly(c, '#2a3c5e', 0, -85, -24, -3, -18, 52, 18, 52, 24, -3)
  poly(c, hull, 0, -85, -22, -1, -12, 43, 12, 43, 22, -1)
  poly(c, steel, 0, -77, 0, 38, -10, 41, -21, -1)
  poly(c, '#102340', 0, -52, 13, -16, 8, 3, -9, 3, -14, -16)
  poly(c, '#579bcb', 0, -45, 8, -19, -3, -25, -9, -15)
  box(c, -8, 12, 16, 23, '#294068')
  for (let d of [-1, 1]) {
    const x = d * 34 * co,
      y = d * 34 * si + 35
    disc(c, x, y, 19, ink, 15)
    arc(c, x, y, 15, steel, 2)
    glow(c, x, y, 55, '#16dcff')
    disc(c, x, y, 12, blue, 9)
    disc(c, x, y, 8, white, 7)
  }
  if (s.roll || s.safe > 0.75) {
    arc(c, 0, 0, 106, '#84faff', 3, 0.68, s.time * 16)
    arc(c, 0, 0, 120, '#18e2ff88', 10, 0.44, s.time * -16)
    glow(c, 0, 0, 126, '#69ffff80')
  }
  c.restore()
}
function attacker(c, t) {
  const ace = t.kind === 'ace'
  at(c, t.x, t.y, t.r / 46, 0.32 * Math.sin(t.age * 2 + t.slot))
  for (const d of [-1, 1]) {
    c.save()
    c.scale(d, 1)
    poly(c, '#1a1229', 8, -9, 51, -35, 62, -23, 43, 14, 9, 21)
    poly(c, ace ? '#ffbc34' : '#ef3923', 12, -8, 58, -32, 38, 9, 18, 14)
    poly(c, ace ? '#df5823' : '#951a30', 24, -3, 51, -24, 38, 9, 18, 14)
    line(c, '#ffd397', 2, 12, -8, 58, -32)
    panel(c, 30, -7, 13, 32, '#372034', '#ff9b57')
    box(c, 33, 14, 7, 10, hot)
    c.restore()
  }
  poly(c, '#0e1020', -26, -19, 0, -33, 26, -19, 24, 13, 0, 33, -24, 13)
  poly(c, '#777188', -21, -13, 0, -30, 21, -13, 0, 21)
  poly(c, '#39172c', -20, -12, 20, -12, 0, 21)
  glow(c, 0, 0, 39, '#ff190c')
  disc(c, 0, 0, 10, '#ff6d19')
  disc(c, 0, 0, 6, white)
  if (t.shot - t.age < 0.65) {
    arc(c, 0, 0, 54, '#ff6438', 3, 1 - (t.shot - t.age) / 0.65)
    glow(c, 0, 0, 51, '#ff4933')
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
export function drawOrbit(c, s) {
  route(c, s)
  if (s.boss) citadel(c, s.boss)
  else for (const t of s.targets) if (t.hp > 0 && t.age >= 0) attacker(c, t)
  if (s.boss?.beam) {
    const { x, charge } = s.boss.beam
    const width = 91,
      h = 720 * charge
    box(c, x - width, 0, 2 * width, 720, '#ff392b2b')
    for (const d of [-1, 1]) {
      box(c, x + d * width - 1, 0, 3, 720, '#ff8d6b')
      box(c, x + d * width - 3, 720 - h, 6, h, hot)
    }
    panel(c, x - 89, 149, 178, 33, '#8f231d', hot)
    text(c, 'CLEAR LANE', x, 173, 19, white)
  }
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

    line(c, '#ff682e', r * 0.74, b.x, b.y, b.x - (b.tx - b.ox) * 0.11, b.y - (b.ty - b.oy) * 0.11)
    glow(c, b.x, b.y, r * 3, '#ff3100')
    disc(c, b.x, b.y, r, '#ff6336')
    disc(c, b.x, b.y, r * 0.6, white)
  }
  interceptor(c, s)
  // Always show the projected point of impact above the player's hull.
  for (const b of s.bolts) {
    if (b.p < 0.5) continue
    const radius = 48 + (1 - b.p) * 76
    arc(c, b.tx, b.ty, radius, '#ff5928', 3, b.p)
    if (Math.hypot(b.tx - s.x, b.ty - shipY(s)) < 48 && !s.roll) {
      arc(c, b.tx, b.ty, 48, '#ff5129', 4, 1)
      text(c, 'EVADE', b.tx, b.ty + 9, 24, '#fff')
    }
  }
  if (s.pulse) {
    const p = 1 - s.pulse / 0.7
    arc(c, s.x, shipY(s), p * 1470, '#87f9ff', 9)
    glow(c, s.x, shipY(s), 300 + p * 600, '#52dfffaa')
  }
}
