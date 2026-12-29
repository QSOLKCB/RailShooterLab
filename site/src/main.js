import { pacing } from './playtest.js'
import { credits } from './arsenal.js'
import { catalogue, fitArmoury } from './armoury.js'
import { create, step, summary, names, STEP, W, H, presets, starts, stages, interceptGoal } from './sim.js'
import { render } from './view.js'
import { record, speeds } from './tape.js'
import { setupReview } from './review.js'
import { supportsPump } from './pump.js'
import { audio, sound, setMix, silence, playTicks } from './audio.js'
import { observer, tailTicks } from './combat.js'
import { controller, navigate } from './gamepad.js'
import { buttons, movement, position } from './controls.js'
import { alignment, preferences, panel, setupStation, displayPad, meter } from './station.js'
import { firstAfter } from './mix.js'

const $ = (q) => document.querySelector(q)
const canvas = $('canvas'),
  c = canvas.getContext('2d', { alpha: false })
const popup = $('dialog'),
  cards = Array.from(document.querySelectorAll('article'))
const key = 'qsol.railshooterlab.1'
const systemMotion = matchMedia('(prefers-reduced-motion: reduce)')
const reduced = (value = motion) => value === 'reduced' || (value === 'system' && systemMotion.matches)
const cues = []
let observeAudio, mixMode = 'combat'
let state = null,
  lastInput,
  tape = [],
  preview = false,
  paused = false,
  selected = 0,
  frame = 0,
  last = 0,
  lag = 0
let start = 0,
  difficulty = 'Arcade',
  speed = 100,
  muted = false,
  shake = true,
  motion = 'system'
// Deliberate, session-only playtest. A reload returns to standard rules.
let trial = 'standard'
function rules(game) {
  if (start === 1) return 1
  if (trial === 'coordinated') return 5
  if (trial === 'demolition' && supportsPump(game, start)) return 6
  return 4
}
const trialLabel = s => s.version === 6 ? ' · Demolition' : s.version === 5 ? ' · Trial' : ''
let saved = {}
let measureFrames = false, frames = null
let controls = preferences(), calibration = null, sample = null
const loadouts = { pier: 0, star: 0 }
let slot = 0,
  purchases = []
try {
  const prefs = JSON.parse(localStorage.getItem(key))
  if (prefs) {
    controls = preferences(prefs.station)
    if (Number.isInteger(prefs.start) && Object.hasOwn(starts, prefs.start)) start = prefs.start
    if (typeof prefs.difficulty === 'string' && Object.hasOwn(presets, prefs.difficulty))
      difficulty = prefs.difficulty
    if (speeds.includes(prefs.speed)) speed = prefs.speed
    if (typeof prefs.shake === 'boolean') shake = prefs.shake
    if (['system', 'full', 'reduced'].includes(prefs.motion)) motion = prefs.motion
    muted = !!prefs.muted
    if (['combat', 'mono', 'classic'].includes(prefs.mixMode)) mixMode = prefs.mixMode
    for (const game of Object.keys(loadouts)) {
      if ([0, 1, 2, 3].includes(prefs.loadouts?.[game])) loadouts[game] = prefs.loadouts[game]
    }
    if (prefs.saved && typeof prefs.saved === 'object') saved = prefs.saved
  }
} catch {}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify({ start, difficulty, speed, muted, mixMode, shake, motion, saved, loadouts, station: controls }))
  } catch {}
}
const recordKey = (game) => (start === 1 ? '' : 'v' + rules(game) + '-' + start + '-') + game + '-' + difficulty + '-' + speed
function update() {
  $('#preset').textContent = difficulty + (speed === 100 ? '' : ' · ' + speed + '%')
  if (trial === 'coordinated') $('#preset').textContent += ' · Tactics trial'
  if (trial === 'demolition') $('#preset').textContent += ' · Pier demolition'
  $('#route').value = start
  for (const card of cards) card.querySelector('.locker').hidden = start === 1
  cards.forEach(
    (card) =>
      (card.querySelector('output').textContent = String(Number(saved[recordKey(card.id)]) || 0).padStart(
        6,
        '0',
      )),
  )
  $('#volume use').setAttribute('href', muted ? '#muted' : '#sound')
  const label = muted ? 'Unmute sound' : 'Mute sound'
  $('#volume').title = label + ' (M)'
  $('#volume').setAttribute('aria-label', label)
}
function listen() {
  try {
    audio(!muted)
  } catch {
    muted = true
    update()
  }
}
function mute() {
  muted = !muted
  cues.length = 0
  listen()
  if (!preview) sound('select')
  update()
  if (preview) review.volume()
  save()
}
async function full() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    $('#screen').title = 'Fullscreen unavailable in this window'
  }
}
$('#screen').hidden = !document.fullscreenEnabled
document.addEventListener('fullscreenchange', () => {
  const label = document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen'
  $('#screen').title = label + ' (F)'
  $('#screen').setAttribute('aria-label', label)
  resize()
})
function setRoute(route) {
  start = route
  if (start === 1 || (trial === 'demolition' && !supportsPump('pier', start))) trial = 'standard'
  save()
}
$('#route').onchange = () => {
  setRoute(Number($('#route').value))
  update()
}
$('#volume').onclick = e => {
  mute()
  if (running() && e.detail) canvas.focus()
}
$('#screen').onclick = e => {
  full()
  if (running() && e.detail) canvas.focus()
}
$('#pauseBtn').onclick = pause

