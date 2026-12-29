import { equipped, capacity, reloadTime, rollCooldown, shotDelay, maxHP, equip, rearm, supply, collect, earned } from './arsenal.js'
import { left, right, stride, climb, sightTop, sightBottom, sightLead, boltRadius, beamRadius, repairRadius, route } from './routes.js'
import { tactics, reserve, decision, specialist, dockReady, react, offset } from './tactics.js'
import { atPump, drum, newPump, pressure, remaining, supportsPump, tankReach } from './pump.js'
// The world and input share a 1280 by 720 sight plane. Time advances only in ticks.
export const W = 1280,
  H = 720,
  STEP = 1 / 120
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi))
export const ease = (t) => t * t * (3 - 2 * t)
export const presets = {
  Recruit: { armour: 9, clock: 78, windup: 1.32, travel: 1.95 },
  Arcade: { armour: 6, clock: 60, windup: 1, travel: 1.52 },
  Expert: { armour: 4, clock: 50, windup: 0.76, travel: 1.18 },
}
export const interceptGoal = (mode) => ({ Recruit: 8, Arcade: 12, Expert: 16 })[mode]
export const names = { pier: 'Pier Zero', star: 'Starwake' }
// The expanded campaign has three acts. The original tables and timelines
// are still used by run/1 recordings and by the Original menu option.
const originalStops = ['Breakwater', 'Freight yard', 'Pump station', 'Dry dock', 'The Warden']
const originalSectors = ['Blue orbit', 'Debris field', 'Relay ring', 'The Citadel']
export const stops = [
  'Breakwater',
  'Freight yard',
  'The Warden',
  'Pump station',
  'Casting floor',
  'Kiln Walker',
  'Polar lift',
  'Launch vault',
  'Icebreaker',
]
export const sectors = [
  'Blue orbit',
  'Debris field',
  'The Citadel',
  'Relay ring',
  'Gravity well',
  'Parallax',
  'Aurora belt',
  'Shard tunnel',
  'Eclipse',
]
export const starts = { 0: 'Full campaign', 3: 'Act II', 6: 'Act III', 1: 'Original' }
export function stages(s) {
  if (s.game === 'pier') return s.classic ? originalStops : stops
  return s.classic ? originalSectors : sectors
}
export function bossStage(s) {
  return s.classic ? s.stage === stages(s).length - 1 : s.stage % 3 === 2
}
// S sentry, H heavy, D drone, + medical courier, X fuel cell.
// L marksman, V twin-shot VTOL, R riot unit. Six firing lanes.
const originalDocks = [
  [' S  S ', 'S D +S', ' H XSS'],
  ['+S D S', 'SD XHS', ' DSH+D'],
  ['H XS S', 'D+SH D', 'HSDSXH'],
  ['SH+ DD', 'DHHX S', 'HD SDH'],
]
const docks = [
  originalDocks[0],
  [' S D L', 'LS XHS', ' DSH+D'],
  null,
  ['H XV S', 'D+SL D', 'HSDVXH'],
  ['RL X S', 'V HH+D', 'RXDSVL'],
  null,
  ['LD+ VR', 'HVRX L', 'VS DRV'],
  ['RHX VL', 'VLHR+D', 'RVXLHR'],
  null,
]
const originalRoutes = [
  'wedge',
  'sweep',
  'vee',
  'split',
  'sweep',
  'dive',
  'wall',
  'split',
  'wedge',
  'dive',
  'wall',
  'sweep',
]
const routes = [
  ['wedge', 'sweep', 'vee', 'split'],
  ['sweep', 'dive', 'wall', 'braid'],
  null,
  ['braid', 'dive', 'orbit', 'sweep'],
  ['fan', 'orbit', 'wall', 'braid'],
  null,
  ['spiral', 'sweep', 'fan', 'orbit'],
  ['braid', 'fan', 'spiral', 'dive'],
  null,
]
export const isFlying = (t) => ['D', '+', 'V'].includes(t.kind)
export const tall = (t) => ['S', 'H', 'R', 'L', 'X'].includes(t.kind)
const laneX = [145, 325, 520, 755, 935, 1135]
export function create(game, difficulty = 'Arcade', start = 0, version = start === 1 ? 1 : 4) {
  if (
    typeof game !== 'string' ||
    typeof difficulty !== 'string' ||
    !Object.hasOwn(names, game) ||
    !Object.hasOwn(presets, difficulty)
  )
    throw Error('Unknown game or preset')
  if (!Number.isInteger(start) || !Object.hasOwn(starts, start)) throw Error('Unknown start')
  const classic = start === 1
  if (version === 6) {
    if (!supportsPump(game, start)) throw Error('Demolition needs Pier Zero, full campaign or Act II.')
  } else if (classic ? version !== 1 : ![2, 3, 4, 5].includes(version)) throw Error('Incompatible rules and start')
  const stage = classic ? 0 : start
  const tune = presets[difficulty]
  const s = {
    game,
    difficulty,
    tune,
    ticks: 0,
    time: 0,
    phase: 'ride',
    phaseTime: 0,
    end: null,
    classic,
    version,
    arsenal: version >= 3,
    intercepts: 0,
    goal: game === 'star' && version >= 4 ? interceptGoal(difficulty) : 0,
    reserves: 0,
    slot: 0,
    nextSlot: 0,
    ranks: [0, 0, 0],
    drops: 0,
    supply: null,
    powerups: 0,
    boost: 0,
    surge: 0,
    shield: false,
    novas: 0,
    start,
    stage,
    act: Math.floor(stage / 3),
    wave: 0,
    clock: tune.clock,
    rail: game === 'pier' ? stage - 1 : 0,
    targets: [],
    effects: [],
    bolts: [],
    hp: tune.armour,
    ammo: 10,
    cover: 0,
    reload: 0,
    safe: 0,
    flash: 0,
    kick: 0,
    hit: 0,
    score: 0,
    combo: 0,
    chain: 0,
    bestChain: 0,
    kills: 0,
    shots: 0,
    hits: 0,
    critical: 0,
    blocked: 0,
    penalties: 0,
    pickups: 0,
    dodged: 0,
    damage: 0,
    events: [],
    x: 640,
    y: game === 'star' ? 300 : 350,
    bank: 0,
    roll: 0,
    cooldown: 0,
    bombs: 2,
    pulse: 0,
    banner: '',
    notice: 0,
    fireDelay: 0,
    boss: null,
  }
  if (version === 5) s.decisions = []
  if (version === 6) s.pump = newPump()
  if (game === 'star') s.phase = 'flight'
  else rearm(s)
  return s
}
function fx(s, kind, x, y, life = 0.3, size = 1, color = '#ff9e45', text = '') {
  const effect = { kind, x, y, life, max: life, size, color, text }
  s.effects.push(effect)
  return effect
}
function announce(s, text) {
  s.banner = text
  s.notice = 1.4
}
function phase(s, name) {
  s.phase = name
  s.phaseTime = 0
}
function finish(s, won, reason) {
  s.end = { won, reason }
  if (won) s.score += s.hp * 250 + (s.game === 'pier' ? Math.ceil(s.clock) * 15 : s.bombs * 500)
  s.events.push(won ? 'won' : 'lost')
}
// Capture the cause while it still exists. No rendering option feeds back
// into resolution, and a later bolt in the same tick cannot steal the cue.
function defence(s, result, source, x, y) {
  const cue = fx(s, 'defence', x, y, 0.48)
  cue.result = result
  cue.source = source
  cue.playerX = s.game === 'pier' ? 640 : s.x
  cue.playerY = s.game === 'pier' ? 650 : shipY(s)
}
function hurt(s, source, x, y) {
  if (s.safe > 0 || s.roll > 0) return
  defence(s, s.shield ? 'shield' : 'damage', source, x, y)
  if (s.shield) {
    s.shield = false
    s.safe = 1.12
    announce(s, 'Shield absorbed hit')
    s.events.push('block')
    return
  }
  s.hp--
  s.damage++
  s.safe = 1.12
  s.flash = 0.38
  s.combo = 0
  s.chain = 0
  s.events.push('damage')
  if (s.hp <= 0) finish(s, false, s.game === 'pier' ? 'Armour depleted' : 'Hull breached')
}
function reward(s, t, base) {
  s.combo = Math.min(8, s.combo + 1)
  s.bestChain = Math.max(s.bestChain, s.combo)
  s.chain = 2.7
  const n = base * s.combo
  s.score += n
  // Keep the score clear of the sight, including a lethal optic hit.
  const offset = t.x < W / 2 ? 86 : -86
  fx(s, 'text', t.x + offset, t.y - 26, 0.7, 1, '#fff', '+' + n)
}
function blast(s, t) {
  t.hp = 0
  const explosion = fx(s, 'explosion', t.x, t.y, 0.56, t.r / 48)
  if (t.kind === 'X' && !s.classic && s.stage === 3 && !s.wave) {
    explosion.fuel = true
    fx(s, 'rupture', t.x, t.y, 1.2)
  }
  s.events.push('blast')
  return explosion
}
// Neither fuel nor a pressure burst can propagate through neutral scenery.
// Check visibility at resolution, including for the delayed second blast.
function splash(s, origin, radius, explosion) {
  const samples = atPump(s) ? [] : null
  for (const other of s.targets) {
    if (other === origin || !other.hp) continue
    const distance = Math.hypot(origin.x - other.x, origin.y - other.y)
    const eligible = !other.neutral && (s.version < 4 || vulnerable(other))
    const before = other.hp
    if (eligible && distance < radius) impact(s, other, 4)
    // Capture the actual sample before movement, scatter or wave cleanup
    // can change the evidence. No decision reads this diagnostic data.
    if (samples) samples.push({
      kind: other.kind, lane: other.lane, distance, damage: before - other.hp,
      result: other.neutral ? 'neutral' : other.age < 0 ? 'waiting' :
        other.shielded ? 'shielded' : distance < radius ? 'hit' : 'outside',
    })
  }
  if (samples) explosion.splash = samples
}
function impact(s, t, dmg) {
  if (t.hp <= 0) return
  t.hp = Math.max(0, t.hp - dmg)
  t.blink = 0.095
  if (t.hp) {
    if (t.kind === 'X' && atPump(s)) s.pump.crackTick = s.ticks
    if (s.version === 5) react(s, t)
    return
  }
  if (t.kind === 'valve') {
    s.pump.ventTick = s.ticks
    s.events.push('vent')
    return
  }
  const explosion = blast(s, t)
  if (t.kind === '+') {
    s.combo = 0
    s.chain = 0
    s.penalties++
    s.score = Math.max(0, s.score - 500)
    s.clock = Math.max(0, s.clock - 4)
    if (!s.clock) finish(s, false, 'Time expired')
    announce(s, 'Courier hit   −4 s')
  } else if (t.kind === 'X') {
    splash(s, t, tankReach, explosion)
    if (atPump(s)) {
      s.pump.ruptureTick = s.ticks
      s.targets.push(target('valve', drum.x, drum.y, drum.r, 1))
    }
  } else {
    if (s.goal && s.phase === 'flight') s.intercepts++
    const before = s.version >= 4 ? earned(s) : 0
    s.kills++
    if (s.version >= 4 && earned(s) > before) {
      fx(s, 'text', t.x, t.y + 48, 0.95, 1, '#ffdf80', '+1 MOD')
      s.events.push('upgrade')
    }
    reward(s, t, t.kind === 'B' ? 800 : ['H', 'R', 'bomber'].includes(t.kind) ? 220 : 120)
    if (t.kind === 'B') s.boss = null
  }
}
function target(kind, x, y, r, hp) {
  return {
    kind,
    x,
    y,
    r,
    hp,
    max: hp,
    ox: x,
    oy: y,
    age: 0,
    blink: 0,
    neutral: kind === '+' || kind === 'X' || kind === 'valve',
  }
}
function startBoss(s) {
  const dock = s.game === 'pier'
  const ports = s.act === 1 ? [-1, 1, 2, 0] : [-1, 1, 0]
  s.boss = { x: 640, y: 310, shields: ports.length - 1, nextBeam: 1.45 }
  s.targets = ports.map((side, i) => {
    const t = target(
      side ? 'arm' : 'B',
      640 + side * 204,
      310,
      side ? 66 : 85,
      side ? (dock ? 6 : 16) : dock ? 12 : 38,
    )
    if (s.act) {
      // The middle boss adds a dorsal port. The final pair orbit the core.
      t.hp = t.max = side
        ? dock
          ? s.act === 1
            ? 4
            : 7
          : s.act === 1
            ? 12
            : 18
        : dock
          ? 12 + s.act * 2
          : 38 + s.act * 5
      if (side) t.r = 56
    }
    t.side = side
    t.shielded = !side
    t.charge = 0
    t.period = (side ? 1.78 + i * 0.28 : 1.26) * s.tune.windup
    if (s.act === 1) t.period *= 1.24
    t.delay = 0.28 + i * 0.19
    return t
  })
  announce(s, s.act === 1 ? 'Destroy all three emitters' : 'Destroy both emitters')
}
function moveBoss(s) {
  const b = s.boss
  if (!b) return
  const dock = s.game === 'pier',
    time = s.phaseTime
  b.x = 640 + Math.sin(time * 0.83) * (dock ? 115 : 245)
  b.y = (dock ? 333 : 264) + Math.cos(time * 1.72) * (dock ? 10 : 72)
  if (s.act === 1) {
    b.x = 640 + Math.sin(time * 0.72) * (dock ? 175 : 240)
    b.y = 342 + Math.cos(time * 1.4) * 32
  } else if (s.act === 2) {
    b.x = 640 + Math.sin(time * 0.95) * (dock ? 136 : 215)
    b.y = 318 + Math.cos(time * 1.6) * (dock ? 15 : 25)
  }
  syncShields(s)
  for (const t of s.targets) {
    t.x = b.x + t.side * 204
    t.y = b.y + (t.side ? 28 + 18 * Math.sin(time * 2 + t.side) : 0)
    if (t.side === 2) {
      t.x = b.x + Math.sin(time * 1.9) * 52
      t.y = b.y - 155
    } else if (t.side && s.act === 2) {
      t.x = b.x + 224 * t.side * Math.cos(time * 0.68)
      t.y = b.y + 144 * t.side * Math.sin(time * 0.68)
    }
  }
}
function syncShields(s) {
  const shields = s.targets.filter((t) => t.side && t.hp > 0).length
  if (s.boss.shields && !shields) announce(s, 'Core exposed')
  s.boss.shields = shields
  for (const t of s.targets) t.shielded = t.kind === 'B' && shields > 0
}
export function vulnerable(t) {
  return t.hp > 0 && t.age >= 0 && !t.shielded
}
export const targetRadius = (s, t) => t.r + (s.game === 'star' ? 17 : 5)
export const protectedByCover = (s) => s.cover > 0.55
export { boltRadius, beamRadius }
export function pick(s, x, y) {
  let best = null,
    dist = Infinity
  for (const t of s.targets) {
    if (!vulnerable(t)) continue
    const d = Math.hypot(x - t.x, (y - t.y) / (tall(t) ? 1.44 : 1)) / targetRadius(s, t)
    if (d <= 1 && d < dist) {
      best = t
      dist = d
    }
  }
  return best
}
// Contact marks belong to the resolved volley, not the next input sample.
function contact(s, result, at = s) {
  const mark = fx(s, 'contact', at.x, at.y, result === 'miss' ? 0.14 : 0.24)
  mark.result = result
  mark.volley = s.shots
}
function fire(s, pier) {
  const w = equipped(s)
  s.shots++
  s.fireDelay = shotDelay(s)
  s.kick = 0.1
  s.events.push(w.tone)
  const color = s.arsenal ? w.color : pier ? '#ffda83' : '#6dfaff'
  const shot = (x, y) => {
    const tracer = fx(s, 'shot', x, y, 0.102, 1, color)
    tracer.slot = s.slot
    tracer.volley = s.shots
  }
  shot(s.x, s.y)
  if (pier && s.supply && Math.hypot(s.supply.x - s.x, s.supply.y - s.y) <= 41) {
    contact(s, 'supply')
    announce(s, collect(s))
    s.hits++
    s.hit = 0.125
    return
  }
  const primary = pick(s, s.x, s.y)
  const hits = new Map()
  if (primary) hits.set(primary, w.damage)
  // Build the whole volley against one visibility snapshot. A core cannot
  // take splash from the salvo that breaks its final emitter.
  if (!pier && s.slot === 1) {
    for (const off of [-104, 104]) {
      const x = s.x + off
      shot(x, s.y)
      const side = pick(s, x, s.y)
      if (side) hits.set(side, 1)
    }
  }
  const scatter = pier && s.slot === 2
  const plasma = !pier && s.slot === 3
  const arc = !pier && s.slot === 2
  if (scatter || plasma || (arc && primary)) {
    const radius = scatter ? 196 : plasma ? 155 : 275
    let from = arc ? primary : s
    if (!arc) fx(s, 'burst', s.x, s.y, 0.22, radius, color)
    for (let jump = 0; jump < (arc ? 2 : 1); jump++) {
      let nearest = null,
        best = Infinity
      for (const other of s.targets) {
        if (hits.has(other) || other.neutral || !vulnerable(other)) continue
        const dist = Math.hypot(other.x - from.x, other.y - from.y)
        if (dist > radius) continue
        if (!arc) hits.set(other, scatter ? 1 : 2)
        else if (dist < best) {
          nearest = other
          best = dist
        }
      }
      if (!nearest) break
      fx(s, 'link', nearest.x, nearest.y, 0.17, 1, color)
      Object.assign(s.effects.at(-1), { ox: from.x, oy: from.y })
      hits.set(nearest, 1)
      from = nearest
    }
  }
  let connected = s.version < 4 && hits.size > 0
  let damaged = false, plate = false, optic = false
  for (const [t, damage] of hits) {
    if (s.end || !vulnerable(t)) continue
    const crit = pier && t === primary && tall(t) && t.kind !== 'X' && s.y < t.y - t.r * 0.52
    if (crit) {
      optic = true
      s.critical++
      if (s.arsenal && s.slot === 0) s.score += 100
      if (s.arsenal && s.slot === 0) fx(s, 'text', s.x, s.y - 76, 0.5, 1, '#ffd37e', '+100')
    }
    if (t.kind === 'R' && !crit && s.slot !== 3 && t.charge < 0.55) {
      plate = true
      contact(s, 'plate', t === primary ? s : t)
      continue
    }
    contact(s, crit ? 'optic' : t.kind === '+' ? 'courier' : 'hit', t === primary ? s : t)
    damaged = true
    connected = true
    impact(s, t, (damage + (crit ? 2 : 0)) * (s.surge ? 2 : 1))
  }
  // Preserve legacy plate credit, but only make a hit sound on real contact.
  if (plate) s.events.push('plate')
  if (damaged) s.events.push(optic ? 'optic' : 'hit')
  else if (!plate) {
    const locked = s.targets.some(t => t.shielded && t.hp && t.age >= 0 &&
      Math.hypot(t.x - s.x, t.y - s.y) <= targetRadius(s, t))
    const result = locked ? 'locked' : 'miss'
    contact(s, result)
    s.events.push(result)
  }
  if (connected) {
    s.hits++
    s.hit = 0.125
  }
}
function dockWave(s) {
  phase(s, 'fight')
  if (s.wave === 0) supply(s)
  s.targets = []
  if (bossStage(s)) {
    startBoss(s)
    moveBoss(s)
    return
  }
  let order = 0
  const waves = (s.classic ? originalDocks : docks)[s.stage]
  waves[s.wave].split('').forEach((kind, i) => {
    if (kind === ' ') return
    const big = kind === 'H' || kind === 'R',
      fly = ['D', '+', 'V'].includes(kind)
    const t = target(
      kind,
      laneX[i],
      fly ? 211 + (i % 2) * 61 : 395 + (i % 3) * 28,
      fly ? 47 : big ? 73 : kind === 'X' ? 43 : 57,
      big ? 3 : ['S', 'V'].includes(kind) ? 2 : 1,
    )
    t.charge = 0
    t.age = -order * 0.14
    if (kind === 'X' && atPump(s)) t.hp = t.max = 2
    t.delay = 0.33 + ((order + s.wave) % 4) * 0.27
    if (s.classic) t.period = (2.12 - s.stage * 0.24 + (big ? 0.26 : 0)) * s.tune.windup
    else {
      const base =
        kind === 'L'
          ? 1.38
          : kind === 'V'
            ? 2.05
            : kind === 'R'
              ? 2.8
              : 2.5 - s.act * 0.25 + (big ? 0.35 : 0)
      t.period = base * s.tune.windup
      t.delay += 0.15
    }
    t.lane = i
    order++
    s.targets.push(t)
  })
}
function incoming(s, t) {
  fx(s, 'incoming', t.x, t.y, 0.22)
  const source = t === s.boss ? 'shockwave' : t.kind
  if (protectedByCover(s)) {
    defence(s, 'cover', source, t.x, t.y)
    s.blocked++
    s.events.push('block')
  } else if (!s.safe && pressure(s) === 'raised') {
    s.pump.blockTick = s.ticks
    defence(s, 'shutter', source, t.x, t.y)
    s.blocked++
    s.events.push('block')
  } else hurt(s, source, t.x, t.y)
}
const complete = (s, fraction) => fraction >= (s.version >= 4 ? 1 - 1e-10 : 1)

