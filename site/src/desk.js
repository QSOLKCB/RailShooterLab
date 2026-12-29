import { firstAfter, maxWindow, mix, wav } from './mix.js'
import { tailTicks } from './combat.js'
import { playTicks, silence } from './audio.js'

const $ = id => document.getElementById(id)
const buses = ['signal', 'action', 'scene']

// Independent playback follows the active lane. Linked transport
// monitors exactly one recording, so identical runs never sum twice.
export function soundDesk(active, jump, listen, muted) {
  const panel = $('desk'), enabled = $('audible'), output = $('mix'), channel = $('mixLane')
  let prior
  function lane() {
    const lanes = active()
    return lanes.find(l => l.id === channel.value) ?? lanes[0]
  }
  function clip(l) {
    const end = l.run.ticks + tailTicks
    // Half-window hops keep the selected event away from a cut, with
    // enough space for even the longest release at a page boundary.
    const hop = maxWindow / 2
    const page = Math.max(0, Math.floor((l.state.ticks - hop / 2) / hop))
    const start = Math.min(page * hop, Math.max(0, end - maxWindow))
    return { start, end: Math.min(start + maxWindow, end) }
  }
  function draw() {
    const l = lane()
    if (!panel.open || !l) return
    const { start, end } = clip(l)
    const tick = l.state.ticks
    const plan = l.soundtrack
    const x = t => 600 * (t - start) / (end - start)
    if (prior !== start) {
      prior = start
      const paths = ['', '', '']
      for (let i = firstAfter(plan, start); i < plan.length && plan[i].tick <= end; i++) {
        const e = plan[i], bus = buses.indexOf(e.bus)
        paths[bus] += 'M' + x(e.tick - 1) + ' ' + (bus * 24 + 4) + 'v16'
      }
      buses.forEach((id, i) => $(id + 'Track').setAttribute('d', paths[i]))
      $('clipRange').textContent = l.id + ' · Intervals ' + start + '–' + (end - 1) +
        (end > l.run.ticks ? ' (includes tail)' : '')
    }
    $('playhead').setAttribute('d', 'M' + x(Math.max(0, tick - 1)) + ' 0v72')
    const recent = firstAfter(plan, tick)
    $('nextCue').disabled = recent === plan.length
    $('prevCue').disabled = !firstAfter(plan, tick - 1)
    const last = plan[recent - 1]
    const rows = last ? plan.slice(firstAfter(plan, last.tick - 1), recent) : []
    $('cueReadout').textContent = last
      ? 'T ' + last.tick + ' · Frame ' + last.frame48k + ' · ' +
        rows.map(e => e.cue + (e.pan ? ' ' + (e.pan < 0 ? 'L' : 'R') + Math.abs(e.pan) : '')).join(' / ')
      : 'No cues yet'
  }
  function reset() {
    prior = null
    const lanes = active()
    channel.disabled = lanes.length < 2
    if (lanes.length === 1) channel.value = lanes[0].id
    $('wav').disabled = output.value === 'classic'
    draw()
  }
  panel.ontoggle = draw
  enabled.onchange = () => {
    silence()
    if (enabled.checked) {
      panel.open = true
      listen()
    }
    status()
  }
  output.onchange = channel.onchange = () => {
    silence()
    reset()
  }
  function status() {
    $('monitorStatus').textContent = !enabled.checked ? '' :
      !globalThis.AudioContext ? 'Playback unavailable' :
      muted() ? 'Cabinet muted' : ''
  }
  $('prevCue').onclick = () => {
    const l = lane()
    jump(l.soundtrack[firstAfter(l.soundtrack, l.state.ticks - 1) - 1].tick)
  }
  $('nextCue').onclick = () => {
    const l = lane()
    jump(l.soundtrack[firstAfter(l.soundtrack, l.state.ticks)].tick)
  }
  $('wav').onclick = () => {
    const l = lane(), { start, end } = clip(l)
    const bytes = wav(mix(l.soundtrack, start, end, output.value))
    const link = document.createElement('a')
    link.download = l.run.game + '-' + l.id + '-' + output.value + '-' + start + '.wav'
    link.href = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }))
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 2000)
  }
  return {
    draw, reset, status,
    clear() {
      enabled.checked = panel.open = false
      status()
      channel.value = 'A'
      output.value = 'combat'
      prior = null
    },
    start() {
      if (enabled.checked) {
        listen()
        status()
      }
    },
    advance(from, to, speed) {
      if (!enabled.checked) return
      const l = lane(), end = Math.min(to, l.run.ticks)
      playTicks(l.soundtrack, from, end, speed, end === l.run.ticks, output.value)
    },
  }
}
