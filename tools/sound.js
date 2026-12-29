// bun tools/sound.js run.json [first-input [ticks [mix]]] > clip.wav
// bun tools/sound.js run.json --full [mix] > complete.wav
import { readFile, verify } from '../site/src/tape.js'
import { observer, tailTicks, framesPerTick } from '../site/src/combat.js'
import { maxWindow, mix, modes, wav, wavHeader } from '../site/src/mix.js'

const [path, at = '0', count, mode, extra] = Bun.argv.slice(2)
const full = at === '--full', output = (full ? count : mode) ?? 'combat'
if (!path || extra != null || (full && mode != null) || !modes.includes(output))
  throw Error('Use a Run JSON with --full or an input offset and count. Mixes: ' + modes.join(', '))
const run = await readFile(Bun.file(path))
const plan = [], observe = observer()
verify(run, s => observe(s, plan))
const limit = run.ticks + tailTicks
if (full) {
  // Validate the whole recording before writing even the RIFF header.
  const sink = Bun.stdout.writer()
  sink.write(wavHeader(limit * framesPerTick))
  for (let tick = 0; tick < limit; tick += maxWindow) {
    const pcm = mix(plan, tick, Math.min(limit, tick + maxWindow), output)
    sink.write(wav(pcm).subarray(44))
    await sink.flush()
  }
  await sink.end()
} else {
  const start = Number(at)
  const end = count == null ? Math.min(start + maxWindow, limit) : start + Number(count)
  if (end > limit) throw Error('Clip exceeds the run and one-second release.')
  await Bun.write(Bun.stdout, wav(mix(plan, start, end, output)))
}
