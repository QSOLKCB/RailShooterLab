import { playtestPanel } from './playtest-panel.js'
import { agentReview } from './agent-review.js'
import { instruments, lessons } from './flight-review.js'
import { tour, chapters } from './guardian-review.js'
import { port, warning } from './guardians.js'
import { compare, compatible, differences, inputAt, inspect } from './inspect.js'
import { readFile } from './tape.js'
import { flightPlan, chart } from './flight-plan.js'
import { soundDesk } from './desk.js'
import { silence } from './audio.js'
import { example, crossfire, demolition, soundCheck, flightPair, manoeuvres } from './examples.js'
import { pressure, remaining, drum, tankReach } from './pump.js'
import { names, starts, protectedByCover, shipY, clamp } from './sim.js'
import { weapons, tracks, equipped, reloadTime } from './arsenal.js'
import { render } from './view.js'
import { overlay } from './overlay.js'

const $ = id => document.getElementById(id)
const letters = ['A', 'B']
const ticks = t => Math.max(0, Math.ceil(t * 120 - 1e-8))
const point = (x, y) => Math.round(x) + ',' + Math.round(y)
const command = (i, game) => {
  if (!i) return '—'
  const aim = i.x == null ? 'move ' + point(i.dx, i.dy) : 'aim ' + point(i.x, i.y)
  return [aim, i.fire && 'fire', i.guard && (game === 'pier' ? 'cover' : 'roll'), i.reload && 'reload',
    i.bomb && 'nova', i.slot != null && 'slot ' + (i.slot + 1), i.buy && 'buy ' + i.buy.map(n => tracks[game][n][0]).join(', ')]
    .filter(Boolean).join(' · ')
}

function download(name, data) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data) + '\n'], { type: 'application/json' }))
  a.download = name + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

function describe(s) {
  const pier = s.game === 'pier'
  const defence = pier
    ? 'Cover ' + (100 * s.cover).toFixed(1) + '% · ' +
      (protectedByCover(s) ? 'protected' : pressure(s) === 'raised' ? 'shutter ready' : 'exposed') +
      ' · ' + s.ammo + ' rounds' + (s.reload ? ' · reload ' + ticks(s.reload) + '/' + ticks(reloadTime(s)) : '')
    : 'Roll ' + ticks(s.roll) + ' · cooldown ' + ticks(s.cooldown) + ' · hull at ' + point(s.x, shipY(s))
  return 'T ' + s.ticks + (s.end ? ' END' : '') + ' · ' + s.hp + ' HP · ' + s.score + ' pts · ' + defence
}

function detail(s, run) {
  const i = s.ticks - 1
  const warnings = s.boss ? [] : s.targets.filter(t => t.hp && t.charge > 0)
    .map(t => t.kind + ' ' + Math.floor(t.charge * 100) + '%')
  for (const t of s.targets) {
    if (!t.hp || !t.intent) continue
    const { start, fireAt, lock } = t.intent
    const action = start > s.ticks ? 'waiting' : lock ? 'locked' : 'charging'
    warnings.push(t.kind + ' ' + action + ' · fires in ' + (fireAt - s.ticks))
  }
  if (s.boss) {
    const next = warning(s)
    for (const t of s.targets)
      warnings.push(port(t) + ' ' + t.hp + '/' + t.max + (t.shielded ? ' locked' : ''))
    if (next?.wave) warnings.push('Shockwave in ' + next.wave + ' ticks')
    if (next) warnings.push(next.name + ' in ' + next.ticks + ' ticks · ' + next.action)
  }
  if (s.boss?.beam) warnings.push('Beam ' + Math.floor(s.boss.beam.charge * 100) + '%')
  return [
    i >= 0 ? 'Input ' + i + ' · ' + command(inputAt(run, i), s.game) : 'Initial state',
    !s.end ? 'Next ' + s.ticks + ' · ' + command(inputAt(run, s.ticks), s.game) : 'End',
    'Sight ' + point(s.x, s.y), s.arsenal ? equipped(s).name : 'Original kit', 'fire wait ' + ticks(s.fireDelay),
    'mods ' + s.ranks.join('/'), 'combo ×' + s.combo, 'stage ' + (s.stage + 1),
    'wave ' + s.wave, 'bolts ' + s.bolts.length, ...warnings,
  ].join(' · ')
}

