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
function crane(c, x, y, k, color) {
  at(c, x, y, k)
  for (const sign of [-1, 1]) {
    poly(c, color, sign * 48, 0, sign * 110, 0, sign * 42, -187, sign * 15, -187)
    box(c, sign * 94 - 22, -10, 44, 12, color)
  }
  line(c, color, 9, -58, -96, 58, -96)
  box(c, -110, -200, 400, 14, color)
  box(c, -105, -214, 112, 21, color)
  line(c, color, 8, -30, -203, -14, -292, 0, -292, 40, -201)
  line(c, color, 2, -100, -215, -2, -289, 270, -201, 0, -285, 132, -199)
  for (let j = 0; j < 3; j++) box(c, 185 + j * 14, -195, 1, 111, color)
  box(c, 155, -92, 83, 35, color)
  box(c, 176, -106, 40, 20, color)
  for (let j = 0; j < 10; j++) box(c, j * 7 + 161, -87, 2, 24, '#ff9c5e45')
  disc(c, 0, -294, 3, '#ff4639')
  c.restore()
}
function sunset() {
  const c = surface(1550, 740),
    r = seed(753)
  box(c, 0, 0, 1550, 420, ramp(c, 0, 382, '#503c67', '#d8634e', '#ff9e45', '#ffe698'))
  glow(c, 1025, 193, 375, '#fff198e0')
  disc(c, 1025, 193, 94, '#fff7be')
  for (let j = 0; j < 72; j++) {
    let x = r() * 1550,
      y = r() * 207,
      w = r() * 190 + 21
    poly(
      c,
      '#55274835',
      x - w,
      y,
      x - 27,
      y - 17,
      x + 16,
      y - 13,
      x + w,
      y - 2,
      x + w + 30,
      y + 1,
      x - 20,
      y + 6,
    )
    line(c, '#ffd27599', 1, x - w, y, x + 2, y + 5, x + w * 0.62, y)
  }
  for (let j = 0; j < 3; j++) {
    let col = ['#ba6552', '#844455', '#453449'][j]
    for (let x = 0; x < 1550; ) {
      const h = 25 + r() * 85 + (x < 360 ? 45 : 0) - j * 18,
        w = 9 + r() * 58
      box(c, x, 338 - h, w, h + 45, col)
      box(c, x + w * 0.2, 327 - h, w * 0.4, 14, col)
      box(c, x, 338 - h, 3, h, '#ffcd7b66')
      if (r() < 0.3) box(c, x, 300 - h, 2, 47, col)
      for (let m = 0; m < h / 12; m++) box(c, x + 4, 342 - h + m * 9, w * 0.52, 2, '#ffb76555')
      x += w + 3
    }
  }
  crane(c, 824, 362, 0.63, '#7b4041')
  crane(c, 1148, 367, 0.8, '#6c3b42')
  crane(c, 430, 370, 1.18, '#392e3a')
  crane(c, 1310, 370, 1.34, '#302734')
  box(c, 0, 350, 1550, 55, ramp(c, 350, 50, '#ffe5ab', '#59617b', '#1a2436'))
  for (let i = 0; i < 140; i++) box(c, r() * 1550, 351 + r() * 41, r() * 60, 1, '#fff5af77')
  box(c, 0, 378, 1550, 368, ramp(c, 378, 308, '#a27661', '#615362', '#393f50', '#242a38'))
  glow(c, 1010, 355, 295, '#ff9a4155')
  return c.canvas
}
let sky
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
  box(c, 0, -195, 452, 195, wall)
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
  box(c, -20, -76, 40, 76, ink)
  box(c, -14, -72, 22, 70, '#37455a')
  box(c, -20, -64, 40, 19, '#ffab25')
  box(c, -20, -38, 40, 14, '#ffab25')
  disc(c, 0, -76, 20, '#9197a2', 4)
  c.restore()
}
function portal(c, n, t) {
  const pump = n === 9,
    end = n === 18
  if (pump) {
    for (const d of [-1, 1]) {
      at(c, 335 * d, -36)
      panel(c, -98, -300, 196, 380, '#323644', '#ff9969', 26)
      for (let j = 0; j < 5; j++) {
        box(c, -112, -257 + 70 * j, 224, 19, '#111928')
        box(c, -112, -257 + 70 * j, 224, 4, '#9c9294')
      }
      for (let j = 0; j < 4; j++) {
        let x = d * (110 - j * 24)
        line(c, '#ad4d31', 20, x, 122, x, -204)
        line(c, '#e6844e', 4, x - 5, 122, x - 5, -204)
      }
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
    box(c, d * 310 - 60, -216, 120, 12, white)
    glow(c, d * 310, -207, 120 + 19 * Math.sin(t * 7), light)
  }
}
function dock(c, s) {
  sky ??= sunset()
  const cam = s.rail * 36,
    move = Math.sin(cam * 0.078),
    eye = 640 + move * 78
  c.drawImage(sky, -135 + move * 49, -10)
  for (const j of [-12, -8.2, -5, -4.8, -0.06, 0.06, 4.8, 5, 8.2, 12]) {
    line(
      c,
      Math.abs(j) === 5 ? '#fbd070' : '#191e2b9c',
      Math.abs(j) === 5 ? 5 : 2,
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
    for (const side of [-1, 1]) {
      const x = eye + side * (450 + Math.cos(n) * 29) * k,
        y = 368 + 123 * k
      const stack = n * side
      if (stack % 4 !== 0) {
        if (stack % 3 !== 0) freight(c, x, y - 197 * k, k, side, stack + 1)
        freight(c, x, y, k, side, stack)
      }
      if (j < 5) bollard(c, eye + side * 365 * k, y, k)
    }
    if ([5, 9, 13, 18].includes(n) && k < 4) {
      at(c, eye, 368, k)
      portal(c, n, s.time)
      c.restore()
    }
    if (n % 4 === 3 && k < 3.3) {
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
        box(c, l - 25, -195, 50, 6, white)
        glow(c, l, -192, 63, '#ffbb6485')
      }
      panel(c, -108, -243, 216, 53, ink, '#e4c29d')
      text(c, 'DOCK   0' + (Math.abs(n + 1) / 4 + 1), 0, -204, 32, white)
      c.restore()
    }
  }
  for (let j = 0; j < 38; j++) {
    const x = (j * 163 + 17 * s.time) % 1280,
      y = 650 - ((j * 211 + 24 * s.time) % 624)
    box(c, x, y, 2 + (j % 3), 2, '#ffc990bd')
  }
}
function gun(c, t) {
  const red = '#ff4430'
  at(c, 0, 0, 1, 0.1 * Math.sin(t.age * 2))
  panel(c, -18, -32, 36, 49, '#1b202d', '#9da3aa')
  disc(c, 0, 7, 24, '#0d1422')
  arc(c, 0, 7, 20, '#787585', 3)
  for (let j = 0; j < 5; j++) {
    const x = Math.sin(j * 1.257) * 12,
      y = 7 + Math.cos(j * 1.257) * 12
    disc(c, x, y, 6, '#5f6473')
    disc(c, x, y, 4, ink)
  }
  if (t.charge > 0.5) {
    glow(c, 0, 7, 51, red)
    disc(c, 0, 7, 4 + t.charge * 5, '#fff3ab')
  }
  c.restore()
}
function bot(c, t) {
  const plate = t.kind === 'H' ? '#eb8b25' : '#cf4022'
  const pale = '#ffc48a'
  for (const d of [-1, 1]) {
    c.save()
    c.scale(d, 1)
    line(c, '#1c1d27', 23, 14, 22, 24, 47, 25, 76)
    panel(c, 13, 43, 26, 29, plate, pale)
    panel(c, 10, 68, 39, 16, '#20212c', '#7c7984')
    box(c, 18, 52, 18, 7, '#702820')
    for (let j = 0; j < 3; j++) box(c, 20 + 5 * j, 53, 2, 5, ink)
    disc(c, 13, 26, 12, ink)
    c.restore()
  }
  panel(c, -36, -36, 72, 66, '#171f30', '#ffb764', 10)
  panel(c, -32, -32, 64, 37, plate, pale, 8)
  line(c, '#a53b27', 3, -29, -25, -17, -4, 21, -4, 29, -25)
  poly(c, '#852831', -30, -21, 0, -12, 31, -21, 29, 0, 0, 9, -29, 0)
  for (let j = 0; j < 3; j++) box(c, -16, 6 + j * 7, 32, 4, '#4e5769')
  for (const d of [-1, 1]) {
    at(c, d * 46, -12, 1, -d * 0.14)
    panel(c, -13, -14, 26, 57, '#283447', '#fee6bc')
    panel(c, -23, -34, 46, 36, plate, pale, 9)
    box(c, -18, -18, 36, 11, '#ffbb45')
    stripes(c, -17, -18, 37, 11, ink, 12)
    box(c, -12, -31, 17, 4, '#ff9667')
    for (let j = 0; j < 3; j++) box(c, 11 + j * 3, -29, 1.6, 8, ink)
    c.restore()
  }
  at(c, -41, 7, 1)
  gun(c, t)
  c.restore()
  if (t.kind === 'H') {
    at(c, 42, 7, 1)
    gun(c, t)
    c.restore()
  } else panel(c, 31, 11, 29, 26, '#1d2231', '#5e646d')
  at(c, 0, -49 + Math.sin(t.age * 5) * 2, 1)
  panel(c, -27, -21, 54, 43, '#101421', '#ffc68e', 11)
  panel(c, -22, -18, 44, 12, '#555865', '#99948e', 4)
  box(c, -21, -4, 42, 7, '#ff231e')
  glow(c, 0, 0, 29, '#ff2513')
  box(c, -18, -2, 36, 3, '#fff7cd')
  for (let j = -2; j <= 2; j++) box(c, j * 5, 8, 2, 8, '#505463')
  c.restore()
}
function drone(c, t) {
  const good = t.kind === '+',
    metal = good ? '#57ded8' : '#e85126'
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
    text(c, 'MED', 0, -37, 18, '#adffff')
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
function warden(c, s) {
  const { x, y } = s.boss
  disc(c, x, 535, 282, '#15162699', 33)
  for (let d of [-1, 1]) {
    const arm = s.targets[d === 1 ? 1 : 0]
    line(c, ink, 65, x + d * 37, y + 30, x + d * 99, y + 84, x + d * 113, 514)
    panel(c, x + d * 113 - 52, 477, 104, 57, ink, '#ffd98a')
    line(c, '#4e515e', 25, x + d * 37, y + 30, x + d * 99, y + 84, x + d * 113, 514)
    if (arm.hp) line(c, '#29263a', 73, x, y - 10, arm.x, arm.y)
    panel(c, x + d * 118 - 53, y - 77, 106, 121, '#a63922', '#ffc371', 17)
    stripes(c, x + d * 118 - 48, y - 66, 92, 23, ink, 24)
  }
  panel(c, x - 94, y - 95, 188, 190, ink, white, 27)
  panel(c, x - 74, y - 133, 148, 55, '#2b3541', '#f78656')
  box(c, x - 50, y - 112, 100, 9, '#ff321d')
  glow(c, x, y - 110, 70, '#ff1f2f')
}
export function drawDock(c, s) {
  dock(c, s)
  if (s.boss) warden(c, s)
  for (const t of s.targets) {
    if (!t.hp || t.age < 0) continue
    const k = t.r / 55
    if (!s.boss)
      disc(c, t.x, t.y + (t.kind === '+' || t.kind === 'D' ? 213 : 78 * k), 68 * k, '#12142390', 13 * k)
    at(c, t.x, t.y, k * (1 - 0.12 * Math.exp(-t.age * 23)))
    if (t.kind === 'X') fuel(c)
    else if (t.kind === 'D' || t.kind === '+') drone(c, t)
    else if (!s.boss) bot(c, t)
    else if (t.side) {
      c.scale(2.5, 2.5)
      c.translate(0, -7)
      gun(c, t)
    }
    c.restore()
  }
}
export function foreground(c, s) {
  const y = 664 - s.cover * 347
  if (s.cover > 0.01) box(c, 0, 0, 1280, 720, 'rgba(4,17,34,' + s.cover * 0.35 + ')')
  panel(c, -50, y, 1380, 450, '#141c29', '#b1bac6')
  box(c, 0, y + 6, 1280, 21, '#424455')
  stripes(c, 0, y + 6, 1280, 21, '#e5aa40', 41)
  for (let j = 0; j < 8; j++) panel(c, j * 164 - 20, y + 41, 150, 315, '#252d3b', '#565566', 15)
  if (s.cover > 0.18) {
    panel(c, 436, y + 80, 408, 87, ink, blue, 9)
    text(c, s.ammo < 10 ? 'RELOADING' : 'IN COVER', 640, y + 122, 28, blue)
    box(c, 475, y + 141, 330, 6, '#313848')
    box(c, 475, y + 141, 330 * (s.ammo === 10 ? 1 : s.reload / 0.62), 6, blue)
  }
  // The receiver follows the sight with a delayed kick.
  at(
    c,
    862 + (s.x - 640) * 0.28,
    735 + s.cover * 210 + (s.y - 350) * 0.09 + s.kick * 264,
    1,
    (s.x - 640) * 0.00024,
  )
  poly(c, ink, -27, 0, -109, -116, -105, -188, -66, -211, 1, -209, 142, -60, 154, 0)
  poly(c, '#5c6978', -105, -188, -67, -207, -1, -204, 127, -57, 30, -54)
  poly(c, '#30394e', -103, -180, 21, -52, 21, 25, -30, 25, -107, -109)
  for (let j = 0; j < 4; j++) line(c, '#101826', 8, -61 + j * 15, -128 + j * 15, -60 + j * 16, -86 + j * 17)
  panel(c, 11, -88, 134, 119, '#10151d', '#aabed5', 11)
  panel(c, 23, -75, 110, 72, '#263446', '#ff742f', 8)
  text(c, String(s.ammo).padStart(2, '0'), 76, -27, 41, '#abefff')
  line(c, ink, 21, -69, -160, -55, -184, 9, -184, 29, -139)
  box(c, -63, -190, 18, 8, hot)
  box(c, 4, -190, 18, 8, hot)
  if (s.kick > 0.045) glow(c, -76, -208, 175, '#ffbd40')
  c.restore()
}
