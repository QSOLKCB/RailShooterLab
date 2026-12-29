// OfflineAudioContext proof. Pin only the test's Classic random stream and
// schedule the previous voices at the same individual cue times.
async previous => {
  const { soundCheck } = await import('./src/examples.js')
  const { inspect } = await import('./src/inspect.js')
  const { mix } = await import('./src/mix.js')
  const { soundtrack: plan } = inspect(soundCheck())
  const original = window.AudioContext, random = Math.random
  async function render(mode, sampleRate, start, count) {
    const ctx = new OfflineAudioContext(2, sampleRate * count / 120, sampleRate)
    Object.defineProperty(ctx,'state',{value:'running'})
    window.AudioContext = function() { return ctx }
    let seed = 1983
    Math.random = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0) / 4294967296)
    const source = mode === 'baseline' ? './old-audio.js' : './src/audio.js?' + mode + sampleRate
    const { audio, sound, playTicks } = await import(source)
    audio(true)
    if (mode === 'baseline') {
      let now = 0
      Object.defineProperty(ctx,'currentTime',{get:()=>now})
      for (const name of ['createOscillator','createBufferSource']) {
        const make = ctx[name].bind(ctx)
        ctx[name] = () => {
          const node = make(), begin = node.start.bind(node)
          node.start = () => begin(now)
          return node
        }
      }
      for (const e of plan) if (e.classic && e.tick > start && e.tick <= start + count) {
        now = (e.tick - start - 1) / 120
        sound(e.classic)
      }
    } else playTicks(plan, start, start + count, 1, false, mode)
    return ctx.startRendering()
  }

  function stats(buffer) {
    let peak = 0, sum = 0
    for (let c = 0; c < 2; c++) for (const x of buffer.getChannelData(c)) {
      peak = Math.max(peak, Math.abs(x))
      sum += x*x
    }
    if (!(peak > 0 && peak < 1)) throw Error('Invalid render')
    return { peak, rms: Math.sqrt(sum / (buffer.length * 2)) }
  }
  try {
    const classic = await render('classic',48000,154,120)
    let classicMaxError = 0
    if (previous) {
      const base = await render('baseline',48000,154,120)
      for (let c = 0; c < 2; c++) {
        const b = base.getChannelData(c)
        const data = classic.getChannelData(c)
        const i = data.findIndex((v,i)=>v!==b[i])
        const diff = data.reduce((peak,v,i)=>Math.max(peak,Math.abs(v-b[i])),0)
        classicMaxError = Math.max(classicMaxError, diff)
        if (diff>1e-6) throw Error('Classic voice drift '+i+' '+data[i]+' '+b[i]+' '+diff)
      }
    }
    const cabinet = await render('combat',48000,154,120)
    const reference = mix(plan,154,274)
    for (let c = 0; c < 2; c++) {
      const ch = cabinet.getChannelData(c)
      if (!ch.every((v,i)=>Math.abs(v - reference[2*i+c]*0.48/32768)<1e-6))
        throw Error('Cabinet differed from reference mix')
    }
    const resampled = await render('combat',44100,154,120)
    return { previous, classicMaxError, classic: stats(classic), combat: stats(cabinet), resampled: stats(resampled) }
  } finally {
    window.AudioContext = original
    Math.random = random
  }
}