// Replay the actual additions, including the earlier completion rule.
// Kiln's mechanical slam has always used a strict threshold in every format.
export function chargeTicks(s, charge, period, slam = false) {
  let ticks = 0
  while (slam ? charge < 1 : !complete(s, charge)) {
    charge += STEP / period
    ticks++
  }
  return ticks
}
export const slamPeriod = s => 1.36 * s.tune.windup
export const beamPeriod = s => 1.25 * s.tune.windup
export const echoDelay = 0.38
export const repairPeriod = 3.2
function dock(s, i) {
  if (s.phase === 'ride') {
    const k = clamp(s.phaseTime / (s.stage ? 2.1 : 1.3), 0, 1)
    s.rail = s.stage - 1 + ease(k)
    s.combo = 0
    if (k === 1) {
      s.wave = 0
      dockWave(s)
    }
    return
  }
  // Floating subtraction left a phantom tick on some clocks and cooldowns.
  // Keep released recording formats on their original timing.
  s.clock = s.version >= 4 ? (Math.round(s.clock * 120) - 1) / 120 : s.clock - STEP
  if (s.clock <= 0) {
    s.clock = 0
    finish(s, false, 'Time expired')
    return
  }
  const down = i.guard || s.reload > 0
  s.cover = clamp(s.cover + (down ? 1 : -1) * STEP * 8, 0, 1)
  if (down && s.ammo < capacity(s)) {
    s.reload += STEP
    if (complete(s, s.reload / reloadTime(s))) {
      s.ammo = capacity(s)
      s.reload = 0
      s.events.push('reload')
    }
  }
  if (!down && i.reload && s.ammo < capacity(s)) s.reload = STEP
  if (s.phase === 'next') {
    if (s.phaseTime >= 0.68) {
      s.wave++
      dockWave(s)
    }
    return
  }
  moveBoss(s)
  for (const t of s.targets) {
    if (t.hp <= 0 || t.age < 0) continue
    if (t.kind === 'D' || t.kind === '+') {
      t.x = t.ox + Math.sin(t.age * 1.56 + t.lane) * 48
      t.y = t.oy + Math.cos(t.age * 2.3 + t.lane) * 22
    } else if (t.kind === 'V') {
      t.x = t.ox + Math.sin(t.age * 2.25 + t.lane) * 72
      t.y = t.oy + Math.cos(t.age * 3) * 42
    } else if (t.kind === 'S' || t.kind === 'H') {
      t.x = t.ox + Math.sin(t.age * 2 + t.lane) * 15 + offset(s, t)
    } else if (t.kind === 'R' && s.version === 5) t.x = t.ox + offset(s, t)
  }
  // The player sees the previously displayed plate state. Resolve the
  // shot before a surviving attacker can fire and close its plate.
  if (s.version >= 4) {
    dockTrigger(s, i, down)
    if (s.end) return
  }
  // Resolve the player's last possible vent first, then the pressure drum,
  // then any surviving attackers. A drum cannot prime another object.
  if (pressure(s) === 'primed' && remaining(s) === 0) {
    s.pump.burstTick = s.ticks
    const valve = s.targets.find(t => t.kind === 'valve')
    const explosion = blast(s, valve)
    splash(s, valve, drum.reach, explosion)
  }
  if (s.boss && s.act === 1) {
    const b = s.boss
    if (s.phaseTime >= b.nextBeam - (s.version >= 4 ? 1e-10 : 0)) {
      b.slam = 0.001
      b.nextBeam = s.phaseTime + 3.8 * s.tune.windup
      s.events.push('alarm')
    }
    if (b.slam && (b.slam += STEP / slamPeriod(s)) >= 1) {
      b.slam = 0
      incoming(s, b)
      if (s.end) return
    }
  }
  for (const t of s.targets) {
    if (t.hp <= 0 || t.age < 0) continue
    if (t.neutral || t.shielded || t.age < t.delay) continue
    if (t.echo > 0 && (t.echo -= STEP) <= 0) {
      incoming(s, t)
      if (s.end) return
    }
    if (s.version === 5 && !s.boss && !dockReady(s, t)) continue
    t.charge += STEP / t.period
    if (complete(s, t.charge)) {
      t.charge = 0
      if (t.intent) t.intent = null
      incoming(s, t)
      if (t.kind === 'V' || (s.act === 2 && t.side)) t.echo = echoDelay
      if (s.end) return
    }
  }
  if (s.version < 4) dockTrigger(s, i, down)
  if (!s.targets.some((t) => !t.neutral && t.hp > 0)) {
    if (s.stage === stages(s).length - 1) {
      finish(s, true, s.classic ? 'Warden offline' : 'Icebreaker offline')
      return
    }
    const clearedBoss = bossStage(s)
    if (atPump(s)) s.pump.clearTick = s.ticks
    s.targets = []
    if (!clearedBoss && s.wave + 1 < (s.classic ? originalDocks : docks)[s.stage].length) phase(s, 'next')
    else {
      s.stage++
      s.wave = 0
      if (!s.classic) s.act = Math.floor(s.stage / 3)
      s.clock += 10
      s.hp = Math.min(maxHP(s), s.hp + (s.classic ? 1 : 2))
      if (clearedBoss) {
        s.clock = Math.max(s.clock, s.tune.clock)
        s.hp = maxHP(s)
      }
      s.supply = null
      rearm(s)
      s.cover = s.reload = 0
      phase(s, 'ride')
      announce(s, clearedBoss ? 'Boss down   /   Armour restored' : 'Area clear   +10 s')
    }
  }
}
function dockTrigger(s, i, down) {
  if (!down && !s.reload && s.cover < 0.24 && i.fire && s.fireDelay <= 0 && s.ammo) {
    s.ammo--
    fire(s, true)
    if (!s.ammo) s.reload = STEP
  }
}
function formation(s, route) {
  s.route = route
  for (let k = 0; k < 5; k++) {
    const a = target(k === 2 ? 'ace' : 'wing', 640, 250, 32, k === 2 ? 4 : 2)
    if (!s.classic) {
      if (s.stage >= 1 && k === (s.wave % 2 ? 1 : 3)) a.kind = 'lancer'
      if (s.act >= 1 && k === 2) a.kind = 'bomber'
      if (s.act === 2 && (k === 0 || k === 4)) a.kind = 'dart'
      if (a.kind === 'bomber') a.hp = a.max = 6
      if (a.kind === 'dart') a.hp = a.max = 1
    }
    a.age = -0.22 * k
    a.slot = k - 2
    a.route = route
    // Vary the first shooter, so the fastest route is not always left-to-right.
    const lead = (k + 2 * s.wave) % 5
    const threat = s.classic ? s.stage : s.act + 0.45 * (s.stage % 3)
    a.shot = (1.55 + lead * 0.32 - threat * 0.29) * s.tune.windup
    a.interval = (2.25 - threat * 0.24) * s.tune.windup
    s.targets.push(a)
  }
}
export function shipY(s) {
  return s.y + sightLead
}
function hostile(s, t, offset = 0) {
  s.bolts.push({ source: t.kind, x: t.x, y: t.y, ox: t.x, oy: t.y, tx: s.x + offset, ty: shipY(s), p: 0 })
}
const boltStep = (s, b) => STEP / (b.mine ? 2 * s.tune.travel : s.tune.travel)
// The final integration may overshoot p=1. Predict that exact sample,
// including the older formats' floating-point completion rule.
export function landing(s, b) {
  const dp = boltStep(s, b)
  let p = b.p, ticks = 0
  while (!complete(s, p)) {
    p += dp
    ticks++
  }
  return { x: b.ox + (b.tx - b.ox) * p, y: b.oy + (b.ty - b.oy) * p, ticks }
}
export function canLaunch(s, t) {
  return s.version < 4 ||
    (t.x >= 0 && t.x <= W && t.y >= 0 && t.y <= Math.min(H, sightBottom + t.r + 17))
}
// Standard wind-ups track to launch. Trial specialists reserve a fixed warning first.
export function aiming(s, t) {
  if (!t.hp || t.age < 0 || t.shot == null || !canLaunch(s, t)) return false
  return s.version === 5 && specialist(t) ? s.ticks >= t.intent?.start : t.shot - t.age < 0.65
}
function position(s, t, a) {
  const k = t.slot,
    spread = 0.24 + 0.76 * ease(clamp(a / 2.6, 0, 1)),
    u = (t.formation ?? s.wave) % 2 ? 1 : -1
  let x = k * 193,
    y = 0
  switch (t.route) {
    case 'braid':
      x = k * 160 + Math.sin(a * 2.3 + k) * 87
      y = Math.cos(a * 2.3 + k) * 125
      break
    case 'orbit':
      x = Math.sin(a * 0.9 + k * 1.257) * 410
      y = Math.cos(a * 0.9 + k * 1.257) * 139
      break
    case 'spiral':
      x = Math.cos(a * 1.4 + k * 1.257) * (160 + Math.sin(a * 1.4) * 110)
      y = Math.sin(a * 1.4 + k * 1.257) * 136
      break
    case 'fan':
      x = k * (150 + Math.sin(a * 1.7) * 72)
      y = Math.sin(a * 1.7) * 108 - 44 * Math.abs(k)
      break
    case 'wedge':
      y = 105 - Math.abs(k) * 80
      break
    case 'vee':
      y = -120 + Math.abs(k) * 88
      break
    case 'wall':
      y = Math.sin(a * 2.15 + k) * 92
      break
    case 'split':
      x = k * 150 + Math.cos(a * 1.7 + k) * 105
      y = k % 2 ? 85 : -90
      break
    case 'sweep':
      x = u * (k * 145 + Math.cos(a * 1.15) * 220)
      y = k * 57
      break
    case 'dive':
      x = k * 183
      y = 128 * Math.cos(a * 1.8 + k * 0.3)
      break
  }
  t.x = 640 + x * spread + 65 * Math.sin(a * 1.67)
  t.y = 263 + spread * y + 42 * Math.cos(a * 1.52) + Math.max(0, a - 4.55) ** 2 * 205
  if (t.kind === 'wing' && t.breakAt != null) t.x += offset(s, t)
  if (t.kind === 'dart') t.x += Math.sin(a * 4) * 64
  t.r =
    (t.kind === 'bomber' ? 69 : t.kind === 'ace' ? 57 : 39) *
    (0.38 + spread * 0.65 + Math.max(0, a - 4.6) * 0.55)
}

