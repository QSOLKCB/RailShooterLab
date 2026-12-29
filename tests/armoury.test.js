import { expect, test } from 'bun:test'
import { create, presets, step } from '../site/src/sim.js'
import { weapons } from '../site/src/arsenal.js'
import { sample, spec } from '../site/src/armoury.js'
import { forge, ports } from '../site/src/foundry.js'
import { mesh } from '../site/src/mesh.js'
import { cannons, muzzle } from '../site/src/models.js'

function closed(m) {
  const edges = new Map()
  for (const [a,b,c,color] of m.faces) {
    if (!Number.isInteger(color)) return false
    for (const [i,j] of [[a,b],[b,c],[c,a]]) {
      if (i===j || !m.vertices[i]?.every(Number.isFinite)) return false
      const key = Math.min(i,j)*m.vertices.length + Math.max(i,j)
      edges.set(key, (edges.get(key) ?? 0) + 1)
    }
  }
  return new Set(m.faces.flatMap(f=>f.slice(0,3))).size === m.vertices.length &&
    [...edges.values()].every(count => count === 2)
}

test('bevel rings close the shell and light only the two shoulders', () => {
  const m = mesh()
  m.solid([0,1,2,3].map(z=>[[0,0,z],[1,0,z],[1,1,z],[0,1,z]]), 2, 3)
  expect(closed(m)).toBe(true)
  expect(m.faces.length).toBe(28)
  expect(m.faces.filter(f=>f[3]===3).length).toBe(16)
})

for (const game of ['pier', 'star']) for (const [slot, w] of weapons[game].entries()) {
  test(w.name + ' · closed geometry, stable length and lamp, projected bore', () => {
    const m = mesh()
    forge(m,w,384)
    expect(closed(m)).toBe(true)
    const z = m.vertices.map(v=>v[2])
    expect(Math.min(...z)).toBeCloseTo(-192)
    expect(Math.max(...z)).toBeCloseTo(192)
    const { lampY, lampZ, muzzleY } = ports(w,384)
    expect(m.vertices.some(([,y,z])=>y===lampY && Math.abs(z-lampZ)<16)).toBe(true)
    // Use the extrema of the actual muzzle face, independent of the
    // attachment table. The Ibis uses its leading vane.
    const front = m.vertices.filter(v=>Math.abs(v[2]-192)<1e-6).map(v=>v[1])
    if (w.name === 'Kingfisher K7') {
      // Its upper prong extends beyond the lower. Fire down the gap.
      const tips = m.vertices.filter(v=>v[2]>170).map(v=>v[1])
      const upper = Math.max(...tips.filter(y=>y<0))
      const lower = Math.min(...tips.filter(y=>y>0))
      expect(upper).toBeLessThan(0)
      expect(lower).toBeGreaterThan(0)
      expect(muzzleY).toBeCloseTo((upper+lower)/2)
    } else expect(muzzleY).toBeCloseTo((Math.max(...front)+Math.min(...front))/2)
    const s = create(game)
    step(s, { slot })
    if (game === 'pier') {
      const [x,y] = muzzle(s,false)
      const back = 222*Math.cos(0.56)
      const scale = 1.08*654/(509+back*Math.cos(0.51)+muzzleY*Math.sin(0.51))
      expect(x).toBeCloseTo(846-scale*222*Math.sin(0.56))
      expect(y).toBeCloseTo(687+scale*(muzzleY*Math.cos(0.51)-back*Math.sin(0.51)))
    } else {
      const [x,y] = cannons(s,1,false)
      expect(cannons(s,-1,false)).toEqual([-x,y])
      expect(x).toBeGreaterThan(75)
      expect(y).toBeLessThan(-30)
    }
  })

  test(w.name + ' · preview cadence and mod values agree with held fire, reload or roll', () => {
    for (const mode of Object.keys(presets)) for (const rank of [0,1,2]) {
      const ranks = [rank,rank,rank]
      const base = create(game,mode)
      const { cadence, values } = spec(base, slot, ranks)
      const s = sample(base, slot, ranks)
      expect(s.hp).toBe(values[2])
      expect(game==='pier' ? s.ammo : cadence).toBe(values[0])
      const shots = []
      for (let i=0;i<=cadence;i++) {
        const n = s.shots
        step(s, {fire:true})
        if (s.shots>n) shots.push(i)
      }
      expect(shots).toEqual([0,cadence])
      if (game==='pier') {
        for (let i=1; i<values[1]; i++) step(s, {guard:true})
        expect(s.ammo).toBe(values[0]-2)
        step(s, {guard:true})
        expect(s.ammo).toBe(values[0])
      } else {
        step(s, {guard:true})
        for (let i=1;i<values[1];i++) step(s)
        expect(s.cooldown).toBeGreaterThan(0)
        step(s)
        expect(s.cooldown).toBe(0)
      }
    }
  })
}

test('test fire is isolated from every selectable route and trial, including queued upgrades', () => {
  for (const version of [4,5,6]) for (const game of ['pier','star']) for (const start of [0,3,6]) {
    if (version===6 && (game==='star' || start===6)) continue
    const base = create(game,'Expert',start,version)
    step(base, {slot:1})
    const before = structuredClone(base)
    const ranks = [2,1,2]
    const s = sample(base,3,ranks)
    ranks.fill(0)
    step(s, {fire:true})
    expect(s.ranks).toEqual([2,1,2])
    expect(s.shots).toBe(1)
    expect(s.slot).toBe(3)
    expect(base).toEqual(before)
  }
})
