import { create, step, vulnerable, summary } from '../site/src/sim.js'
import { record } from '../site/src/tape.js'

// React at 5 Hz, holding the aim between samples. No state edits or damage bypass.
export function pilot(game, mode = 'Arcade', delay = 24, start = 0) {
  const s = create(game, mode, start)
  let target, input
  let tape = []
  while (!s.end && s.ticks < 120 * 300) {
    if (s.ticks % delay === 0) {
      const visible = s.targets.filter((t) => vulnerable(t) && !t.neutral && t.y < 515)
      if (!visible.includes(target)) target = visible.sort((a, b) => a.x - b.x)[0]
      input = {
        x: target?.x ?? 640,
        y: target?.kind === 'R' ? target.y - target.r * 0.82 : (target?.y ?? 280),
        dx: 0,
        dy: 0,
        fire: !!target,
        guard: false,
        reload: false,
        bomb: false,
      }
      tape = record(tape, s.ticks, input)
    }
    step(s, input)
    s.events.length = 0
  }
  return { ...summary(s, 100), inputs: tape }
}
if (import.meta.main)
  console.log(JSON.stringify(pilot(Bun.argv[2], Bun.argv[3], 24, Number(Bun.argv[4] || 0))))