// Predict only the deterministic flight path. Repeated addition matches
// actual age integration, even when flight crosses a wave boundary.
function project(s, t, ticks) {
  const future = { ...t }
  for (let i = 0; i < ticks; i++) {
    future.age += STEP
    position(s, future, future.age)
    if (!canLaunch(s, future)) return null
  }
  return { x: future.x, y: future.y }
}

// Positions are relative to the displayed state. For a lock the first
// integration happens on the launch tick, before that state is rendered.
export function arrivals(s, beforeIntegration = false) {
  const hits = s.bolts.map(b => {
    const hit = landing(s, b)
    if (beforeIntegration) hit.ticks--
    return hit
  })
  for (const t of s.targets)
    if (t.hp && t.intent?.lock)
      for (const hit of t.intent.lock) hits.push({ ...hit, ticks: hit.at - s.ticks })
  const beam = s.boss?.beam
  if (beam) {
    const ticks = chargeTicks(s, beam.charge, beamPeriod(s))
    hits.push({ beam: true, horizontal: beam.horizontal, x: beam.x, y: beam.y, ticks })
    if (beam.twin && beam.x !== 640) hits.push({ beam: true, x: W - beam.x, ticks })
  }
  return hits
}

function lockVolley(s, t) {
  const { fireAt, launch } = t.intent
  const { lead, reaction } = tactics[s.difficulty]
  const fork = t.kind === 'lancer'
  const aim = fork ? clamp(s.x + lead * s.bank, left, right) : s.x
  const other = arrivals(s, true)
  // Lancers lead a bank. Bombers pin the current altitude. If the full
  // salvo would close the last reachable path, withhold the volley.
  const lock = (fork ? [-72, 72] : [0, -138, 138]).map(dx => {
    const tx = aim + dx, ty = shipY(s), mine = !fork && !dx
    const hit = landing(s, { ox: launch.x, oy: launch.y, p: 0, tx, ty, mine })
    const at = fireAt + hit.ticks - 1
    return { x: hit.x, y: hit.y, at, tx, ty, mine }
  })
  const threats = other.concat(lock.map(h => ({ ...h, ticks: h.at - s.ticks })))
  if (!route(s.x, shipY(s), threats, reaction)) {
    decision(s, t, 'hold', { fireAt })
    t.shot = t.age + t.interval
    t.intent = null
    return
  }
  t.intent.lock = lock
  decision(s, t, 'lock', { fireAt, lock })
}

