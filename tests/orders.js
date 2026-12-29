// Matched Expert pilots. Change only the order in which tracks are completed.
import { trial } from './balance.js'
import { tracks, weapons } from '../site/src/arsenal.js'

for (const game of ['pier', 'star']) {
  for (const [slot, w] of weapons[game].entries()) {
    for (const order of ['012', '021', '102', '120', '201', '210']) {
      const priority = Array.from(order, Number)
      for (let offset = 40; offset < 52; offset++) {
        let first = null, full = null, reloads = 0, rolls = 0
        const run = trial(game, 'Expert', slot, 4, offset, true, s => {
          if (s.events.includes('upgrade')) {
            first ??= s.ticks
            if (s.ranks.every(n => n === 2)) full = s.ticks
          }
          if (s.events.includes('reload')) reloads++
          if (s.events.includes('roll')) rolls++
        }, priority)
        const { cleared, ticks, score, damage, shots, hits } = run
        console.log(JSON.stringify({
          game, name: w.name, order, firstTrack: tracks[game][priority[0]][0], seed: 6701 + offset,
          first, full, cleared, ticks, score, damage, shots, hits, reloads, rolls,
        }))
      }
    }
  }
}
