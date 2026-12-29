import { weapons } from './arsenal.js'

// Live RAF intervals only. Count long frames before the game's catch-up cap.
// 0.1 ms bins through 1 second, then overflow. No per-frame allocations.
export function pacing() {
  const bins = new Uint32Array(10002)
  let count = 0, worst = 0, capped = 0
  function percentile(p) {
    let rank = Math.ceil(count * p)
    for (let i = 0; i < bins.length - 1; i++) {
      rank -= bins[i]
      if (rank <= 0) return i / 10
    }
    return null
  }
  return {
    add(ms) {
      if (!Number.isFinite(ms) || ms < 0) return
      count++
      if (ms > 120) capped++
      worst = Math.max(worst, ms)
      bins[Math.min(bins.length - 1, Math.round(ms * 10))]++
    },
    result() {
      return count ? { count, median: percentile(.5), p95: percentile(.95), p99: percentile(.99),
        max: Math.round(worst * 10) / 10, over120: capped } : null
    },
  }
}

export function timing(windows, field) {
  const elapsed = windows.filter(w => w[field] != null).map(w => w[field] - w.start).sort((a, b) => a - b)
  const n = elapsed.length
  return { count: n, medianTicks: n ? (elapsed[(n - 1) >> 1] + elapsed[n >> 1]) / 2 : null }
}

// Consume a verified Review lane. Leave inputs, cursor, audio and personal data out.
export function playtest({ run, windows, events, reserves, origin = 'example', frames = null, recipe }) {
  const { inputs, ...summary } = run
  const first = kind => events.find(e => e.kind === kind)?.tick ?? null
  return {
    format: 'railshooterlab.playtest/1', origin, hz: 120, summary,
    ...(recipe && { pilot: { seed: recipe.seed, policy: recipe.policy } }),
    replay: {
      initialWeapon: run.weapon ? weapons[run.game][inputs[0][1].slot ?? 0].name : null,
      uncredited: run.shots - run.hits, firstPurchase: first('upgrade'), firstDamage: first('damage'),
      reserves, warnings: windows.length, heldAtStart: windows.filter(w => w.guardHeld).length,
      guardInput: timing(windows, 'guardInput'), protection: timing(windows, 'protected'),
      ...(run.game === 'star' && { moved48: timing(windows, 'moved') }),
    },
    windows, frameIntervalsMs: frames, selfReport: null,
  }
}
