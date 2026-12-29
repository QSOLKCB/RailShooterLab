import { expect, test } from 'bun:test'
import { soundCheck, demolition, crossfire } from '../site/src/examples.js'
import { bus, observer, framesPerTick } from '../site/src/combat.js'
import { create, step } from '../site/src/sim.js'
import { inspect } from '../site/src/inspect.js'
import { pilot } from '../site/src/pilot.js'
import { voice, names } from '../site/src/synth.js'
import { mix, modes, wav, firstAfter } from '../site/src/mix.js'
import { weapons } from '../site/src/arsenal.js'
import { marathon } from './marathon.js'

const plan = inspect(soundCheck()).soundtrack
const digest = pcm => new Bun.CryptoHasher('sha256').update(pcm).digest('hex')
const event = (tick, cue, pan = 0) => ({ tick, frame48k: (tick - 1) * framesPerTick, cue, bus: bus(cue), pan })
function peak(pcm) {
  let p = 0
  for (const v of pcm) p = Math.max(p, Math.abs(v))
  return p
}

test('40 unique, finite, bounded patches include all eight weapon identities', () => {
  expect(new Set(names.map(name => digest(voice(name)))).size).toBe(40)
  for (const w of Object.values(weapons).flat()) expect(names).toContain(w.tone)
  for (const name of names) {
    const sound = voice(name)
    expect(sound.length + 24).toBeLessThan(48000)
    expect(sound[0]).toBe(0)
    expect(sound.at(-1)).toBe(0)
    expect(peak(sound)).toBeGreaterThan(500)
    expect(peak(sound)).toBeLessThan(27000)
  }
})

test('the left warning starts in the Swift burst and reduces competing levels without moving the signal', () => {
  const together = plan.filter(e => e.tick === 214)
  expect(plan.find(e => e.cue === 'select').tick).toBe(196)
  expect(plan.find(e => e.cue === 'hit').tick).toBe(242)
  expect(together.map(e => e.cue)).toEqual(['windup','rapid','miss'])
  expect(together[0].pan).toBe(-38)
  expect(together[0].frame48k).toBe(85200)
  const signal = mix(together, 213, 225, 'signal')
  const flat = mix(together, 213, 225, 'flat')
  const ducked = mix(together, 213, 225)
  const residual = block => block.reduce((power, v, i) => power + (v - signal[i]) ** 2, 0)
  expect(residual(ducked)).toBeLessThan(residual(flat) / 2)
  expect(mix([together[0]], 213, 225)).toEqual(signal)
  expect(mix([together[1]], 213, 225)).toEqual(mix([together[1]], 213, 225, 'flat'))
})

test('a single Heron volley places the plate and hit at their own contact points', () => {
  const s = create('pier', 'Arcade', 6)
  while (s.ticks < 600 && !s.targets.some(t => t.kind === 'R' && t.age >= 0)) step(s)
  const riot = s.targets.find(t => t.kind === 'R')
  s.targets = [riot, { ...riot, kind: 'H', x: riot.x - 110, ox: riot.x - 110 }]
  step(s, { x: riot.x, y: riot.y, fire: true, slot: 2 })
  const cues = []
  observer()(s, cues)
  const contacts = s.effects.filter(e => e.kind === 'contact')
  expect(contacts.map(e => e.result)).toEqual(['plate', 'hit'])
  for (const e of contacts)
    expect(cues.find(c => c.cue === e.result).pan).toBe(Math.round((e.x - 640) / 8))
})

test('stereo mirrors exactly and mono is an equal-channel fold', () => {
  const left = mix([event(2,'lock',-80)], 0, 24)
  const right = mix([event(2,'lock',80)], 0, 24)
  const mono = mix([event(2,'lock',80)], 0, 24, 'mono')
  expect(peak(left.subarray(0,800))).toBe(0)
  expect(left.findIndex(v => v !== 0)).toBe(802)
  for (let i = 0; i < left.length; i += 2) {
    if (left[i] !== right[i+1] || left[i+1] !== right[i] ||
        mono[i] !== mono[i+1] || mono[i] !== Math.trunc((left[i]+left[i+1])/2))
      throw Error('Stereo mismatch at ' + i)
  }
})

