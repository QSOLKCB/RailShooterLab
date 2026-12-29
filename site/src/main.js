import { weapons, tracks, threshold, credits, spacing } from './arsenal.js'
import { previewModel } from './foundry.js'
import { create, step, summary, clamp, names, STEP, W, H, presets, starts, stages, interceptGoal } from './sim.js'
import { render } from './view.js'
import { record, speeds } from './tape.js'
import { setupReview } from './review.js'
import { supportsPump } from './pump.js'
import { audio, sound } from './audio.js'

const $ = (q) => document.querySelector(q)
const canvas = $('canvas'),
  c = canvas.getContext('2d', { alpha: false })
const popup = $('dialog'),
  cards = Array.from(document.querySelectorAll('article'))
const key = 'qsol.railshooterlab.1'
const systemMotion = matchMedia('(prefers-reduced-motion: reduce)')
const reduced = (value = motion) => value === 'reduced' || (value === 'system' && systemMotion.matches)
let state = null,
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
const loadouts = { pier: 0, star: 0 }
let slot = 0,
  purchases = []
try {
  const prefs = JSON.parse(localStorage.getItem(key))
  if (prefs) {
    if (Number.isInteger(prefs.start) && Object.hasOwn(starts, prefs.start)) start = prefs.start
    if (typeof prefs.difficulty === 'string' && Object.hasOwn(presets, prefs.difficulty))
      difficulty = prefs.difficulty
    if (speeds.includes(prefs.speed)) speed = prefs.speed
    if (typeof prefs.shake === 'boolean') shake = prefs.shake
    if (['system', 'full', 'reduced'].includes(prefs.motion)) motion = prefs.motion
    muted = !!prefs.muted
    for (const game of Object.keys(loadouts)) {
      if ([0, 1, 2, 3].includes(prefs.loadouts?.[game])) loadouts[game] = prefs.loadouts[game]
    }
    if (prefs.saved && typeof prefs.saved === 'object') saved = prefs.saved
  }
} catch {}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify({ start, difficulty, speed, muted, shake, motion, saved, loadouts }))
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
  listen()
  sound('select')
  update()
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
$('#volume').onclick = mute
$('#screen').onclick = full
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
function dismiss() {
  if (state) state.end ? menu() : resume()
  else popup.close()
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
      row('Aim and fire', 'Point + click, hold or tap') +
      row('Cover + reload', 'Hold Space, right click or Cover') +
      row('Quick reload', 'R or empty the magazine') +
      row('Keyboard aim / fire', 'Arrows or WASD / Z') +
      '<p>Aim for the glowing optic. Fuel cells hit nearby enemies. Spare teal medics. Hit the riot unit above its shield or wait for it to open. Break every boss emitter before firing at the core.</p>'
    : '<p>Break through each formation and destroy the boss emitters to expose the core. Move your ship off the red impact circles. Fly through green rings to repair the hull.</p>' +
      (start === 1
        ? ''
        : row('Per act', 'Down ' + interceptGoal(difficulty) + ' ships or face reinforcements')) +
      row('Steer', 'Mouse, WASD or arrows') +
      row('Twin cannons', 'Hold click, Space or Z') +
      row('Touch', 'Drag to steer and fire') +
      row('Defensive roll', 'Shift, right click or Roll') +
      row('Nova blast', start === 1 ? 'X or Nova · two per run' : 'X or Nova · two at launch') +
      '<p>The sight sits ahead of your ship. Leave marked lanes before the beam fires. Parallax sweeps across the screen. Eclipse locks two lanes.</p>'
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
      row('Pause', 'Esc or P'),
    [
      [state ? 'Resume' : 'Play ' + names[game], () => (state ? resume() : play(game))],
      ['Back', () => (state ? pause() : popup.close())],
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
          trial = $('#tactics').value
          save()
          update()
          popup.close()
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
  function fill(d, v, k, m = 'system', test = 'standard') {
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
  fill(difficulty, speed, shake, motion, trial)
}
$('#settings').setAttribute('aria-label', 'Lab settings')
function armoury(game) {
  if (start === 1 || preview || state?.end) return
  if (state && !paused) pause()
  const options = weapons[game]
  const ranks = state ? [...state.ranks] : [0, 0, 0]
  for (const rank of purchases) ranks[rank]++
  let available = state ? credits(state) - purchases.length : 0
  const first = threshold({ game }),
    every = spacing({ game, start, version: 4 })
  const selectedWeapon = () => (state ? slot : loadouts[game])
  const models = options
    .map(
      (w, i) => `
    <button class="model" style="--signal:${w.color}">
      <small>0${i + 1} / ${w.type}</small>
      <img alt="" src="${previewModel(w).toDataURL()}">
      <b>${w.name}</b>
    </button>`,
    )
    .join('')
  const upgrades = tracks[game]
    .map(
      ([title, desc]) => `
    <button class="mod"><b>${title} <span></span></b><small>${desc}</small></button>`,
    )
    .join('')
  show(
    names[game] + ' / Foundry',
    'Armoury',
    '<div class="models">' +
      models +
      '</div><p id="spec"></p>' +
      '<div class="funds"></div><div class="upgrades">' +
      upgrades +
      '</div>' +
      '<p class="guide">' +
      (game === 'pier' ? 'Shoot supply diamonds' : 'Fly your ship into supply diamonds') +
      ' for boosts. Mods last until the end of this run.</p>',
    [
      [state ? 'Resume' : 'Play ' + names[game], () => (state ? resume() : play(game))],
      ['Back', () => (state ? pause() : popup.close())],
    ],
    game,
  )
  const guns = [...popup.querySelectorAll('.model')],
    mods = [...popup.querySelectorAll('.mod')]
  function refresh() {
    const id = selectedWeapon(),
      w = options[id]
    guns.forEach((b, i) => b.setAttribute('aria-pressed', i === id))
    const rounds = w.rounds ? ' · ' + (w.rounds + 2 * ranks[0]) + ' rounds' : ''
    const interval = w.delay * (w.rounds ? 1 : 1 - 0.12 * ranks[0])
    $('#spec').innerHTML =
      '<b>' +
      w.name +
      ' · ' +
      w.damage +
      ' DMG · ' +
      Math.round(interval * 1000) +
      ' ms' +
      rounds +
      '</b> ' +
      w.detail
    $('.funds').textContent =
      (state
        ? ranks.every((n) => n === 2)
          ? 'Fully upgraded'
          : available + ' mod point' + (available === 1 ? '' : 's') + '  /  '
        : 'Run upgrades  /  ') +
      (ranks.every((n) => n === 2) ? '' : 'First at ' + first + ' kills, then every ' + every)
    mods.forEach((b, i) => {
      b.disabled = !available || ranks[i] >= 2
      b.querySelector('span').textContent = ranks[i] + '/2'
    })
  }
  guns.forEach(
    (b, i) =>
      (b.onclick = () => {
        if (state) slot = i
        else {
          loadouts[game] = i
          save()
        }
        sound('select')
        refresh()
      }),
  )
  mods.forEach(
    (b, i) =>
      (b.onclick = () => {
        if (!available || ranks[i] >= 2) return
        purchases.push(i)
        ranks[i]++
        available--
        refresh()
      }),
  )
  refresh()
}
function recording() {
  const result = summary(state, speed)
  if (!tape) return { ...result, rules: result.format, format: 'railshooterlab.stats/1' }
  return { ...result, inputs: tape }
}
const review = setupReview(closeReview, reduced)
function showReview() {
  popup.close()
  preview = true
  $('#arcade').hidden = $('#cabinet').hidden = true
  document.body.classList.remove('playing')
  document.body.classList.add('reviewing')
  review.open(state ? recording() : null)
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
  popup.close()
  resetInput()
  canvas.focus()
  paused = false
  last = 0
  lag = 0
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(loop)
}
function menu() {
  cancelAnimationFrame(frame)
  state = null
  purchases = []
  paused = false
  resetInput()
  popup.close()
  $('#arcade').hidden = false
  $('#cabinet').hidden = true
  $('#armBtn').hidden = $('#pauseBtn').hidden = true
  document.body.classList.remove('playing')
  update()
  cards[selected].querySelector('.start').focus({ preventScroll: true })
}
function resize() {
  if (!state || preview) return
  const area = $('#cabinet')
  // Keep fractional CSS pixels. Integer offsetHeight can overestimate
  // available height and let flex shrink only the canvas's vertical axis.
  const bounds = area.getBoundingClientRect()
  const height = bounds.height - $('.touch').getBoundingClientRect().height -
    $('.hints').getBoundingClientRect().height
  const w = Math.max(1, Math.min(bounds.width, (height * W) / H))
  canvas.style.width = w + 'px'
  canvas.style.height = (w * H) / W + 'px'
  const res = w < 740 ? 960 : w > 1540 ? 1600 : 1280
  if (canvas.width !== res) {
    canvas.width = res
    canvas.height = (res * H) / W
  }
  // A stationary pointer may now cover a different part of the playfield.
  if (mouse && state.game === 'pier') point(mouse)
  render(c, state, shake, !!mouse, reduced())
}
new ResizeObserver(resize).observe($('#cabinet'))
window.addEventListener('resize', resize)
function play(game) {
  listen()
  sound('select')
  selected = game === 'pier' ? 0 : 1
  tape = []
  state = create(game, difficulty, start, rules(game))
  purchases = []
  slot = state.arsenal ? loadouts[game] : 0
  $('#armBtn').hidden = $('#cycle').hidden = $('#mods').hidden = !state.arsenal
  markCredits()
  document.body.classList.add('playing')
  $('#arcade').hidden = true
  $('#cabinet').hidden = false
  $('#pauseBtn').hidden = false
  $('#guard').textContent = selected ? 'Roll' : 'Hold cover'
  $('#bomb').hidden = !selected
  $('.hints').textContent = selected
    ? 'MOVE  Mouse / WASD     •     FIRE  Click / Space     •     ROLL  Shift     •     NOVA  X'
    : 'FIRE  Click / Z     •     COVER  Hold Space or right click     •     RELOAD  R'
  if (state.arsenal) $('.hints').textContent += '     •     SWAP  1–4 / Wheel     •     ARMOURY  U'
  canvas.setAttribute('aria-label', names[game] + '. Press Escape to pause and view controls.')
  resize()
  resume()
}
cards.forEach((card, n) => {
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
const held = new Set(),
  pointers = new Map(),
  guards = new Set()
let mouse = null,
  pressed = null,
  aim = null,
  tap = null,
  reload = false,
  bomb = null,
  roll = null
function resetInput() {
  held.clear()
  pointers.clear()
  guards.clear()
  stopMouseSight()
  aim = null
  pressed = null
  tap = null
  reload = false
  bomb = null
  roll = null
}
function stopMouseSight() {
  mouse = null
  canvas.classList.remove('mouse-sight')
}
function point(e) {
  if (state.game === 'pier' && e.pointerType === 'mouse') {
    if (!mouse) canvas.classList.add('mouse-sight')
    mouse = e
  } else if (mouse) stopMouseSight()
  const b = canvas.getBoundingClientRect()
  if (!b.width || !b.height) return
  aim = {
    x: clamp(((e.clientX - b.x) * W) / b.width, 0, W),
    y: clamp(((e.clientY - b.y) * H) / b.height, 0, H),
  }
}
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.onpointerdown = (e) => {
  if (paused || !state || state.end) return
  e.preventDefault()
  listen()
  canvas.setPointerCapture(e.pointerId)
  if (e.button === 2) {
    if (state.game === 'pier') point(e)
    guards.add(e.pointerId)
    roll = e.pointerId
    return
  }
  if (e.button !== 0) return
  point(e)
  pointers.set(e.pointerId, true)
  // A press and a move may arrive between the same two ticks. Hit-test
  // the press at its own coordinates before continuing held fire.
  if (state.game === 'pier' && tap === null) pressed = aim
  tap ??= e.pointerId
}
canvas.onpointermove = (e) => {
  if (paused || !state || state.end) return
  if (e.pointerType === 'mouse') {
    // Never start firing from a drag that began on the surrounding UI,
    // or from a button still held after pause or lost capture.
    if (e.buttons && !guards.has(e.pointerId) && !pointers.has(e.pointerId)) return
    // Chording the two buttons changes pointermove.buttons without a second pointerdown.
    if (e.buttons & 2) {
      if (!guards.has(e.pointerId)) roll = e.pointerId
      guards.add(e.pointerId)
    } else guards.delete(e.pointerId)
    if (e.buttons & 1) pointers.set(e.pointerId, true)
    else pointers.delete(e.pointerId)
  }
  if (e.pointerType === 'mouse' || pointers.has(e.pointerId)) point(e)
}
canvas.onpointerleave = (e) => {
  if (e.pointerType === 'mouse' && !e.buttons && mouse) stopMouseSight()
}
function cycle(dir) {
  if (!state?.arsenal || paused || state.end || preview) return
  slot = (slot + dir + 4) % 4
}
$('#cycle').onclick = () => cycle(1)
$('#armBtn').onclick = $('#mods').onclick = () => {
  if (state) armoury(state.game)
}
let lastWheel = -Infinity
canvas.addEventListener(
  'wheel',
  (e) => {
    if (e.ctrlKey || !state?.arsenal || !e.deltaY || paused || preview || state.end) return
    e.preventDefault()
    if (e.timeStamp - lastWheel >= 140) cycle(Math.sign(e.deltaY))
    lastWheel = e.timeStamp
  },
  { passive: false },
)
$('#guard').onpointerdown = (e) => {
  e.preventDefault()
  e.currentTarget.setPointerCapture(e.pointerId)
  guards.add(e.pointerId)
  roll = e.pointerId
}
$('#bomb').onpointerdown = (e) => {
  e.preventDefault()
  bomb = e.pointerId
}
function release(e) {
  // Normal implicit capture loss follows pointerup and must preserve a
  // completed tap. Unexpected loss while still held cancels the action.
  const active = pointers.has(e.pointerId) || guards.has(e.pointerId)
  if (e.type === 'pointercancel' || (active && e.type === 'lostpointercapture')) {
    if (pointers.has(e.pointerId) && e.pointerType !== 'mouse') aim = null
    if (tap === e.pointerId) {
      tap = null
      pressed = null
    }
    if (bomb === e.pointerId) bomb = null
    if (roll === e.pointerId) roll = null
  }
  pointers.delete(e.pointerId)
  guards.delete(e.pointerId)
}
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
  window.addEventListener(event, release)
const move = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS']
window.addEventListener('keydown', (e) => {
  const k = e.code
  if (e.target === $('#route')) return
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (e.repeat) {
    if (state && !popup.open && !preview && ['Space', 'Enter', ...move].includes(k)) e.preventDefault()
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
  if (k === 'KeyM') {
    mute()
    return
  }
  if (k === 'KeyF') {
    full()
    return
  }
  if (!state) {
    if (['ArrowRight', 'ArrowLeft'].includes(k)) {
      e.preventDefault()
      selected = 1 - selected
      cards[selected].querySelector('.start').focus()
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
  if (move.includes(k)) {
    stopMouseSight()
    aim = null
    e.preventDefault()
  }
  if (k === 'Space' && e.target.closest('button')) canvas.focus()
  if (k === 'Space' || k === 'KeyZ') e.preventDefault()
  if (k === 'KeyR') reload = true
  if (k === 'KeyX') bomb = 'key'
  if (k.startsWith('Shift')) roll = 'key'
  held.add(k)
})
window.addEventListener('keyup', (e) => held.delete(e.code))
function onBlur() {
  if (preview) review.pause()
  resetInput()
  if (state && !state.end && !paused) pause()
}
window.addEventListener('blur', onBlur)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) onBlur()
})
const down = (a, b) => Number(held.has(a) || held.has(b))
function loop(now) {
  if (!state || paused || state.end) return
  if (last) lag += (Math.min(0.12, (now - last) / 1000) * speed) / 100
  last = now
  while (lag >= STEP && !state.end) {
    const pier = state.game === 'pier'
    const input = {
      ...(pressed || aim),
      ...(state.arsenal ? { slot } : {}),
      ...(purchases.length ? { buy: purchases } : {}),
      dx: down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft'),
      dy: down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp'),
      fire: tap !== null || pointers.size > 0 || held.has('KeyZ') || (!pier && held.has('Space')),
      guard: pier ? guards.size > 0 || held.has('Space') : roll !== null,
      reload,
      bomb: bomb !== null,
    }
    tape = record(tape, state.ticks, input)
    step(state, input)
    if (purchases.length) purchases = []
    pressed = null
    tap = null
    reload = false
    roll = null
    bomb = null
    lag -= STEP
  }
  if (state.events.includes('upgrade')) markCredits()
  for (const event of new Set(state.events)) sound(event)
  state.events.length = 0
  render(c, state, shake, !!mouse, reduced())
  if (state.end) end()
  else frame = requestAnimationFrame(loop)
}
update()
