// Choose the terminal attack of a stationary pilot. After the test the
// regular pilot takes over. No snapshots or state edits enter the tapes.
import { pilot } from './pilot.js'
import { sightLead } from './routes.js'
import { repair } from './envelope.js'
import { create, step, landing, chargeTicks, beamPeriod } from './sim.js'
import { reader } from './tape.js'
import { inputAt } from './inspect.js'
import { drum } from './pump.js'

function recovery() {
  const s = create('star')
  step(s, { guard: true })
  while (s.cooldown > 0) step(s)
  return s.ticks - 1
}

export function example(game) {
  const pier = game === 'pier'
  let impact = Infinity, firstRoll = -1
  function run(press) {
    let fired = false
    return pilot(game, 'Arcade', 24, 0, {
      control(s, command) {
        if (s.ticks >= impact) return command
        // Spend one round so that ducking also engages the loader.
        const fire = pier && !fired && command.fire
        fired ||= fire
        const guard = pier ? s.ticks >= press : s.ticks === press || s.ticks === firstRoll
        return { ...command, ...(!pier && { x: 640, y: 300 }), fire, guard }
      },
    })
  }
  const probe = run(Infinity)
  impact = probe.ticks
  let input = impact - 1
  if (pier) {
    // Scan backwards to the last press that actually blocks the shot.
    while (input >= 0 && run(input).ticks === impact) input--
  } else {
    // Move the second press from the last unavailable tick to the first
    // eligible one. Leave a small gap before contact to see the roll.
    input -= 7
    firstRoll = input + 1 - recovery()
  }
  const a = run(input), b = run(input + 1)
  const early = reader(a)(impact), late = reader(b)(impact)
  if (pier ? !early.hp || late.hp || !early.blocked : early.hp || !late.hp || !late.roll)
    throw Error('No decisive defence found')
  return { a, b, input, impact }
}

// Fly into a committed Bomber flank, then steer away at the last successful
// input and one interval later. Neither recording edits simulation state.
export function crossfire() {
  const s = create('star', 'Arcade', 6, 5)
  let locked
  while (!s.end && !locked) {
    step(s, { x: 640, y: 300 })
    locked = s.decisions.find(d => d.action === 'lock' && d.source === 'bomber')
  }
  if (!locked) throw Error('No Bomber lock')
  const lock = s.ticks, { fireAt } = locked
  const { x, at: impact } = locked.lock.at(-1)
  const control = (tick, press) => ({
    x: tick < lock ? 640 : tick < press ? x : x + 120,
    y: 300, fire: false,
  })
  while (s.ticks < impact - 24 && !s.end) step(s, control(s.ticks, Infinity))
  let input = impact
  do {
    if (--input < s.ticks) throw Error('No steering boundary')
    const probe = structuredClone(s)
    while (probe.ticks < impact && !probe.end) step(probe, control(probe.ticks, input))
    if (!probe.damage) break
  } while (true)
  const run = press => pilot('star', 'Arcade', 24, 6, {
    version: 5,
    control: (state, i) => state.ticks < impact ? { ...i, ...control(state.ticks, press) } : i,
  })
  const a = run(input), b = run(input + 1)
  if (reader(a)(impact).damage || !reader(b)(impact).damage) throw Error('No decisive steering input')
  return { a, b, lock, fireAt, impact, input }
}

// Find both tank shots and the last valve input from a live encounter.
// Keep cover identical even when the pressure burst eliminates the heavy.
export function demolition() {
  const probe = create('pier', 'Arcade', 3, 6)
  const shots = new Set()
  let aim
  while (!probe.end && !probe.pump.burstTick) {
    const tank = probe.targets.find(t => t.kind === 'X' && t.age >= 0)
    const heavy = probe.targets.find(t => t.kind === 'H')
    const fire = !!tank && (tank.hp === 2 || (tank.hp === 1 && heavy.charge >= 0.62))
    if (fire) {
      shots.add(probe.ticks)
      aim = { x: tank.x, y: tank.y }
    }
    step(probe, { ...aim, fire })
  }
  const { crackTick, ruptureTick, burstTick } = probe.pump
  if (!burstTick) throw Error('No pressure burst')
  const input = burstTick - 1
  // Resume the regular pilot after the surviving sentry's first shot.
  while (!probe.end && !probe.damage) step(probe)
  const impact = probe.ticks
  const run = press => pilot('pier', 'Arcade', 24, 3, {
    version: 6,
    control(s, i) {
      const n = s.ticks
      if (n >= impact) return i
      const { x, y } = n < ruptureTick ? aim : drum
      return { ...i, x, y, fire: shots.has(n) || n === press, guard: n >= burstTick + 10 && n <= burstTick + 36 }
    },
  })
  const a = run(input), b = run(input + 1)
  if (a.ventTick !== burstTick || b.burstTick !== burstTick || a.blockTick !== impact || !reader(b)(impact).damage)
    throw Error('No decisive valve input')
  return { a, b, input, impact, crackTick, ruptureTick, burstTick }
}

// Hold through the opening switch, then hand aim back to the pilot.
// Swift's first burst overlaps the port sentry's wind-up.
export function soundCheck() {
  return pilot('pier', 'Arcade', 24, 0, {
    control: (s, i) => s.ticks < 460
      ? { ...i, x: s.ticks < 238 ? 640 : i.x, fire: true, slot: s.ticks < 195 ? 0 : 1 }
      : i,
  })
}

