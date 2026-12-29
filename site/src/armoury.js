import {
  weapons, tracks, credits, earned, nextPoint, spacing, capacity, reloadTime,
  rollCooldown, shotDelay, maxHP, rearm,
} from './arsenal.js'
import { create, step, STEP, vulnerable } from './sim.js'
import { previewModel, views } from './foundry.js'
import { renderSample } from './view.js'
import { sound } from './audio.js'

// The current games release a cooldown on the first whole tick at
// or past its duration. These are simulation times, without supplies.
const ticks = seconds => Math.ceil(seconds / STEP - 1e-8)
export function spec(base, slot, ranks) {
  const s = { game: base.game, version: base.version, tune: base.tune, slot, ranks }
  const pier = s.game === 'pier'
  const cadence = ticks(shotDelay(s))
  const values = pier
    ? [capacity(s), ticks(reloadTime(s)), maxHP(s)]
    : [cadence, ticks(rollCooldown(s)), maxHP(s)]
  return { cadence, values }
}

// Never copy a live run, its events, or its inputs into the demonstration.
export function sample(base, slot, ranks) {
  const s = create(base.game, base.difficulty, base.start, base.version)
  s.ranks = [...ranks]
  s.slot = s.nextSlot = slot
  s.hp = maxHP(s)
  if (s.game === 'pier') rearm(s)
  for (let i = 0; i < 300; i++) step(s)
  return s
}

export function catalogue(game) {
  const models = weapons[game].map((w, i) => `
    <button class="model" style="--signal:${w.color}">
      <small>0${i + 1} / ${w.type}</small>
      <img alt="" src="${previewModel(w).toDataURL()}">
      <b>${w.name}</b>
    </button>`).join('')
  const mods = tracks[game].map(([title, desc]) => `
    <button class="mod">
      <b>${title} <span></span></b><small>${desc}</small><i></i>
    </button>`).join('')
  return `<div class="models">${models}</div>
    <div class="bench">
      <div class="viewer">
        <canvas width="640" height="360" role="img"></canvas>
        <button aria-label="Rotate left">‹</button>
        <button aria-label="Rotate right">›</button>
      </div>
      <div class="readout">
        <div id="spec" aria-live="polite"></div>
        <button class="testFire">Test fire</button>
      </div>
    </div>
    <div class="budget">
      <div class="funds" aria-live="polite"></div>
      <button class="undo"></button>
    </div>
    <div class="upgrades">${mods}</div>
    <p class="guide">${game === 'pier' ? 'Shoot' : 'Fly into'} supply diamonds for boosts.
    Stats show game time without boosts. Mods last one run.</p>`
}

export function fitArmoury(popup, base, slot, queue, select, listen, reduced) {
  const { game } = base
  const pier = game === 'pier'
  const ranks = [...base.ranks]
  for (const rank of queue ?? []) ranks[rank]++
  const find = q => popup.querySelector(q)
  const guns = popup.querySelectorAll('.model'), mods = popup.querySelectorAll('.mod')
  const canvas = find('.viewer canvas'), c = canvas.getContext('2d')
  const fire = find('.testFire'), undo = find('.undo')
  const [left, right] = popup.querySelectorAll('.viewer button')
  let turn = 0, frame = 0

  function model() {
    cancelAnimationFrame(frame)
    const w = weapons[game][slot]
    c.clearRect(0, 0, canvas.width, canvas.height)
    c.drawImage(previewModel(w, turn), 64, 14)
    canvas.setAttribute('aria-label', w.name + ' · rotation ' + turn * 360 / views + '°')
    fire.textContent = 'Test fire'
    fire.setAttribute('aria-pressed', false)
    left.hidden = right.hidden = false
  }
  left.onclick = () => { turn = (turn + views - 1) % views; model() }
  right.onclick = () => { turn = (turn + 1) % views; model() }
  fire.onclick = () => {
    if (fire.getAttribute('aria-pressed') === 'true') return model()
    const s = sample(base, slot, ranks)
    listen()
    left.hidden = right.hidden = true
    canvas.setAttribute('aria-label', weapons[game][slot].name + ' test fire')
    fire.textContent = 'Show model'
    fire.setAttribute('aria-pressed', true)
    // Hold for one game second. Reduced motion gets a single resolved shot.
    let begin, elapsed = 0
    function draw(time) {
      if (!popup.open || !canvas.isConnected || document.hidden || !document.hasFocus()) return
      begin ??= time
      const end = Math.min(120, 1 + Math.floor((time - begin) / (1000 * STEP)))
      const shots = s.shots
      while (elapsed < end) {
        const target = s.targets.find(t => !t.neutral && vulnerable(t))
        step(s, { x: target?.x, y: target?.y, fire: true })
        elapsed++
      }
      if (s.shots > shots) sound(weapons[game][slot].tone)
      const still = reduced()
      renderSample(c, s, still)
      if (!still && elapsed < 120) frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
  }

  function refresh() {
    const w = weapons[game][slot]
    const { cadence, values } = spec(base, slot, ranks)
    const points = queue ? credits(base) - queue.length : null
    const units = pier ? ['rounds', 'reload ticks', 'max armour'] : ['ticks / shot', 'roll ticks', 'max hull']
    guns.forEach((b, i) => b.setAttribute('aria-pressed', i === slot))
    find('.bench').style.setProperty('--signal', w.color)
    let reserve = pier ? values[0] + ' rounds' : 'Unlimited'
    if (pier && queue) {
      const loaded = slot === base.slot ? base.ammo : base.clips[slot]
      reserve = (loaded + values[0] - capacity(base, slot)) + '/' + values[0] + ' loaded'
    }
    const pending = queue && base.reload && slot !== base.slot ? ' · Swap after reload' : ''
    find('#spec').innerHTML = `
      <h3>${w.name}</h3><div>${w.detail}</div>
      <b>${w.damage} DMG · ${reserve}${pending}</b>
      <div>${cadence} ticks / shot · ${Math.round(cadence * STEP * 1000)} ms</div>`
    const next = earned(base) < 6 ? ' · Next at ' + nextPoint(base) + ' kills' : ''
    find('.funds').textContent = queue
      ? (ranks.every(n => n === 2) ? 'Fully upgraded' : points + ' mod point' + (points === 1 ? '' : 's')) +
        next + (queue.length ? ' · ' + queue.length + ' queued' : '')
      : 'Preview only · Runs start without mods · First at ' + nextPoint(base) + ' kills, then every ' + spacing(base)
    undo.textContent = queue ? 'Undo last' : 'Reset mods'
    undo.disabled = queue ? !queue.length : !ranks.some(Boolean)
    mods.forEach((b, i) => {
      const full = ranks[i] >= 2
      b.disabled = points === 0 || full
      const next = ranks.map((n, j) => n + (i === j ? 1 : 0))
      const delta = full ? '' : ' → ' + spec(base, slot, next).values[i]
      b.querySelector('span').textContent = ranks[i] + '/2'
      b.querySelector('i').textContent = values[i] + delta + ' ' + units[i]
    })
    model()
  }
  guns.forEach((b, i) => {
    b.onclick = () => {
      slot = i
      select(i)
      sound('select')
      refresh()
    }
  })
  mods.forEach((b, i) => {
    b.onclick = () => {
      if (b.disabled) return
      queue?.push(i)
      ranks[i]++
      refresh()
    }
  })
  undo.onclick = () => {
    if (!queue) ranks.fill(0)
    else if (queue.length) ranks[queue.pop()]--
    refresh()
  }
  refresh()
}