function metadata(run) {
  const gun = weapons[run.game][run.inputs[0][1].slot ?? 0].name
  const trial = run.scenery ? 'Pier demolition' : run.tactics ? 'Coordinated trial' : 'Standard'
  return [starts[run.start ?? 1], run.mode, run.speed + '%', run.format.split('.')[1],
    trial, run.weapon ? gun + (gun !== run.weapon ? ' → ' + run.weapon : '') : 'Original kit',
    run.seconds + ' s', '✓ ' + run.outcome + ' · ' + run.score + ' pts'].join('  /  ')
}

function machinery(parent, s) {
  const valve = pressure(s)
  if (!valve) return
  const tank = s.targets.find(t => t.kind === 'X')
  const pending = valve === 'primed'
  const status = document.createElement('div')
  status.className = 'machinery'
  const parts = [
    ['Tank', tank.age < 0 ? 'Waiting' : tank.hp ? tank.hp + '/2 HP' : 'Spent'],
    ['Drum', pending ? remaining(s) + (remaining(s) === 1 ? ' tick' : ' ticks') :
      s.pump.burstTick ? 'Burst' : s.pump.ventTick ? 'Vented' : 'Idle'],
    ['Shutter', s.pump.blockTick ? 'Used' : s.pump.ventTick ? 'Raised' : 'Down'],
  ]
  for (const [label, value] of parts) {
    const cell = document.createElement('div'), item = document.createElement('strong')
    item.textContent = value
    cell.append(label, item)
    status.append(cell)
  }
  const note = document.createElement('div')
  note.textContent = pending ? 'Last vent input ' + (s.ticks + remaining(s) - 1) + ' · Drum radius ' + drum.reach :
    tank.age < 0 ? 'Waiting for the tank' :
    tank.hp ? 'Tank radius ' + tankReach + ' · Dashed line marks blast reach' :
    valve === 'spent' ? 'Chain complete · Drum exhausted' :
    valve === 'raised' ? 'One exposed shot will hit the shutter' : 'Shutter spent · Use cover'
  parent.prepend(status, note)
}

