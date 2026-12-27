import { create, step, vulnerable, summary } from '../site/src/sim.js'
import { credits } from '../site/src/arsenal.js'
import { record } from '../site/src/tape.js'

// By default, react at 5 Hz, holding the aim between samples. No state edits or damage bypass.
export function pilot(game, mode = 'Arcade', delay = 24, start = 0, kit = {}) {
  const s = create(game, mode, start, kit.version)
  let target, input
  let tape = []
  while (!s.end && s.ticks < 120 * 300) {
    if (s.ticks % delay === 0) {
      const visible = s.targets.filter((t) => vulnerable(t) && !t.neutral && t.y < 515)
      if (!visible.includes(target)) target = visible.sort((a, b) => a.x - b.x)[0]
      if (kit.mods && game === 'pier' && s.supply) target = s.supply
      input = {
        ...(kit.slot == null ? {} : { slot: kit.slot }),
        x: target?.x ?? 640,
        y: target?.kind === 'R' ? target.y - target.r * 0.82 : (target?.y ?? 280),
        dx: 0,
        dy: 0,
        fire: !!target,
        guard: false,
        reload: false,
        bomb: false,
      }
    }
    const rank = kit.mods && credits(s) ? s.ranks.findIndex((n) => n < 2) : -1
    const frame = rank < 0 ? input : { ...input, buy: [rank] }
    tape = record(tape, s.ticks, frame)
    step(s, frame)
    s.events.length = 0
  }
  return { ...summary(s, 100), inputs: tape }
}
if (import.meta.main)
  console.log(JSON.stringify(pilot(Bun.argv[2], Bun.argv[3], 24, Number(Bun.argv[4] || 0))))
