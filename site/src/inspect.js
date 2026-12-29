import { recorder } from './envelope.js'
import { encounterLog } from './guardians.js'
import { observer } from './combat.js'
import { equipped, tracks } from './arsenal.js'
import { stages, shipY, protectedByCover, aiming, landing, boltRadius } from './sim.js'
import { specialist } from './tactics.js'
import { drum, fuseTicks, tankReach } from './pump.js'
import { reader, verify } from './tape.js'

// Inputs address intervals [n,n+1). Events and differences address the
// resulting state n+1. All lookups are on expanded commands, never row IDs.
export function inputAt(run, tick) {
  if (tick < 0 || tick >= run.ticks) return null
  let lo = 0, hi = run.inputs.length
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1
    if (run.inputs[mid][0] > tick) hi = mid
    else lo = mid
  }
  return run.inputs[lo][1]
}

// Observable actions during non-boss wind-ups. A single action can fall
// inside several windows. This reports timing, never the player's intent.
function observe(s, i, previous, active, windows) {
  const pier = s.game === 'pier'
  const visible = t => t.hp && (pier ? t.charge > 0 : specialist(t) && aiming(s, t))
  for (const [t, w] of active) {
    if (i.guard && !previous.guard) w.guardInput ??= s.ticks - 1
    if (!pier && Math.hypot(s.x - w.x, shipY(s) - w.y) >= boltRadius) w.moved ??= s.ticks
    if (pier ? protectedByCover(s) : s.roll > 0) w.protected ??= s.ticks
    if (s.end || !s.targets.includes(t) || !visible(t)) {
      w.end = s.ticks
      active.delete(t)
    }
  }
  if (s.boss || s.end) return
  for (const t of s.targets) {
    if (!visible(t) || active.has(t)) continue
    const w = { start: s.ticks, source: t.kind, lane: t.lane ?? t.slot, guardHeld: i.guard,
      protected: (pier ? protectedByCover(s) : s.roll > 0) ? s.ticks : null,
      guardInput: null, ...(!pier && { x: s.x, y: shipY(s), moved: null }) }
    active.set(t, w)
    windows.push(w)
  }
}

