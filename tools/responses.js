// Compare observed actions across the standard and coordinated playtests.
// Each file must independently verify under its own rules before reporting.
import { readFile } from '../site/src/tape.js'
import { inspect } from '../site/src/inspect.js'

export function responses(standard, trial) {
  if (standard.format !== 'railshooterlab.run/4' || trial.format !== 'railshooterlab.run/5')
    throw Error('Provide standard run/4 first and coordinated run/5 second.')
  for (const field of ['game', 'mode', 'start', 'speed'])
    if (standard[field] !== trial[field]) throw Error('Mismatched ' + field)
  if ((standard.inputs?.[0]?.[1]?.slot ?? 0) !== (trial.inputs?.[0]?.[1]?.slot ?? 0))
    throw Error('Match the starting weapon.')
  return [standard, trial].map(run => {
    const { windows } = inspect(run)
    const timing = field => {
      const elapsed = windows.filter(w => w[field] != null).map(w => w[field] - w.start).sort((a, b) => a - b)
      const n = elapsed.length
      const median = n ? (elapsed[Math.floor((n - 1) / 2)] + elapsed[Math.floor(n / 2)]) / 2 : null
      return { count: n, medianTicks: median }
    }
    return { rules: run.format, game: run.game, mode: run.mode, speed: run.speed, start: run.start,
      ticks: run.ticks, outcome: run.outcome, damage: run.damage, score: run.score,
      windows: windows.length, heldAtStart: windows.filter(w => w.guardHeld).length,
      guardInput: timing('guardInput'), protection: timing('protected'),
      ...(run.game === 'star' && { moved48: timing('moved') }) }
  })
}

if (import.meta.main) {
  const paths = Bun.argv.slice(2)
  if (paths.length !== 2) throw Error('Usage: bun tools/responses.js standard.json trial.json')
  const runs = await Promise.all(paths.map(path => readFile(Bun.file(path))))
  console.log(JSON.stringify(responses(...runs), null, 2))
}
