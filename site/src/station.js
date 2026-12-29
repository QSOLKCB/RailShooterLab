import { W, H } from './sim.js'
import { calibrate, marks, position, residual, validTrim } from './controls.js'

const $ = selector => document.querySelector(selector)
export function preferences(value) {
  const t = value?.trim
  return {
    pad: value?.pad === true,
    zone: [10, 20, 30, 40].includes(value?.zone) ? value.zone : 20,
    separate: value?.separate === true,
    mirror: value?.mirror === true,
    sample: value?.sample === true,
    trim: validTrim(t) ? { sx: t.sx, sy: t.sy, tx: t.tx, ty: t.ty } : null,
  }
}

export const panel = `
  <div class="station">
    <section>
      <label class="row">Standard gamepad<input type="checkbox" id="padEnabled"></label>
      <div class="padTest">
        <div class="stick"><i></i><b></b></div>
        <div><strong id="port" role="status">Gamepad off</strong><span id="signal">Left stick / D-pad</span></div>
      </div>
      <label class="row">Stick dead zone<select id="zone">
        <option value="10">10%</option><option value="20">20%</option>
        <option value="30">30%</option><option value="40">40%</option>
      </select></label>
      <dl class="bindings">
        <dt>A / RT</dt><dd>Fire</dd><dt>B / LT</dt><dd>Cover or roll</dd>
        <dt>X</dt><dd>Reload or nova</dd><dt>Y</dt><dd>Armoury</dd>
        <dt>LB / RB</dt><dd>Swap weapon</dd><dt>Start</dt><dd>Pause / resume</dd>
      </dl>
    </section>
    <section>
      <label class="row">Separate touch fire<input type="checkbox" id="separate"></label>
      <label class="row">Reverse touch row<input type="checkbox" id="mirror"></label>
      <label class="row">Show input ticks<input type="checkbox" id="meter"></label>
      <label class="row" title="This visit only. Open Review after a run for the report.">Measure frame pacing<input type="checkbox" id="measureFrames"></label>
      <div class="sightSetup">
        <small>Pier Zero / Light gun</small>
        <p id="trimStatus" role="status"></p>
        <div><button id="align"><svg><use href="#target"/></svg>Calibrate</button>
        <button id="clearTrim">Reset aim</button></div>
      </div>
    </section>
  </div>
  <p id="stationNote"></p>`

export function setupStation(prefs, change, align) {
  function describe() {
    $('#zone').disabled = !prefs.pad
    $('.stick i').style.width = prefs.zone + '%'
    $('#trimStatus').textContent = prefs.trim
      ? 'Correction on for all Pier mouse input. Reset for a regular mouse.'
      : 'Use an absolute mouse device. Choose fullscreen first if needed. Aim at five marks.'
    $('#clearTrim').disabled = !prefs.trim
    $('#stationNote').textContent = prefs.pad
      ? 'Test here. Start closes this panel. In menus use D-pad ↑ ↓ to focus, ← → to adjust, A to select and B to go back.'
      : 'Changes apply on this device. Hold Shift for fine keyboard aim in Pier Zero. Press F for fullscreen where supported.'
    displayPad({ status: prefs.pad ? 'Checking controller…' : 'Gamepad off' })
  }
  for (const [id, key] of [['padEnabled', 'pad'], ['separate', 'separate'], ['mirror', 'mirror'], ['meter', 'sample'], ['zone', 'zone']]) {
    const field = $('#' + id)
    if (key === 'zone') field.value = prefs.zone
    else field.checked = prefs[key]
    field.onchange = () => {
      prefs[key] = key === 'zone' ? Number(field.value) : field.checked
      describe()
      change()
    }
  }
  $('#align').onclick = align
  $('#clearTrim').onclick = () => {
    prefs.trim = null
    describe()
    change()
  }
  describe()
}

export function displayPad({ status, axis, held }) {
  if ($('#port').textContent !== status) $('#port').textContent = status
  const x = Math.round(100 * (axis?.x || 0)), y = Math.round(100 * (axis?.y || 0))
  const label = held?.size ? [...held].join(' + ') : axis ? 'X ' + x + '   Y ' + y : 'Left stick / D-pad'
  if ($('#signal').textContent !== label) $('#signal').textContent = label
  const dot = $('.stick b')
  dot.style.left = 50 + x / 2 + '%'
  dot.style.top = 50 + y / 2 + '%'
}

// Use the same 16:9 rectangle, header and control strip as live play. Collect
// presses on release so pointer cancellation cannot confirm a sample.
export function alignment(done, trim) {
  const area = $('#alignment'), mark = $('#mark'), accept = $('#accept')
  let points, result, shot, bounds
  function prompt() {
    const [x, y] = marks[points.length]
    mark.style.left = x / W * 100 + '%'
    mark.style.top = y / H * 100 + '%'
    $('#progress').textContent = 'Shoot mark ' + (points.length + 1) + ' / 5'
  }
  function restart() {
    points = []
    shot = result = null
    bounds = area.getBoundingClientRect()
    $('#sightActions').hidden = true
    mark.hidden = false
    prompt()
  }
  function resize() {
    const b = area.getBoundingClientRect()
    if (!bounds || ['x', 'y', 'width', 'height'].some(k => b[k] !== bounds[k])) restart()
  }
  area.onpointerdown = e => {
    if (e.pointerType !== 'mouse' || e.button || points.length === marks.length) return
    resize()
    shot = position(e, bounds)
    area.setPointerCapture(e.pointerId)
  }
  area.onpointerup = e => {
    if (e.pointerType !== 'mouse' || e.button || !shot) return
    resize()
    if (!shot) return
    points.push(shot)
    shot = null
    if (points.length < marks.length) return prompt()
    result = calibrate(points)
    mark.hidden = true
    $('#progress').textContent = result
      ? 'Max error ' + result.error.toFixed(1) + ' / 16 px'
      : 'Marks inconsistent. Try again.'
    if (trim) $('#progress').textContent += ' · Saved aim error ' + residual(points, trim).toFixed(1) + ' px'
    $('#sightActions').hidden = false
    accept.hidden = !result
    $(result ? '#accept' : '#retry').focus({ preventScroll: true })
  }
  area.onpointercancel = area.onlostpointercapture = () => { shot = null }
  area.oncontextmenu = e => e.preventDefault()
  $('#retry').onclick = restart
  accept.onclick = () => { if (result) done(result.trim) }
  $('#cancelSight').onclick = () => done()
  $('#cancelSight').focus({ preventScroll: true })
  restart()
  return { resize, cancel: () => done(), interrupt: () => { shot = null } }
}

export function meter() {
  const [clock, actions, sight] = $('#sample').children
  let change = 'Ready', previous = []
  function record(tick, i, pier) {
    const list = [i.fire && 'Fire', i.guard && (pier ? 'Cover' : 'Roll'),
      i.reload && 'Reload', i.bomb && 'Nova', i.buy && 'Mods']
    if (list.some((action, n) => action && !previous[n]))
      change = '#' + tick + ' ' + list.filter(Boolean).join(' + ')
    previous = list
  }
  function show(s) {
    clock.textContent = 'Tick ' + s.ticks
    actions.textContent = change
    sight.textContent = 'XY ' + Math.round(s.x) + ' / ' + Math.round(s.y)
  }
  return { record, show }
}