export function inspect(run) {
  const log = encounterLog()
  let track, reserves = 0, lastReserves = 0
  const soundtrack = [], observeSound = observer()
  const events = [], sounds = [], windows = [], active = new Map()
  let previous = {}, priorBolts = []
  const launches = new WeakMap(), tracking = new WeakSet()
  const seek = verify(run, (s, i) => {
    const tick = s.ticks
    observe(s, i, previous, active, windows)
    observeSound(s, soundtrack)
    log.observe(s)
    if (s.game === 'star') {
      reserves += Math.max(0, s.reserves - lastReserves)
      lastReserves = s.reserves
      track ??= recorder(run.ticks)
      track.observe(s)
    }
    const add = (kind, label, data) => events.push({ tick, kind, label, ...data })
    const p = s.pump
    if (p?.crackTick === tick) add('fuel', 'Tank cracked', { hp: 1 })
    if (p?.ventTick === tick) add('fuel', 'Valve vented · shutter raised', { x: drum.x, y: drum.y })
    for (const d of s.decisions ?? []) {
      const description = {
        reserve: d.delay ? 'wait +' + d.delay + ' ticks' : 'reserved',
        lock: 'locked', hold: 'held fire', withdraw: 'leaving', break: 'sidestep',
      }
      add(d.action === 'lock' ? 'lock' : 'decision', d.source + ' · ' + description[d.action], d)
    }
    for (const cue of s.events) sounds.push({ tick, cue, frame48k: (tick - 1) * 400 })
    if (s.stage !== previous.stage) add('stage', stages(s)[s.stage])
    if (s.boss && previous.shields == null) add('boss', stages(s)[s.stage])
    if (s.boss && s.boss.shields !== previous.shields)
      add('phase', s.boss.shields ? 'Emitters ×' + s.boss.shields : 'Core exposed')
    if (!s.boss && previous.shields != null) add('phase', 'Boss destroyed')
    if (s.events.includes('alarm')) {
      if (s.game === 'pier') add('warning', 'Shockwave')
      else add('warning', 'Lane locked', { ...s.boss?.beam })
    }
    for (const t of s.targets) {
      if (!t.hp || t.age < 0 || t.neutral || t.shielded) continue
      if (t.charge > 0 && t.charge <= 1 / 120 / t.period)
        add('warning', t.kind + ' charging', { x: t.x, y: t.y, fireAt: t.intent?.fireAt })
      if (aiming(s, t)) {
        if (!tracking.has(t)) add('warning', t.kind + ' aiming', { x: t.x, y: t.y, fireAt: t.intent?.fireAt })
        tracking.add(t)
      } else tracking.delete(t)
    }
    for (const b of s.bolts) {
      if (launches.has(b)) continue
      launches.set(b, tick)
      add('attack', b.mine ? 'Mine launched' : 'Bolt launched', {
        source: b.source, x: b.ox, y: b.oy, tx: b.tx, ty: b.ty, landing: landing(s, b),
      })
    }
    for (const b of priorBolts) {
      if (b.p >= (s.version >= 4 ? 1 - 1e-10 : 1))
        add('impact', b.mine ? 'Mine arrival' : 'Bolt arrival', {
          launch: launches.get(b), x: b.x, y: b.y, shipX: s.x, shipY: shipY(s), roll: s.roll,
        })
    }
    priorBolts = s.bolts.slice()
    const contacts = []
    for (const e of s.effects) {
      if (e.life !== e.max) continue
      if (e.kind === 'incoming') add('attack', 'Incoming shot', { x: e.x, y: e.y })
      if (e.kind === 'beam' || e.kind === 'sweep') add('attack', 'Beam impact', { x: e.x, y: e.y })
      if (e.kind === 'contact') contacts.push({ result: e.result, x: e.x, y: e.y })
      if (e.splash) {
        const hits = e.splash.filter(t => t.damage).map(t => t.kind + ' −' + t.damage)
        const name = e.fuel ? 'Fuel cell ruptured' : 'Pressure drum burst'
        add('fuel', name + ' · ' + (hits.join(', ') || 'no hits'), {
          x: e.x, y: e.y, radius: e.fuel ? tankReach : drum.reach, targets: e.splash,
          ...(e.fuel && { deadline: tick + fuseTicks }),
        })
      }
      if (e.kind === 'rupture' && !p) add('fuel', 'Fuel cell ruptured', { x: e.x, y: e.y })
      if (e.kind === 'defence') {
        const origin = { source: e.source, x: e.x, y: e.y, playerX: e.playerX, playerY: e.playerY }
        if (e.result === 'damage') add('damage', 'Damage · ' + s.hp + ' HP left', origin)
        else if (e.result === 'shutter') add('block', 'Shutter blocked fire', { ...origin, shutter: true })
        else add('block', e.result === 'cover' ? 'Cover blocked fire' : 'Shield absorbed hit', origin)
      }
    }
    if (p?.clearTick === tick) add('fuel', 'Pump wave clear')
    if (s.shots > (previous.shots ?? 0)) {
      add('shot', s.arsenal ? equipped(s).name : 'Original kit', { x: s.x, y: s.y, contacts })
      if (contacts.some(e => e.result === 'plate')) add('plate', 'Plate stopped shot')
      if (contacts.some(e => e.result === 'locked')) add('locked', 'Core locked')
      if (contacts.some(e => e.result === 'miss')) add('miss', 'Miss')
      if (s.hits > (previous.hits ?? 0)) {
        const legacy = s.version < 4 && contacts.every(e => e.result === 'plate')
        add('hit', legacy ? 'Legacy plate credit' : 'Hit')
      }
      if (s.critical > (previous.critical ?? 0)) add('optic', 'Optic hit')
    }
    if (s.dodged > (previous.dodged ?? 0)) add('dodge', 'Evaded')
    if (s.game === 'pier') {
      if (s.cover && !previous.cover) add('cover', 'Ducking')
      if (protectedByCover(s) && !protectedByCover(previous)) add('cover', 'Protected')
      if (!protectedByCover(s) && protectedByCover(previous)) add('cover', 'Exposed')
      if (s.reload && !previous.reload) add('reload', 'Reload started')
      if (s.events.includes('reload')) add('reload', 'Reloaded')
    } else {
      if (s.events.includes('roll')) add('roll', 'Roll active')
      else if (i.guard && !previous.guard) add('cooldown', 'Roll unavailable')
      if (previous.roll && !s.roll) add('roll', 'Protection ended')
      if (previous.cooldown && !s.cooldown) add('cooldown', 'Roll ready')
      if (s.novas > (previous.novas ?? 0)) add('nova', 'Nova')
      if (s.pickups > (previous.pickups ?? 0)) add('repair', 'Repair ring')
    }
    if (s.powerups > (previous.powerups ?? 0)) add('supply', s.banner)
    if (s.events.includes('select')) add('weapon', equipped(s).name)
    for (const rank of i.buy ?? []) add('upgrade', tracks[s.game][rank][0])
    if (s.end) add('end', s.end.reason)
    const { stage, shots, hits, critical, dodged, cover, reload,
      roll, cooldown, novas, pickups, powerups } = s
    previous = { stage, shots, hits, critical, dodged, cover, reload,
      roll, cooldown, novas, pickups, powerups, guard: i.guard, shields: s.boss?.shields }
  })
  return { run, seek, events, sounds, soundtrack, windows, reserves, encounters: log.encounters,
    flight: track?.flight, trail: track?.trail }
}

