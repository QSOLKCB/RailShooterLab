// Observe a completed simulation step before its transient events are cleared.
// The same observer runs in the cabinet and once, in order, during verification.
import { aiming, vulnerable, STEP } from './sim.js'
import { drum } from './pump.js'

export const rate = 48000
export const framesPerTick = 400
export const tailTicks = 120
const warnings = new Set(['windup', 'lock', 'alarm', 'incoming', 'mine', 'beam', 'damage'])
const scene = new Set(['surf', 'engine', 'thrust', 'crack', 'vent', 'tank', 'drum', 'blast', 'nova', 'bolt'])
export const bus = cue => warnings.has(cue) ? 'signal' : scene.has(cue) ? 'scene' : 'action'

export function observer() {
  const tracking = new WeakSet(), launched = new WeakSet()
  let shields, novas = 0, stage = -1, thrust = false
  return (s, out) => {
    const pier = s.game === 'pier', tick = s.ticks
    function add(cue, x = 640, classic) {
      const pan = Math.max(-80, Math.min(80, Math.round((x - 640) / 8)))
      out.push({ tick, frame48k: (tick - 1) * framesPerTick, cue, bus: bus(cue), pan, classic })
    }
    if (!s.end) {
      // Place short beds on the simulation clock. No untracked loop or timer.
      if (stage !== s.stage || tick % 108 === 0) add(pier ? 'surf' : 'engine', pier ? 320 : s.x)
      if (!pier && !thrust && Math.abs(s.bank) > 0.65) add('thrust', s.x)
      thrust = Math.abs(s.bank) > 0.65
      stage = s.stage
      if (s.boss && shields == null) add('boss')
      if (shields && s.boss?.shields === 0) add('exposed')
      shields = s.boss?.shields
      for (const t of s.targets) {
        if (!vulnerable(t) || t.neutral) continue
        const ready = aiming(s, t)
        if (ready && !tracking.has(t)) add('lock', t.x)
        if (ready) tracking.add(t)
        else tracking.delete(t)
        if (t.charge > 0 && t.charge <= STEP / t.period) add('windup', t.x)
      }
      for (const b of s.bolts) {
        if (launched.has(b)) continue
        launched.add(b)
        add(b.mine ? 'mine' : 'bolt', b.ox)
      }
    }
    // Preserve simultaneous sources, even if several share one cue name.
    const explosions = [], defences = [], contacts = []
    for (const e of s.effects) {
      if (e.life !== e.max) continue
      if (e.kind === 'explosion') explosions.push(e)
      if (e.kind === 'defence') defences.push(e)
      if (e.kind === 'contact') contacts.push(e)
      if (e.kind === 'incoming') add('incoming', e.x)
      if (e.kind === 'beam' || e.kind === 'sweep') add('beam', e.kind === 'beam' ? e.x : 640)
    }
    if (s.pump?.crackTick === tick) add('crack', s.targets.find(t => t.kind === 'X')?.x)
    let nova = s.novas > novas
    novas = s.novas
    for (const cue of s.events) {
      if (cue === 'blast') {
        if (nova) {
          add('nova', s.x, cue)
          nova = false
        } else {
          const e = explosions.shift()
          const burst = s.pump?.burstTick === tick && e?.x === drum.x && e.y === drum.y
          add(e?.fuel ? 'tank' : burst ? 'drum' : 'blast', e?.x, cue)
        }
      } else if (cue === 'block' || cue === 'damage') {
        add(cue, defences.shift()?.x, cue)
      } else if (cue === 'alarm') {
        const beam = s.boss?.beam
        add(cue, beam && !beam.twin && !beam.horizontal ? beam.x : 640, cue)
      } else if (cue === 'vent') add(cue, drum.x, cue)
      else if (['hit', 'plate', 'locked', 'miss', 'optic'].includes(cue)) {
        // A scatter volley can hit a closed plate and another target.
        const contact = contacts.find(e => e.result === cue || (cue === 'hit' && e.result === 'courier'))
        add(cue, contact?.x ?? s.x, cue)
      } else add(cue, pier ? 640 : s.x, cue)
    }
  }
}
