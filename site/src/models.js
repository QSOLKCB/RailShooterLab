import { forge, ports } from './foundry.js'
import { equipped, reloadTime } from './arsenal.js'
import { mesh, raster, baked, atlasView } from './mesh.js'
import { at, arc, disc, glow, line, TAU, white, blue, poly } from './paint.js'
const iron = 0x323c51,
  carbon = 0x141c2b,
  steel = 0x76869a,
  silver = 0xc3d1dd,
  ivory = 0xf5f6ec,
  amber = 0xfe7825,
  red = 0xe53217
const ice = 0x157f7ff,
  fire = 0x1ff3216,
  lamp = 0x1fff9c8
const pair = [-1, 1]
// The shoulder frame is common. Each unit carries different hardware.
function walker(kind) {
  const m = mesh(),
    p = m.part
  const heavy = kind === 'H',
    rifle = kind === 'L',
    riot = kind === 'R',
    tone = heavy ? amber : riot || kind === 'open' ? 0x39517b : rifle ? 0xb9c7c6 : red
  for (const d of pair) {
    p(d * 18, 35, 1, 19, 39, 23, carbon)
    p(d * 22, 54, 1, 22, 35, 23, iron)
    p(d * 22, 51, -11, 23, 23, 12, tone)
    p(d * 23, 74, -8, 30, 17, 44, carbon)
    p(d * 23, 71, -17, 26, 8, 30, steel)
    p(d * 22, 49, -18, 15, 4, 3, amber)
    for (let j = 0; j < 3; j++) p(d * 20, 14 + j * 6, 2, 9, 4, 30, steel)
    p(d * 29, -28, 16, 17, heavy ? 71 : 50, 33, iron)
    p(d * 39, -8, 2, 22, 69, 23, iron)
    p(d * 43, -22, -8, heavy ? 42 : 31, 33, 38, tone)
    p(d * 43, -14, -27, 28, 7, 3, carbon)
    for (let j = -1; j <= 1; j++) p(d * 43 + j * 7, -14, -29, 3, 5, 2, amber)
    p(d * 40, 12, -12, 27, 27, 28, carbon)
    if (d === -1 || heavy) {
      p(d * 37, 8, -31, 30, 30, 33, iron, 12)
      p(d * 37, 8, -47, 27, 27, 6, steel, 12)
      p(d * 37, 8, -50, 23, 23, 6, carbon, 12)
      if (rifle) {
        p(-37, 8, -57, 15, 15, 32, iron, 12)
        p(-37, 8, -74, 10, 10, 4, fire, 12)
      } else
        for (let j = 0; j < 5; j++) {
          const u = d * 37 + Math.cos((j * TAU) / 5) * 7,
            v = 8 + Math.sin((j * TAU) / 5) * 7
          p(u, v, -54, 7, 7, 4, steel, 8)
          p(u, v, -56, 5, 5, 4, carbon, 8)
        }
    }
  }
  p(0, 7, 0, 45, 46, 34, carbon)
  p(0, -12, -6, 58, 41, 41, iron)
  p(0, -20, -20, 53, 24, 26, tone)
  m.badge(0x82291e, -35, 3, [-25, -24], [25, -24], [14, -12], [-14, -12])
  p(0, -19, -38, 22, 4, 3, lamp)
  for (let j = 0; j < 4; j++) p(0, -4 + j * 6, -20, 23, 3, 14, steel)
  p(0, -49, 0, 43, 38, 40, carbon)
  p(0, -59, 0, 46, 19, 44, tone)
  p(0, -60, -22, 20, 4, 4, iron)
  p(0, -47, -20, 39, 11, 5, fire)
  p(0, -47, -23, 29, 4, 4, lamp)
  p(0, -36, -16, 17, 12, 14, steel)
  if (rifle) {
    p(16, -72, 0, 3, 38, 3, iron)
    p(16, -92, 0, 4, 5, 5, fire)
  }
  if (riot) {
    p(8, 10, -49, 91, 76, 17, iron)
    p(8, 10, -58, 82, 62, 7, steel)
    p(8, 10, -62, 75, 54, 6, 0x293751)
    for (let i = 0; i < 3; i++)
      m.badge(
        amber,
        -66,
        3,
        [-14, 5 + i * 10],
        [8, -4 + i * 10],
        [30, 5 + i * 10],
        [30, 10 + i * 10],
        [8, 1 + i * 10],
        [-14, 10 + i * 10],
      )
  }
  return m
}
function fighter(kind) {
  const m = mesh(),
    p = m.part
  const ace = kind === 'ace',
    lancer = kind === 'lancer',
    dart = kind === 'dart',
    bomber = kind === 'bomber'
  const tone = ace ? 0xffad18 : lancer ? 0xde3881 : dart ? 0xdad9fa : bomber ? 0xad69ee : red
  for (const d of pair) {
    const point = d * (dart ? 37 : 57),
      tip = bomber ? 6 : dart ? 37 : -32
    m.badge(
      carbon,
      5,
      29,
      [d * 4, -11],
      [point, tip - 4],
      [point * 1.16, tip + 12],
      [d * 41, 21],
      [d * 9, 22],
    )
    m.badge(tone, -13, 12, [d * 7, -10], [point, tip], [d * 38, 14], [d * 12, 23])
    p(d * 33, 3, -9, 13, lancer ? 71 : 32, 33, iron)
    p(d * 33, 11, -26, 6, lancer ? 40 : 13, 4, fire)
    if (bomber || ace) {
      p(d * 38, -5, 3, 24, 31, 41, iron, 8)
      p(d * 38, -5, -17, 21, 28, 9, tone, 8)
      p(d * 38, -5, -22, 13, 19, 4, carbon, 8)
      p(d * 38, -5, -25, 6, 11, 4, fire, 8)
    }
    if (lancer) p(d * 33, -34, 2, 9, 13, 11, tone)
    if (dart) m.badge(red, -7, 14, [d * 13, -10], [d * 23, -42], [d * 24, 12], [d * 12, 8])
  }
  p(0, 0, 0, 48, 58, 52, carbon, 8)
  p(0, -4, -5, 43, 46, 51, tone, 8)
  p(0, 0, -29, 33, 34, 16, iron, 8)
  p(0, 0, -38, 24, 24, 9, carbon, 12)
  p(0, 0, -42, 18, 18, 5, fire, 12)
  p(0, 0, -45, 9, 9, 3, lamp, 12)
  return m
}
const wing = { x: 96, y: -17, z: 3, length: 120, cant: 0.98 }
function interceptor(w) {
  const m = mesh(),
    p = m.part
  for (const d of pair) {
    m.plate(iron, 2, 9, [0, 90], [d * 129, -34], [d * 140, -77], [d * 11, -49])
    m.plate(ivory, -4, 6, [0, 92], [d * 130, -33], [d * 134, -65], [d * 10, -41])
    m.plate(0x687f9f, -8, 3, [d * 55, 32], [d * 126, -33], [d * 131, -59], [d * 60, -33])
    m.plate(red, -10, 3, [d * 61, 32], [d * 77, 18], [d * 107, -55], [d * 91, -52])
    m.plate(carbon, -10, 2, [d * 38, 21], [d * 56, 4], [d * 73, -47], [d * 44, -43])
    if (w) {
      p(d * 96, -9, -33, 19, 13, 50, carbon)
      forge(m, w, wing.length, d * wing.x, wing.y, wing.z, d * wing.cant)
    } else {
      p(d * 116, 0, -22, 8, 9, 89, iron, 8)
      p(d * 116, 0, 20, 5, 6, 24, silver, 8)
      p(d * 116, 0, -67, 8, 7, 9, ice)
    }
    p(d * 38, 0, 1, 39, 42, 148, iron, 12)
    p(d * 38, -5, 9, 37, 41, 110, ivory, 8)
    p(d * 38, 0, -64, 42, 41, 29, carbon, 12)
    for (let j = 0; j < 5; j++) p(d * 38, 0, -60 - j * 4, 41, 41, 2, steel, 12)
    p(d * 38, 0, -80, 36, 36, 8, carbon, 12)
    p(d * 38, 0, -85, 29, 29, 6, ice, 12)
    p(d * 38, 0, -89, 18, 18, 4, 0x1ffffff, 12)
    p(d * 38, -27, 16, 21, 10, 44, iron)
    p(d * 38, -31, 19, 9, 3, 26, ice)
    m.badge(ivory, -27, 34, [d * 29, -17], [d * 50, -68], [d * 58, -65], [d * 50, -13])
    m.badge(red, -46, 3, [d * 35, -22], [d * 51, -62], [d * 56, -62], [d * 48, -21])
  }
  m.plate(steel, 0, 21, [0, 157], [27, 12], [21, -72], [-21, -72], [-27, 12])
  m.plate(ivory, -10, 17, [0, 149], [23, 21], [15, -66], [-15, -66], [-23, 21])
  p(0, -18, 33, 27, 21, 76, carbon, 8)
  p(0, -22, 34, 22, 18, 67, 0x285984, 10)
  p(-5, -31, 42, 6, 3, 38, 0x92c7ea)
  for (let i = 0; i < 5; i++) p(0, -19, -21 - i * 8, 17, 5, 6, iron)
  p(0, 0, -66, 27, 15, 21, carbon)
  p(0, 0, -77, 16, 6, 4, fire)
  return m
}
const craft = new Map()
const orientation = (s, reduced) =>
  atlasView((reduced ? -0.16 : -0.57) * s.bank + (!reduced && s.roll ? TAU * (1 - s.roll / 0.54) : 0), 96)