// Keep one full recording per campaign so the boss clips share the
// actual kills, damage and upgrades of the preceding stages.
export function guardianRun(game) {
  if (game === 'star') return pilot(game)
  let volley = false, echo = false
  return pilot(game, 'Arcade', 24, 0, {
    control(s, i) {
      if (!s.boss) return i
      if (!s.act && !volley) {
        volley = s.effects.some(e => e.kind === 'incoming')
        return { ...i, guard: true, fire: false }
      }
      if (s.act === 2 && !echo && s.boss.shields === 1) {
        // Block the first barrel, then rise too early for the second.
        const gun = s.targets.find(t => t.hp && t.side)
        echo = gun.echo <= 0
        return { ...i, guard: gun.echo == null, fire: false }
      }
      return i
    },
  })
}

// Only offered on the synthetic tour. Start with a real hit in the
// recording and walk back to the last input that prevents it.
export function guardianPair(lane, fight) {
  const { run, events } = lane, pier = run.game === 'pier'
  const hit = kind => fight.attacks.find(a => a.impact && events.some(e =>
    e.tick === a.impact && e.kind === kind && (pier || ['sweep', 'beam'].includes(e.source))))
  const { start, impact } = hit('damage') ?? hit('block')
  const base = reader(run)(start)
  const defend = (tick, press) => ({
    ...inputAt(run, tick), guard: pier ? tick >= press && tick < impact : tick === press,
  })
  let input = impact
  while (input > start) {
    input--
    const probe = structuredClone(base)
    while (probe.ticks < impact && !probe.end)
      step(probe, probe.ticks < input ? inputAt(run, probe.ticks) : defend(probe.ticks, input))
    if (pier ? probe.effects.some(e => e.kind === 'defence' && e.life === e.max && e.result === 'cover') :
      probe.roll && probe.effects.some(e => e.life === e.max && ['beam', 'sweep'].includes(e.kind))) break
  }
  // Keep all other commands through the impact. Let the regular pilot
  // finish from each outcome, including any reload started by cover.
  const play = press => pilot(run.game, 'Arcade', 24, 0, {
    control(s, i) {
      if (s.ticks < input) return inputAt(run, s.ticks)
      return s.ticks <= impact ? defend(s.ticks, press) : i
    },
  })
  const a = play(input), b = play(input + 1)
  const early = reader(a)(impact), late = reader(b)(impact)
  if (early.hp <= late.hp && !(early.shield && !late.shield)) throw Error('No decisive boss defence')
  return { a, b, input, impact, start, guardian: fight.name, shield: early.hp === late.hp }
}

// Fly a regular campaign up to an actual lock or pickup. Keep the first
// mine on screen by drawing the next salvo away and returning to its mark.
export const manoeuvres = {
  sweep: 'Parallax climb', mirror: 'Eclipse crossing', mine: 'Belt mine', repair: 'Repair ring',
}

export function flightPair(scene) {
  if (!Object.hasOwn(manoeuvres, scene)) throw Error('Unknown flight')
  const mine = scene === 'mine', ring = scene === 'repair', sweep = scene === 'sweep'
  const start = ring ? 0 : sweep ? 3 : 6
  let lock, impact, from, to
  const probe = pilot('star', 'Arcade', 24, start, {
    control(s, i) {
      if (!impact) {
        if (mine) {
          const b = s.bolts.find(b => b.mine)
          if (!b) return { ...i, x: 640, y: 300, fire: false }
          impact = s.ticks + landing(s, b).ticks
          from = { x: b.tx, y: b.ty - sightLead }
          to = { ...from, x: b.tx + 160 }
        } else if (ring) {
          if (!s.ring) return i
          impact = s.ticks + repair(s).ticks
          to = { x: s.ring.x, y: s.ring.y - sightLead }
          from = { ...to, x: to.x - 300 }
        } else {
          if (!s.boss) return i
          from = { x: sweep ? 640 : 580, y: 315 }
          if (!s.boss.beam) return { ...i, ...from, fire: false }
          impact = s.ticks + chargeTicks(s, s.boss.beam.charge, beamPeriod(s))
          to = sweep ? { ...from, y: 100 } : { ...from, x: 940 }
        }
        lock = s.ticks
      }
      if (s.ticks >= impact) return i
      const aim = mine && impact - s.ticks > 144 ? { x: 1040, y: 300 } : from
      return { ...i, ...aim, fire: false }
    },
  })
  // Scan for the last start of this manoeuvre. A different heading or
  // defence might work later. No test state changes enter the recording.
  const base = reader(probe)(impact - 48)
  const moved = (tick, press) => ({ ...inputAt(probe, tick), ...(tick >= press ? to : from) })
  const clear = s => ring ? s.pickups > base.pickups : s.damage === base.damage && s.shield === base.shield
  let input = impact
  do {
    if (--input < base.ticks) throw Error('No flight boundary')
    const s = structuredClone(base)
    while (s.ticks < impact && !s.end) step(s, moved(s.ticks, input))
    if (clear(s)) break
  } while (true)
  const play = press => pilot('star', 'Arcade', 24, start, {
    control(s, i) {
      if (s.ticks < input) return inputAt(probe, s.ticks)
      return s.ticks < impact ? moved(s.ticks, press) : i
    },
  })
  const a = play(input), b = play(input + 1)
  if (!clear(reader(a)(impact)) || clear(reader(b)(impact))) throw Error('No decisive flight input')
  return { a, b, scene, lock, input, impact }
}
