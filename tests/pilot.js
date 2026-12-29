import { pilot } from '../site/src/pilot.js'
export { pilot }

if (import.meta.main)
  console.log(JSON.stringify(pilot(Bun.argv[2], Bun.argv[3], 24, Number(Bun.argv[4] || 0))))