function coordinate(s, t) {
  if (t.withdraw) return
  if (!t.intent && canLaunch(s, t)) reserve(s, t, project)
  if (!t.intent) return
  if (s.ticks === t.intent.lockAt) lockVolley(s, t)
  if (s.ticks !== t.intent?.fireAt) return
  if (canLaunch(s, t)) {
    for (const { tx, ty, mine } of t.intent.lock) {
      s.bolts.push({ source: t.kind, x: t.x, y: t.y, ox: t.x, oy: t.y, tx, ty, mine, p: 0 })
    }
  }
  t.intent = null
  t.shot = t.age + t.interval
}

function pilots(s) {
  for (const t of s.targets) {
    if (t.hp <= 0 || t.age < 0) continue
    const a = t.age
    if (s.version === 5) t.formation ??= s.wave
    position(s, t, a)
    // An exiting ship must still be on screen and reachable by the sight.
    if (s.version === 5 && specialist(t)) coordinate(s, t)
    else if (a >= t.shot && canLaunch(s, t)) {
      if (t.kind === 'lancer') {
        hostile(s, t, -72)
        hostile(s, t, 72)
      } else {
        hostile(s, t)
        if (t.kind === 'bomber') {
          s.bolts.at(-1).mine = true
          hostile(s, t, -138)
          hostile(s, t, 138)
        }
      }
      t.shot += t.interval
    }
    if (t.y > 760) t.hp = 0
  }
}
// Test the hull centre, never the forward sight or the width of the sprite.
export function inBeam(s, beam) {
  const distance = beam.horizontal
    ? Math.abs(shipY(s) - beam.y)
    : Math.min(Math.abs(s.x - beam.x), beam.twin ? Math.abs(s.x - (W - beam.x)) : Infinity)
  return distance < beamRadius
}

