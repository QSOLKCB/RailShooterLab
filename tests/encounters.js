// Repeat the R002 open-loop paths under both recorded rules. An observed
// window with no horizontal route is not proof of unavoidable damage.
import assert from 'node:assert/strict'
import { create, step, presets, aiming, landing, shipY, arrivals } from '../site/src/sim.js'
import { tactics, specialist } from '../site/src/tactics.js'
import { route } from '../site/src/routes.js'
import { escape } from './qualification.js'

function flight(mode, rate, version) {
  const s = create('star', mode, 6, version)
  const visible = new Map(), hits = new WeakMap()
  const stats = {
    mode, rate, version, overlap: 0, launches: 0, warningMin: Infinity, warningMax: 0,
    minGap: 1140, locked: 0, noPath: 0, noDelayedPath: 0, recovery: 0, held: 0,
  }
  const delay = tactics[mode].reaction
  while (!s.end && s.ticks < 5513) {
    if (s.fireDelay > 1 / 120 + 1e-10) stats.recovery++
    step(s, {
      x: 640 + 475 * Math.sin(s.time * rate), y: 320 + 151 * Math.cos(s.time * 2.37),
      fire: true, guard: s.ticks % 372 === 170,
    })
    s.events.length = 0
    for (const d of s.decisions ?? []) if (d.action === 'hold') stats.held++
    for (const b of s.bolts) {
      if (hits.has(b)) continue
      hits.set(b, landing(s, b))
      if (!['lancer', 'bomber'].includes(b.source)) continue
      const t = s.targets.find(t => t.kind === b.source && t.x === b.ox && t.y === b.oy)
      if (!visible.has(t)) continue // one count per volley
      const duration = s.ticks - visible.get(t)
      stats.launches++
      stats.warningMin = Math.min(stats.warningMin, duration)
      stats.warningMax = Math.max(stats.warningMax, duration)
      visible.delete(t)
    }
    for (const t of visible.keys()) if (!aiming(s, t)) visible.delete(t)
    for (const t of s.targets)
      if (specialist(t) && aiming(s, t) && !visible.has(t)) visible.set(t, s.ticks)
    if (visible.size > 1) stats.overlap++
    if (s.bolts.length) stats.minGap = Math.min(stats.minGap, escape(s, hits))
    const threats = arrivals(s)
    if (!threats.length) continue
    stats.locked++
    if (!route(s.x, shipY(s), threats)) stats.noPath++
    if (!route(s.x, shipY(s), threats, delay)) stats.noDelayedPath++
  }
  assert.equal(s.ticks, 5513, 'truncated trace')
  return { ...stats, minGap: +stats.minGap.toFixed(1), damage: s.damage }
}

function dock(mode, version) {
  const s = create('pier', mode, 6, version)
  let last = 0, closest = Infinity, attacks = 0, overlap = 0
  while (s.ticks < 2000) {
    step(s, { guard: true })
    if (s.targets.filter(t => t.charge > 0.68 || t.echo > 0).length > 1) overlap++
    for (const cue of s.events) if (cue === 'block') {
      if (last) closest = Math.min(closest, s.ticks - last)
      attacks++
      last = s.ticks
    }
    s.events.length = 0
  }
  return { mode, version, attacks, closest, overlap, damage: s.damage }
}

for (const mode of Object.keys(presets)) {
  for (const version of [4, 5]) console.log(JSON.stringify(dock(mode, version)))
  for (const rate of [1.13, 1.59, 2.33, 2.91, 3.25])
    for (const version of [4, 5]) console.log(JSON.stringify(flight(mode, rate, version)))
}
