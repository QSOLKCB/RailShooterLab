"""Capture identical replay frames and probe warning strokes on the final canvas."""
import base64
import os
from pathlib import Path
import sys

baseline = os.environ.get('RSL_BASE')
if baseline:
    sys.path.insert(0, str(Path(baseline) / 'tests'))
from browser import serve, sync_playwright

OUT = Path(__file__).resolve().parents[1] / 'build' / 'visuals' / ('before' if baseline else 'after')
CHECK = """async current => {
  const {pilot} = await import('./src/pilot.js')
  const {demolition} = await import('./src/examples.js')
  const {verify} = await import('./src/tape.js')
  const {render} = await import('./src/view.js')
  const {landing, boltRadius, beamRadius} = await import('./src/sim.js')
  const {drawDock} = await import('./src/dock.js')
  const {drawOrbit} = await import('./src/orbit.js')
  await Promise.all([...document.images].map(img=>img.decode()))
  await document.fonts.ready
  const {a,b} = demolition()
  const shutter = verify(a), burst = verify(b)
  const fleet = verify(pilot('star','Arcade',24,6,{control:(s,i)=>({...i,fire:false})}))
  const eclipse = verify(pilot('star','Arcade',24,6,{
    control:(s,i)=>s.boss ? {...i,x:s.boss.beam ? 640 : 340,y:305,fire:false} : i
  }))
  const dock = verify(pilot('pier')), classic = verify(pilot('pier','Arcade',24,1))
  const canvas = document.createElement('canvas')
  const c = canvas.getContext('2d',{alpha:false,willReadFrequently:true})
  function size(width) {
    canvas.width = width
    canvas.height = width * 9 / 16
  }
  function frame(s, reduced, shake=true) {
    const state = JSON.stringify(s)
    render(c,s,shake,false,reduced)
    if (state !== JSON.stringify(s)) throw Error('Simulation changed')
    return canvas.toDataURL()
  }
  // Each probe is a point on a coloured warning and a point just outside
  // that stroke, in 1280x720 sight coordinates. Include occluded samples.
  function probe(name,s) {
    const samples = []
    function ring({x,y},radius,fraction,rgb,edge) {
      for(let i=0;i<100;i++) {
        const a = 2*Math.PI*(fraction*(i+0.5)/100-0.25)
        const pt = r => [x+r*Math.cos(a),y+r*Math.sin(a)]
        samples.push([pt(radius),pt(radius+edge),rgb])
      }
    }
    if (name==='pump') {
      const t = s.targets.find(t=>t.kind==='H' && t.hp && t.charge>0.68)
      ring(t,t.r+15+(1-t.charge)*10,t.charge,[255,60,33],3.8)
    } else if (name==='belt') {
      const b = s.bolts.find(b=>b.mine)
      ring(landing(s,b),boltRadius,b.p,[255,173,251],3)
    } else if (name==='eclipse') {
      const {x,twin} = s.boss.beam
      if (x!==340 || !twin) throw Error('Lost mirrored lane')
      for (const u of [x,1280-x]) for(const d of [-1,1]) {
        const edge = u+d*beamRadius
        for (let y=265;y<565;y+=3)
          samples.push([[edge,y],[edge+d*4,y],u===x?[255,209,138]:[255,176,223]])
      }
    } else return
    const width = canvas.width, scale = width/1280
    const pixels = c.getImageData(0,0,width,canvas.height).data
    const index = ([x,y]) => (Math.floor(y*scale)*width+Math.floor(x*scale))*4
    let visible = 0, outlined = 0
    for(const [a,b,rgb] of samples) {
      if (rgb.some((v,i)=>Math.abs(pixels[index(a)+i]-v)>65)) continue
      visible++
      if (rgb.every((v,i)=>pixels[index(b)+i]<80)) outlined++
    }
    return [visible,outlined,samples.length]
  }
  const images = {}, stats = {}
  for(const [name,read,tick] of [
    ['pump',shutter,530], ['burst',burst,610], ['shutter',shutter,610],
    ['convoy',verify(pilot('star','Arcade',24,0,{
      control:(s,i)=>({...i,x:640,y:300,fire:false})
    })),490],
    ['belt',fleet,390], ['eclipse',eclipse,5785], ['ride',dock,119], ['classic',classic,340],
  ]) {
    for(const reduced of [false,true]) for(const width of [1280,960]) {
      size(width)
      const id = name+(reduced?'-reduced':'')
      const s = read(tick)
      const png = frame(s,reduced)
      const counts = probe(name,s)
      if (counts) stats[id+'-'+width] = counts
      if (width===1280) images[id] = canvas.toDataURL('image/webp',0.9).split(',')[1]
      if (reduced && frame(s,true,false)!==png) throw Error('Reduced shake at '+id)
      // Evict both scenery layers, resize, rewind and compare lossless pixels.
      read(0)
      size(1600)
      render(c,dock(6760))
      render(c,classic(450))
      size(width)
      if (frame(read(tick),reduced)!==png) throw Error('Repaint drift at '+id+' '+width)
    }
  }
  if (current) {
    // The damage flash and recoil together push the top edge down.
    // No pixel may retain a previous frame under the shifted background.
    for (const width of [960,1280,1600]) {
      size(width)
      const hit = dock(2279)
      function repaint(color) {
        c.fillStyle = color
        c.fillRect(0,0,canvas.width,canvas.height)
        return frame(hit,false)
      }
      if (repaint('#00ff00')!==repaint('#ff00ff'))
        throw Error('Camera shake revealed previous pixels at '+width)
    }
    // A camera pan reuses a sky. Resolution and variant must invalidate it.
    const {backdrop} = await import('./src/paint.js')
    let paints = 0
    function sample(key,x=0) {
      backdrop(c,'skies',key,()=>paints++,x)
    }
    size(1280)
    sample('test-a')
    sample('test-b')
    sample('test-a',5)
    if (paints!==2) throw Error('Lost paired cache hit')
    size(960)
    sample('test-a')
    sample('test-a',5)
    size(1280)
    sample('test-a')
    if (paints!==4) throw Error('Wrong cache size or resolution key')
    size(1920)
    sample('test-large')
    sample('test-large')
    if (paints!==6) throw Error('Oversized scenery retained')
    size(1280)
    for (const [draw,read] of [[drawDock,shutter],[drawOrbit,fleet]]) {
      function background(t,reduced) {
        c.save()
        draw(c,read(t),reduced)
        c.restore()
        return canvas.toDataURL()
      }
      if (background(300,true)!==background(370,true)) throw Error('Reduced scenery moved')
      if (background(300,false)===background(370,false)) throw Error('Full scenery frozen')
    }
  }
  return {images,stats}
}"""

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p, serve() as base:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM'), args=['--disable-gpu'])
        page = browser.new_page(viewport={'width': 1280, 'height': 800})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(base)
        result = page.evaluate(CHECK, not baseline)
        assert not errors, errors
        for name, image in result['images'].items():
            (OUT / (name + '.webp')).write_bytes(base64.b64decode(image))
        for name, counts in result['stats'].items():
            print(name, *counts)
            if not baseline:
                visible, outlined, samples = counts
                assert visible >= samples * 0.95 and outlined >= samples * 0.8, (name, counts)
        browser.close()
