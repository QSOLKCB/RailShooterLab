// Slot order also defines the number keys and the persistent replay inputs.
export const weapons = {
  pier: [
    {
      name: 'Tern P4',
      type: 'Sidearm',
      detail: 'Optic hits deal triple damage and earn 100 bonus points.',
      rounds: 10,
      delay: 0.156,
      damage: 1,
      tone: 'shot',
      color: '#ff8050',
    },
    {
      name: 'Swift S6',
      type: 'Machine pistol',
      detail: 'Rapid fire with a deep magazine. Hold to sweep a wave.',
      rounds: 18,
      delay: 0.116,
      previousDelay: 0.089,
      damage: 1,
      tone: 'rapid',
      color: '#62ffc9',
    },
    {
      name: 'Heron H8',
      type: 'Scattergun',
      detail: 'Hits a cluster around the sight. Only direct fire can hit medics.',
      rounds: 6,
      delay: 0.34,
      previousDelay: 0.39,
      damage: 2,
      tone: 'scatter',
      color: '#ffcb4a',
    },
    {
      name: 'Peregrine S9',
      type: 'Rail rifle',
      detail: 'Punches through riot plates. Optic hits deal six damage.',
      rounds: 4,
      delay: 0.51,
      damage: 4,
      tone: 'rail',
      color: '#ca9bff',
    },
  ],
  star: [
    {
      name: 'Ibis I8',
      type: 'Twin laser',
      detail: 'Fast, concentrated fire from both wing tips.',
      delay: 0.095,
      damage: 1,
      tone: 'laser',
      color: '#4ff6ff',
    },
    {
      name: 'Osprey R7',
      type: 'Trident',
      detail: 'Three parallel beams sweep separate targets in a wide line.',
      delay: 0.12,
      previousDelay: 0.155,
      damage: 1,
      tone: 'fan',
      color: '#ffbb55',
    },
    {
      name: 'Kingfisher K7',
      type: 'Arc cannon',
      detail: 'Jumps from a direct hit to two nearby ships or emitters.',
      delay: 0.22,
      damage: 2,
      tone: 'arc',
      color: '#cc90ff',
    },
    {
      name: 'Puffin P6',
      type: 'Plasma',
      detail: 'Heavy impact with radial damage around the sight.',
      delay: 0.38,
      damage: 4,
      tone: 'plasma',
      color: '#94ff87',
    },
  ],
}
export const tracks = {
  pier: [
    ['Magazine', '+2 rounds per weapon'],
    ['Speed loader', '−0.12 s reload'],
    ['Plating', '+1 armour and capacity'],
  ],
  star: [
    ['Capacitor', '−12% base firing interval'],
    ['Thrusters', '−0.35 s roll cooldown'],
    ['Plating', '+1 hull and capacity'],
  ],
}
export const powers = [
  { name: 'Overdrive', color: '#ffce45', symbol: '»' },
  { name: 'Shield', color: '#60efff', symbol: 'S' },
  { name: 'Double damage', color: '#fa92ff', symbol: '×2' },
  { name: 'Resupply', color: '#88ff97', symbol: '+' },
]
export const equipped = (s) => weapons[s.game][s.slot]
export const capacity = (s, slot = s.slot) => weapons.pier[slot].rounds + 2 * s.ranks[0]
export const reloadTime = (s) => 0.62 - 0.12 * s.ranks[1]
export const rollCooldown = (s) => 1.85 - 0.35 * s.ranks[1]
export function shotDelay(s) {
  const w = equipped(s)
  const delay = s.version === 3 ? (w.previousDelay ?? w.delay) : w.delay
  return delay * (s.boost ? 0.6 : 1) * (s.game === 'pier' ? 1 : 1 - 0.12 * s.ranks[0])
}
export const maxHP = (s) => s.tune.armour + s.ranks[2]
export const threshold = (s) => (s.game === 'pier' ? 6 : 10)
// Keep the early first point. Spread the other five across the selected
// route so even a fresh Act III can complete the upgrade tracks.
export function spacing(s) {
  if (s.version < 4) return threshold(s)
  return (s.game === 'pier' ? 4 : 6) * (3 - s.start / 3)
}
export const earned = (s) =>
  s.kills < threshold(s) ? 0 : Math.min(6, 1 + Math.floor((s.kills - threshold(s)) / spacing(s)))
export const credits = (s) => earned(s) - s.ranks.reduce((a, b) => a + b, 0)
export const nextPoint = (s) => threshold(s) + earned(s) * spacing(s)

export function rearm(s) {
  s.clips = weapons.pier.map((_, slot) => capacity(s, slot))
  s.ammo = s.clips[s.slot]
}
export function equip(s, i) {
  const pier = s.game === 'pier'
  // Purchases are one-tick commands. Validate the budget in the simulation,
  // even for a recording or a menu that was opened twice before a tick.
  for (const rank of i.buy || []) {
    if (!credits(s) || s.ranks[rank] >= 2) continue
    s.ranks[rank]++
    if (rank === 2) s.hp++
    if (pier && rank === 0) {
      s.ammo += 2
      s.clips = s.clips.map((n) => n + 2)
    }
    s.events.push('upgrade')
  }
  if (i.slot != null) s.nextSlot = i.slot
  if (s.slot === s.nextSlot || s.reload) return
  if (pier) {
    s.clips[s.slot] = s.ammo
    s.ammo = s.clips[s.nextSlot]
  }
  s.slot = s.nextSlot
  // Keep the current shot's recovery time across weapon changes.
  s.events.push('select')
}
export function supply(s) {
  if (!s.arsenal) return
  const pier = s.game === 'pier'
  const kind = s.drops++ % powers.length
  s.supply = { kind, x: pier ? 147 : s.drops % 2 ? 392 : 888, y: pier ? 565 : 465, life: 5 }
}
export function collect(s) {
  const { kind } = s.supply
  s.supply = null
  s.powerups++
  if (kind === 0) s.boost = 7
  if (kind === 1) s.shield = true
  if (kind === 2) s.surge = 6
  if (kind === 3) {
    s.hp = Math.min(maxHP(s), s.hp + 2)
    if (s.game === 'pier') rearm(s)
    else s.bombs++
  }
  s.events.push('heal')
  return powers[kind].name
}
