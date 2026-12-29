// Flight instruments only read completed states. Coordinates are always
// hull centres, including the offset from the forward gun sight.
import { STEP, shipY, landing, inBeam, chargeTicks, repairPeriod } from './sim.js'
import { sightTop, sightBottom, sightLead, stride, climb, boltRadius, beamRadius, repairRadius } from './routes.js'

export const top = sightTop + sightLead, bottom = sightBottom + sightLead

export function repair(s) {
  if (s.end || !s.ring) return
  const { x, y, p } = s.ring
  const ticks = chargeTicks(s, p, repairPeriod)
  const dx = Math.abs(x - s.x), dy = Math.abs(y - shipY(s))
  const inside = Math.hypot(dx, dy) < repairRadius
  // Independent clamped axes. Check strict entry into the pickup disc,
  // including the last input before collection.
  const reaches = n => Math.hypot(Math.max(0, dx - n * stride), Math.max(0, dy - n * climb)) < repairRadius
  let lo = -1, hi = ticks
  if (!reaches(hi)) return { x, y, ticks, inside }
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (reaches(mid)) hi = mid
    else lo = mid
  }
  return { x, y, ticks, inside, wait: ticks - hi }
}

export function exposure(s, hit) {
  const distance = hit.beam
    ? Math.abs(hit.horizontal ? shipY(s) - hit.y : s.x - hit.x) - beamRadius
    : Math.hypot(hit.x - s.x, hit.y - shipY(s)) - boltRadius
  const protectedAtImpact = Math.max(s.roll, s.safe) > hit.ticks * STEP + 1e-10
  return { distance, protectedAtImpact, danger: distance < 0 && !protectedAtImpact }
}

// Draw the same warning the countdown selects, even when an older bolt
// overlaps a slow mine. A supply shield is expendable.
export function incoming(s) {
  let urgent
  for (const b of s.bolts) {
    if (b.p < 0.5) continue
    const hit = landing(s, b)
    if ((!urgent || hit.ticks < urgent.ticks) && exposure(s, hit).danger)
      urgent = { ...hit, name: b.mine ? 'Mine' : 'Bolt' }
  }
  return urgent
}

// One verification pass. Keep a position every four ticks for the one-
// second wake, at most 144,008 bytes per lane. Export only the chapters.
export function recorder(ticks) {
  const trail = new Float32Array(2 * (1 + Math.floor(ticks / 4)))
  trail.set([640, 436])
  const flight = []
  let beam, lock, ring, formation, pickups = 0, lastWave = 0, lastReserve = 0
  function observe(s) {
    const tick = s.ticks
    if (!(tick % 4)) trail.set([s.x, shipY(s)], tick / 2)
    function begin(kind, name) {
      const entry = { kind, name, start: tick }
      flight.push(entry)
      return entry
    }
    const fresh = e => e.life === e.max
    if (s.phase === 'flight' && (s.wave !== lastWave || s.reserves !== lastReserve) && s.wave) {
      const number = s.classic ? s.wave : s.act * 8 + s.wave
      const label = s.reserves ? 'Reserve ' + s.reserves : 'Wave ' + number
      formation = begin('formation', label + ' · ' + s.route)
      formation.peak = 0
    }
    lastWave = s.wave
    lastReserve = s.reserves
    if (formation) {
      if (s.phase === 'boss') formation = null
      else if (s.bolts.length > formation.peak) {
        formation.peak = s.bolts.length
        formation.busy = tick
      }
    }
    if (s.boss?.beam && !s.end) {
      const b = s.boss.beam
      if (!beam) {
        lock = { x: b.x, y: b.y, horizontal: b.horizontal, twin: b.twin }
        beam = begin('beam', b.horizontal ? 'Sweep' : b.twin && b.x !== 640 ? 'Mirror' : 'Lane')
        beam.outside = 0
      }
      if (!inBeam(s, b)) beam.outside++
    } else if (beam) {
      const landed = s.effects.some(e => fresh(e) && (e.kind === 'beam' || e.kind === 'sweep'))
      const effect = s.effects.find(e => fresh(e) && e.kind === 'defence' && ['sweep', 'beam'].includes(e.source))
      beam.end = tick
      beam.result = !landed ? 'stopped' : !inBeam(s, lock) ? 'clear' :
        s.roll ? 'rolled' : effect?.result ?? 'immune'
      beam = null
    }
    if (s.ring && !s.end) {
      if (!ring) ring = begin('repair', 'Repair')
      pickups = s.pickups
    } else if (ring) {
      ring.end = tick
      ring.result = s.pickups > pickups ? 'collected' : s.ring || s.phase !== 'flight' ? 'stopped' : 'missed'
      ring = null
    }
  }
  return { observe, flight, trail }
}
