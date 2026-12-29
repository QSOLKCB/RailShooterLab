import { guardianRun, guardianPair } from './examples.js'
import { guardians } from './guardians.js'
import { inspect } from './inspect.js'
import { render } from './view.js'
import { names } from './sim.js'

const $ = id => document.getElementById(id)

// Use real entry frames, cropped around the boss. No extra assets and
// no manually staged enemy state. The two full tapes live with this menu.
export function tour(show, compare) {
  const menu = document.createElement('div')
  menu.id = 'roster'
  const demos = new Map()
  const frame = document.createElement('canvas')
  frame.width = 1280
  frame.height = 720
  for (const game of ['pier', 'star']) {
    const lane = inspect(guardianRun(game))
    const group = document.createElement('section')
    const heading = document.createElement('strong')
    heading.textContent = names[game]
    group.append(heading)
    for (const fight of lane.encounters) {
      const s = lane.seek(fight.entry)
      render(frame.getContext('2d'), s, false, true, true)
      const button = document.createElement('button'), image = document.createElement('canvas')
      image.width = 160
      image.height = 100
      image.getContext('2d').drawImage(frame, s.boss.x - 368, s.boss.y - 230, 736, 460, 0, 0, 160, 100)
      image.setAttribute('aria-hidden', 'true')
      const label = document.createElement('span')
      label.textContent = fight.name
      const spec = guardians[game][fight.act]
      const move = document.createElement('small')
      move.textContent = spec.move
      label.append(move)
      button.append(image, label)
      demos.set(fight.name, { lane, fight })
      button.dataset.boss = fight.name
      button.onclick = () => show(lane, fight, menu)
      group.append(button)
    }
    menu.append(group)
  }
  const challenge = document.createElement('button')
  challenge.className = 'solid'
  challenge.textContent = 'Compare defence +1 tick'
  challenge.onclick = () => {
    const { lane, fight } = demos.get(menu.querySelector('[aria-pressed=true]').dataset.boss)
    compare(guardianPair(lane, fight))
  }
  menu.append(challenge)
  menu.querySelector('button').click()
}

// Any verified recording can stop early, omit a boss, or kill a gun
// before it fires. Offer only jumps supported by that recording.
export function chapters(lanes, tick, jump, button) {
  const choices = lanes.flatMap(l => l.encounters.map(f => ({ lane: l.id, game: l.run.game, f })))
  const panel = $('chapters'), select = $('encounter'), moves = $('attack')
  panel.hidden = !choices.length
  select.onchange = moves.onchange = null
  select.replaceChildren()
  moves.replaceChildren()
  $('phases').replaceChildren()
  $('impacts').replaceChildren()
  if (panel.hidden) return
  for (const { lane, f } of choices) select.add(new Option(lane + ' · ' + f.name))
  select.selectedIndex = Math.max(0, choices.findIndex(({ f }) => f.entry <= tick && tick <= (f.down ?? f.loss)))
  function attacks(f) {
    const attack = f.attacks[moves.selectedIndex]
    $('impacts').replaceChildren()
    if (!attack) return
    button('impacts', 'Warning', attack.start)
    button('impacts', 'Impact', attack.impact)
    button('impacts', 'Stopped', attack.stopped)
    $('lead').textContent = attack.impact ? (attack.impact - attack.start) + ' ticks to impact' :
      'Due at ' + attack.due + ' · interrupted'
  }
  function selectFight(at) {
    const { game, f } = choices[select.selectedIndex]
    for (const b of document.querySelectorAll('#roster button'))
      b.setAttribute('aria-pressed', b.dataset.boss === f.name)
    $('advice').textContent = guardians[game][f.act].tip
    $('phases').replaceChildren()
    button('phases', 'Arrival', f.entry)
    for (const p of f.ports) button('phases', p.id + ' out', p.tick)
    if (f.open) button('phases', 'Last lock', f.open - 1)
    button('phases', 'Core open', f.open)
    button('phases', 'Core hit', f.hit)
    button('phases', 'Final hit', f.down)
    button('phases', 'Defeat', f.loss)
    moves.replaceChildren()
    for (const a of f.attacks) moves.add(new Option(a.name + ' · ' + a.start))
    const current = f.attacks.findIndex(a => a.start <= at && at < (a.impact ?? a.stopped))
    if (current >= 0) moves.selectedIndex = current
    moves.parentElement.hidden = !f.attacks.length
    moves.onchange = () => {
      attacks(f)
      jump(f.attacks[moves.selectedIndex].start)
    }
    attacks(f)
  }
  select.onchange = () => {
    selectFight()
    jump(choices[select.selectedIndex].f.entry)
  }
  selectFight(tick)
  // When linked runs meet different bosses, respect the user's choice.
  return now => {
    if (lanes.length > 1) return
    const index = choices.findIndex(({ f }) => f.entry <= now && now <= (f.down ?? f.loss))
    if (index >= 0 && index !== select.selectedIndex) {
      select.selectedIndex = index
      selectFight(now)
    }
  }
}
