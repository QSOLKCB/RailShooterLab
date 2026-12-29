// The renderer takes half-open input intervals [start, end). A result at
// tick N starts at the first frame of input N-1. No Web Audio clock here.
import { framesPerTick, rate, tailTicks } from './combat.js'
import { voice } from './synth.js'

export const modes = ['combat', 'mono', 'flat', 'signal', 'action', 'scene']
export const maxWindow = 600
const ceiling = 27000

export function firstAfter(plan, tick) {
  let lo = 0, hi = plan.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (plan[mid].tick <= tick) lo = mid + 1
    else hi = mid
  }
  return lo
}

// Fixed attack / hold / release in frames. The strongest overlapping
// warning wins. This has finite memory, so a seek needs at most a second
// of cue history, even in a ten-minute recording.
function envelope(key, at) {
  const attack = 96, hold = 4800, release = 7680
  for (let i = Math.max(0, -at); i < hold + release && at + i < key.length; i++) {
    const strength = Math.min(1, i / attack, (hold + release - i) / release)
    key[at + i] = Math.max(key[at + i], Math.round(256 * strength))
  }
}

export function mix(plan, start, end, mode = 'combat') {
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 ||
      end <= start || end - start > maxWindow || !modes.includes(mode))
    throw Error('Expected a combat mix of 1–600 ticks')
  const frames = (end - start) * framesPerTick
  const key = new Uint16Array(frames)
  const sum = new Int32Array(frames * 2)
  const offset = start * framesPerTick
  const first = firstAfter(plan, start - tailTicks), last = firstAfter(plan, end)
  if (mode !== 'flat') {
    for (let j = first; j < last; j++) {
      const e = plan[j]
      if (e.bus === 'signal') envelope(key, e.frame48k - offset)
    }
  }
  const solo = ['signal', 'scene', 'action'].includes(mode)
  for (let j = first; j < last; j++) {
    const e = plan[j]
    if (solo && e.bus !== mode) continue
    const pcm = voice(e.cue), at = e.frame48k - offset
    const depth = e.bus === 'signal' ? 0 : e.bus === 'scene' ? 176 : 132
    // Screen-space version of the Demolab far-ear delay and attenuation.
    // Keep the direct ear on the authoritative frame. No device HRTF.
    for (let channel = 0; channel < 2; channel++) {
      const far = Math.max(0, channel ? -e.pan : e.pan)
      const delay = at + Math.round(far * 0.3), gain = 200 - far
      const stop = Math.min(pcm.length, frames - delay)
      for (let i = Math.max(0, -delay); i < stop; i++) {
        const k = i + delay
        sum[k * 2 + channel] += Math.trunc(pcm[i] * gain * (65536 - key[k] * depth) / (200 * 65536))
      }
    }
  }
  const result = new Int16Array(sum.length)
  for (let i = 0; i < sum.length; i += 2) {
    let l = sum[i], r = sum[i + 1]
    if (mode === 'mono') l = r = Math.trunc((l + r) / 2)
    const peak = Math.max(Math.abs(l), Math.abs(r))
    const gain = peak > ceiling ? ceiling / peak : 1
    result[i] = Math.trunc(l * gain)
    result[i + 1] = Math.trunc(r * gain)
  }
  return result
}

// PCM16, interleaved left/right. Write little-endian even on a big-endian host.
export function wavHeader(frames) {
  const bytes = new Uint8Array(44)
  const view = new DataView(bytes.buffer)
  const label = (at, text) => bytes.set(new TextEncoder().encode(text), at)
  label(0, 'RIFF')
  view.setUint32(4, frames * 4 + 36, true)
  label(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 2, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * 4, true)
  view.setUint16(32, 4, true)
  view.setUint16(34, 16, true)
  label(36, 'data')
  view.setUint32(40, frames * 4, true)
  return bytes
}

export function wav(pcm) {
  const bytes = new Uint8Array(pcm.byteLength + 44)
  bytes.set(wavHeader(pcm.length / 2))
  const view = new DataView(bytes.buffer, 44)
  for (let i = 0; i < pcm.length; i++) view.setInt16(i * 2, pcm[i], true)
  return bytes
}
