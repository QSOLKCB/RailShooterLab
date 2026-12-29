// Print a synthetic, complete Run JSON for the same experiment as Review.
import { example } from '../site/src/examples.js'
import { verify } from '../site/src/tape.js'

const [game, lane] = Bun.argv.slice(2)
if (!['pier', 'star'].includes(game) || !['A', 'B'].includes(lane))
  throw Error('Usage: bun tools/example.js pier|star A|B')
const run = example(game)[lane.toLowerCase()]
verify(run)
console.log(JSON.stringify(run))
