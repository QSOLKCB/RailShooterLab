// A separate holdout set. Observe the balance pilot after resolution and
// before its transient controls and sounds are cleared. No policy changes.
import { trial } from './balance.js'
import { presets, shipY, boltRadius, beamRadius, landing } from '../site/src/sim.js'

// Conservative horizontal cross-section through the current hull. Treat
// all visible bolt destinations and beam corridors as simultaneously live.
// A zero gap here can still be escaped vertically, by timing or by rolling.
export function escape(s, arrivals) {
  const bands = []
  for (const b of s.bolts) {
    const { x, y } = arrivals.get(b)
    const dy = Math.abs(y - shipY(s))
    if (dy >= boltRadius) continue
    const dx = Math.sqrt(boltRadius ** 2 - dy ** 2)
    bands.push([x - dx, x + dx])
  }
  const beam = s.boss?.beam
  // Parallax requires vertical movement. Measure the larger vertical
  // gap separately, before testing horizontal bolt clearance.
  if (beam?.horizontal && Math.abs(shipY(s) - beam.y) < beamRadius) return null
  if (beam && !beam.horizontal) {
    bands.push([beam.x - beamRadius, beam.x + beamRadius])
    if (beam.twin) bands.push([1280 - beam.x - beamRadius, 1280 - beam.x + beamRadius])
  }
  let edge = 70, gap = 0
  for (const [lo, hi] of bands.sort((a, b) => a[0] - b[0])) {
    gap = Math.max(gap, Math.min(1210, lo) - edge)
    edge = Math.max(edge, hi)
  }
  return Math.max(gap, 1210 - edge)
}

function sample(game, mode, slot, number, assist) {
  const arrivals = new WeakMap()
  const stats = {
    reloads: 0, firstMod: null, fullMods: null, firstDamage: null, reserves: 0, maxThreats: 0,
    minGap: game === 'pier' ? null : 1140, minVertical: null, bossTicks: [0, 0, 0], lockedTicks: 0, firstThreat: null,
  }
  let reserves = 0
  const result = trial(game, mode, slot, 4, number, assist, (s, i) => {
    if (s.events.includes('reload')) stats.reloads++
    if (s.damage) stats.firstDamage ??= s.ticks
    if (i.buy) stats.firstMod ??= s.ticks
    if (s.ranks.every(n => n === 2)) stats.fullMods ??= s.ticks
    stats.reserves += Math.max(0, s.reserves - reserves)
    reserves = s.reserves
    if (s.boss) stats.bossTicks[s.act]++
    if (s.reload || s.cover >= 0.24 || s.fireDelay > 0) stats.lockedTicks++
    let threats
    if (game === 'pier') {
      threats = s.targets.filter(t => t.hp && (t.charge > 0 || t.echo > 0)).length + Number(!!s.boss?.slam)
    } else {
      threats = s.bolts.length + Number(!!s.boss?.beam)
      if (threats) {
        for (const b of s.bolts) if (!arrivals.has(b)) arrivals.set(b, landing(s, b))
        const beam = s.boss?.beam
        if (beam?.horizontal) {
          const gap = Math.max(beam.y - beamRadius - 222, 628 - beam.y - beamRadius)
          stats.minVertical = Math.min(stats.minVertical ?? 406, gap)
        }
        const free = escape(s, arrivals)
        if (free != null) stats.minGap = Math.min(stats.minGap, free)
      }
    }
    if (threats) stats.firstThreat ??= s.ticks
    stats.maxThreats = Math.max(stats.maxThreats, threats)
  })
  return { seed: 6701 + number, assist, ...result, ...stats }
}

if (import.meta.main) {
  const count = Number(Bun.argv[2] ?? 4), offset = Number(Bun.argv[3] ?? 36)
  if (!Number.isInteger(count) || count < 1 || count > 100 || !Number.isInteger(offset) ||
    offset < 0 || 6701 + offset + count - 1 > 0xffffffff)
    throw Error('Expected 1–100 trials and a non-negative offset within the uint32 seed range.')
  for (const game of ['pier', 'star'])
    for (const mode of Object.keys(presets))
      for (const assist of [false, true])
        for (let slot = 0; slot < 4; slot++)
          for (let n = offset; n < offset + count; n++) console.log(JSON.stringify(sample(game, mode, slot, n, assist)))
}
