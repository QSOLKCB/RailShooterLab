import { seed } from './paint.js'
import { shipY, vulnerable } from './sim.js'
import { credits } from './arsenal.js'

// The qualification pilot's random sequence and reaction cadence are part of
// the experiment. Keep purchases and rolls on the decision tick. Never edit
// an earlier command, as the recorder can still hold a reference to it.
export function seededPolicy(number, slot, assist, order = [0, 1, 2]) {
  const random = seed(number)
  let next = 0, target, held
  return s => {
    if (s.ticks !== next) return held
    const dock = s.game === 'pier'
    next += 28 + Math.floor(random() * 19)
    const enemies = s.targets.filter((t) => vulnerable(t) && !t.neutral && t.y < 510)
    if (!enemies.includes(target)) target = enemies.sort((a, b) => a.x - b.x)[0]
    if (assist && dock && s.supply) target = s.supply
    const aimHigh = target?.kind === 'R'
    const x = (target?.x ?? 640) + (random() - 0.5) * 76
    const y = (target?.y ?? 280) + (random() - 0.5) * 64 - (aimHigh ? target.r * 0.82 : 0)
    const danger = dock
      ? enemies.some((t) => t.charge > 0.79 || t.echo > 0) || s.boss?.slam > 0.74
      : s.bolts.some((b) => b.p > 0.78 && Math.hypot(b.tx - s.x, b.ty - shipY(s)) < 70) ||
        s.boss?.beam?.charge > 0.72
    const guard = !!(assist && danger)
    held = { x, y, dx: 0, dy: 0, slot, fire: !!target, guard: dock && guard, reload: false, bomb: false }
    const buy = assist && credits(s) ? [order.find(i => s.ranks[i] < 2)] : null
    return buy || (!dock && guard) ? { ...held, guard, ...(buy && { buy }) } : held
  }
}