function show(tag, title, html, options, game = 'pier') {
  popup.classList.toggle('blue', game === 'star')
  $('#eyebrow').textContent = tag
  $('#heading').textContent = title
  $('#content').innerHTML = html
  $('#options').replaceChildren()
  options.forEach(([label, action], n) => {
    const b = document.createElement('button')
    b.textContent = label
    if (!n) b.className = 'solid'
    b.onclick = action
    $('#options').append(b)
  })
  if (!popup.open) popup.showModal()
  $('#options button').focus({ preventScroll: true })
  popup.scrollTop = 0
}
function closePopup() {
  if (popup.open && popup.querySelector('.station')) pad.reset()
  popup.close()
  // Release the turntable, its preview canvas and button handlers on exit.
  if (popup.querySelector('.bench')) $('#content').replaceChildren()
}
function dismiss() {
  if (state) state.end ? menu() : resume()
  else closePopup()
}
popup.addEventListener('cancel', (e) => {
  e.preventDefault()
  dismiss()
})
$('dialog form').onsubmit = (e) => {
  e.preventDefault()
  dismiss()
}
const row = (a, b) => '<div class="row"><b>' + a + '</b><span>' + b + '</span></div>'
function info(game) {
  const pier = game === 'pier'
  const description = pier
    ? '<p>Clear each stop before time runs out. Take cover as the orange rings turn red. A double arrow signals a second shot.</p>' +
      row('Aim and fire', controls.separate ? 'Click or touch aim + Fire' : 'Point + click, hold or tap') +
      row('Cover + reload', 'Hold Space, right click or Cover') +
      row('Quick reload', 'R or empty the magazine') +
      row('Keyboard aim / fire', 'Arrows or WASD / Z') +
      row('Fine aim', 'Hold Shift while moving') +
      '<p>Aim for the glowing optic. Fuel cells hit nearby enemies. Spare teal medics. Hit the riot unit above its shield or wait for it to open. Break every boss emitter before firing at the core.</p>'
    : '<p>Break through each formation and destroy the boss emitters to expose the core. Move your ship off the red impact circles. Fly through green rings to repair the hull.</p>' +
      (start === 1
        ? ''
        : row('Per act', 'Down ' + interceptGoal(difficulty) + ' ships or face reinforcements')) +
      row('Steer', 'Mouse, WASD or arrows') +
      row('Twin cannons', 'Hold click, Space or Z') +
      row('Touch', controls.separate ? 'Drag to steer, hold Fire' : 'Drag to steer and fire') +
      row('Defensive roll', 'Shift, right click or Roll') +
      row('Nova blast', start === 1 ? 'X or Nova · two per run' : 'X or Nova · two at launch') +
      '<p>Aim with the sight. Dodge with the hull dot. The blue chevron shows your heading. Reach green rings before their clock runs out. Climb or dive to clear Parallax. Eclipse locks two lanes.</p>'
  show(
    'Controls',
    names[game],
    row('Route', starts[start]) +
      (rules(game) === 6 ? '<p>Demolition · Break the red tank at Pump Station. Shoot the lit valve to raise a one-shot shutter, or wait for a second blast. Duck to save the shutter for later in the wave.</p>' : '') +
      (rules(game) === 5 ? '<p>Coordinated trial · ' + (pier
        ? 'Watch for enemies stepping aside after a hit. Short bars mean a unit is waiting to charge.'
        : 'Amber brackets show locked destinations before launch. Lancers lead your bank and Bombers pin your altitude.') + '</p>' : '') +
      description +
      (start === 1
        ? ''
        : row('Swap weapon', '1–4, Q / E, wheel or Swap') +
          row('Armoury', 'U, pause or Mods') +
          '<p>' +
          (pier ? 'Shoot the supply diamonds.' : 'Steer the hull into supply diamonds.') +
          ' Overdrive speeds up fire for 7 s. Double damage lasts 6 s. Shield stops one hit. Resupply restores up to two health and ' +
          (pier ? 'refills all magazines.' : 'adds one nova.') +
          '</p>') +
      (controls.pad ? row('Gamepad', 'Stick / D-pad · A fire · B defend · X ' + (pier ? 'reload' : 'nova')) +
        (start === 1 ? '' : row('Equipment', 'LB / RB swap · Y armoury')) : '') +
      row('Pause', controls.pad ? 'Start, Esc or P' : 'Esc or P'),
    [
      [state ? 'Resume' : 'Play ' + names[game], () => (state ? resume() : play(game))],
      ['Back', () => (state ? pause() : closePopup())],
    ],
    game,
  )
}
$('#settings').onclick = () => {
  show(
    'Cabinet setup',
    'Lab settings',
    '<label class="row">Difficulty<select id="difficulty">' +
      Object.keys(presets)
        .map((n) => '<option>' + n + '</option>')
        .join('') +
      '</select></label>' +
      '<label class="row">Game speed <input type="range" id="speed" min="70" max="130" step="15"><output id="percent"></output></label>' +
      '<label class="row">Playtest<select id="tactics"><option value="standard">Standard</option>' +
      '<option value="coordinated">Coordinated trial</option>' +
      '<option value="demolition">Pier demolition</option></select></label>' +
      '<p id="trialNote"></p>' +
      '<label class="row">Motion<select id="motion"><option value="system">Follow system</option>' +
      '<option value="full">Full</option><option value="reduced">Reduced</option></select></label>' +
      '<label class="row">Sound<select id="mixMode"><option value="combat">Combat stereo</option>' +
      '<option value="mono">Combat mono</option><option value="classic">Classic</option></select></label>' +
      '<label class="row">Camera shake<input type="checkbox" id="shake"></label>' +
      '<p id="tune"></p><p>Best scores are separate for each route, difficulty and speed. Review the last run tick by tick or download the controls and results as JSON. Recording stops after ten minutes.</p>',
    [
      [
        'Apply settings',
        () => {
          difficulty = $('#difficulty').value
          speed = Number($('#speed').value)
          shake = $('#shake').checked
          motion = $('#motion').value
          mixMode = $('#mixMode').value
          setMix(mixMode)
          trial = $('#tactics').value
          save()
          update()
          closePopup()
        },
      ],
      [
        'Reset',
        () => {
          fill('Arcade', 100, true)
        },
      ],
    ],
  )
  function tune() {
    const preset = presets[$('#difficulty').value]
    $('#tactics').disabled = start === 1
    $('#tactics option[value="demolition"]').disabled = !supportsPump('pier', start)
    $('#trialNote').textContent = start === 1 ? 'Original keeps its own rules.' :
      $('#tactics').value === 'demolition'
        ? 'Pier Zero only · Burst the Pump Station tank, then shoot the valve for cover or let the drum explode. Separate bests and run/6 recordings. Starwake stays standard.' :
      $('#tactics').value === 'coordinated'
        ? 'Trial for this session · staggered fire, evasive enemies and early lane locks. Separate bests and run/5 recordings.'
        : 'Trials last until reload. Pier demolition needs the full campaign or Act II.'
    $('#shake').disabled = reduced($('#motion').value)
    $('#percent').textContent = $('#speed').value + '%'
    $('#tune').textContent =
      preset.armour +
      ' armour · ' +
      preset.clock +
      ' s dock timer · ' +
      preset.travel.toFixed(2) +
      ' s enemy bolt travel. Speed changes how quickly simulation time passes.'
  }
  function fill(d, v, k, m = 'system', test = 'standard', mix = 'combat') {
    $('#mixMode').value = mix
    $('#tactics').value = test
    $('#motion').value = m
    $('#difficulty').value = d
    $('#speed').value = v
    $('#shake').checked = k
    tune()
  }
  $('#speed').oninput = tune
  $('#difficulty').onchange = tune
  $('#motion').onchange = tune
  $('#tactics').onchange = tune
  fill(difficulty, speed, shake, motion, trial, mixMode)
}
$('#settings').setAttribute('aria-label', 'Lab settings')
$('#station').onclick = station
function station() {
  show('Local controls', 'Arcade cabinet', panel, [['Done', closePopup]])
  $('#measureFrames').checked = measureFrames
  $('#measureFrames').onchange = e => { measureFrames = e.target.checked }
  setupStation(controls, () => {
    configurePad()
    save()
  }, align)
}
function strips() {
  $('#trigger').hidden = !controls.separate
  $('.touch').classList.toggle('reverse', controls.mirror)
  $('.hints').hidden = controls.sample
  $('#sample').hidden = !controls.sample
}
function align() {
  closePopup()
  document.body.classList.add('playing', 'aligning')
  $('#arcade').hidden = canvas.hidden = true
  $('#cabinet').hidden = $('#alignment').hidden = $('#cancelSight').hidden = false
  strips()
  calibration = alignment(trim => {
    calibration = null
    if (trim) {
      controls.trim = trim
      save()
    }
    document.body.classList.remove('playing', 'aligning')
    $('#arcade').hidden = canvas.hidden = false
    $('#cabinet').hidden = $('#alignment').hidden = $('#cancelSight').hidden = true
    pad.reset()
    station()
  }, controls.trim)
  resize()
}
function armoury(game) {
  if (start === 1 || preview || state?.end) return
  if (state && !paused) pause()
  show(
    names[game] + ' / Foundry',
    'Armoury',
    catalogue(game),
    [
      [state ? 'Resume' : 'Play ' + names[game], () => (state ? resume() : play(game))],
      ['Back', () => (state ? pause() : closePopup())],
    ],
    game,
  )
  fitArmoury(popup, state ?? create(game, difficulty, start, rules(game)),
    state ? slot : loadouts[game], state ? purchases : null,
    i => {
      if (state) slot = i
      else {
        loadouts[game] = i
        save()
      }
    }, listen, reduced)
}
function recording() {
  const result = summary(state, speed)
  if (!tape) return { ...result, rules: result.format, format: 'railshooterlab.stats/1' }
  return { ...result, inputs: tape }
}
const review = setupReview(closeReview, reduced, listen, () => muted)
function showReview() {
  silence()
  closePopup()
  preview = true
  $('#arcade').hidden = $('#cabinet').hidden = true
  document.body.classList.remove('playing')
  document.body.classList.add('reviewing')
  review.open(state ? recording() : null, frames?.result())
}
$('#reviewBtn').onclick = showReview
function closeReview() {
  review.close()
  preview = false
  document.body.classList.remove('reviewing')
  if (state) {
    document.body.classList.add('playing')
    $('#cabinet').hidden = false
    resize()
    end()
  } else {
    $('#arcade').hidden = false
    $('#reviewBtn').focus()
  }
}
function report() {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(recording()) + '\n'], { type: 'application/json' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = state.game + '-' + state.ticks + (tape ? '.json' : '-stats.json')
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
function end() {
  resetInput()
  const s = state,
    stats = summary(s, speed),
    k = recordKey(s.game),
    best = state.newBest ?? s.score > (Number(saved[k]) || 0)
  state.newBest = best
  if (best && saved[k] !== s.score) {
    saved[k] = s.score
    save()
  }
  $('#armBtn').hidden = $('#pauseBtn').hidden = true
  show(
    names[s.game] + ' / ' + difficulty + trialLabel(s),
    s.end.won ? 'Mission clear' : 'Game over',
    '<p>' +
      s.end.reason +
      ' · ' +
      speed +
      '% speed</p><strong>' +
      String(s.score).padStart(6, '0') +
      '</strong>' +
      (best ? ' <small>New best</small>' : '') +
      (tape ? '' : '<p>Past ten minutes. Only statistics are available.</p>') +
      row('Stage ' + (s.stage + 1), stages(s)[s.stage]) +
      row('Targets down', s.kills) +
      row('Accuracy', stats.accuracy + '%') +
      row('Best combo', '×' + s.bestChain) +
      row('Simulation time', stats.seconds + ' s') +
      (s.arsenal ? row('Supplies / mods', s.powerups + ' / ' + s.ranks.reduce((a, b) => a + b)) : '') +
      (s.game === 'pier' ? row('Shots blocked', s.blocked) : row('Bolts evaded', s.dodged)),
    [
      ['Play again', () => play(s.game)],
      ...(!s.classic && !s.end.won && s.act * 3 > start
        ? [
            [
              'Retry act ' + ['I', 'II', 'III'][s.act] + (s.pump && s.act === 2 ? ' (standard)' : ''),
              () => {
                setRoute(s.act * 3)
                play(s.game)
              },
            ],
          ]
        : []),
      ...(tape ? [['Review', showReview]] : []),
      [tape ? 'Run JSON' : 'Stats JSON', report],
      ['Select game', menu],
    ],
    s.game,
  )
}
function pause() {
  if (!state || state.end) return
  paused = true
  silence()
  resetInput()
  cancelAnimationFrame(frame)
  show(
    names[state.game] + ' / ' + stages(state)[state.stage] + trialLabel(state),
    'Paused',
    row('Score', state.score) + row('Game speed', speed + '%'),
    [
      ['Resume', resume],
      ...(state.arsenal ? [['Armoury', () => armoury(state.game)]] : []),
      ['Controls', () => info(state.game)],
      ['Restart', () => play(state.game)],
      ['Select game', menu],
    ],
    state.game,
  )
}
function resume() {
  silence()
  listen()
  closePopup()
  resetInput()
  canvas.focus()
  paused = false
  last = 0
  lag = 0
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(loop)
}
function menu() {
  silence()
  cancelAnimationFrame(frame)
  state = null
  frames = null
  purchases = []
  paused = false
  resetInput()
  closePopup()
  $('#arcade').hidden = false
  $('#cabinet').hidden = true
  $('#armBtn').hidden = $('#pauseBtn').hidden = true
  document.body.classList.remove('playing')
  update()
  cards[selected].querySelector('.start').focus({ preventScroll: true })
}
function resize() {
  if ((!state && !calibration) || preview) return
  const area = $('#cabinet')
  // Keep fractional CSS pixels. Integer offsetHeight can overestimate
  // available height and let flex shrink only the canvas's vertical axis.
  const bounds = area.getBoundingClientRect()
  const height = bounds.height - $('.touch').getBoundingClientRect().height -
    $('.hints').getBoundingClientRect().height - $('#sample').getBoundingClientRect().height
  const w = Math.max(1, Math.min(bounds.width, (height * W) / H))
  const display = calibration ? $('#alignment') : canvas
  display.style.width = w + 'px'
  display.style.height = (w * H) / W + 'px'
  if (calibration) return calibration.resize()
  const res = w < 740 ? 960 : w > 1540 ? 1600 : 1280
  if (canvas.width !== res) {
    canvas.width = res
    canvas.height = (res * H) / W
  }
  // A stationary pointer may now cover a different part of the playfield.
  if (mouse) point(mouse)
  render(c, state, shake, nativeSight(), reduced(), lastInput)
}
new ResizeObserver(resize).observe($('#cabinet'))
window.addEventListener('resize', resize)
function play(game) {
  cues.length = 0
  observeAudio = observer()
  selected = game === 'pier' ? 0 : 1
  tape = []
  lastInput = null
  state = create(game, difficulty, start, rules(game))
  purchases = []
  slot = state.arsenal ? loadouts[game] : 0
  $('#armBtn').hidden = $('#cycle').hidden = $('#mods').hidden = !state.arsenal
  markCredits()
  document.body.classList.add('playing')
  $('#arcade').hidden = true
  $('#cabinet').hidden = false
  $('#pauseBtn').hidden = false
  strips()
  frames = measureFrames ? pacing() : null
  sample = controls.sample ? meter() : null
  sample?.show(state)
  $('#guard').textContent = selected ? 'Roll' : 'Hold cover'
  $('#bomb').hidden = !selected
  $('.hints').textContent = selected
    ? 'MOVE  Mouse / WASD     •     FIRE  Click / Space     •     ROLL  Shift     •     NOVA  X'
    : 'FIRE  Click / Z     •     COVER  Hold Space or right click     •     RELOAD  R'
  if (state.arsenal) $('.hints').textContent += '     •     SWAP  1–4 / Wheel     •     ARMOURY  U'
  canvas.setAttribute('aria-label', names[game] + '. Press Escape to pause and view controls.')
  resize()
  resume()
  sound('select')
}
cards.forEach((card, n) => {
  card.addEventListener('focusin', () => { selected = n })
  card.onclick = (e) => {
    selected = n
    if (e.target.closest('.locker')) armoury(card.id)
    else if (e.target.closest('.help')) info(card.id)
    else play(card.id)
  }
})
function markCredits() {
  const count = state.arsenal ? credits(state) : 0
  for (const [id, label] of [
    ['#armBtn', 'Armoury'],
    ['#mods', 'Mods'],
  ]) {
    const b = $(id)
    b.textContent = label + (count ? ' +' + count : '')
    b.classList.toggle('ready', count > 0)
  }
}
const keys = buttons()
const pad = controller()
const contacts = new Set()
let mouse = null, aim = null, owner = null, tap = null
let axis = null, usedPad = false, lastWheel = -Infinity
let padFrame = 0, focused = true
const running = () => state && !state.end && !paused && !preview

function resetInput() {
  keys.reset()
  pad.reset()
  axis = null
  usedPad = false
  lastWheel = -Infinity
  contacts.clear()
  stopMouseSight()
  aim = owner = tap = null
}
function stopMouseSight() {
  mouse = null
  canvas.classList.remove('mouse-sight')
}
function steer() {
  stopMouseSight()
  aim = owner = null
}
function point(e) {
  const desktop = e.pointerType === 'mouse'
  if (desktop) {
    mouse = e
    canvas.classList.toggle('mouse-sight', nativeSight())
  } else stopMouseSight()
  owner = e.pointerId
  aim = position(e, canvas.getBoundingClientRect(), desktop && state.game === 'pier' && controls.trim)
}
function nativeSight() {
  return !!mouse && state.game === 'pier' && !controls.trim
}
function capture(el, e) {
  e.preventDefault()
  contacts.add(e.pointerId)
  el.setPointerCapture(e.pointerId)
}
function fire(e) {
  keys.press(e.pointerId, 'fire')
  // Hit-test a quick Pier press at its own position, before a following move.
  if (state.game === 'pier') tap ??= { id: e.pointerId, point: aim }
}
canvas.oncontextmenu = e => e.preventDefault()
canvas.onpointerdown = e => {
  if (!running() || ![0, 2].includes(e.button)) return
  listen()
  canvas.focus({ preventScroll: true })
  capture(canvas, e)
  if (e.button === 2) {
    if (state.game === 'pier') point(e)
    keys.press('guard' + e.pointerId, 'guard')
    return
  }
  point(e)
  if (e.pointerType !== 'touch' || !controls.separate || !$('#trigger').getClientRects().length) fire(e)
}
canvas.onpointermove = e => {
  if (!running()) return
  const active = contacts.has(e.pointerId)
  if (e.pointerType === 'mouse') {
    // Chording changes buttons without a second pointerdown. A drag from
    // outside the display or across a pause must never start held fire.
    if (e.buttons && !active) return
    if (e.buttons & 2) keys.press('guard' + e.pointerId, 'guard')
    else keys.release('guard' + e.pointerId)
    if (!(e.buttons & 1)) keys.release(e.pointerId)
  } else if (!active) return
  point(e)
  if (e.pointerType === 'mouse' && e.button === 0 && (e.buttons & 1)) fire(e)
}
canvas.onpointerleave = e => {
  if (e.pointerType === 'mouse' && !e.buttons && mouse) stopMouseSight()
}
function cycle(dir) {
  if (state?.arsenal && running()) slot = (slot + dir + 4) % 4
}
$('#cycle').onclick = () => cycle(1)
$('#armBtn').onclick = $('#mods').onclick = () => {
  if (state) armoury(state.game)
}
canvas.addEventListener(
  'wheel',
  (e) => {
    if (e.ctrlKey || !state?.arsenal || !e.deltaY || !running()) return
    e.preventDefault()
    if (e.timeStamp - lastWheel >= 140) cycle(Math.sign(e.deltaY))
    lastWheel = e.timeStamp
  },
  { passive: false },
)
for (const [selector, action] of [['#guard', 'guard'], ['#bomb', 'bomb'], ['#trigger', 'fire']]) {
  const el = $(selector)
  el.onpointerdown = e => {
    if (!running() || e.button !== 0) return
    capture(el, e)
    keys.press(e.pointerId, action)
  }
  // Keyboard activation of an on-screen button has no pointerdown.
  el.onclick = e => {
    if (!running() || e.detail) return
    keys.press(selector, action)
    keys.release(selector)
  }
}
function release(e) {
  const active = contacts.delete(e.pointerId)
  // Implicit capture loss follows pointerup. Keep the completed tap.
  const cancel = e.type === 'pointercancel' || (active && e.type === 'lostpointercapture')
  if (cancel) {
    if (owner === e.pointerId) steer()
    if (tap?.id === e.pointerId) tap = null
  }
  keys.release(e.pointerId, cancel)
  keys.release('guard' + e.pointerId, cancel)
}
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
  window.addEventListener(event, release)

const directions = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
}
const actions = { KeyZ: 'fire', KeyX: 'bomb', KeyR: 'reload', ShiftLeft: 'shift', ShiftRight: 'shift' }
window.addEventListener('keydown', (e) => {
  const k = e.code
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (e.repeat) {
    if (running() && (directions[k] || k === 'Space' || k === 'Enter')) e.preventDefault()
    return
  }
  if (e.target === $('#route') && !state) return
  if (k === 'KeyM' && (!popup.open || popup.querySelector('.testFire'))) {
    mute()
    return
  }
  if (k === 'KeyF' && (!popup.open || popup.querySelector('.station')) && !preview) {
    full()
    return
  }
  if (calibration) {
    if (k === 'Escape') calibration.cancel()
    return
  }
  if (popup.open) {
    if (k === 'KeyP' && paused) resume()
    return
  }
  if (preview) {
    if (k === 'Escape') closeReview()
    return
  }
  if (!state) {
    if (['ArrowRight', 'ArrowLeft'].includes(k)) {
      e.preventDefault()
      selectPoster()
    } else if (k === 'Enter' && !e.target.closest('button')) {
      e.preventDefault()
      play(cards[selected].id)
    }
    return
  }
  if (k === 'Escape' || k === 'KeyP') {
    e.preventDefault()
    pause()
    return
  }
  if (state.arsenal) {
    if (k === 'KeyU') return armoury(state.game)
    if (/^Digit[1-4]$/.test(k)) slot = Number(k.at(-1)) - 1
    if (k === 'KeyQ' || k === 'KeyE') cycle(k === 'KeyQ' ? -1 : 1)
  }
  if (k === 'Space' && e.target.closest('button')) return
  if (directions[k]) steer()
  const action = k === 'Space' ? (state.game === 'pier' ? 'guard' : 'fire') : directions[k] || actions[k]
  if (action) {
    if (directions[k] || k === 'Space' || k === 'KeyZ') e.preventDefault()
    keys.press(k, action)
  }
})
window.addEventListener('keyup', e => keys.release(e.code))
function onBlur() {
  focused = false
  silence()
  calibration?.interrupt()
  if (preview) review.pause()
  resetInput()
  if (running()) pause()
}
window.addEventListener('blur', onBlur)
window.addEventListener('focus', () => { focused = true })
document.addEventListener('visibilitychange', () => {
  if (document.hidden) onBlur()
  else focused = document.hasFocus()
})