export function setupReview(done, reduced, listen, muted) {
  const root = $('review'), slider = $('position'), sync = $('sync')
  const byTick = new Map()
  let lanes = [], diff, follow, instrumentsDraw, generation = 0, frame = 0, events = [], filtered = []
  const active = () => lanes.filter(l => sync.value === 'both' || l.id === sync.value)
  const current = () => Number(slider.value)
  const duration = () => Math.max(...active().map(l => l.run.ticks))
  const desk = soundDesk(active, jump, listen, muted)
  function go(id, tick) {
    if (sync.value !== 'both' && sync.value !== id) {
      sync.value = id
      timeline(tick)
    } else jump(tick)
  }
  const sheets = playtestPanel({ go, download })
  const agents = agentReview({
    pause, download, command, go,
    show(pair) {
      generation++
      display(pair)
    },
  })
  function pause() {
    silence()
    stop()
  }
  function stop() {
    cancelAnimationFrame(frame)
    frame = 0
    $('toggle').textContent = 'Play'
  }
  function drawLane(l) {
    const s = l.state
    render(l.context, s, false, false, l.motion ?? reduced(), inputAt(l.run, s.ticks - 1))
    if ($('overlay').checked) overlay(l.context, s)
    l.telemetry.textContent = describe(s)
    l.detail.hidden = !$('overlay').checked
    if (!l.detail.hidden) {
      l.detail.textContent = detail(s, l.run)
      machinery(l.detail, s)
      chart(l.detail, s, flightPlan(s))
    }
  }
  function draw(n) {
    slider.value = n
    $('counter').textContent = current() + ' / ' + slider.max
    for (const l of active()) {
      l.state = l.seek(Math.min(current(), l.run.ticks))
      drawLane(l)
    }
    const nearby = byTick.get(current()) ?? []
    const labels = nearby.map(e => e.lane + ' ' + e.label)
    if (diff && sync.value === 'both') {
      if (current() > diff.shared) labels.push('Shorter run held at end')
      else {
        const keys = differences(lanes[0].state, lanes[1].state)
        if (keys.length) labels.push('Δ ' + keys.join(', '))
      }
    }
    $('now').textContent = labels.join(' · ')
    agents.draw()
    desk.draw()
    follow?.(current())
    instrumentsDraw?.()
  }
  function jump(tick) {
    pause()
    draw(clamp(tick, 0, duration()))
  }
  $('toggle').onclick = () => {
    if (frame) return pause()
    silence()
    desk.start()
    if (current() === duration()) draw(0)
    let last, fraction = 0
    function advance(now) {
      const elapsed = last == null ? 0 : Math.min(120, now - last)
      const speed = Number($('rate').value) * lanes[0].run.speed / 100
      fraction += elapsed * 0.12 * speed
      last = now
      if (fraction >= 1) {
        const from = current()
        draw(Math.min(duration(), from + Math.floor(fraction)))
        desk.advance(from, current(), speed)
        fraction %= 1
      }
      if (current() >= duration()) stop()
      else frame = requestAnimationFrame(advance)
    }
    $('toggle').textContent = 'Pause'
    frame = requestAnimationFrame(advance)
  }
  $('rate').onchange = silence
  $('rewind').onclick = () => jump(0)
  $('prev').onclick = () => jump(current() - 1)
  $('next').onclick = () => jump(current() + 1)
  slider.oninput = () => jump(current())
  $('overlay').onchange = () => lanes.forEach(drawLane)
  function jumpButton(parent, label, tick) {
    if (tick == null) return
    const b = document.createElement('button')
    b.textContent = label + ' · ' + tick
    b.onclick = () => jump(tick)
    $(parent).append(b)
  }

  // Keep large traces out of the DOM. All events remain reachable by
  // paging the selector around the current tick and with previous/next.
  function eventOptions() {
    const list = $('event')
    let start = filtered.findIndex(e => e.tick >= current())
    if (start === -1) start = filtered.length
    const offset = Math.max(0, Math.min(start - 40, filtered.length - 100))
    list.replaceChildren(new Option('Jump to event (' + filtered.length + ')', ''))
    for (const e of filtered.slice(offset, offset + 100))
      list.add(new Option(e.lane + ' · ' + e.tick + ' · ' + e.label, e.tick))
  }
  $('kind').onchange = () => {
    filtered = events.filter(e => !$('kind').value || e.kind === $('kind').value)
    eventOptions()
  }
  $('event').onchange = () => {
    if ($('event').value) jump(Number($('event').value))
    eventOptions()
  }
  $('event').onpointerdown = eventOptions
  $('event').onfocus = eventOptions
  $('earlier').onclick = () => jump(filtered.findLast(e => e.tick < current())?.tick ?? 0)
  $('later').onclick = () => jump(filtered.find(e => e.tick > current())?.tick ?? duration())

  function timeline(tick) {
    pause()
    slider.max = duration()
    slider.value = Math.min(tick, duration())
    events = active().flatMap(l => l.events.map(e => ({ ...e, lane: l.id }))).sort((a, b) => a.tick - b.tick)
    byTick.clear()
    for (const event of events) {
      if (!byTick.has(event.tick)) byTick.set(event.tick, [])
      byTick.get(event.tick).push(event)
    }
    $('kind').replaceChildren(new Option('All events', ''))
    for (const kind of new Set(events.map(e => e.kind))) $('kind').add(new Option(kind, kind))
    $('kind').onchange()
    $('marks').replaceChildren()
    const bins = new Set()
    for (const e of events) {
      if (!['warning', 'damage', 'boss'].includes(e.kind)) continue
      const bin = e.kind + Math.floor(1000 * e.tick / duration())
      if (bins.has(bin)) continue
      bins.add(bin)
      const mark = document.createElement('i')
      mark.style.left = (100 * e.tick / duration()) + '%'
      mark.className = e.kind
      $('marks').append(mark)
    }
    const linked = diff && sync.value === 'both'
    if (linked && diff.input != null) {
      const commandMark = document.createElement('i')
      commandMark.className = 'command'
      commandMark.style.left = (100 * diff.input / duration()) + '%'
      $('marks').append(commandMark)
    }
    $('jumps').replaceChildren()
    $('groups').replaceChildren()
    $('analysis').hidden = !linked
    if (linked) {
      jumpButton('jumps', 'Input', diff.input)
      jumpButton('jumps', 'State', diff.state)
      jumpButton('jumps', 'Consequence', diff.consequence)
      jumpButton('jumps', 'Damage Δ', diff.damage)
      for (const [key, n] of Object.entries(diff.first)) jumpButton('groups', key, n)
      $('final').textContent = diff.final.length ? 'Final changes · ' + diff.final.map(k =>
        k + ' ' + lanes[0].run[k] + ' → ' + lanes[1].run[k]).join(' / ') : 'Identical final summaries'
    }
    jumpButton('jumps', 'First damage', events.find(e => e.kind === 'damage')?.tick)
    jumpButton('jumps', 'First miss', events.find(e => e.kind === 'miss' || e.kind === 'locked' || (e.kind === 'plate' &&
      !byTick.get(e.tick).some(other => other.lane === e.lane && other.kind === 'hit')))?.tick)
    for (const e of events.filter(e => e.kind === 'boss')) jumpButton('jumps', e.lane + ' ' + e.label, e.tick)
    follow = chapters(active(), tick, jump, jumpButton)
    instrumentsDraw = instruments(active(), jump, jumpButton)
    draw(current())
    desk.reset()
  }
  $('envelope').ontoggle = () => instrumentsDraw?.()
  sync.onchange = () => timeline(sync.value === 'both' ? current() : active()[0].state.ticks)
  $('export').onclick = () => download('review-events', {
    format: 'railshooterlab.diagnostics/1', hz: 120, comparison: diff,
    recordings: lanes.map(({ id, run, events, sounds, soundtrack, encounters, flight, windows, state }) => {
      const { inputs, ...summary } = run
      return { id, summary, events, sounds, soundtrack, encounters, flight, windows, state, flightPlan: flightPlan(state), lastInput: inputAt(run, state.ticks - 1) }
    }),
  })

  function display(next, tick, demo, menu) {
    const comparison = next.length === 2 ? compare(next[0].run, next[1].run) : null
    pause()
    desk.clear()
    if ($('roster') !== menu) $('roster')?.remove()
    $('chapters').open = !!menu
    $('envelope').hidden = next[0]?.run.game !== 'star'
    $('envelope').open = !!demo?.scene
    $('sorties').hidden = !demo?.scene
    $('match').onclick = null
    if (demo?.scene) {
      for (const b of $('lessons').children) b.setAttribute('aria-pressed', b.dataset.flight === demo.scene)
      $('match').textContent = demo.matched ? 'Compare inputs' : 'Compare motion'
      $('match').onclick = () => fly(demo.scene, !demo.matched, current())
    }
    lanes = next
    diff = comparison
    sync.hidden = !diff
    sync.value = 'both'
    $('analysis').open = false
    $('intro').hidden = !!lanes.length
    $('transport').hidden = !lanes.length
    $('lanes').classList.toggle('single', lanes.length === 1)
    $('message').textContent = ''
    for (const [index, id] of letters.entries()) {
      const l = lanes[index], slot = $('lane' + id)
      const find = selector => slot.querySelector(selector)
      find('.letter').textContent = id
      find('.name').textContent = l ? names[l.run.game] : 'Recording ' + id
      find('.loaded').hidden = !l
      find('.empty').hidden = !!l
      find('.open').textContent = (l ? 'Replace ' : 'Open ') + id
      find('.open').disabled = index === 1 && !lanes[0]
      find('.save').hidden = !l
      find('.remove').hidden = !l || !index
      if (!l) continue
      l.id = id
      const canvas = find('canvas')
      canvas.width = diff ? 960 : 1280
      canvas.height = canvas.width * 9 / 16
      canvas.setAttribute('aria-label', names[l.run.game] + ' recording ' + id)
      l.motion = demo?.matched ? index === 1 : undefined
      if (l.motion != null) find('.name').textContent += l.motion ? ' · Reduced' : ' · Full'
      l.context = canvas.getContext('2d', { alpha: false })
      l.telemetry = find('.telemetry')
      l.detail = find('.detail')
      find('.meta').textContent = metadata(l.run)
    }
    if (menu) {
      $('laneB').querySelector('.empty').hidden = true
      $('laneB').querySelector('.name').textContent = 'Six Guardians'
      if (!menu.isConnected) $('laneB').append(menu)
    }
    agents.load(lanes)
    sheets(lanes)
    if (!lanes.length) return
    $('flightLegend').hidden = lanes[0].run.game !== 'star'
    $('pumpLegend').hidden = !lanes[0].run.scenery
    timeline(tick ?? comparison?.input ?? 0)
    let caption = diff ? (diff.input == null ? 'Identical commands and results.' :
      'First input Δ ' + diff.input + ' · state ' + (diff.state ?? 'unchanged') +
      ' · consequence ' + (diff.consequence ?? 'none') +
      (diff.final.length ? ' · final summaries differ' : ' · same final summary')) :
      'Open B with matching game, route, rules, preset and speed to compare.'
    if (menu) caption = 'Choose a guardian or compare two defences one tick apart. Try Last lock, Core open and Core hit. Enable Sound to hear the change.'
    else if (demo?.scene) {
      const { scene, lock, input, impact, matched } = demo
      jumpButton('jumps', 'Mark', lock)
      jumpButton('jumps', 'Steer', input)
      jumpButton('jumps', 'Last step', impact - 1)
      jumpButton('jumps', scene === 'repair' ? 'Pickup' : 'Impact', impact)
      const result = {
        sweep: 'A climbs out of the sweep. B spends its shield.',
        mirror: 'A crosses both overlapping lanes. B spends its shield on the mirror.',
        mine: 'A banks clear. The mine costs B one hull point.',
        repair: 'A catches the ring for 400 points. B misses it.',
      }
      caption = manoeuvres[scene] + ' · ' + (matched ?
        'The same flight in both lanes. Compare full and reduced motion at identical ticks.' :
        'A steers at input ' + input + '. B waits one tick. ' + result[scene])
    } else if (demo?.guardian) {
      const { guardian, start, input, impact, shield } = demo
      const pier = lanes[0].run.game === 'pier'
      jumpButton('jumps', 'Wind-up', start)
      jumpButton('jumps', 'Defence', input)
      jumpButton('jumps', 'Impact', impact)
      caption = guardian + ' · A ' + (pier ? 'ducks' : 'rolls') + ' at input ' + input +
        '. B waits one tick and ' + (shield ? 'spends its shield' : pier ? 'loses one armour point' : 'loses one hull point') +
        ' at tick ' + impact + '.'
    } else if (demo?.burstTick != null) {
      jumpButton('jumps', 'Crack', demo.crackTick)
      jumpButton('jumps', 'Rupture', demo.ruptureTick)
      jumpButton('jumps', 'Last input', demo.input)
      jumpButton('jumps', 'Shutter', demo.impact)
      caption = 'A shoots the valve at input ' + demo.input + ' and raises the shutter. B waits one tick. ' +
        'The drum bursts at ' + demo.burstTick + ' and takes out the heavy. Only A blocks the sentry at ' + demo.impact + '.'
    } else if (demo?.lock != null) {
      jumpButton('jumps', 'Lock', demo.lock)
      jumpButton('jumps', 'Launch', demo.fireAt)
      jumpButton('jumps', 'Last approach', demo.impact - 1)
      caption = 'Bomber lock ' + demo.lock + ' → launch ' + demo.fireAt + ' → impact ' + demo.impact +
        '. A steers right at input ' + demo.input + '. B waits one tick and loses a hull point.'
    } else if (demo) {
      const { input, impact } = demo
      const pier = demo.a.game === 'pier'
      const shot = lanes[0].events.find(e => e.tick === impact && e.kind === (pier ? 'attack' : 'impact'))
      const warning = pier ? lanes[0].events.findLast(e => e.kind === 'warning' && e.tick < impact &&
        Math.abs(e.x - shot.x) < 40)?.tick : shot.launch
      jumpButton('jumps', pier ? 'Charge' : 'Launch', warning)
      const cover = l => (100 * l.state.cover).toFixed(1) + '%'
      caption = pier
        ? 'Charge ' + warning + ' → shot ' + impact + '. A ducks at input ' + input +
          ' and reaches ' + cover(lanes[0]) + ' cover. B starts one tick later and reaches only ' +
          cover(lanes[1]) + '. Blocking requires over 55%.'
        : 'Bolt launched at ' + warning + ' → impact ' + impact + '. A presses at input ' + input +
          ' during cooldown. B waits one tick, rolls at ' + diff.state + ' and survives.'
    }
    if (diff?.input != null && !demo) {
      const a = inputAt(next[0].run, diff.input), b = inputAt(next[1].run, diff.input)
      const keys = Array.from(new Set([...Object.keys(a), ...Object.keys(b)]))
      const changed = keys.filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k]))
      caption += ' · changed ' + changed.join(', ')
    }
    $('decision').textContent = caption
  }

  async function load(index, files) {
    const ticket = ++generation
    pause()
    $('message').textContent = 'Verifying locally…'
    try {
      if (index && !lanes.length) throw Error('Open recording A first.')
      if (files.length > 2 || (index && files.length > 1)) throw Error('Drop one file per slot or two on A.')
      const next = files.length === 2 ? [] : lanes.slice()
      for (const file of files) {
        const run = await readFile(file)
        if (ticket !== generation) return
        const lane = { ...inspect(run), origin: 'import' }
        const partner = next[1 - index]
        if (partner) compatible(partner.run, run)
        next[index++] = lane
      }
      display(next, next[0] === lanes[0] ? current() : 0)
    } catch (err) {
      if (ticket === generation) $('message').textContent = 'Import failed. ' + err.message
    }
  }
  for (const game of ['pier', 'star']) {
    $(game + 'Example').onclick = () => {
      generation++
      const demo = example(game)
      display([inspect(demo.a), inspect(demo.b)], demo.impact, demo)
    }
  }
  function fly(scene, matched = false, tick) {
    generation++
    pause()
    $('overlay').checked = false
    const demo = flightPair(scene)
    display([inspect(demo.a), inspect(matched ? demo.a : demo.b)], tick ?? demo.impact - 1, { ...demo, matched })
  }
  lessons(fly)
  $('fly').onclick = () => fly('sweep')
  $('guardians').onclick = () => {
    pause()
    $('overlay').checked = false
    tour((lane, fight, menu) => {
      generation++
      // The first Warden volley starts behind cover. Open on gun B
      // as the pilot rises. Wait for both barrels to show on Icebreaker.
      const dock = lane.run.game === 'pier'
      const a = fight.attacks.filter(e => e.impact)[dock && !fight.act ? 1 : 0]
      const lead = dock && fight.act === 2 ? 24 : 36
      const tick = a ? Math.max(a.start, a.impact - lead) : fight.entry
      display([lane], tick, null, menu)
    }, demo => {
      generation++
      display([inspect(demo.a), inspect(demo.b)], demo.impact, demo)
    })
  }
  $('soundCheck').onclick = () => {
    generation++
    const lane = inspect(soundCheck())
    const warning = lane.soundtrack.find(e => e.cue === 'windup')
    display([lane], Math.max(0, warning.tick - 60))
    $('desk').open = true
    $('decision').textContent = 'Enable Sound and play. Listen for the switch, then the left warning under Swift fire at tick ' +
      warning.tick + '. Compare Combat stereo, No ducking and Classic on the same run.'
    jumpButton('jumps', 'Switch', lane.events.find(e => e.kind === 'weapon').tick)
    jumpButton('jumps', 'Warning', warning.tick)
    jumpButton('jumps', 'Burst hit', lane.events.find(e => e.kind === 'hit').tick)
  }
  $('crossfire').onclick = () => {
    generation++
    const demo = crossfire()
    $('overlay').checked = true
    display([inspect(demo.a), inspect(demo.b)], demo.impact - 1, demo)
  }
  $('demolition').onclick = () => {
    generation++
    const demo = demolition()
    $('overlay').checked = true
    display([inspect(demo.a), inspect(demo.b)], demo.burstTick, demo)
  }
  // Never let file or URL drops navigate away from a live cabinet.
  for (const type of ['dragover', 'drop']) window.addEventListener(type, e => e.preventDefault())
  $('done').onclick = done
  return {
    pause,
    volume: desk.status,
    open(run, frames) {
      root.hidden = false
      for (const [index, id] of letters.entries()) {
        const slot = $('lane' + id)
        slot.replaceChildren($('slotTemplate').content.cloneNode(true))
        const file = slot.querySelector('input')
        slot.querySelector('.open').onclick = () => file.click()
        file.onchange = () => {
          if (file.files.length) load(index, [...file.files])
          file.value = ''
        }
        slot.ondragover = () => slot.classList.add('dragging')
        slot.ondragleave = () => slot.classList.remove('dragging')
        slot.ondrop = e => {
          slot.ondragleave()
          if (e.dataTransfer.files.length) load(index, [...e.dataTransfer.files])
        }
        slot.querySelector('.save').onclick = () => {
          const run = lanes[index].run
          download(run.game + '-' + id + '-' + run.ticks, run)
        }
        slot.querySelector('.remove').onclick = () => {
          generation++
          display([lanes[0]], current())
        }
      }
      $('done').textContent = run ? 'Results' : 'Arcade'
      display(run ? [{ ...inspect(run), origin: 'cabinet', frames }] : [], run ? Math.max(0, run.ticks - 120) : 0)
      if (run) slider.focus()
      else $('laneA').querySelector('.open').focus()
    },
    close() {
      generation++
      pause()
      desk.clear()
      agents.close()
      sheets([])
      $('playtests').open = false
      root.hidden = true
      lanes = []
      follow = chapters([], 0)
      instrumentsDraw = instruments([])
      $('match').onclick = null
      events = filtered = []
      byTick.clear()
      diff = null
      for (const id of letters) $('lane' + id).replaceChildren()
    },
  }
}
