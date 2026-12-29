import { conduits } from './guardian-art.js'
import { capacity, reloadTime } from './arsenal.js'
import { trooper, weapon } from './models.js'
import { atPump } from './pump.js'
import { casing, manifold, shutter } from './pump-view.js'
import { protectedByCover, isFlying, clamp, ease } from './sim.js'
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
  backdrop,
  TAU,
  glow,
  stripes,
  panel,
  ink,
  hot,
  blue,
  white,
} from './paint.js'

const rust = ['#c75530', '#6a2927', '#f89855'],
  steel = ['#385369', '#1d293c', '#7393a3']
const stone = ['#907666', '#513f40', '#ffd597']
const palettes = [rust, steel, rust, stone, steel]
const shade = '#191826'
// Z increases down the pier. Each stop moves the camera by 36 metres.
function freight(c, x, y, k, sign, n) {
  if (y > 965 || k < 0.1) return
  const [wall, side, top] = palettes[Math.abs(n) % 5]
  at(c, x, y, k)
  c.scale(sign, 1)
  poly(c, '#110f1d66', 0, 0, 455, 0, 285, 38, -31, 13)
  poly(c, side, 0, 0, -67, -47, -67, -170, 0, -194)
  line(c, top, 3, -67, -170, 0, -194)
  for (let i = 1; i < 8; i++) line(c, '#090e1f60', 3, -8 * i, -190 + 3 * i, -8 * i, -i * 5)
  box(c, 0, -195, 452, 195, ramp(c, -195, 195, wall, wall, side))
  for (let i = 8; i < 442; i += 21) {
    box(c, i, -186, 8, 179, '#070f1f42')
    box(c, i + 8, -186, 2, 179, '#ffecbd44')
  }
  for (let i = 0; i < 3; i++) box(c, 223 * i, -194, 6, 194, side)
  box(c, 0, -195, 450, 4, top)
  box(c, 0, -9, 450, 9, side)
  box(c, 10, -185, 32, 21, white)
  box(c, 13, -181, 26, 3, ink)
  c.scale(sign, 1)
  text(c, 'PX  0' + ((Math.abs(n) % 9) + 1), sign * 146, -80, 38, '#ffedce8a')
  c.restore()
}
function bollard(c, x, y, k) {
  at(c, x, y, k)
  disc(c, -9, 2, 47, '#06081872', 8)
  disc(c, 0, 0, 30, ink, 6)
  disc(c, 0, -4, 30, '#546078', 5)
  box(c, -20, -76, 40, 76, ink)
  box(c, -14, -72, 22, 70, '#37455a')
  box(c, -20, -64, 40, 19, '#ffab25')
  box(c, -20, -38, 40, 14, '#ffab25')
  box(c, 9, -76, 11, 72, '#050d2066')
  box(c, -14, -76, 4, 72, '#ffeaba55')
  disc(c, 0, -76, 20, '#9197a2', 4)
  disc(c, 0, -76, 13, '#182538', 3)
  c.restore()
}
// A cone in the mist and a broken, foreshortened return on the wet deck.
function floodlight(c, x, y, length, color) {
  at(c, x, y)
  poly(c, ramp(c, 0, length, color + '68', color + '13', color + '04'),
    -27, 0, 27, 0, 103, length, -103, length)
  panel(c, -44, -16, 88, 20, ink, '#a3afbb')
  box(c, -36, -8, 72, 8, white)
  glow(c, 0, 0, 95, color + 'ca')
  disc(c, 0, 0, 56, '#ffedce66', 4)
  c.translate(0, length)
  c.scale(1, 0.27)
  glow(c, 0, 0, 114, color + '69')
  c.restore()
  const rnd = seed(19)
  for (let j = 0; j < 26; j++) {
    const w = 12 + rnd() * 47
    box(c, x - w / 2 + rnd() * 29 - 14, y + length + j * 5, w, 1 + rnd() * 3,
      color + (j % 3 ? '45' : '23'))
  }
}
function portal(c, n) {
  const pump = n === 13,
    end = n === 30
  if (pump) {
    for (const d of [-1, 1]) {
      at(c, 335 * d, -36)
      const metal = c.createLinearGradient(-98, 0, 98, 0)
      for (const [i, color] of ['#141829', '#53566a', '#343649', '#181e31'].entries())
        metal.addColorStop(i / 3, color)
      panel(c, -98, -300, 196, 380, metal, '#ff9969', 26)
      for (let j = 0; j < 5; j++) {
        box(c, -112, -257 + 70 * j, 224, 19, '#111928')
        box(c, -112, -257 + 70 * j, 224, 4, '#9c9294')
      }
      for (let j = 0; j < 4; j++) {
        const x = d * (75 - j * 30), bend = -60 - j * 35
        for (const [offset, width, color] of [[0, 26, ink], [0, 19, '#943d2c'], [-4, 6, '#da7440'], [-6, 2, '#ffc17e']])
          line(c, color, width, x + offset, 118, x + offset, bend + 16, x + d * 16 + offset, bend, d * 125, bend)
        for (const y of [bend + 27, 49]) {
          box(c, x - 15, y, 30, 14, ink)
          box(c, x - 14, y + 1, 28, 4, '#8991a2')
          box(c, x - 10, y + 6, 20, 4, '#4e5667')
        }
      }
      panel(c, -101, 87, 202, 27, ink, '#9295a1')
      box(c, -97, 94, 194, 4, '#435164')
      c.restore()
    }
  }
  if (end) {
    panel(c, -413, -306, 826, 435, '#212839', '#deaa7c', 15)
    for (let j = 0; j < 16; j++) {
      box(c, -350, -250 + j * 23, 700, 20, '#394354')
      box(c, -350, -250 + j * 23, 700, 3, '#535972')
    }
    for (const d of [-1, 1]) {
      panel(c, d * 362 - 21, -278, 42, 400, '#172031', '#eee')
      for (let j = 0; j < 4; j++) box(c, d * 362 - 6, -240 + 89 * j, 12, 59, '#ff5129')
      glow(c, d * 362, -80, 120, '#fd381a8a')
    }
  }
  for (const d of [-1, 1]) {
    panel(c, d * 426 - 34, -345, 68, 468, ink, '#ff945b')
    box(c, d * 426 - 26, -344, 34, 465, '#5a5153')
    for (let j = 0; j < 7; j++) box(c, d * 426 - 35, 72 - j * 54, 70, 19, '#292430')
    box(c, d * 426 - 33, -40, 66, 113, ink)
    for (let j = 0; j < 4; j++)
      line(c, '#f58640', 14, d * 426 - 29, -26 + 24 * j, d * 426 + 29, -18 + 24 * j)
  }
  const col = pump ? '#a73428' : end ? '#3e5369' : '#ac5738'
  for (let j = 0; j < 3; j++) {
    const y = -365 + j * 50
    box(c, -470, y, 940, 49, col)
    box(c, -470, y + 40, 940, 9, ink)
    box(c, -470, y, 940, 4, '#ffb363')
    for (let k = 0; k < 8; k++) box(c, -427 + k * 120, y, 15, 46, '#261f30')
  }
  panel(c, -207, -319, 414, 87, ink, '#ffc68c')
  stripes(c, -170, -295, 345, 36, '#9c673a', 42)
  for (const d of [-1, 1]) {
    const light = pump || end ? '#ff341a' : '#ffaf32'
    floodlight(c, d * 310, -208, 331, light)
  }
}
const original = [0, 0, 1, 1, 1], expanded = [0, 0, 1, 1, 2, 2, 3, 3, 3]
function dock(c, s, tiles) {
  const cam = s.rail * 36,
    move = Math.sin(cam * 0.078),
    eye = 640 + move * 78
  const tile = tiles[s.stage]
  const k = ease(clamp(s.rail - s.stage + 1, 0, 1))
  const plate = (n) => horizon(c, 'harbours', n, move * 28, 0)
  if (s.stage && k < 1 && tiles[s.stage - 1] !== tile) {
    plate(tiles[s.stage - 1])
    c.globalAlpha = k
  }
  plate(tile)
  c.globalAlpha = 1
  const cold = tile === 3
  const light = tile === 0 ? '#ffb353' : tile === 1 ? '#50eaff' : cold ? '#84fff9' : '#ff7e36'
  box(c, 0, 381, 1280, 339, ramp(c, 381, 339, '#050b1900', '#10172e4d', '#06102093'))
  // Distant haze, then two raised drainage channels converging at the eye.
  at(c, eye, 360)
  c.scale(2.4, 0.56)
  glow(c, 0, 0, 195, light + '37')
  c.restore()
  for (const d of [-1, 1]) {
    at(c, eye, 368)
    c.scale(d, 1)
    poly(c, '#081123b0', 0, 0, 853, 352, 1020, 352)
    line(c, light + '88', 2, 0, 0, 853, 352)
    for (let i = 1; i <= 44; i++) {
      const y = 1230 / (i * 1.1 - cam % 1.1)
      if (y > 280) continue
      line(c, '#8597a77a', y / 50, 2.45 * y, y, 2.88 * y, y)
    }
    c.restore()
  }
  // Travel lights and their elongated specular pools are tied to rail depth.
  for (let j = 8; j >= 1; j--) {
    const z = j * 7 - (((cam % 7) + 7) % 7),
      k = 12 / z
    if (k > 3) continue
    for (const d of [-1, 1]) {
      const x = eye + d * 243 * k,
        y = 400 + 105 * k
      if (x < 0 || x > 1280) continue
      at(c, x, y, k)
      box(c, -10, -4, 20, 6, light)
      c.scale(1, 4)
      glow(c, 0, 10, 22, light + '6a')
      box(c, -2, 2, 4, 20, light + '59')
      c.restore()
    }
  }
  for (const j of [-12, -8.2, -5, -4.8, -0.06, 0.06, 4.8, 5, 8.2, 12]) {
    line(
      c,
      Math.abs(j) === 5 ? light + '88' : '#191e2b52',
      Math.abs(j) === 5 ? 3 : 1,
      eye,
      368,
      eye + j * 143,
      760,
    )
  }
  for (let j = 18; j >= 1; j--) {
    const z = j * 4 - (((cam % 4) + 4) % 4),
      k = 10 / z,
      y = 368 + 123 * k
    if (y > 850) continue
    line(c, '#1c1b264d', 2, 0, y, 1280, y)
    for (const side of [-1, 1]) {
      box(c, eye + side * 380 * k, y, side * 42 * k, 7 * k, '#ec9944')
      if (j % 2 === 0) box(c, eye + side * 15 * k, y, side * 6 * k, 32 * k, '#ffe7a285')
    }
  }
  for (let j = 9; j >= 0; j--) {
    const n = Math.floor(cam / 9) + j + 1,
      z = 9 * n - cam,
      k = 10 / z
    if (z > 37) continue
    const yard = [1, 3, 7].includes(s.stage)
    for (const side of [-1, 1]) {
      const x = eye + side * (450 + Math.cos(n) * 29) * k,
        y = 368 + 123 * k
      const stack = n * side
      if (yard && stack % 4 !== 0 && (j < 2 || s.phase === 'ride')) {
        if (stack % 3 !== 0) freight(c, x, y - 197 * k, k, side, stack + 1)
        freight(c, x, y, k, side, stack)
      }
      if (j < 4) bollard(c, eye + side * 365 * k, y, k)
    }
    // Work lamps belong to the world, including on the approach to a stop.
    if (n % 4 === 1 && ![5, 13, 29].includes(n) && k < 2.4) {
      for (const d of [-1, 1]) {
        at(c, eye, 368, k)
        c.scale(d, 1)
        c.globalAlpha = clamp((37 - z) / 14, 0, 1)
        line(c, ink, 13, 432, 126, 432, -154, 392, -194, 335, -194)
        line(c, '#93a5b5', 3, 427, 124, 427, -152, 390, -189, 335, -189)
        floodlight(c, 347, -180, 303, light)
        c.restore()
      }
    }
    if ([5, 13, 30].includes(n) && k < 4 && (j === 0 || s.phase === 'ride')) {
      at(c, eye, 368, k)
      portal(c, n)
      c.restore()
    }
    if (n % 4 === 3 && k < 3.3 && (s.phase === 'ride' || (yard && j < 3))) {
      at(c, eye, 368, k)
      for (const side of [-1, 1]) {
        box(c, side * 403 - 18, -245, 36, 370, ink)
        box(c, side * 403 - 15, -245, 8, 370, '#586579')
        box(c, side * 403 - 17, -40, 34, 90, '#ffb847')
        stripes(c, side * 403 - 17, -35, 36, 22, ink, 19)
      }
      box(c, -428, -239, 856, 44, shade)
      box(c, -428, -238, 856, 4, '#e1884b')
      for (let l = -403; l < 384; l += 59) line(c, '#635461', 6, l, -201, l + 24, -232, l + 57, -201)
      for (let l = -300; l <= 300; l += 200) {
        floodlight(c, l, -191, 314, '#ffbb64')
      }
      panel(c, -108, -243, 216, 53, ink, '#e4c29d')
      text(c, 'DOCK   0' + (Math.abs(n + 1) / 4 + 1), 0, -204, 32, white)
      c.restore()
    }
  }
}
function weather(c, tile, time) {
  const cold = tile === 3
  const count = tile === 1 ? 270 : cold ? 156 : 62
  c.beginPath()
  for (let i = 0; i < count; i++) {
    const t = time * (0.6 + (i % 6) * 0.23)
    const x = (i * 171.8 + t * (cold ? 63 : 27)) % 1280
    if (tile === 1) {
      const y = (i * 227 + t * 736) % 760
      c.moveTo(x, y)
      c.lineTo(x - 4, y + 21)
    } else {
      const y = (i * 197 + t * (cold ? 91 : -40)) % 735
      const r = 1 + (i % 3) * 0.36
      c.moveTo(x + r, (735 + y) % 735)
      c.arc(x, (735 + y) % 735, r, 0, TAU)
    }
  }
  if (tile === 1) {
    c.strokeStyle = '#b0eaff55'
    c.lineWidth = 0.9
    c.stroke()
  } else {
    c.fillStyle = cold ? '#e4fcffb0' : '#ffbe61b0'
    c.fill()
  }
}
function gun(c, t, act, reduced) {
  const red = '#ff4430'
  at(c, 0, 0, 1, reduced ? 0 : 0.1 * Math.sin(t.age * 2))
  panel(c, -18, -32, 36, 49, '#1b202d', '#9da3aa')
  disc(c, 0, 7, 24, '#0d1422')
  arc(c, 0, 7, 20, '#787585', 3)
  // Rotary muzzle, furnace grate and paired cryogenic barrels.
  if (act === 2) {
    for (const d of [-1, 1]) {
      const live = d < 0 ? t.charge > 0.65 : t.echo > 0
      disc(c, d * 9, 7, 8, '#6995aa', 13)
      disc(c, d * 9, 7, 6, live ? '#ffed98' : ink, 10)
      if (live) glow(c, d * 9, 7, 18, '#ff5724')
    }
  } else if (act === 1) {
    for (const d of [-1, 0, 1]) {
      box(c, 9 * d - 3, -5, 6, 24, '#9c3729')
      box(c, 9 * d - 2, 18 - t.charge * 22, 4, t.charge * 22, '#ffde61')
    }
  } else {
    at(c, 0, 7, 1, reduced ? 0 : t.charge * TAU)
    for (let j = 0; j < 5; j++) {
      c.rotate(TAU / 5)
      disc(c, 12, 0, 6, '#677283')
      disc(c, 12, 0, 4, ink)
    }
    c.restore()
  }
  if (act !== 2 && t.charge > 0.5) {
    glow(c, 0, 7, 37, red)
    disc(c, 0, 7, 4 + t.charge * 5, '#fff3ab')
  }
  c.restore()
}
function drone(c, t) {
  const good = t.kind === '+',
    metal = good ? '#57ded8' : '#e85126'
  if (good) {
    arc(c, 0, 0, 60, '#64ffd3', 3, 0.73, -0.73)
    panel(c, -42, -68, 84, 26, '#063636', '#66ffe3')
  }
  if (t.kind === 'V') {
    for (const d of [-1, 1]) {
      poly(c, ink, d * 19, -25, d * 77, -48, d * 62, 14, d * 30, 24)
      poly(c, '#ffa926', d * 34, -25, d * 69, -41, d * 58, -18)
      disc(c, d * 57, -20, 24, '#47536a', 8)
      disc(c, d * 57, -21, 20, ink, 5)
      line(
        c,
        '#ccd2e2',
        3,
        d * 57 - 19 * Math.cos(t.age * 41),
        -20,
        d * 57 + 19 * Math.cos(t.age * 41),
        -20,
      )
    }
  }
  for (const d of [-1, 1]) {
    at(c, d * 41, 0, 1, d * -0.23)
    panel(c, -12, -17, 24, 37, ink, white)
    box(c, -9, -13, 18, 23, metal)
    disc(c, 0, 21, 10, blue, 4)
    glow(c, 0, 22, 23, blue)
    c.restore()
  }
  panel(c, -34, -24, 68, 49, metal, white, 13)
  if (good) {
    box(c, -16, -5, 32, 10, ink)
    box(c, -5, -16, 10, 32, ink)
    text(c, 'HOLD', 0, -49, 17, '#adffff')
  } else {
    disc(c, 0, 0, 21, ink)
    disc(c, 0, 0, 13, '#ff241b')
    glow(c, 0, 0, 24, '#ff5729')
    disc(c, 0, 0, 7, white)
  }
}
function fuel(c) {
  panel(c, -33, -55, 66, 119, '#e04219', white)
  for (let i = -1; i <= 1; i += 2) {
    box(c, -37, i * 45, 74, 12, ink)
    box(c, -32, i * 45, 39, 4, '#878793')
  }
  poly(c, '#ffdd6d', 0, -29, 29, 0, 0, 29, -29, 0)
  text(c, '!', 0, 13, 37, ink)
}
// A rupture is visual only. The tank is spent from the lethal impact tick.
function spentTank(c, t, rupture, reduced) {
  at(c, t.x, t.y, t.r / 55)
  disc(c, 0, 69, 101, '#100e17af', 20)
  for (const d of [-1, 1]) {
    poly(c, '#322933', 9 * d, 65, 52 * d, 51, 95 * d, 49, 61 * d, 65, 83 * d, 73)
    poly(c, '#824433', 37 * d, 60, 54 * d, 57, 49 * d, 70)
  }
  if (rupture) {
    const p = 1 - rupture.life / rupture.max
    c.save()
    c.globalAlpha = (1 - p) ** 2
    for (let j = 0; j < 5; j++) {
      const drift = reduced ? 0 : 90 * p
      disc(c, Math.sin(j * 7) * 26 + drift * 0.5, -j * 12 - drift, 26 + j * 4, '#312b36af')
    }
    glow(c, 0, 22, 98, '#ff9122')
    for (const d of [-1, 1]) {
      poly(c, '#bd451e', d * 32, 44, d * 39, -40, d * 12, -55, d * 23, -14, d * 8, 6, d * 19, 39)
      line(c, '#ffde77', 4, d * 12, -55, d * 23, -14, d * 8, 6, d * 19, 39)
      if (reduced) continue
      for (let j = 0; j < 6; j++) {
        const x = d * (32 + (107 + j * 36) * p)
        const y = -18 - (175 + (j * 87) % 210) * p + 490 * p * p
        if (y > 68) continue
        at(c, x, y, 1, j + d * p * 9)
        poly(c, j % 2 ? ink : '#ffab46', -9, 4, -3, -6, 10, 2)
        line(c, '#fff1a4', 2, -3, -6, 10, 2)
        c.restore()
      }
    }
    c.restore()
  }
  poly(c, '#312935', -32, 57, -38, 8, -15, 32, -4, 17, 14, 35, 33, 13, 32, 58)
  line(c, '#fb924c', 3, -38, 8, -15, 32, -4, 17, 14, 35, 33, 13)
  panel(c, -38, 43, 76, 20, ink, '#988675')
  stripes(c, -32, 48, 66, 9, '#958176', 16)
  c.restore()
}
function warden(c, s) {
  const { x, y } = s.boss
  disc(c, x, 535, 282, '#15162699', 33)
  for (let d of [-1, 1]) {
    const arm = s.targets[d === 1 ? 1 : 0]
    line(c, ink, 65, x + d * 37, y + 30, x + d * 99, y + 84, x + d * 113, 514)
    panel(c, x + d * 113 - 52, 477, 104, 57, ink, '#ffd98a')
    line(c, '#4e515e', 25, x + d * 37, y + 30, x + d * 99, y + 84, x + d * 113, 514)
    at(c, x, y)
    c.scale(d, 1)
    // Hydraulic leg and a dock crane's high, striped counterweight.
    line(c, '#b8c3c9', 10, 71, 76, 111, 146)
    panel(c, 72, 90, 71, 42, '#312f3d', '#626777', 9)
    disc(c, 100, 95, 25, ink)
    arc(c, 100, 95, 16, '#ae6442', 6)
    panel(c, 87, -112, 122, 98, '#50282b', '#ff975e', 14)
    panel(c, 96, -104, 103, 43, '#dc542a', '#ffd790')
    for (let j = 0; j < 5; j++) box(c, 108 + j * 16, -94, 10, 13, ink)
    poly(c, ink, 180, -88, 211, -80, 244, -22, 218, 13, 171, -38)
    line(c, '#a4b4c9', 6, 199, -78, 225, -28, 200, 8)
    for (const u of [107, 187]) disc(c, u, -69, 4, white)
    c.restore()
    if (arm.hp) line(c, '#29263a', 73, x, y - 10, arm.x, arm.y)
    panel(c, x + d * 118 - 53, y - 77, 106, 121, '#a63922', '#ffc371', 17)
    stripes(c, x + d * 118 - 48, y - 66, 92, 23, ink, 24)
  }
  panel(c, x - 94, y - 95, 188, 190, ink, white, 27)
  panel(c, x - 74, y - 133, 148, 55, '#2b3541', '#f78656')
  box(c, x - 50, y - 112, 100, 9, '#ff321d')
  glow(c, x, y - 110, 70, '#ff1f2f')
}
function siege(c, s, reduced) {
  const { x, y } = s.boss
  const cold = s.act === 2,
    accent = cold ? '#66faff' : '#ff9a37'
  disc(c, x, 540, 331, '#080b199e', 43)
  if (cold) {
    for (const d of [-1, 1]) {
      at(c, x, y)
      c.scale(d, 1)
      poly(c, '#11253f', 86, 0, 196, -113, 323, -145, 243, 61, 147, 140)
      poly(c, '#46769a', 158, 27, 211, -100, 312, -134, 249, -83)
      poly(c, '#c1eaf2', 237, 40, 254, -68, 312, -134)
      line(c, accent, 5, 155, 102, 222, 43, 238, -30)
      for (let j = 0; j < 5; j++) line(c, '#163752', 6, 183 + j * 12, -29 - j * 13, 216 + j * 12, -40 - j * 13)
      c.restore()
    }
    for (let j = 0; j < 24; j++) {
      at(c, x, y, 1, (j * TAU) / 24 + (reduced ? 0 : s.time * 0.23))
      poly(c, '#23384e', -22, -170, 0, -220, 22, -164, 17, -84, -17, -84)
      poly(c, '#8cacba', -22, -170, 0, -220, -5, -151, -17, -84)
      line(c, accent, 4, -12, -165, 0, -195)
      c.restore()
    }
  } else {
    for (const d of [-1, 1]) {
      at(c, x + 149 * d, y)
      c.scale(d, 1)
      const pressure = s.boss.slam || 0
      for (const u of [12, 69]) {
        const top = u === 12 ? -174 : -145
        panel(c, u - 25, top, 50, 127, '#362833', '#b08663', 9)
        for (let j = 0; j < 5; j++)
          box(c, u - 16, top + 11 + j * 11, 32, 6, pressure > 0.8 - j / 5 ? '#fff391' : '#de4820')
        if (pressure) glow(c, u, top + 25, 64, '#ff530080')
      }
      const lift = reduced ? 0 : 48 * pressure
      panel(c, 116, -58, 50, 154, '#564244', accent)
      box(c, 128, 36, 26, 110 - lift, '#b3a497')
      panel(c, 109, 136 - lift, 64, 48, ink, '#f9aa51')
      stripes(c, 113, 146 - lift, 59, 19, '#fc9c35', 14)
      panel(c, -110, -86, 220, 217, '#222635', accent, 27)
      panel(c, -141, 80, 282, 103, '#141d29', '#9396a3', 34)
      for (let n = -2; n <= 2; n++) {
        disc(c, n * 48, 132, 21, '#424856')
        arc(c, n * 48, 132, 15, accent, 4, 0.76, reduced ? 0 : d * s.time * 3)
        disc(c, n * 48, 132, 10, ink)
      }
      for (let j = 0; j < 6; j++) box(c, -86, -73 + j * 26, 172, 8, '#ec7038')
      c.restore()
    }
    if (s.boss.slam > 0) {
      const q = s.boss.slam
      box(c, 0, 536, 1280, 72, '#ff331f39')
      box(c, 0, 564, 1280 * q, 10, '#ff8f24')
      for (let j = 0; j < 2; j++) arc(c, x, y, 120 + 90 * q + j * 8, accent, 4, q)
    }
  }
  for (const a of s.targets)
    if (a.hp && a.side) {
      line(c, ink, 60, x, y, a.x, a.y)
      line(c, '#596879', 32, x, y, a.x, a.y)
      line(c, accent, 5, x, y, a.x, a.y)
      disc(c, a.x, a.y, 64, ink)
      arc(c, a.x, a.y, 61, accent, 4)
    }
  disc(c, x, y, 103, ink)
  for (let j = 0; j < 12; j++) arc(c, x, y, 91, accent, 9, 0.058, (j * TAU) / 12)
}
export function drawDock(c, s, reduced) {
  const tiles = s.classic ? original : expanded
  // Keep transitions live. Don't bake substitute type into a stop.
  if (s.phase === 'ride' || s.rail !== s.stage || !document.fonts.check('32px Russo')) {
    dock(c, s, tiles)
  } else {
    // Simultaneous damage and recoil can shift the scenery by 9.4 units.
    // Keep eight extra units beyond the camera's own six-unit vertical inset.
    backdrop(c, 'harbours', s.stage + '-' + tiles[s.stage], layer => {
      layer.translate(8, 8)
      dock(layer, s, tiles)
    }, -8, -8, 1296, 736)
  }
  weather(c, tiles[s.stage], reduced ? 0 : s.time)
}
export function dockActors(c, s, reduced) {
  if (s.boss) {
    if (s.act) siege(c, s, reduced)
    else warden(c, s)
    conduits(c, s, reduced)
  }
  if (atPump(s)) manifold(c, s, reduced)
  for (const t of s.targets) {
    if (t.kind === 'valve') continue // drawn with the pressure drum
    // The first Act II tank stays spent until this wave is removed.
    if (s.stage === 3 && !s.classic && !s.wave && t.kind === 'X' && !t.hp) {
      spentTank(c, t, s.effects.find(e => e.kind === 'rupture'), reduced)
    }
    if (!t.hp || t.age < 0) continue
    const k = t.r / 55
    if (!s.boss) {
      const y = isFlying(t) ? 501 : t.y + 80 * k
      if (!isFlying(t)) {
        at(c, t.x, y, k)
        c.scale(1, -0.52)
        c.translate(0, -80)
        c.globalAlpha = 0.19
        if (t.kind === 'X') fuel(c)
        else trooper(c, t)
        c.restore()
        at(c, t.x, y, k)
        for (let i = 0; i < 9; i++)
          box(c, -42 + Math.sin(i * 13) * 18, 14 + 8 * i, 69, 2, '#9cdfff23')
        // Short, dense contact and a soft shadow away from the work lights.
        c.scale(1, 0.21)
        glow(c, (640 - t.x) / 10, 0, 123, '#060617e0')
        c.restore()
      }
      disc(c, t.x, y, 68 * k, '#08081b93', 12 * k)
      if (t.kind === 'L' && t.charge > 0.38) line(c, '#ff341cca', 2, t.x - 38, t.y + 8, 640, 670)
    }
    at(c, t.x, t.y, k * (1 - 0.12 * Math.exp(-t.age * 23)))
    if (t.kind === 'X') {
      fuel(c)
      if (atPump(s)) casing(c, t)
    }
    else if (isFlying(t)) drone(c, t)
    else if (!s.boss) trooper(c, t)
    else if (t.side) {
      c.scale(2.5, 2.5)
      c.translate(0, -7)
      gun(c, t, s.act, reduced)
    }
    c.restore()
    if (t.kind === 'V') {
      const x = t.x,
        y = t.y + t.r + 37
      for (const d of [-1, 1])
        line(
          c,
          t.echo > 0 ? '#fff' : '#ff8c32',
          4,
          x - 8 + d * 7,
          y - 6,
          x + d * 7,
          y,
          x - 8 + d * 7,
          y + 6,
        )
    }
  }
}
export function foreground(c, s, reduced) {
  const y = 664 - s.cover * 347
  if (atPump(s)) shutter(c, s, reduced)
  if (s.cover > 0.01) box(c, 0, 0, 1280, 720, 'rgba(4,17,34,' + s.cover * 0.35 + ')')
  panel(c, -50, y, 1380, 450, '#141c29', '#b1bac6')
  box(c, 0, y + 6, 1280, 21, '#424455')
  stripes(c, 0, y + 6, 1280, 21, '#e5aa40', 41)
  for (let j = 0; j < 8; j++) panel(c, j * 164 - 20, y + 41, 150, 315, '#252d3b', '#565566', 15)
  if (s.cover > 0.18) {
    panel(c, 436, y + 80, 408, 87, ink, blue, 9)
    const safe = protectedByCover(s)
    const status = safe ? 'IN COVER' : 'EXPOSED'
    text(c, status + (s.reload ? '  /  RELOAD' : ''), 640, y + 122, 26, safe ? blue : '#ffbc67')
    box(c, 475, y + 141, 330, 6, '#313848')
    box(c, 475, y + 141, 330 * (s.ammo === capacity(s) ? 1 : s.reload / reloadTime(s)), 6, blue)
  }
  weapon(c, s, reduced)
}
