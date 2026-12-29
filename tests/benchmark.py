"""Measure fixed simulation windows, including Canvas 2D readback. No vsync or display claims."""
import base64
import json
import os
from pathlib import Path
import platform
import subprocess
import sys

# Use exactly the same driver and windows on an archived checkout.
if 'RSL_BASE' in os.environ:
    sys.path.insert(0, str(Path(os.environ['RSL_BASE']) / 'tests'))
from browser import ROOT, serve, sync_playwright

BENCH = """async runs => {
  async function load(path, visuals) {
    const {reader} = await import(path+'tape.js')
    const {render} = await import(path+'view.js')
    // Earlier renderers emitted 26 streaks per non-fuel explosion.
    const sparks = visuals ? (await import(path+'blast.js')).sparksPerBlast : () => 26
    return measure(reader, render, sparks)
  }
  const current = await load('./src/', runs.visuals)
  const previous = runs.compare ? await load('./previous/', runs.compare.visuals) : null
  // Alternate which build goes first on every tick. Each yield is
  // outside the timed region. Keep the single-checkout report compatible.
  for (let i=0; ; i++) {
    let a,b
    if (previous && i%2===0) a=previous.next()
    b=current.next()
    if (previous && i%2===1) a=previous.next()
    if (previous && a.done!==b.done) throw Error('Benchmark windows disagree')
    if (b.done) return previous ? {before:a.value, after:b.value} : b.value
  }
  function* measure(reader, render, sparksPerBlast) {
    const now = () => performance.now()
    const stats = samples => {
      samples.sort((a,b)=>a-b)
      return [0.5,0.95,0.99,1].map(p=>+samples[Math.ceil(samples.length*p)-1].toFixed(3))
    }
    const results = {}
    const blank = {dx:0,dy:0,guard:false,bomb:false,reload:false,fire:false}
    const idle = {...runs.star,inputs:[[0,blank]]}
    const swap = {...runs.pier,inputs:Array.from({length:40},(_,i)=>[18*i,{...blank,slot:i%4}])}
    const firing = run => ({...run,inputs:swap.inputs.map(([t,i])=>[t,{...i,fire:true}])})
    for (const [name,run,begin,count=1] of [
      ['dock',runs.pier,6760], ['walker',runs.pier,4670], ['formation',idle,490],
      ['warden',runs.pier,2008], ['breaker',runs.pier,7770],
      ['citadel',runs.star,5720], ['parallax',runs.star,12175],
      ['eclipse',runs.star,18700], ['blasts',runs.star,2230], ['switch',swap,240],
      ['pair',runs.star,18700,2],
      ...(runs.mine ? [['mine',runs.mine,598], ['minePair',runs.mine,598,2],
        ['ring',runs.repair,1160], ['crossing',runs.mirror,5730]] : []),
      ['hand',firing(runs.pier),240], ['wing',firing(runs.star),240],
      ['handPair',firing(runs.pier),240,2], ['wingPair',firing(runs.star),240,2],
      ['approach',runs.pier,24], ['ice',{...idle,start:6},320],
      ...(runs.A ? [['tank',runs.A,470], ['burst',runs.B,590], ['shutter',runs.A,620]] : []),
    ]) {
      const views=Array.from({length:count},()=>{
        const canvas=document.createElement('canvas')
        canvas.width=count===1?1280:960
        canvas.height=canvas.width*9/16
        return {c:canvas.getContext('2d',{alpha:false}),read:reader(run)}
      })
      const sim=[],draw=[],frame=[]
      let bolts=0,targets=0,effects=0,sparks=0
      for (let i=-12;i<120;i++) {
        yield
        const start=now()
        for (const v of views) v.s=v.read(begin+i)
        const rendered=now()
        for (const {s,c} of views) {
          render(c,s)
          c.getImageData(0,0,1,1)
        }
        const stop=now()
        if (i<0) continue
        sim.push(rendered-start)
        draw.push(stop-rendered)
        frame.push(stop-start)
        const {s}=views[0]
        bolts=Math.max(bolts,s.bolts.length)
        targets=Math.max(targets,s.targets.filter(t=>t.hp&&t.age>=0).length)
        effects=Math.max(effects,s.effects.length)
        sparks=Math.max(sparks,s.effects.filter(e=>e.kind==='explosion'&&!e.fuel).length*sparksPerBlast(s.effects))
      }
      results[name]={frame:stats(frame),sim:stats(sim),draw:stats(draw),bolts,targets,effects,sparks}
    }
    const read=reader(runs.star),seeks=[]
    read(runs.star.ticks)
    for(let i=0;i<100;i++){
      yield
      const start=now()
      read(19500-i*130)
      seeks.push(now()-start)
    }
    results.reverse=stats(seeks)
    return results
  }
}"""

