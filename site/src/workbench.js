// Data shared by the headless agent and the local Review workbench.
import { create, step, summary, stages, aiming, arrivals, shipY, vulnerable, protectedByCover } from './sim.js'
import { credits } from './arsenal.js'
import { warning } from './guardians.js'
import { pressure } from './pump.js'
import { record, speeds, verify } from './tape.js'
import { inputAt } from './inspect.js'
import { pilot } from './pilot.js'
import { seededPolicy } from './seeded.js'

export const protocol = 'railshooterlab.agent/1'
export const maxSeed = 0xffffffff
export const defaultOrder = [0, 1, 2]

export function requireValue(ok, code, message) {
  if (!ok) throw Object.assign(Error(message), { code })
}

export function fields(object, allowed) {
  requireValue(object && typeof object === 'object' && !Array.isArray(object) &&
    Object.keys(object).every(k => allowed.includes(k)), 'fields', 'Expected an object with only the documented fields.')
}

export function campaign(config) {
  fields(config, ['game', 'mode', 'start', 'version', 'speed'])
  const { game, mode = 'Arcade', start = 0, version, speed = 100 } = config
  requireValue(speeds.includes(speed), 'config', 'Unsupported game speed.')
  try {
    return { state: create(game, mode, start, version), speed }
  } catch (error) {
    requireValue(false, 'config', error.message)
  }
}

export function firstAction(run) {
  // Idle aim and kit selection can both start at zero. Locate the first
  // combat command, whether or not the weapon or defence is ready.
  const row = run.inputs.find(([, i]) => i.fire || i.guard || i.bomb || i.reload || i.buy)
  return row ? { tick: row[0], input: row[1] } : null
}

export function runPilot(request) {
  const { config, policy = 'fixed', slot, seed, interval = 24, order = defaultOrder } = request
  const allowed = ['format', 'op', 'config', 'policy', 'slot']
  if (policy === 'fixed') allowed.push('interval')
  else allowed.push('seed')
  if (policy === 'defensive') allowed.push('order')
  fields(request, allowed)
  requireValue(request.format === protocol && request.op === 'pilot', 'format', 'Expected an agent/1 pilot request.')
  const { state: s, speed } = campaign(config)
  requireValue(slot === undefined || (s.arsenal && [0, 1, 2, 3].includes(slot)), 'slot', 'Invalid starting weapon.')
  let run
  if (policy === 'fixed') {
    requireValue(Number.isInteger(interval) && interval >= 1 && interval <= 600,
      'interval', 'Use a decision interval of 1–600 ticks.')
    run = pilot(s.game, s.difficulty, interval, s.start, { version: s.version, slot })
    run.speed = speed
  } else {
    requireValue(s.arsenal && ['basic', 'defensive'].includes(policy), 'policy',
      'Seeded policies need a campaign with a weapon loadout.')
    requireValue(Number.isInteger(seed) && seed >= 0 && seed <= maxSeed, 'seed', 'Expected a uint32 pilot seed.')
    requireValue(Array.isArray(order) && order.length === 3 && defaultOrder.every(rank => order.includes(rank)),
      'order', 'Give each mod track exactly once.')
    const decide = seededPolicy(seed, slot ?? 0, policy === 'defensive', order)
    const inputs = []
    while (!s.end && s.ticks < 36000) {
      const command = decide(s)
      record(inputs, s.ticks, command)
      step(s, command)
      s.events.length = 0
    }
    run = { ...summary(s, speed), inputs }
  }
  requireValue(run.outcome !== 'In progress', 'timeout', 'Pilot exceeded 36,000 ticks.')
  return run
}

// A clean observation for an external controller. Do not hand out simulation
// references, pending spawns, internal schedules or future input samples.
export function observe(s) {
  const pier = s.game === 'pier'
  return {
    tick: s.ticks, game: s.game, phase: s.phase, stage: s.stage, location: stages(s)[s.stage],
    wave: s.wave, outcome: s.end?.reason ?? null, score: s.score, damage: s.damage,
    shots: s.shots, hits: s.hits, kills: s.kills, combo: s.combo,
    sight: { x: s.x, y: s.y }, hp: s.hp, shield: s.shield, safe: s.safe, fireDelay: s.fireDelay,
    ...(pier ? {
      ammo: s.ammo, cover: s.cover, protected: protectedByCover(s), reload: s.reload,
      clock: s.clock, pressure: pressure(s),
    } : {
      hull: { x: s.x, y: shipY(s) }, roll: s.roll, cooldown: s.cooldown, bombs: s.bombs,
      goal: s.goal, intercepts: s.intercepts, arrivals: arrivals(s), ring: s.ring ? { ...s.ring } : null,
    }),
    ...(s.arsenal && {
      slot: s.slot, nextSlot: s.nextSlot, ranks: [...s.ranks], credits: credits(s),
      supply: s.supply ? { ...s.supply } : null, boost: s.boost, surge: s.surge,
    }),
    boss: s.boss ? { shields: s.boss.shields, warning: warning(s) ?? null } : null,
    targets: s.targets.filter(t => t.hp > 0 && t.age >= 0).map(t => ({
      // Rounded age also distinguishes overlapping formations in the same slot.
      id: [t.kind, t.side ?? t.lane ?? t.slot, s.ticks - Math.round(t.age * 120)].join('/'),
      kind: t.kind, x: t.x, y: t.y, r: t.r, hp: t.hp, neutral: t.neutral,
      vulnerable: vulnerable(t), charge: t.charge ?? 0, aiming: aiming(s, t),
    })),
  }
}

export function sample(lane, state) {
  const tick = state.ticks
  return {
    state: observe(state), previous: inputAt(lane.run, tick - 1), next: inputAt(lane.run, tick),
    events: lane.events.filter(e => e.tick === tick),
  }
}

export function report(lane, states) {
  const { inputs, ...result } = lane.run
  return { summary: result, firstAction: firstAction(lane.run), samples: states }
}

export function sweep(request) {
  fields(request, ['format', 'op', 'config', 'slot', 'seed', 'count', 'order'])
  const { config, slot, seed, count, order = defaultOrder } = request
  requireValue(Number.isInteger(count) && count >= 1 && count <= 24, 'count', 'Use 1–24 paired seeds.')
  requireValue(Number.isInteger(seed) && seed >= 0 && seed <= maxSeed - count + 1, 'seed', 'Invalid seed range.')
  const results = []
  for (const policy of ['basic', 'defensive']) {
    const trials = []
    for (let i = 0; i < count; i++) {
      const run = runPilot({ format: protocol, op: 'pilot', config, slot, seed: seed + i, policy,
        ...(policy === 'defensive' && { order }) })
      verify(run)
      const { inputs, ...result } = run
      trials.push({ seed: seed + i, firstAction: firstAction(run)?.tick ?? null, ...result })
    }
    const wins = trials.filter(t => t.cleared)
    results.push({ policy, wins: wins.length, trials })
  }
  return { results }
}
