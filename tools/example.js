// Print a synthetic, complete Run JSON for the same experiment as Review.
import { example, crossfire, demolition, soundCheck, guardianRun, guardianPair, flightPair, manoeuvres } from '../site/src/examples.js'
import { inspect } from '../site/src/inspect.js'
import { verify } from '../site/src/tape.js'

const [game, lane] = Bun.argv.slice(2)
const boss = ['warden', 'kiln', 'icebreaker', 'citadel', 'parallax', 'eclipse'].indexOf(game)
let run
if (Object.hasOwn(manoeuvres, game) && ['A', 'B'].includes(lane)) run = flightPair(game)[lane.toLowerCase()]
else if (game === 'guardians' && ['pier', 'star'].includes(lane)) run = guardianRun(lane)
else if (game === 'sound' && lane === 'A') run = soundCheck()
else if (boss >= 0 && ['A', 'B'].includes(lane)) {
  const tour = inspect(guardianRun(boss < 3 ? 'pier' : 'star'))
  const pair = guardianPair(tour, tour.encounters[boss % 3])
  run = pair[lane.toLowerCase()]
} else {
  if (!['pier', 'star', 'crossfire', 'demolition'].includes(game) || !['A', 'B'].includes(lane))
    throw Error('Usage: bun tools/example.js pier|star|crossfire|demolition|warden|kiln|icebreaker|citadel|parallax|eclipse|sweep|mirror|mine|repair A|B or sound A or guardians pier|star')
  const pair = game === 'demolition' ? demolition() : game === 'crossfire' ? crossfire() : example(game)
  run = pair[lane.toLowerCase()]
}
verify(run)
console.log(JSON.stringify(run))
