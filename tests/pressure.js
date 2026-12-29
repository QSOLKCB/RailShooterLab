// Fixed opening commands across the PR #5 rules and demolition. The first
// shot reaches the tank before the VTOL appears. Keep the same two body
// shots with Tern and Swift even when the standard tank is already spent.
import assert from 'node:assert/strict'
import { weapons } from '../site/src/arsenal.js'
import { presets } from '../site/src/sim.js'
import { verify } from '../site/src/tape.js'
import { drum } from '../site/src/pump.js'
import { pilot } from './pilot.js'

for (const mode of Object.keys(presets)) {
  for (const [slot, weapon] of weapons.pier.entries()) {
    const hits = weapon.damage === 1 ? [270, 336] : [270]
    const vent = hits.at(-1) + 72
    for (const policy of ['standard', 'burst', 'shutter']) {
      const version = policy === 'standard' ? 4 : 6
      const run = pilot('pier', mode, 24, 3, {
        version, slot,
        control(s, i) {
          if (s.ticks >= 900) return i
          const valve = policy === 'shutter' && s.ticks === vent
          return { ...i, x: valve ? drum.x : 520, y: valve ? drum.y : 451, fire: valve || hits.includes(s.ticks) }
        },
      })
      const seek = verify(run)
      const actor = (tick, kind) => seek(tick).targets.find(t => t.kind === kind)
      assert.equal(actor(271, 'V').hp, 2)
      if (version === 6) {
        assert.equal(run.ruptureTick, hits.at(-1) + 1)
        assert.equal(!!run.blockTick, policy === 'shutter')
        assert.equal(!!run.burstTick, policy === 'burst')
      }
      const tankHP = actor(271, 'X').hp
      const vtolHP = actor(338, 'V').hp
      const heavyHP = actor(445, 'H').hp
      const { damage, blocked, score } = seek(900)
      console.log(JSON.stringify({ mode, weapon: weapon.name, policy, tankHP, vtolHP, heavyHP,
        damage, blocked, score, cleared: run.cleared, endTick: run.ticks, finalScore: run.score }))
    }
  }
}
