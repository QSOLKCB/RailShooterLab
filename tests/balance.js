// Deterministic single-weapon trials. The pilot samples the current screen,
// holds the input until its next reaction and never writes simulation state.
import assert from 'node:assert/strict'
import { create, step, presets, summary } from '../site/src/sim.js'
import { weapons } from '../site/src/arsenal.js'
import { seededPolicy } from '../site/src/seeded.js'

export function trial(game, mode, slot, version, number, assist, observe, order = [0, 1, 2]) {
  const s = create(game, mode, 0, version)
  const decide = seededPolicy(6701 + number, slot, assist, order)
  let fullRankStage = null
  while (!s.end && s.ticks < 36000) {
    const input = decide(s)
    step(s, input)
    observe?.(s, input)
    if (!fullRankStage && s.ranks.every((n) => n === 2)) fullRankStage = s.stage + 1
    s.events.length = 0
  }
  assert(s.end, game + ' stalled on stage ' + (s.stage + 1))
  return { ...summary(s, 100), fullRankStage }
}

if (import.meta.main) {
  const version = Number(Bun.argv[2] || 4),
    count = Number(Bun.argv[3] || 12),
    offset = Number(Bun.argv[4] || 0)
  assert(
    [3, 4, 5, 6].includes(version) &&
      Number.isSafeInteger(count) &&
      count > 0 &&
      Number.isSafeInteger(offset) &&
      offset >= 0,
  )
  for (const game of version === 6 ? ['pier'] : ['pier', 'star'])
    for (const mode of Object.keys(presets))
      for (const assist of [false, true]) {
        const results = []
        for (let slot = 0; slot < 4; slot++) {
          const runs = Array.from({ length: count }, (_, i) =>
            trial(game, mode, slot, version, offset + i, assist),
          )
          const wins = runs.filter((r) => r.cleared)
          const avg = (list, key) =>
            list.length ? +(list.reduce((n, r) => n + r[key], 0) / list.length).toFixed(1) : null
          results.push({
            name: weapons[game][slot].name,
            wins: wins.length,
            seconds: avg(wins, 'seconds'),
            area: avg(runs, 'area'),
            damage: avg(runs, 'damage'),
            powerups: avg(runs, 'powerups'),
            maxRank: assist ? avg(wins, 'fullRankStage') : null,
          })
        }
        console.log(JSON.stringify({ game, mode, assist, count, seed: 6701 + offset, results }))
      }
}
