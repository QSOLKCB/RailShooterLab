// Offline audio measurements use only generated controls. RMS levels
// describe samples and should be compared within a single render.
import { soundCheck, demolition, crossfire } from '../site/src/examples.js'
import { pilot } from '../site/src/pilot.js'
import { inspect } from '../site/src/inspect.js'
import { mix, wav } from '../site/src/mix.js'
import { voice, names } from '../site/src/synth.js'

const digest = pcm => new Bun.CryptoHasher('sha256').update(pcm).digest('hex')
const db = amplitude => amplitude ? +(20 * Math.log10(amplitude / 32768)).toFixed(2) : null
const rms = (samples, channel = null) => {
  let sum = 0
  for (let i = channel ?? 0; i < samples.length; i += channel == null ? 1 : 2) sum += samples[i] ** 2
  return db(Math.sqrt(sum / (samples.length / (channel == null ? 1 : 2))))
}
function stats(pcm) {
  let peak = 0, limited = 0
  for (const v of pcm) {
    peak = Math.max(peak, Math.abs(v))
    if (Math.abs(v) >= 27000) limited++
  }
  return { peak, limited, left: rms(pcm, 0), right: rms(pcm, 1) }
}
const start = performance.now()
const resident = names.reduce((sum, name) => sum + voice(name).byteLength, 0)
console.log(JSON.stringify({ voices: names.length, resident, coldMs: performance.now() - start }))
const demo = inspect(soundCheck()).soundtrack
const signal = mix(demo, 213, 225, 'signal')
const residual = mode => {
  const pcm = mix(demo, 213, 225, mode)
  return rms(pcm.map((v,i) => v - signal[i]))
}
console.log(JSON.stringify({ warning: stats(signal), flat: residual('flat'), ducked: residual('combat') }))

for (const [name, plan, from] of [
  ['switch', demo, 0],
  ['drum', inspect(demolition().b).soundtrack, 300],
  ['bomber', inspect(crossfire().a).soundtrack, 120],
  ['eclipse', inspect(pilot('star')).soundtrack, 18400],
]) {
  const pcm = mix(plan, from, from + 600)
  const cost = []
  for (let i = 0; i < 5; i++) {
    for (let t = from; t < from + 600; t += 2) {
      const before = performance.now()
      mix(plan, t, t + 2)
      cost.push(performance.now() - before)
    }
  }
  cost.sort((a,b) => a - b)
  const ms = [0.5,0.95,0.99,1].map(p => +cost[Math.ceil(p*cost.length)-1].toFixed(4))
  const cues = plan.filter(e => e.tick > from && e.tick <= from + 600)
  console.log(JSON.stringify({ name, from, cues: cues.length, signals: cues.filter(e=>e.bus==='signal').length,
    ...stats(pcm), ms, sha256: digest(wav(pcm)) }))
}
