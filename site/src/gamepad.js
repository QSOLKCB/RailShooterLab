import { clamp } from './sim.js'

// The Gamepad API's standard positions only. No controller names, vendor IDs
// or raw samples enter preferences or Run JSON.
const bindings = ['fire', 'guard', 'special', 'mods', 'prev', 'next', 'guard', 'fire',
  null, 'pause', null, null, 'up', 'down', 'left', 'right']

export function stick(x, y, zone) {
  if (![x, y].every(Number.isFinite)) return null
  const r = Math.hypot(x, y)
  if (r <= zone) return null
  const gain = clamp((r - zone) / (1 - zone), 0, 1) / r
  return { x: x * gain, y: y * gain }
}

export function controller() {
  let index = -1, ready = false, previous = new Set()
  function reset() {
    ready = false
    previous.clear()
  }
  function disconnect() {
    reset()
    index = -1
  }
  function read(getPads, zone) {
    let pads
    try {
      pads = Array.from(getPads()).filter(p => p?.connected)
    } catch {
      pads = null
    }
    // Keep the selected port until it disappears. A second controller
    // must return to neutral before it can take over.
    const lost = index !== -1 && !pads?.some(p => p.index === index && p.mapping === 'standard')
    if (lost) disconnect()
    const pad = pads?.find(p => p.mapping === 'standard' && (index < 0 || p.index === index))
    if (!pad) return { lost, status: !pads ? 'Gamepad access unavailable' :
      pads.length ? 'Standard mapping required' : 'Press a button to connect' }
    index = pad.index
    const axis = stick(pad.axes[0], pad.axes[1], zone)
    const held = new Set()
    bindings.forEach((action, i) => {
      const b = pad.buttons[i]
      if (action && (b?.pressed || b?.value >= .5)) held.add(action)
    })
    if (!held.size && !axis) ready = true
    const pressed = [...held].filter(action => !previous.has(action))
    const released = [...previous].filter(action => !held.has(action))
    previous = held
    return {
      lost, held, axis, ready, pressed, released,
      status: ready ? 'Player ' + (index + 1) + ' ready' : 'Centre stick and release buttons',
    }
  }
  return { read, reset, disconnect, matches: port => port === index }
}

// Walk the real enabled controls in tab order, including paused purchases.
// Up/down moves focus. Left/right adjusts a value without opening native UI.
export function navigate(action, root) {
  const items = [...root.querySelectorAll('button:enabled,select:enabled,input:enabled,summary')]
    .filter(el => el.getClientRects().length && getComputedStyle(el).visibility === 'visible')
  if (!items.length) return
  const current = document.activeElement
  const i = items.indexOf(current)
  const horizontal = action === 'left' || action === 'right'
  const dir = action === 'left' || action === 'up' ? -1 : 1
  if (action === 'fire') {
    if (i >= 0 && current.matches('button,summary,[type=checkbox]')) current.click()
    return
  }
  if (horizontal && i >= 0 && current.matches('select,input[type=range]')) {
    if (current.matches('select')) {
      const choices = [...current.options].filter(o => !o.disabled)
      const next = choices[choices.indexOf(current.selectedOptions[0]) + dir]
      if (!next) return
      current.value = next.value
    } else if (dir > 0) current.stepUp()
    else current.stepDown()
    current.dispatchEvent(new Event('input', { bubbles: true }))
    current.dispatchEvent(new Event('change', { bubbles: true }))
  } else if (['up', 'down', 'left', 'right'].includes(action)) {
    const next = items[(i + dir + items.length) % items.length]
    next.focus()
    next.scrollIntoView({ block: 'nearest' })
  }
}
