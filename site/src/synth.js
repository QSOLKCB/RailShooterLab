// Local 48 kHz effects. Integer phase, interpolated noise and squared
// envelopes adapted from Demolab's src/{dsp,foundry}.rs. See NOTICE.
import { rate } from './combat.js'

// Each layer gives wave, start and end Hz, length in ms, signed PCM
// amplitude, optional delay and attack in ms. Separate transients from tails.
const patches = {
  shot:    [['grit',12000,1300,63,7900], ['tone',285,54,174,8400], ['noise',4100,870,48,3900,57]],
  rapid:   [['grit',9400,3600,36,6100], ['tri',365,94,83,6900], ['tone',2200,950,26,2300,19]],
  scatter: [['noise',9600,780,216,9400], ['tone',149,32,305,9100], ['grit',5300,630,130,3900,93]],
  rail:    [['tri',2380,328,98,5600], ['grit',12300,900,93,5100], ['tone',760,49,410,7400,14]],
  laser:   [['tone',1210,245,116,6100], ['tone',1231,307,102,3700,9]],
  fan:     [['tri',670,120,142,5600], ['tone',920,340,101,4200,11], ['tone',1130,620,87,3500,24]],
  arc:     [['grit',7800,2500,81,5400], ['tone',1900,145,207,7100], ['tri',800,2200,65,2900,54]],
  plasma:  [['tone',445,54,385,8300,0,6], ['motor',217,33,365,6500], ['noise',3400,170,164,4200,58]],

  windup:  [['tone',860,1580,119,8600,0,3], ['tone',1330,1870,94,7500,102,2]],
  lock:    [['tri',1660,882,117,8200], ['tone',1690,1170,96,6500,84]],
  alarm:   [['tri',1200,470,249,10800], ['tri',1260,390,320,10800,214]],
  incoming:[['grit',11200,3470,80,7900], ['tone',700,129,120,6100]],
  mine:    [['motor',590,150,420,9000], ['tone',1400,1900,138,6900,65]],
  beam:    [['noise',12500,600,310,7300], ['tri',520,87,337,7000]],
  damage:  [['tri',390,65,358,10900], ['grit',8900,650,172,7000]],
  block:   [['grit',8400,1200,91,6800], ['tone',315,120,144,6300]],
  hit:     [['tri',655,270,64,5400], ['grit',8700,2100,51,3800]],
  optic:   [['tone',1360,2780,113,9000], ['tone',2070,2960,72,4200,56]],
  plate:   [['grit',12800,3400,89,4800], ['tri',2260,1440,165,7100]],
  miss:    [['tri',190,75,63,3500]],
  locked:  [['tri',236,159,150,5200], ['tri',233,130,107,3800,78]],
  reload:  [['grit',6800,520,64,6100], ['grit',8100,2800,48,6700,72], ['tone',490,860,72,4200,70]],
  roll:    [['noise',410,3800,360,5900,0,40], ['tone',122,735,380,5400,0,20]],
  heal:    [['tone',366,1520,310,6600,0,12], ['tone',925,1840,189,2900,66]],
  upgrade: [['tri',320,1320,291,6000], ['tone',1810,2110,130,3100,104]],
  select:  [['grit',7200,1450,34,4000], ['tone',525,755,69,4900]],
  won:     [['tone',343,1260,630,8200,0,18], ['noise',4900,890,375,3100]],
  lost:    [['motor',248,37,680,9700], ['noise',3900,180,420,3800]],
  boss:    [['motor',82,149,755,7900,0,51], ['tri',188,284,619,3600,70,95]],
  exposed: [['noise',8400,270,190,4800], ['tone',1570,460,218,6300], ['tone',515,1790,232,6100,148]],

  surf:    [['noise',660,1600,975,2000,0,227], ['noise',206,75,931,2800,0,146]],
  engine:  [['motor',92,72,986,1670,0,125], ['noise',420,820,950,1780,0,197]],
  thrust:  [['noise',319,2200,272,2780,0,35], ['motor',88,173,281,1840,0,13]],
  bolt:    [['tone',518,167,107,2900]],
  blast:   [['noise',5000,250,290,5400], ['motor',142,38,342,5100]],
  nova:    [['noise',12040,150,622,8600], ['motor',208,31,713,8900], ['tone',1200,97,330,5300,72]],
  crack:   [['grit',10240,1310,155,7600], ['tri',740,310,180,4400]],
  tank:    [['grit',11300,980,143,7100], ['noise',3100,450,641,6900], ['motor',162,35,451,7200]],
  drum:    [['tone',168,59,540,8500], ['noise',1630,126,696,7200], ['grit',5780,580,111,4900,75]],
  vent:    [['noise',12300,1550,430,7500], ['tone',1810,233,219,4700]],
}

const bank = new Map()
export const names = Object.keys(patches)
function tone(phase) {
  const x = phase & 32767
  const y = x * (32768 - x) >> 13
  return phase & 32768 ? -y : y
}
function triangle(phase) {
  return 32767 - 2 * Math.abs((phase & 65535) - 32768)
}

function layer(pcm, seed, [wave, from, to, ms, level, delay = 0, attack = 1]) {
  const n = ms * 48
  function noise() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return (seed >>> 16) - 32768
  }
  let phase = 0, a = noise(), b = noise()
  for (let i = 0; i < n; i++) {
    let y
    if (wave === 'tone') y = tone(phase)
    else if (wave === 'tri') y = triangle(phase)
    else if (wave === 'motor') y = (5 * tone(phase) + 3 * tone(2 * phase) + 2 * triangle(3 * phase)) / 10
    else {
      const t = wave === 'grit' ? Math.min(65536, phase * 4) : phase
      y = a + (b - a) * t / 65536
    }
    const env = Math.min(1, i / (attack * 48), (n - 1 - i) / (n * 0.87))
    pcm[delay * 48 + i] += Math.trunc(y * level * env * env / 32768)
    phase += Math.floor((from * (n - i) + to * i) * 65536 / (n * rate))
    if (phase >= 65536) {
      phase -= 65536
      a = b
      b = noise()
    }
  }
}

// Cache one immutable mono voice per local patch. No tape or device data
// enters a seed. All discontinuous noise sources have independent streams.
export function voice(id) {
  if (!Object.hasOwn(patches, id)) throw Error('Unknown combat cue')
  if (!bank.has(id)) {
    const layers = patches[id]
    const frames = 48 * Math.max(...layers.map(l => l[3] + (l[5] ?? 0)))
    const pcm = new Int16Array(frames)
    let seed = 1983
    for (const ch of id) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619)
    layers.forEach((l, i) => layer(pcm, seed + i, l))
    bank.set(id, pcm)
  }
  return bank.get(id)
}
