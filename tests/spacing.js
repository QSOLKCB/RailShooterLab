// Counterfactual only. Never store this modified schedule in a Run JSON.
// Drive both simulations with the same open-loop commands for eight waves.
import assert from 'node:assert/strict'
import { create, step, STEP, presets, aiming, landing, canLaunch } from '../site/src/sim.js'
import { escape } from './qualification.js'

const specialist = kind => kind === 'lancer' || kind === 'bomber'
const ticks = 90 + 8 * 678 - 1

function sample(mode, rate, spaced) {
  const s = create('star', mode, 6)
  const arrivals = new WeakMap(), warnings = new Map()
  const stats = {
    mode, rate, spaced, shifts: 0, launches: 0, warningMin: Infinity, warningMax: 0,
    overlapTicks: 0, minGap: 1140, unableToFire: 0,
  }
  while (!s.end && s.ticks < ticks) {
    // Shift a competing wind-up only before its first visible tick. Resolve
    // ties in formation order. Never retarget a launched projectile.
    if (spaced) {
      let busy = warnings.size > 0
      for (const t of s.targets) {
        if (!specialist(t.kind) || warnings.has(t) || t.age + STEP < 0 || t.shot - (t.age + STEP) >= 0.65)
          continue
        if (busy) {
          t.shot += STEP
          stats.shifts++
        } else busy = true
      }
    }
    if (s.fireDelay > STEP + 1e-10) stats.unableToFire++
    step(s, {
      x: 640 + 475 * Math.sin(s.time * rate), y: 320 + 151 * Math.cos(s.time * 2.37),
      fire: true, guard: s.ticks % 372 === 170,
    })
    s.events.length = 0
    const launched = new Set()
    for (const b of s.bolts) {
      if (arrivals.has(b)) continue
      arrivals.set(b, landing(s, b))
      if (!specialist(b.source)) continue
      const t = s.targets.find(t => t.kind === b.source && t.x === b.ox && t.y === b.oy)
      assert(t && canLaunch(s, t), 'unreachable shooter')
      launched.add(t)
    }
    for (const t of launched) {
      const duration = s.ticks - (warnings.get(t) ?? s.ticks)
      stats.launches++
      stats.warningMin = Math.min(stats.warningMin, duration)
      stats.warningMax = Math.max(stats.warningMax, duration)
    }
    for (const t of warnings.keys()) if (!aiming(s, t)) warnings.delete(t)
    for (const t of s.targets)
      if (specialist(t.kind) && aiming(s, t) && !warnings.has(t)) warnings.set(t, s.ticks)
    if (warnings.size > 1) stats.overlapTicks++
    if (s.bolts.length) stats.minGap = Math.min(stats.minGap, escape(s, arrivals))
  }
  assert.equal(s.ticks, ticks, 'truncated trial')
  return { ...stats, minGap: +stats.minGap.toFixed(1), damage: s.damage, ticks: s.ticks }
}

for (const mode of Object.keys(presets))
  for (const rate of [1.13, 1.59, 2.33, 2.91, 3.25])
    for (const spaced of [false, true]) console.log(JSON.stringify(sample(mode, rate, spaced)))
