// A full-length, legal tape. Leave Eclipse on one hit point, evade its
// attacks, then line up and fire on the last recordable input interval.
import { create, step, vulnerable, summary, shipY } from '../site/src/sim.js'
import { record, maxTicks } from '../site/src/tape.js'

export function marathon() {
  const s = create('star', 'Recruit', 6)
  let inputs = [], waiting = false
  while (!s.end && s.ticks < maxTicks) {
    const target = s.targets.find(vulnerable)
    if (target?.kind === 'B' && target.hp === 1) waiting = true
    const hold = waiting && s.ticks < maxTicks - 80
    const i = {
      x: hold ? 640 + 480 * Math.sin(s.time * 1.75) : target?.x ?? 640,
      y: hold ? 282 + 192 * Math.cos(s.time * 2.45) : target?.y ?? 300,
      dx: 0, dy: 0, fire: waiting ? s.ticks === maxTicks - 1 : !!target, bomb: false, reload: false,
      guard: hold && !s.cooldown && (s.bolts.some(b => b.p > 0.985 &&
        Math.hypot(b.tx - s.x, b.ty - shipY(s)) < 78) || s.boss?.beam?.charge > 0.98),
    }
    inputs = record(inputs, s.ticks, i)
    step(s, i)
    s.events.length = 0
  }
  return { ...summary(s, 100), inputs }
}

if (import.meta.main) console.log(JSON.stringify(marathon()))