// The Citadel locks a vertical corridor. The cue stays put even if the ship moves.
function corridor(s) {
  const b = s.boss
  if (s.phaseTime >= b.nextBeam - (s.version >= 4 ? 1e-10 : 0)) {
    b.beam = { x: s.x, y: shipY(s), horizontal: s.act === 1, twin: s.act === 2, charge: 0 }
    b.nextBeam = s.phaseTime + (b.shields ? 3.3 : 2.25) * s.tune.windup
    s.events.push('alarm')
  }
  const beam = b.beam
  if (!beam) return
  beam.charge += STEP / beamPeriod(s)
  if (complete(s, beam.charge)) {
    if (beam.horizontal) fx(s, 'sweep', 0, beam.y, 0.3)
    else {
      fx(s, 'beam', beam.x, 0, 0.3)
      if (beam.twin) fx(s, 'beam', 1280 - beam.x, 0, 0.3)
    }
    if (inBeam(s, beam) && !s.roll) {
      const mirror = beam.twin && Math.abs(s.x - (W - beam.x)) < Math.abs(s.x - beam.x)
      hurt(s, beam.horizontal ? 'sweep' : 'beam', mirror ? W - beam.x : beam.x, beam.y)
    } else s.dodged++
    b.beam = null
  }
}
function flight(s, i) {
  s.rail += STEP
  if (s.cooldown <= 0 && i.guard) {
    s.roll = 0.54
    s.cooldown = rollCooldown(s)
    s.events.push('roll')
  }
  if (s.phase === 'flight') {
    // Restart the wave clock only after a boss dies, irrespective of time spent fighting it.
    const elapsed = s.ticks - (s.launch || 0)
    const wave =
      s.version >= 4 ? Math.floor((elapsed - 90) / 678) : Math.floor((elapsed * STEP - 0.75) / 5.65)
    const count = s.classic ? originalRoutes.length : 8
    const due = wave >= count + s.reserves
    if (due && s.intercepts >= s.goal) {
      phase(s, 'boss')
      s.stage = s.classic ? 3 : s.act * 3 + 2
      startBoss(s)
    } else {
      if (due) {
        // Keep presenting real formations until enough intercepts have been
        // made, without advancing the route, supplying free novas or stalling.
        s.reserves++
        formation(s, routes[s.stage][wave % 4])
        announce(s, 'Reinforcements   /   ' + (s.goal - s.intercepts) + ' more needed')
      } else if (wave >= s.wave && wave < count) {
        s.stage = (s.classic ? 0 : s.act * 3) + Math.floor(wave / 4)
        if (wave % 2 === 0) supply(s)
        formation(s, s.classic ? originalRoutes[wave] : routes[s.stage][wave % 4])
        s.wave++
      }
      pilots(s)
      s.targets = s.targets.filter((t) => t.hp > 0)
    }
  }
  if (s.phase === 'boss') {
    moveBoss(s)
    corridor(s)
    if (s.end) return
    for (const t of s.targets) {
      if (!vulnerable(t)) continue
      t.charge += STEP / t.period
      if (complete(s, t.charge)) {
        t.charge = 0
        hostile(s, t)
        if (t.kind === 'B') {
          hostile(s, t, -95)
          hostile(s, t, 95)
        }
      }
    }
  }
  if (s.supply && Math.hypot(s.supply.x - s.x, s.supply.y - shipY(s)) <= 75) announce(s, collect(s))
  if (i.bomb && s.bombs > 0 && s.pulse === 0) {
    s.bombs--
    s.novas++
    s.pulse = 0.7
    s.bolts = []
    s.events.push('blast')
    for (const t of s.targets) if (vulnerable(t)) impact(s, t, 5)
  }
  if (i.fire && s.fireDelay <= 0) fire(s, false)
  if (s.phase === 'boss' && !s.boss) {
    if (!s.classic && s.act < 2) {
      s.act++
      s.stage = s.act * 3
      s.wave = 0
      s.launch = s.ticks
      s.reserves = s.intercepts = 0
      s.bolts = []
      s.targets = []
      s.ring = null
      s.hp = maxHP(s)
      s.lastDrop = s.kills
      phase(s, 'flight')
      announce(s, 'Boss down   /   Hull restored')
      return
    }
    finish(s, true, 'Blockade broken')
    return
  }
  if (s.kills >= (s.lastDrop || 0) + 8 && !s.ring && s.phase === 'flight') {
    s.lastDrop = s.kills
    s.ring = { x: clamp(1280 - s.x, 230, 1050), y: 400, p: 0 }
  }
  if (s.ring) {
    const r = s.ring
    r.p += STEP / repairPeriod
    if (complete(s, r.p)) {
      if (Math.hypot(r.x - s.x, r.y - shipY(s)) < repairRadius) {
        s.hp = Math.min(maxHP(s), s.hp + 2)
        s.pickups++
        s.score += 400
        s.events.push('heal')
        announce(s, 'Repair ring   +400')
      }
      s.ring = null
    }
  }
  s.bolts = s.bolts.filter((b) => {
    b.p += boltStep(s, b)
    b.x = b.ox + (b.tx - b.ox) * b.p
    b.y = b.oy + (b.ty - b.oy) * b.p
    if (!complete(s, b.p)) return true
    if (Math.hypot(b.x - s.x, b.y - shipY(s)) < boltRadius && !s.roll)
      hurt(s, b.mine ? 'mine' : 'bolt', b.ox, b.oy)
    else s.dodged++
    return false
  })
}
export function step(s, i = {}) {
  if (s.end) return
  if (s.decisions) s.decisions.length = 0
  s.ticks++
  s.time = s.ticks * STEP
  s.phaseTime = s.version >= 4 ? (Math.round(s.phaseTime * 120) + 1) / 120 : s.phaseTime + STEP
  for (const k of [
    'flash',
    'hit',
    'kick',
    'safe',
    'chain',
    'notice',
    'roll',
    'cooldown',
    'pulse',
    'fireDelay',
  ])
    s[k] = s.version >= 4 && s[k] <= STEP + 1e-10 ? 0 : Math.max(0, s[k] - STEP)
  if (!s.chain) s.combo = 0
  for (const t of s.targets) {
    t.age += STEP
    t.blink = Math.max(0, t.blink - STEP)
  }
  s.effects = s.effects.filter((e) => (e.life -= STEP) > 0)
  const pier = s.game === 'pier',
    prev = s.x
  const speed = (pier ? 880 : 635) * STEP
  const dx = i.x == null ? (i.dx || 0) * speed : i.x - s.x
  const dy = i.y == null ? (i.dy || 0) * speed : i.y - s.y
  s.x = clamp(s.x + (pier ? dx : clamp(dx, -stride, stride)), pier ? 0 : left, pier ? W : right)
  s.y = clamp(s.y + (pier ? dy : clamp(dy, -climb, climb)), pier ? 0 : sightTop, pier ? H : sightBottom)
  s.bank += (clamp((s.x - prev) / 6, -1, 1) - s.bank) * 0.085
  if (s.arsenal) {
    equip(s, i)
    s.boost = Math.max(0, s.boost - STEP)
    s.surge = Math.max(0, s.surge - STEP)
    if (s.supply && (s.supply.life -= STEP) <= 0) s.supply = null
  }
  if (pier) dock(s, i)
  else flight(s, i)
  // Keep the core locked through the entire volley, then publish the
  // post-hit state immediately for rendering and the next input sample.
  if (s.version >= 4 && s.boss) syncShields(s)
}
export function summary(s, speed) {
  return {
    format: 'railshooterlab.run/' + s.version,
    ...(s.version === 5 ? { tactics: 'coordinated' } : {}),
    ...(s.version === 6 ? { scenery: 'pump-station', ...s.pump } : {}),
    ...(s.arsenal ? { weapon: equipped(s).name, powerups: s.powerups, upgrades: [...s.ranks] } : {}),
    ...(s.classic ? {} : { start: s.start }),
    game: s.game,
    mode: s.difficulty,
    speed,
    outcome: s.end?.reason || 'In progress',
    cleared: !!s.end?.won,
    area: s.stage + 1,
    ticks: s.ticks,
    seconds: +s.time.toFixed(3),
    score: s.score,
    kills: s.kills,
    shots: s.shots,
    hits: s.hits,
    accuracy: s.shots ? Math.round((100 * s.hits) / s.shots) : 0,
    bestChain: s.bestChain,
    damage: s.damage,
    remainingArmour: s.hp,
    ...(s.game === 'pier'
      ? { opticHits: s.critical, blocked: s.blocked, couriersHit: s.penalties }
      : { dodged: s.dodged, repairs: s.pickups, novasUsed: s.novas }),
  }
}
