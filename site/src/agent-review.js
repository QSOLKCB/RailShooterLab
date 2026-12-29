import { weapons } from './arsenal.js'
import { inspect, inputAt } from './inspect.js'
import { supportsPump } from './pump.js'
import { protocol, runPilot, firstAction, sample, report } from './workbench.js'

const $ = id => document.getElementById(id)

export function agentReview({ pause, show, go, download, command }) {
  const panel = $('workbench'), game = $('trialGame'), start = $('trialStart')
  const rules = $('trialRules'), slot = $('trialSlot')
  function limitRules() {
    const option = rules.querySelector('[value="6"]')
    option.disabled = !supportsPump(game.value, Number(start.value))
    if (option.disabled && rules.value === '6') rules.value = '4'
  }
  game.onchange = () => {
    const choice = slot.selectedIndex
    slot.replaceChildren(...weapons[game.value].map((w, n) => new Option(w.name, n)))
    slot.selectedIndex = choice < 0 ? 1 : choice
    limitRules()
  }
  start.onchange = limitRules
  game.onchange()
  $('trial').onsubmit = e => {
    e.preventDefault()
    pause()
    const config = { game: game.value, mode: $('trialMode').value, start: Number(start.value),
      version: Number(rules.value), speed: 100 }
    try {
      const pair = ['basic', 'defensive'].map(policy => {
        const recipe = { format: protocol, op: 'pilot', config, policy, slot: Number(slot.value),
          seed: $('trialSeed').valueAsNumber }
        return { ...inspect(runPilot(recipe)), recipe, origin: 'pilot' }
      })
      show(pair)
    } catch (error) {
      $('message').textContent = 'Trial failed. ' + error.message
    }
  }

  let draw
  function toggle(open) {
    panel.hidden = !open
    $('agents').setAttribute('aria-expanded', open)
    if (open) draw?.()
  }
  $('agents').onclick = () => {
    pause()
    toggle(panel.hidden)
  }
  // Bind downloads to the verified lane, never to unsent form edits.
  function load(lanes) {
    const rows = $('pilotRows')
    rows.replaceChildren()
    const updates = lanes.map(lane => {
      const { id, run, recipe } = lane
      const row = document.createElement('div')
      row.className = 'pilotRow'
      const title = document.createElement('b'), result = document.createElement('span')
      const reading = document.createElement('div')
      const buttons = document.createElement('div')
      buttons.className = 'controls'
      title.textContent = id + ' / ' + (recipe ? recipe.policy + ' · ' + recipe.seed : 'Recording')
      result.textContent = (run.cleared ? 'Clear' : 'Defeat') + ' · ' + run.score + ' pts · ' + run.damage + ' damage'
      function button(label, click) {
        const b = document.createElement('button')
        b.textContent = label
        b.onclick = click
        buttons.append(b)
      }
      const action = firstAction(run)
      if (action) button('First action · ' + action.tick, () => go(id, action.tick))
      if (recipe) button('Request JSON', () => download('pilot-' + id, recipe))
      button('Sample JSON', () => download('sample-' + id + '-' + lane.state.ticks, {
        format: protocol, op: 'inspect', ok: true, result: report(lane, [sample(lane, lane.state)]),
      }))
      row.append(title, result, reading, buttons)
      rows.append(row)
      return () => {
        const tick = lane.state.ticks
        reading.textContent = tick === run.ticks ? 'End · ' + tick :
          'Next ' + tick + ' · ' + command(inputAt(run, tick), run.game)
      }
    })
    draw = () => updates.forEach(update => update())
  }
  return {
    load,
    draw() { if (!panel.hidden) draw?.() },
    close() {
      toggle(false)
      load([])
    },
  }
}