function selectPoster() {
  selected = 1 - selected
  cards[selected].querySelector('.start').focus()
}
function menuAction(action) {
  if (preview) {
    if (action === 'guard') closeReview()
  } else if (popup.open) {
    if (action === 'guard') dismiss()
    else if (action === 'pause' && paused) resume()
    else navigate(action, popup)
  } else {
    if ((action === 'left' || action === 'right') && document.activeElement !== $('#route'))
      return selectPoster()
    if (!document.activeElement.closest('button,select')) {
      cards[selected].querySelector('.start').focus()
      if (action !== 'fire') return
    }
    navigate(action, document)
  }
}
function unplug() {
  pad.disconnect()
  if (running() && usedPad) pause()
}
window.addEventListener('gamepaddisconnected', e => {
  if (pad.matches(e.gamepad.index)) unplug()
})
function pollPad() {
  if (!controls.pad || document.hidden || !focused || calibration) return
  const sample = pad.read(() => navigator.getGamepads(), controls.zone / 100)
  if (sample.lost) return unplug()
  if (popup.open && popup.querySelector('.station')) {
    displayPad(sample)
    if (sample.ready && sample.pressed.includes('pause')) {
      dismiss()
      cards[selected].querySelector('.start').focus()
    }
    return
  }
  if (!sample.ready) return
  if (!running()) {
    if (sample.pressed.length) {
      document.body.classList.add('navigating')
      menuAction(sample.pressed[0])
    }
    return
  }
  axis = sample.axis
  if (axis || sample.held.size) usedPad = true
  if (sample.pressed.includes('pause')) return pause()
  if (sample.pressed.includes('mods') && state.arsenal) return armoury(state.game)
  if (axis || sample.pressed.some(a => ['left', 'right', 'up', 'down'].includes(a))) steer()
  for (const action of sample.released) keys.release('pad-' + action)
  for (const action of sample.pressed) {
    if (action === 'prev' || action === 'next') cycle(action === 'prev' ? -1 : 1)
    else keys.press('pad-' + action, action === 'special' ? (state.game === 'pier' ? 'reload' : 'bomb') : action)
  }
}
function menuPoll() {
  padFrame = 0
  if (!controls.pad) return
  if (!running()) pollPad()
  if (controls.pad) padFrame = requestAnimationFrame(menuPoll)
}
function configurePad() {
  pad.disconnect()
  if (padFrame) cancelAnimationFrame(padFrame)
  padFrame = controls.pad ? requestAnimationFrame(menuPoll) : 0
}
window.addEventListener('pointerdown', () => document.body.classList.remove('navigating'), true)
function loop(now) {
  if (!running()) return
  pollPad()
  if (!running()) return
  if (last) frames?.add(now - last)
  if (last) lag += (Math.min(0.12, (now - last) / 1000) * speed) / 100
  last = now
  const from = state.ticks
  while (lag >= STEP && !state.end) {
    const pier = state.game === 'pier'
    const input = {
      ...movement(state, keys, axis),
      ...(tap?.point || aim),
      ...(state.arsenal ? { slot } : {}),
      ...(purchases.length ? { buy: purchases } : {}),
      fire: keys.active('fire'),
      guard: pier ? keys.active('guard') : keys.edge('guard') || keys.edge('shift'),
      reload: keys.edge('reload'),
      bomb: keys.edge('bomb'),
    }
    sample?.record(state.ticks, input, pier)
    lastInput = input
    tape = record(tape, state.ticks, input)
    step(state, input)
    observeAudio(state, cues)
    if (state.events.includes('upgrade')) markCredits()
    state.events.length = 0
    if (purchases.length) purchases = []
    keys.sampled()
    tap = null
    lag -= STEP
  }
  sample?.show(state)
  playTicks(cues, from, state.ticks, speed / 100, state.end)
  const expired = firstAfter(cues, state.ticks - tailTicks)
  if (expired) cues.splice(0, expired)
  render(c, state, shake, nativeSight(), reduced(), lastInput)
  if (state.end) end()
  else frame = requestAnimationFrame(loop)
}
configurePad()
setMix(mixMode)
update()
