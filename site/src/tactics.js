// Opt-in run/5 only. Timings are in 120 Hz simulation ticks, never wall time.
export const tactics = {
  Recruit: { spacing: 42, separation: 78, lock: 42, lead: 18, reaction: 36 },
  Arcade:  { spacing: 32, separation: 66, lock: 30, lead: 30, reaction: 24 },
  Expert:  { spacing: 22, separation: 54, lock: 18, lead: 42, reaction: 12 },
}

export function decision(s, t, action, data = {}) {
  s.decisions.push({ action, source: t.kind, lane: t.lane ?? t.slot, ...data })
}

// Schedule only before the charge starts. Leave an announced shot, open
// plate and the VTOL's follow-up untouched. Equal bids use dock lane order.
export function dockReady(s, t) {
  if (!t.intent) {
    const gap = tactics[s.difficulty].spacing
    const due = s.ticks + Math.ceil(t.period * 120 - 1e-10) - 1
    const reserved = []
    for (const other of s.targets) {
      if (!other.hp || !other.intent || other === t) continue
      reserved.push(other.intent.fireAt)
      if (other.kind === 'V') reserved.push(other.intent.fireAt + 46)
    }
    let delay = 0, best = -1
    for (let extra = 0; extra <= gap * 2; extra++) {
      let distance = gap
      for (const at of reserved) {
        distance = Math.min(distance, Math.abs(due + extra - at))
        if (t.kind === 'V') distance = Math.min(distance, Math.abs(due + extra + 46 - at))
      }
      if (distance > best) {
        delay = extra
        best = distance
      }
      if (distance === gap) break
    }
    t.intent = { start: s.ticks + delay, fireAt: due + delay }
    decision(s, t, 'reserve', { ...t.intent, delay })
  }
  return s.ticks >= t.intent.start
}

// After a non-lethal impact, lean out of the firing line and return.
// No dodge on the triggering shot, while committed, or on boss components.
export function react(s, t) {
  if (s.boss || t.breakAt != null) return
  if (t.kind === 'wing') {
    if (t.shot - t.age < 1.05) return
  } else if (!['H', 'R'].includes(t.kind) || t.charge >= 0.5) return
  t.breakAt = s.ticks
  t.sideStep = (t.x < 640 ? -1 : 1) * (t.kind === 'wing' ? 48 : 31)
  decision(s, t, 'break', { x: t.x, y: t.y, offset: t.sideStep })
}

export function offset(s, t) {
  if (t.breakAt == null) return 0
  const age = s.ticks - t.breakAt
  return age >= 48 ? 0 : t.sideStep * Math.sin(Math.PI * age / 48) ** 2
}

export const specialist = t => t.kind === 'lancer' || t.kind === 'bomber'

// Schedule a full wind-up, allowing bounded overlap when an attacker is
// leaving. Only the route and already-reserved slots enter this decision.
export function reserve(s, t, project) {
  const lead = Math.ceil((t.shot - t.age) * 120 - 1e-10)
  if (lead > 78) return
  const { separation, lock } = tactics[s.difficulty]
  const nominal = s.ticks + 78
  let fireAt = nominal
  for (const other of s.targets) {
    if (other.hp && other.intent) fireAt = Math.max(fireAt, other.intent.fireAt + separation)
  }
  fireAt = Math.min(fireAt, nominal + separation)
  let launch = project(s, t, fireAt - s.ticks)
  // Do not delay a volley past its last reachable launch position.
  if (!launch && fireAt !== nominal) {
    fireAt = nominal
    launch = project(s, t, 78)
  }
  if (!launch) {
    t.withdraw = true
    decision(s, t, 'withdraw')
    return
  }
  const delay = fireAt - nominal
  t.intent = { start: s.ticks + delay, lockAt: fireAt - lock, fireAt, launch }
  decision(s, t, 'reserve', { ...t.intent, delay })
}
