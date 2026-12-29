import { mix, firstAfter } from './mix.js'
import { bus, framesPerTick, rate, tailTicks } from './combat.js'
import { voice } from './synth.js'

// Retain the original Web Audio voices for direct A/B listening.
const tones = {
  rapid: [305, 66, 0.09, 0.14, 'square'],
  scatter: [148, 24, 0.28, 0.26, 'triangle'],
  rail: [1180, 47, 0.34, 0.17, 'sawtooth'],
  fan: [610, 92, 0.15, 0.09, 'square'],
  arc: [1800, 180, 0.18, 0.1, 'sine'],
  plasma: [325, 62, 0.36, 0.17, 'sawtooth'],
  hit: [570, 235, 0.074, 0.105, 'triangle'],
  plate: [1830, 570, 0.17, 0.09, 'square'],
  miss: [166, 72, 0.065, 0.055, 'sine'],
  locked: [270, 192, 0.18, 0.09, 'sawtooth'],
  optic: [960, 2170, 0.105, 0.14, 'sine'],
  upgrade: [320, 1440, 0.36, 0.16, 'triangle'],
  alarm: [470, 115, 0.6, 0.17, 'square'],
  laser: [890, 128, 0.12, 0.075, 'sawtooth'],
  shot: [215, 45, 0.18, 0.24, 'triangle'],
  blast: [123, 22, 0.32, 0.29, 'sawtooth'],
  vent: [1620, 180, 0.27, 0.11, 'triangle'],
  damage: [320, 43, 0.32, 0.13, 'square'],
  block: [780, 83, 0.16, 0.12, 'triangle'],
  reload: [370, 850, 0.13, 0.12, 'square'],
  roll: [115, 610, 0.41, 0.1, 'sine'],
  heal: [280, 1010, 0.3, 0.14, 'sine'],
  won: [340, 1380, 0.61, 0.13, 'triangle'],
  lost: [260, 49, 0.62, 0.14, 'triangle'],
  select: [490, 680, 0.08, 0.09, 'sine'],
}
let context, master, noise, next = 0, mode = 'combat'
const active = new Set()

function stop(node) {
  node.stop()
  node.disconnect()
  active.delete(node)
}
function start(node, time) {
  if (active.size >= 64) stop(active.values().next().value)
  node.onended = () => active.delete(node)
  active.add(node)
  node.start(time)
}
export function silence() {
  for (const node of active) stop(node)
  next = 0
}
export function setMix(value) {
  if (value !== mode) silence()
  mode = value
}
export function audio(on) {
  if (!globalThis.AudioContext) return
  if (context?.state === 'closed') {
    silence()
    context = master = noise = null
  }
  if (!context && on) {
    context = new AudioContext()
    master = context.createGain()
    master.connect(context.destination)
    const device = context
    device.onstatechange = () => {
      if (context === device && device.state !== 'running') silence()
    }
  }
  if (!context) return
  if (on && ['suspended', 'interrupted'].includes(context.state))
    context.resume().catch(() => {})
  if (!on) silence()
  master.gain.value = on ? 0.48 : 0
}
function classic(id, now) {
  const [from, to, duration, volume, wave] = tones[id]
  const env = context.createGain()
  env.gain.setValueAtTime(volume, now)
  env.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  env.connect(master)
  const osc = context.createOscillator()
  osc.type = wave
  osc.frequency.value = from
  osc.frequency.exponentialRampToValueAtTime(to, now + duration)
  osc.connect(env)
  start(osc, now)
  osc.stop(now + duration)
  if (['shot', 'scatter', 'rail', 'rapid', 'blast', 'block'].includes(id)) {
    if (!noise) {
      noise = context.createBuffer(1, context.sampleRate * 0.4, context.sampleRate)
      const samples = noise.getChannelData(0)
      for (let j = 0; j < samples.length; j++) samples[j] = Math.random() * 2 - 1
    }
    const source = context.createBufferSource()
    source.buffer = noise
    source.connect(env)
    start(source, now)
    source.stop(now + duration)
  }
}

function play(pcm, time, speed) {
  const buffer = context.createBuffer(2, pcm.length / 2, rate)
  for (let ch = 0; ch < 2; ch++) {
    const samples = buffer.getChannelData(ch)
    for (let i = 0; i < samples.length; i++) samples[i] = pcm[2 * i + ch] / 32768
  }
  const source = context.createBufferSource()
  source.buffer = buffer
  source.playbackRate.value = speed
  source.connect(master)
  start(source, time)
}

// One-shots for menu controls and isolated Armoury tests.
export function sound(id) {
  if (!context || !master.gain.value || !Object.hasOwn(tones, id)) return
  if (mode === 'classic') classic(id, context.currentTime)
  else {
    const event = { tick: 1, frame48k: 0, cue: id, pan: 0, bus: bus(id) }
    const ticks = Math.ceil(voice(id).length / framesPerTick)
    play(mix([event], 0, ticks, mode), context.currentTime, 1)
  }
}

// One contiguous buffer for the simulation intervals completed this draw.
// The display clock never quantizes event positions inside the buffer.
export function playTicks(plan, from, to, speed, finish, output = mode) {
  if (!context || !master.gain.value || from >= to || context.state !== 'running') return
  const now = context.currentTime
  if (next < now || next > now + 0.2) {
    if (next > now + 0.2) silence()
    next = now + 0.025
  }
  if (output === 'classic') {
    for (let i = firstAfter(plan, from); i < plan.length && plan[i].tick <= to; i++) {
      const e = plan[i]
      if (e.classic) classic(e.classic, next + (e.tick - 1 - from) / (120 * speed))
    }
  } else {
    const end = finish ? to + tailTicks : to
    play(mix(plan, from, end, output), next, speed)
  }
  next += (to - from) / (120 * speed)
}