HERE = Path(__file__).resolve().parents[1]


def pump_prefix(lane, version):
    # Reuse exactly the same controls on the archived standard simulation.
    # Only copy the input prefix, never the trial's score or completion fields.
    run = json.loads(subprocess.check_output(['bun', 'tools/example.js', 'demolition', lane], cwd=HERE))
    prefix = {key: run[key] for key in ('game', 'mode', 'speed', 'start')}
    if version == '6':
        prefix['scenery'] = run['scenery']
    prefix.update(format='railshooterlab.run/' + version, ticks=740,
                  inputs=[row for row in run['inputs'] if row[0] < 740])
    return prefix


if __name__ == '__main__':
    runs = {g: json.loads(subprocess.check_output(['bun', 'tests/pilot.js', g], cwd=ROOT))
            for g in ['pier', 'star']}
    runs['visuals'] = (ROOT / 'site/src/blast.js').exists()
    if os.environ.get('RSL_FLIGHT'):
        for name in ['mine', 'repair', 'mirror']:
            runs[name] = json.loads(subprocess.check_output(['bun', 'tools/example.js', name, 'A'], cwd=HERE))
    pump = os.environ.get('RSL_PUMP')
    if pump:
        assert pump in ('4', '6')
        runs.update({lane: pump_prefix(lane, pump) for lane in 'AB'})
    with sync_playwright() as p, serve() as base:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),
                                    args=['--disable-gpu', '--enable-precise-memory-info'])
        page = browser.new_page(viewport={'width': 1280, 'height': 800})
        if 'RSL_COMPARE' in os.environ:
            # Same assets and page, isolated module graphs and bitmap caches.
            previous = Path(os.environ['RSL_COMPARE']) / 'site'
            for asset in (ROOT / 'site/assets').glob('*'):
                if asset.is_file():
                    assert (previous / 'assets' / asset.name).read_bytes() == asset.read_bytes(), asset
            sources = {base + 'previous/' + f.name: f for f in (previous / 'src').glob('*.js')}
            runs['compare'] = {'visuals': (previous / 'src/blast.js').exists()}
            page.route(base + 'previous/*.js', lambda route: route.fulfill(
                path=sources[route.request.url], content_type='text/javascript'))
        page.goto(base)
        page.evaluate('document.fonts.ready')
        session = page.context.new_cdp_session(page)

        def heap():
            session.send('HeapProfiler.collectGarbage')
            return session.send('Runtime.getHeapUsage')['usedSize']

        before = heap()
        results = page.evaluate(BENCH, runs)
        warm = heap()
        repeat = page.evaluate(BENCH, runs)
        report = dict(version=browser.version, system=platform.platform(),
                      heap=[before, warm, heap()], first=results, repeat=repeat)
        if pump:
            report['pumpRules'] = int(pump)
            image = page.evaluate("""async run => {
                const {reader} = await import('./src/tape.js')
                const {render} = await import('./src/view.js')
                const canvas = document.createElement('canvas')
                canvas.width=1280
                canvas.height=720
                render(canvas.getContext('2d'),reader(run)(530),false)
                return canvas.toDataURL('image/webp',0.9).split(',')[1]
            }""", runs['A'])
            out = HERE / 'build/browser-checks'
            out.mkdir(parents=True, exist_ok=True)
            (out / f'pump-rules-{pump}.webp').write_bytes(base64.b64decode(image))
        print(json.dumps(report))
        browser.close()
