// The first Pump Station wave has one tank and one linked pressure drum.
// Record the transitions in simulation ticks. No countdown or fragment
// simulation runs in the renderer, or after the wave has been removed.
export const fuseTicks = 96
export const drum = { x: 325, y: 441, r: 38, reach: 230 }
export const tankReach = 365
export const supportsPump = (game, start) => game === 'pier' && (start === 0 || start === 3)
export const atPump = s => !!s.pump && s.stage === 3 && s.wave === 0 && s.phase === 'fight'
export const newPump = () => ({
  crackTick: null, ruptureTick: null, burstTick: null, ventTick: null, blockTick: null, clearTick: null,
})

export function pressure(s) {
  if (!atPump(s)) return null
  const p = s.pump
  if (p.burstTick) return 'spent'
  if (p.blockTick) return 'used'
  if (p.ventTick) return 'raised'
  if (p.ruptureTick) return 'primed'
  return p.crackTick ? 'cracked' : 'intact'
}

export const remaining = s => s.pump.ruptureTick + fuseTicks - s.ticks
