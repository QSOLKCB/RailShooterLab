// Print a synthetic, complete Run JSON for the same experiment as Review.
import { example, crossfire } from '../site/src/examples.js'
import { verify } from '../site/src/tape.js'

const [game, lane] = Bun.argv.slice(2)
if (!['pier', 'star', 'crossfire'].includes(game) || !['A', 'B'].includes(lane))
  throw Error('Usage: bun tools/example.js pier|star|crossfire A|B')
const run = (game === 'crossfire' ? crossfire() : example(game))[lane.toLowerCase()]
verify(run)
console.log(JSON.stringify(run))