function mount(x, z, a, y = 0) {
  const u = x * Math.cos(a) - y * Math.sin(a),
    v = x * Math.sin(a) + y * Math.cos(a)
  const depth = 640 / (640 + z * Math.cos(0.49) + v * Math.sin(0.49))
  return [u * depth, (v * Math.cos(0.49) - z * Math.sin(0.49)) * depth]
}
export function cannons(s, d, reduced) {
  const a = (orientation(s, reduced) * TAU) / 96
  if (!s.arsenal) return mount(116 * d, 32, a)
  const { muzzleY } = ports(equipped(s), wing.length)
  return mount(d * wing.x - muzzleY * Math.sin(d * wing.cant), wing.z + wing.length / 2, a,
    wing.y + muzzleY * Math.cos(wing.cant))
}
export function player(c, s, reduced) {
  const face = orientation(s, reduced)
  const a = (face * TAU) / 96,
    pitch = 0.49
  const w = s.arsenal ? equipped(s) : null
  if (!craft.has(w)) craft.set(w, interceptor(w))
  const img = baked('player' + (w?.name ?? '') + '-' + face, () =>
    raster(craft.get(w), 512, 512, 0, pitch, a, 1060, 640),
  )
  for (const d of pair) {
    const [x, y] = mount(38 * d, -87, a)
    // Deflect the exhaust against the turn. The outboard motor burns
    // longer. Both nozzles stay on the same projected mesh as the guns.
    const turn = reduced ? 0 : s.bank
    const thrust = Math.max(0, -turn * d)
    const tail = reduced ? 66 : 71 + 30 * thrust + 5 * Math.sin(s.time * 41 + d)
    at(c, x, y)
    glow(c, 0, 24, 51 + thrust * 9, '#168effcf')
    const offset = -turn * 49
    poly(c, '#1898ff85', -18, 0, offset * 0.27 - 12, tail * 0.7, offset, tail * 1.64,
      offset * 0.27 + 12, tail * 0.7, 18, 0)
    for (const side of pair)
      line(c, '#70ecff9c', 2, side * 16, 8, offset * 0.29 + side * 10, tail * 0.75, offset * 0.86, tail * 1.45)
    poly(c, blue, -12, 0, offset * 0.45, tail, 12, 0)
    poly(c, white, -7, 0, offset * 0.16, tail * 0.6, 7, 0)
    c.restore()
  }
  const size = (512 * 640) / 1060
  c.drawImage(img, -size / 2, -size / 2, size, size)
  const pulse = !reduced && w ? recoil(s) : 0
  for (const d of pair) {
    const [x, y] = mount(38 * d, -87, a)
    glow(c, x, y, 39, '#57f7ff98')
    if (pulse) {
      const [u, v] = cannons(s, d, reduced)
      glow(c, u, v, 38 * pulse, w.color)
      arc(c, u, v, 6 + 14 * (1 - pulse), w.color, 3 * pulse)
    }
  }
}
export function trooper(c, t) {
  const id = t.kind === 'R' && t.charge >= 0.55 ? 'open' : t.kind
  const view = Math.round(Math.sin(t.age * 2 + t.lane) * 2)
  const image = baked(id + view, () => raster(walker(id), 360, 400, view * 0.08, 0.015, 0, 1140, 570))
  c.drawImage(image, -90, -100, 180, 200)
  glow(c, 0, -47, 33, '#ff270eaf')
  if (t.kind === 'L') {
    line(c, '#ff6a4666', 2, -43, 8, -27, 120)
    glow(c, -39, 8, 29, '#ff291a')
  }
  if (t.charge > 0.55) glow(c, -41, 8, 48, '#ff5a1899')
}
export function bandit(c, t) {
  const view = Math.round(Math.sin(t.age * 1.7 + t.slot) * 2)
  const img = baked(t.kind + view, () => raster(fighter(t.kind), 320, 248, 0.12 * view, 0.13, 0, 925, 440))
  c.drawImage(img, -76, -59, 152, 118)
  glow(c, 0, 5, 44, '#ff250d9e')
  for (let d of pair) {
    line(c, '#ff834480', 3, d * 42, -15, d * 64, -49)
    disc(c, d * 42, -14, 3, white)
  }
}
// Separate camera pass, adapted from GameTricks 11. The lens never changes
// with the world camera or recoil. Positive Z follows the bore.
function receiver() {
  const m = mesh(),
    p = m.part
  const ring = (z, len, r, tone) => p(0, 0, z, r * 2, r * 2, len, tone, 16)
  ring(90, 240, 27, carbon)
  ring(183, 48, 33, iron)
  ring(183, 8, 34, amber)
  ring(151, 10, 31, ice)
  for (let j = 0; j < 7; j++) ring(37 + j * 16, 9, 31, steel)
  p(0, 0, -43, 85, 91, 200, iron)
  p(0, 0, 27, 88, 94, 58, amber)
  p(0, 1, -117, 96, 95, 47, steel)
  p(0, 0, -134, 90, 94, 32, carbon)
  p(0, 0, -152, 72, 55, 7, 0x254259)
  p(0, -20, -156, 48, 4, 3, ice)
  p(0, -48, -48, 49, 8, 117, carbon)
  for (let j = 0; j < 9; j++) p(0, -54, -85 + 10 * j, 41, 6, 5, steel)
  for (const d of pair) {
    p(d * 42, 0, -45, 8, 61, 90, carbon)
    p(d * 47, -18, -45, 4, 4, 79, ice)
    for (let j = 0; j < 7; j++) p(d * 47, 7, -78 + j * 11, 4, 25, 5, steel)
    p(d * 27, -62, -97, 10, 34, 23, iron)
    p(d * 27, -72, -110, 8, 6, 5, fire)
  }
  p(0, -78, -97, 58, 6, 22, iron)
  p(0, -37, 86, 6, 17, 10, carbon)
  p(0, -46, 86, 6, 5, 9, ice)
  return m
}
// Project the same point on the end cap for the sprite flash and the tracer.
// Weapon-local travel and climb. A select during recovery cannot transfer
// the previous barrel's recoil or flash to the newly equipped model.
const travel = [17, 10, 32, 24]
const climb = [0.09, 0.045, 0.16, 0.06]
function recoil(s) {
  const fired = s.kick > 0 && s.effects.some(e => e.kind === 'shot' && e.slot === s.slot && e.volley === s.shots)
  return fired ? (s.kick / 0.1) ** 2 : 0
}
function pose(s, reduced) {
  const kick = reduced ? 0 : recoil(s)
  const dip = reduced ? 0 : Math.sin(Math.PI * s.reload / reloadTime(s))
  return {
    x: 846 + (s.x - 640) * 0.24 + kick * travel[s.slot] * 0.55,
    y: 687 + s.cover * 228 + (s.y - 350) * 0.068 + kick * travel[s.slot] + 36 * dip,
    angle: (s.x - 640) * 0.00017 + kick * climb[s.slot] - dip * 0.24,
    kick,
  }
}
const zoom = 1.08
const hand = { length: 384, z: 30, yaw: -0.56, pitch: 0.51, focal: 654, distance: 509 }
// Centreline points use the same pitch and lens as the solid model.
function project(y, z) {
  const back = z * Math.cos(hand.yaw)
  const k = hand.focal / (hand.distance + back * Math.cos(hand.pitch) + y * Math.sin(hand.pitch))
  return [k * z * Math.sin(hand.yaw), k * (y * Math.cos(hand.pitch) - back * Math.sin(hand.pitch))]
}
function tip(s) {
  if (!s.arsenal) return project(0, 207)
  return project(ports(equipped(s), hand.length).muzzleY, hand.z + hand.length / 2)
}
export function muzzle(s, reduced) {
  const { x, y, angle } = pose(s, reduced)
  const co = Math.cos(angle),
    si = Math.sin(angle),
    [u, v] = tip(s)
  return [x + zoom * (u * co - v * si), y + zoom * (v * co + u * si)]
}
export function weapon(c, s, reduced) {
  const w = s.arsenal ? equipped(s) : null
  const img = baked('weapon' + (w?.name ?? ''), () => {
    const m = w ? mesh() : receiver()
    if (w) forge(m, w, hand.length, 0, 0, hand.z)
    return raster(m, 660, 760, hand.yaw, hand.pitch, 0, hand.focal, hand.distance)
  })
  const { x, y, angle, kick } = pose(s, reduced)
  at(c, x, y, zoom, angle)
  c.drawImage(img, -330, -380)
  if (w) {
    const { lampY, lampZ } = ports(w, hand.length)
    const [u, v] = project(lampY, lampZ + hand.z)
    glow(c, u, v, 21 + 19 * kick, w.color + (s.fireDelay ? '50' : '97'))
  }
  if (kick > 0.22) {
    const [u, v] = tip(s)
    const color = w?.color ?? '#ffa42a'
    const reach = (27 + travel[s.slot] * 1.6) * kick
    glow(c, u, v, 86, color)
    at(c, u, v, reach, 0.66)
    if (s.slot === 2) {
      for (const a of [-0.54, 0, 0.54]) {
        at(c, 0, 0, 1, a)
        poly(c, color, 0.1, 0, -0.6, 0.15, -1.15, 0, -0.6, -0.15)
        c.restore()
      }
    } else if (s.slot === 3) {
      arc(c, 0, 0, 0.4, color, 0.07)
      poly(c, color, -2, 0, 0.1, 0.16, 0.1, -0.16)
    } else if (s.slot === 1) {
      poly(c, color, -1.3, -0.25, -0.6, 0, -1.3, 0.25, 0.17, 0)
    } else poly(c, color, -1.4, 0, -0.44, -0.14, -0.61, -0.49, 0.11, 0, -0.64, 0.42, -0.45, 0.11)
    poly(c, white, -1, 0, -0.15, -0.11, 0.13, 0, -0.15, 0.11)
    c.restore()
    glow(c, u, v, 42, white)
  }
  c.restore()
}
