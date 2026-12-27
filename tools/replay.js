// bun tools/replay.js downloaded-run.json
import { reader } from '../site/src/tape.js'
import { summary } from '../site/src/sim.js'
import { deepStrictEqual } from 'node:assert'
const path = Bun.argv[2]
if (!path) throw Error('Provide the path to a Run JSON export.')
const file = Bun.file(path)
if (file.size > 16 * 1024 * 1024) throw Error('Input exceeds 16 MiB')
const run = await file.json()
const { inputs, ...expected } = run
const s = reader(run)(run.ticks)
if (!s.end) throw Error('Incomplete run')
const actual = summary(s, run.speed)
deepStrictEqual(actual, expected)
console.log(JSON.stringify(actual))
