// A, B and C follow the component throughout its orbit. Left and right
// would change meaning twice per revolution.
import { STEP, stages, chargeTicks, slamPeriod, beamPeriod,
  echoDelay, inBeam, protectedByCover } from './sim.js'

export const port = t => t.side === -1 ? 'A' : t.side === 1 ? 'B' : t.side === 2 ? 'C' : 'Core'
export const guardians = {
  pier: [
    { move: 'Staggered guns', tip: 'Watch A and B separately. Hold cover until the second shot passes.' },
    { move: 'Shockwave', tip: 'C sits above the core. Breaking the shield does not stop the shockwave.' },
    { move: 'Double shot', tip: 'Follow the letters as the guns orbit. Stay down through the second shot or destroy its gun.' },
  ],
  star: [
    { move: 'Lane beam', tip: 'Move the hull dot outside the vertical stripe. The sight can stay inside.' },
    { move: 'Altitude sweep', tip: 'Climb or dive out of the horizontal band. Moving sideways cannot clear it.' },
    { move: 'Mirror beam', tip: 'Clear the slashes and the mirrored chevrons. The bands can overlap.' },
  ],
}

function followUp(t) {
  let time = t.echo, ticks = 0
  while (time > 0) {
    time -= STEP
    ticks++
  }
  return { name: port(t) + ' · Second shot', ticks, progress: 1 - t.echo / echoDelay }
}

function gun(s, t) {
  return {
    name: port(t) + (s.game === 'pier' ? ' · Fire' : t.side ? ' · Bolt' : ' · Spread'),
    ticks: chargeTicks(s, t.charge, t.period), progress: t.charge,
  }
}

function special(s) {
  const { beam, slam } = s.boss
  if (slam) return { name: 'Shockwave', ticks: chargeTicks(s, slam, slamPeriod(s), true), progress: slam }
  if (beam) return {
    name: beam.horizontal ? 'Sweep' : beam.twin && beam.x !== 640 ? 'Twin beam' : 'Lane beam',
    ticks: chargeTicks(s, beam.charge, beamPeriod(s)), progress: beam.charge,
  }
}

// Only use attacks that are already in progress. A gun can still be
// destroyed, and a player can move, roll or duck before the due tick.
export function warning(s) {
  if (!s.boss || s.end) return
  const beam = s.boss.beam
  const area = special(s)
  if (beam) {
    const inside = inBeam(s, beam)
    const avoids = Math.max(s.safe, s.roll) > area.ticks * STEP + 1e-10
    const action = !inside ? 'Outside beam' : avoids ? 'Protected' : beam.horizontal ? 'Climb or dive' : 'Move sideways'
    return { ...area, action, danger: inside && !avoids }
  }
  let next
  for (const t of s.targets) {
    if (!t.hp || t.shielded || (!t.charge && !t.echo)) continue
    const attack = t.echo > 0 ? followUp(t) : gun(s, t)
    if (!next || attack.ticks < next.ticks) next = attack
  }
  if (s.game === 'star') return next && { ...next, action: 'Bolt launch' }
  // Keep the slam clock visible if a port will fire before the stomp.
  const first = area && (!next || area.ticks <= next.ticks) ? area : next
  if (!first) return
  const urgent = !!area || first.ticks <= 60
  const action = urgent ? (protectedByCover(s) ? 'Hold cover' : 'Take cover') :
    s.reload ? 'Reloading' : s.boss.shields ? 'Break emitters' : 'Hit the core'
  return { ...first, action, danger: urgent && !protectedByCover(s),
    wave: first === area ? undefined : area?.ticks }
}

// Observe one forward verification pass. Store scalar milestones only,
// independent of the seek cursor and of the lifetime of the live targets.
export function encounterLog() {
  const encounters = []
  let fight, pending = []
  function observe(s) {
    const tick = s.ticks
    if (!fight) {
      if (!s.boss) return
      fight = { name: stages(s)[s.stage], act: s.act, entry: tick, ports: [], attacks: [] }
      encounters.push(fight)
    }
    const fresh = kind => s.effects.some(e => e.kind === kind && e.life === e.max)
    pending = pending.filter(({ event, source }) => {
      if (tick === event.due) {
        const impact = source
          ? s.effects.some(e => e.kind === 'incoming' && e.life === e.max && e.x === source.x && e.y === source.y)
          : fresh('beam') || fresh('sweep')
        if (impact) {
          event.impact = tick
          return false
        }
      }
      if (!s.boss || s.end || source?.hp === 0 || tick >= event.due) {
        event.stopped = tick
        return false
      }
      return true
    })
    if (!s.boss) {
      fight.hit ??= tick
      fight.down = tick
      fight = null
      return
    }
    const core = s.targets.find(t => !t.side)
    if (!core.shielded) fight.open ??= tick
    if (core.hp < core.max) fight.hit ??= tick
    if (s.end) fight.loss = tick
    function track({ name, ticks }, source) {
      const event = { name, start: tick, due: tick + ticks }
      fight.attacks.push(event)
      pending.push({ event, source })
    }
    if (!s.end && s.events.includes('alarm')) track(special(s), s.game === 'pier' ? s.boss : null)
    for (const t of s.targets) {
      if (t.side && !t.hp && !fight.ports.some(e => e.id === port(t))) {
        fight.ports.push({ id: port(t), tick })
        if (fight.ports.length === s.targets.length - 1) fight.breach = tick
      }
      if (s.end || !t.hp || s.game !== 'pier') continue
      if (!s.act && t.charge === STEP / t.period) track(gun(s, t), t)
      if (s.act === 2 && t.echo === echoDelay) track(followUp(t), t)
    }
  }
  return { encounters, observe }
}
