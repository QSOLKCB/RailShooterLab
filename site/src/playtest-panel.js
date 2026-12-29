import { playtest } from './playtest.js'

function element(parent, tag, text, className) {
  const el = document.createElement(tag)
  if (text != null) el.textContent = text
  if (className) el.className = className
  parent.append(el)
  return el
}

// Keep optional observations on this verified lane, even if its partner
// changes. No free text, participant identifiers or browser storage.
function observations(form) {
  const notes = element(form, 'details')
  element(notes, 'summary', 'Add player observations')
  element(notes, 'p', 'Optional. Leave unknowns blank. Use independent timing for reaction. Download before closing or replacing this run.', 'legend')
  const fields = element(notes, 'div', null, 'observations')
  const controls = {}
  function field(name, label, choices, step = 1) {
    const box = element(fields, 'label', label)
    const control = element(box, choices ? 'select' : 'input')
    control.name = name
    if (choices) {
      control.add(new Option('Unreported', ''))
      for (const choice of choices) control.add(new Option(choice))
    } else {
      Object.assign(control, { type: 'number', min: 0, step, placeholder: '—' })
    }
    controls[name] = control
  }
  field('control', 'Input', ['Mouse', 'Keyboard', 'Touch', 'Gamepad', 'Absolute pointer', 'Mixed'])
  field('comfort', 'Comfort', ['Comfortable', 'Tiring', 'Uncomfortable'])
  field('playback', 'Playback', ['Matched', 'Mismatch', 'Interrupted'])
  field('missedWarnings', 'Warnings missed')
  field('mistakes', 'Mistaken purchases')
  field('reactionMs', 'Reaction (ms)', null, 'any')
  field('beforePx', 'Aim error before (px)', null, 'any')
  field('afterPx', 'Aim error after (px)', null, 'any')
  return () => {
    const entries = Object.entries(controls).filter(([, c]) => c.value !== '')
    return entries.length ? Object.fromEntries(entries.map(([k, c]) =>
      [k, c.type === 'number' ? c.valueAsNumber : c.value])) : null
  }
}

export function playtestPanel({ go, download }) {
  const root = document.getElementById('sheets')
  const cache = new WeakMap()
  function sheet(lane) {
    if (cache.has(lane)) return cache.get(lane)
    const report = playtest(lane)
    const { origin, summary, replay, frameIntervalsMs: frames, windows } = report
    const form = document.createElement('form')
    form.autocomplete = 'off'
    form.setAttribute('aria-label', 'Playtest ' + lane.id)
    const header = element(form, 'div', null, 'controls')
    element(header, 'b', lane.id + ' / ' + (report.pilot?.policy ?? origin) + ' · ' + (replay.initialWeapon ?? 'Original kit'))
    element(header, 'button', 'Playtest JSON')
    const stats = element(form, 'dl')
    function stat(title, value) {
      const group = element(stats, 'div')
      element(group, 'dt', title)
      element(group, 'dd', value ?? '—')
    }
    stat('Uncredited shots', replay.uncredited + ' / ' + summary.shots)
    stat('First mod', replay.firstPurchase == null ? null : 'T ' + replay.firstPurchase)
    stat(summary.game === 'star' ? 'Reserves' : 'Blocked', summary.game === 'star' ? replay.reserves : summary.blocked)
    const response = replay.moved48 ?? replay.protection
    const ratio = count => windows.length ? count + ' / ' + windows.length : null
    stat('New guard press', ratio(replay.guardInput.count))
    stat(replay.moved48 ? 'Moved 48 units' : 'Cover reached', ratio(response.count))
    stat(replay.moved48 ? 'Median to move' : 'Median to cover',
      response.medianTicks == null ? null : response.medianTicks + ' ticks')

    if (windows.length) {
      const row = element(form, 'div', null, 'controls')
      const select = element(row, 'select')
      select.setAttribute('aria-label', 'Warning ' + lane.id)
      for (const [n, w] of windows.entries())
        select.add(new Option('#' + (n + 1) + ' · ' + w.source + ' · T ' + w.start, n))
      const jumps = element(row, 'span', null, 'controls')
      function refresh() {
        const w = windows[select.selectedIndex]
        jumps.replaceChildren()
        for (const [label, tick] of [['Warning', w.start], ['Guard', w.guardInput], ['Protected', w.protected],
          ['Moved 48', w.moved], ['End', w.end]]) {
          if (tick == null) continue
          const button = element(jumps, 'button', label + (tick === w.start && label === 'Warning' ? '' : ' +' + (tick - w.start)))
          button.type = 'button'
          button.onclick = () => go(lane.id, tick)
        }
      }
      select.onchange = refresh
      refresh()
    }
    if (origin === 'cabinet') {
      const ms = value => value ?? '>1000'
      element(form, 'p', frames
        ? 'Live frame intervals · ' + frames.count + ' samples · median ' + ms(frames.median) +
          ' · p95 ' + ms(frames.p95) + ' · max ' + frames.max + ' ms'
        : 'For live timings enable Measure frame pacing in Cabinet before playing.', 'legend')
    }
    const readNotes = ['import', 'cabinet'].includes(origin) ? observations(form) : () => null
    form.onsubmit = e => {
      e.preventDefault()
      download('playtest-' + lane.id + '-' + summary.game + '-' + summary.ticks, { ...report, selfReport: readNotes() })
    }
    cache.set(lane, form)
    return form
  }
  return lanes => root.replaceChildren(...lanes.map(sheet))
}