export function compatible(a, b) {
  for (const key of ['game', 'start', 'format', 'mode', 'speed']) {
    if (a[key] !== b[key])
      throw Error('Incompatible ' + ({ start: 'route', format: 'rules', mode: 'difficulty' }[key] ?? key) +
        '. Match game, route, rules, difficulty and speed.')
  }
}

// Only used on validated controls and simulator-owned values.
function same(a, b) {
  if (a === b) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every(k => Object.hasOwn(b, k) && same(a[k], b[k]))
}
const groups = {
  position: ['x', 'y', 'bank'],
  cover: ['cover'],
  roll: ['roll'],
  weapon: ['slot', 'nextSlot'],
  upgrades: ['ranks'],
  health: ['damage', 'hp', 'shield', 'safe'],
  ammunition: ['ammo', 'clips', 'bombs'],
  reload: ['reload'],
  cooldown: ['fireDelay', 'cooldown', 'pulse'],
  enemies: ['targets', 'boss'],
  scenery: ['pump'],
  projectiles: ['bolts'],
  score: ['score'],
  combo: ['combo', 'chain', 'bestChain'],
  stage: ['stage', 'phase', 'wave', 'clock', 'reserves', 'phaseTime', 'launch', 'route'],
  objective: ['goal', 'intercepts', 'kills', 'end'],
  combat: ['shots', 'hits', 'critical', 'penalties', 'novas', 'blocked', 'dodged'],
  supplies: ['supply', 'ring', 'boost', 'surge', 'powerups', 'pickups', 'lastDrop', 'drops'],
}
const actions = new Set(['position', 'cover', 'roll', 'weapon', 'upgrades'])
const categories = Object.keys(groups)
const differs = (key, a, b) => groups[key].some(field => !same(a[field], b[field]))
export const differences = (a, b) => categories.filter(key => differs(key, a, b))

export function compare(a, b) {
  compatible(a, b)
  const first = {}
  const final = Object.keys(a).filter(k => k !== 'inputs' && !same(a[k], b[k]))
  const length = Math.min(a.ticks, b.ticks)
  // Advance over unchanged intervals. Identical commands on identical
  // rules always produce identical states, including during held input.
  let input = null, state = null, consequence = null, damage = null
  for (let n = 0, ia = 0, ib = 0; n < length;) {
    if (!same(a.inputs[ia][1], b.inputs[ib][1])) {
      input = n
      break
    }
    n = Math.min(a.inputs[ia + 1]?.[0] ?? length, b.inputs[ib + 1]?.[0] ?? length)
    if (a.inputs[ia + 1]?.[0] === n) ia++
    if (b.inputs[ib + 1]?.[0] === n) ib++
  }
  if (input != null) {
    const left = reader(a), right = reader(b)
    for (let tick = input + 1; tick <= length; tick++) {
      const x = left(tick), y = right(tick)
      if (state == null && !same(x, y)) state = tick
      if (state == null) continue
      if (damage == null && x.damage !== y.damage) damage = tick
      for (const key of categories) {
        if (first[key] || !differs(key, x, y)) continue
        first[key] = tick
        if (!actions.has(key)) consequence ??= tick
      }
    }
  }
  return { input, state, consequence, damage, first, final, shared: length }
}
