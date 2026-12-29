// Print a synthetic, complete Run JSON for the same experiment as Review.
import { example, crossfire, demolition } from '../site/src/examples.js'
import { verify } from '../site/src/tape.js'

const [game, lane] = Bun.argv.slice(2)
if (!['pier', 'star', 'crossfire', 'demolition'].includes(game) || !['A', 'B'].includes(lane))
  throw Error('Usage: bun tools/example.js pier|star|crossfire|demolition A|B')
const pair = game === 'demolition' ? demolition() : game === 'crossfire' ? crossfire() : example(game)
const run = pair[lane.toLowerCase()]
verify(run)
console.log(JSON.stringify(run))