test('equal PCM after arbitrary cuts, backward jumps and different display batches', () => {
  for (const mode of modes) {
    const reference = mix(plan, 0, 600, mode)
    for (const start of [599, 235, 215, 213, 264, 181, 195, 1, 0, 215]) {
      const end = Math.min(600, start + 19)
      expect(mix(plan, start, end, mode)).toEqual(reference.slice(start*800, end*800))
    }
  }
  const reference = mix(plan, 0, 600)
  for (const stride of [1, 2, 4, 13, 19]) {
    const assembled = new Int16Array(reference.length)
    for (let tick = 0; tick < 600; tick += stride) {
      const end = Math.min(600, tick + stride)
      const recent = plan.slice(firstAfter(plan, tick - 120), firstAfter(plan, end))
      assembled.set(mix(recent, tick, end), tick * 800)
    }
    expect(digest(assembled)).toEqual(digest(reference))
  }
})

test('RIFF layout, pinned 5-second render, input bounds and linked peak ceiling', () => {
  const bytes = wav(mix(plan, 0, 600))
  expect(bytes.length).toBe(960044)
  const header = new DataView(bytes.buffer)
  expect(header.getUint32(24, true)).toBe(48000)
  expect(header.getUint16(22, true)).toBe(2)
  expect(header.getUint16(34, true)).toBe(16)
  expect(header.getUint32(40, true)).toBe(960000)
  expect(digest(bytes)).toBe('a658135d3f14f69727f37dc8668948c9f820ed1a36edf1fff2d45a8064ebc910')
  expect(peak(mix(Array(100).fill(event(1,'blast',60)),0,45))).toBe(27000)
  for (const range of [[-1,0], [50,50], [0,601], [0,1.2], [1,NaN], [1,2,'unknown']])
    expect(() => mix(plan,...range)).toThrow()
})

test('unchanged until the actual valve deadline, then distinct spatial cues', () => {
  const { a, b } = demolition()
  const A = inspect(a).soundtrack, B = inspect(b).soundtrack
  expect(A.find(e=>e.cue==='crack').tick).toBe(270)
  expect(A.find(e=>e.cue==='tank').tick).toBe(504)
  expect(A.find(e=>e.cue==='vent').tick).toBe(600)
  expect(B.find(e=>e.cue==='drum').tick).toBe(600)
  expect(digest(mix(A,480,599))).toBe(digest(mix(B,480,599)))
  expect(digest(mix(A,599,640))).not.toBe(digest(mix(B,599,640)))
  expect(inspect(crossfire().a).soundtrack.some(e=>e.cue==='mine')).toBe(true)
})

test('every live cue matches verified inspection for all six formats without mutating the campaign', () => {
  for (const version of [1,2,3,4,5,6]) for (const game of version===6 ? ['pier'] : ['pier','star']) {
    const run = pilot(game,'Arcade',24,version===1?1:0,{version})
    const s = create(game,'Arcade',run.start ?? 1,version)
    const audio = observer(), cues = []
    let row = 0
    while (!s.end && s.ticks < run.ticks) {
      if (run.inputs[row+1]?.[0]===s.ticks) row++
      step(s,run.inputs[row][1])
      const before = s.ticks % 600 === 1 && structuredClone(s)
      audio(s,cues)
      if (before) expect(s).toEqual(before)
      s.events.length = 0
    }
    const {sounds, soundtrack} = inspect(JSON.parse(JSON.stringify(run)))
    expect(cues).toEqual(soundtrack)
    expect(cues.filter(e=>e.classic).map(e=>e.classic)).toEqual(sounds.map(e=>e.cue))
    expect(cues.every(e=>names.includes(e.cue) && e.frame48k===(e.tick-1)*400 && Math.abs(e.pan)<=80)).toBe(true)
  }
})

test('ten-minute final shot and victory tails survive a seek to the end', () => {
  const lane = inspect(marathon())
  const last = lane.soundtrack.at(-1)
  expect([last.cue,last.tick]).toEqual(['won',72000])
  expect(peak(mix(lane.soundtrack,72000,72120))).toBeGreaterThan(0)
  const tail = digest(mix(lane.soundtrack,71999,72120))
  lane.seek(0)
  lane.seek(71999)
  expect(digest(mix(lane.soundtrack,71999,72120))).toBe(tail)
})
