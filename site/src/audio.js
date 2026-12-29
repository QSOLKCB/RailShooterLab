// Short game effects only. No samples, streams or timers.
const tones = {
  rapid: [305, 66, 0.09, 0.14, 'square'],
  scatter: [148, 24, 0.28, 0.26, 'triangle'],
  rail: [1180, 47, 0.34, 0.17, 'sawtooth'],
  fan: [610, 92, 0.15, 0.09, 'square'],
  arc: [1800, 180, 0.18, 0.1, 'sine'],
  plasma: [325, 62, 0.36, 0.17, 'sawtooth'],
  hit: [570, 235, 0.074, 0.105, 'triangle'],
  plate: [1830, 570, 0.17, 0.09, 'square'],
  miss: [166, 72, 0.065, 0.055, 'sine'],
  locked: [270, 192, 0.18, 0.09, 'sawtooth'],
  optic: [960, 2170, 0.105, 0.14, 'sine'],
  upgrade: [320, 1440, 0.36, 0.16, 'triangle'],
  alarm: [470, 115, 0.6, 0.17, 'square'],
  laser: [890, 128, 0.12, 0.075, 'sawtooth'],
  shot: [215, 45, 0.18, 0.24, 'triangle'],
  blast: [123, 22, 0.32, 0.29, 'sawtooth'],
  vent: [1620, 180, 0.27, 0.11, 'triangle'],
  damage: [320, 43, 0.32, 0.13, 'square'],
  block: [780, 83, 0.16, 0.12, 'triangle'],
  reload: [370, 850, 0.13, 0.12, 'square'],
  roll: [115, 610, 0.41, 0.1, 'sine'],
  heal: [280, 1010, 0.3, 0.14, 'sine'],
  won: [340, 1380, 0.61, 0.13, 'triangle'],
  lost: [260, 49, 0.62, 0.14, 'triangle'],
  select: [490, 680, 0.08, 0.09, 'sine'],
}
let context, master, noise
export function audio(on) {
  if (!globalThis.AudioContext) return
  if (!context && on) {
    context = new AudioContext()
    master = context.createGain()
    master.connect(context.destination)
    noise = context.createBuffer(1, context.sampleRate * 0.4, context.sampleRate)
    const samples = noise.getChannelData(0)
    for (let j = 0; j < samples.length; j++) samples[j] = Math.random() * 2 - 1
  }
  if (!context) return
  if (on && ['suspended', 'interrupted'].includes(context.state))
    context.resume().catch(() => {})
  master.gain.value = on ? 0.48 : 0
}
export function sound(id) {
  if (!context || !master.gain.value || !tones[id]) return
  const [from, to, duration, volume, wave] = tones[id],
    now = context.currentTime
  const env = context.createGain()
  env.gain.setValueAtTime(volume, now)
  env.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  env.connect(master)
  const osc = context.createOscillator()
  osc.type = wave
  osc.frequency.value = from
  osc.frequency.exponentialRampToValueAtTime(to, now + duration)
  osc.connect(env)
  osc.start()
  osc.stop(now + duration)
  if (['shot', 'scatter', 'rail', 'rapid', 'blast', 'block'].includes(id)) {
    const source = context.createBufferSource()
    source.buffer = noise
    source.connect(env)
    source.start()
    source.stop(now + duration)
  }
}
