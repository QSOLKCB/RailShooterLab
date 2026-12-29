// bun tools/replay.js downloaded-run.json
import { readFile, verify } from '../site/src/tape.js'
import { summary } from '../site/src/sim.js'
const path = Bun.argv[2]
if (!path) throw Error('Provide the path to a Run JSON export.')
const run = await readFile(Bun.file(path))
console.log(JSON.stringify(summary(verify(run)(run.ticks), run.speed)))
