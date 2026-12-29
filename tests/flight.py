"""Run the four flight comparisons, motion check and matched renders offline."""
import base64
import json
import os
from pathlib import Path
import subprocess

from review import CLOCK, OUT, ROOT, capture, project, sync_playwright

CASES = {
    'sweep': (5825, 5837, 'Climb now', 'No route found'),
    'mirror': (5813, 5837, 'Right now', 'No route found'),
    'mine': (695, 701, 'Right now', 'No route found'),
    'repair': (1239, 1260, 'move now', 'out of reach'),
}

FRAMES = """async ({runs,previous}) => {
  const {render} = await import('./src/view.js')
  const {verify} = await import('./src/tape.js')
  const {inputAt} = await import('./src/inspect.js')
  const old = previous ? await import('./previous/view.js') : null
  await Promise.all([...document.images].map(img=>img.decode()))
  await document.fonts.ready
  const canvas=document.createElement('canvas')
  const c=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
  const labels=[],draw=c.fillText.bind(c)
  c.fillText=(label,...args)=>{labels.push(label);draw(label,...args)}
  const sheets={}
  let samples=0
  for (const [name,renderer] of [['before',old?.render],['after',render]]) {
    if (!renderer) continue
    const sheet=document.createElement('canvas')
    sheet.width=960
    sheet.height=1620
    canvas.width=1280
    canvas.height=720
    for (const [i,[id,tick]] of [['mine',390],['mine',700],['repair',1259]].entries()) {
      const run=runs[id].tape
      const s=verify(run)(tick),before=JSON.stringify(s)
      renderer(c,s,false,false,false,inputAt(run,tick-1))
      if(JSON.stringify(s)!==before) throw Error('render changed state')
      sheet.getContext('2d').drawImage(canvas,0,i*540,960,540)
    }
    sheets[name]=sheet.toDataURL('image/webp',.93).split(',')[1]
  }
  for (const [id,{tape,input,impact}] of Object.entries(runs)) {
    const read=verify(tape)
    for(const width of [960,1280])for(const reduced of [true,false]){
      canvas.width=width
      canvas.height=width*9/16
      function frame(tick) {
        labels.length=0
        const s=read(tick),before=JSON.stringify(s)
        render(c,s,true,false,reduced,inputAt(tape,tick-1))
        if(JSON.stringify(s)!==before) throw Error('render changed flight')
        const scale=width/1280
        const pixel=(x,y)=>c.getImageData(Math.floor(x*scale),Math.floor(y*scale),1,1).data
        const hull=pixel(s.x,s.y+136)
        if(hull[0]<210||hull[2]<190)throw Error('lost hull dot at '+id+tick)
        if(tick===impact-1) {
          const next={mine:'EVADE  MINE 0.01s',repair:'REPAIR  0.01s',sweep:'EVADE  0.01s',mirror:'EVADE  0.01s'}
          if(!labels.includes(next[id]))throw Error('bad timer '+id+' '+labels.join(' / '))
        }
        return canvas.toDataURL()
      }
      for(const tick of [input,input+1,impact-1,impact,impact+1]){
        const first=frame(tick)
        read(0)
        if(first!==frame(tick))throw Error('rewind changed frame')
        samples++
      }
    }
  }
  return {sheets,samples}
}"""


def example(scene):
    return json.loads(subprocess.check_output(['bun', 'tools/example.js', scene, 'A'], cwd=ROOT))


def check(page, url):
    def click(selector):
        page.locator(selector).evaluate('button=>button.click()')
        page.evaluate('settled()')

    def at(tick):
        assert int(page.input_value('#position')) == tick

    def export():
        with page.expect_download() as item:
            click('#export')
        return json.loads(item.value.path().read_bytes())

    page.add_init_script(CLOCK)
    page.goto(url)
    page.evaluate("""localStorage.setItem('qsol.railshooterlab.1',
        JSON.stringify({muted:true,saved:{star:1234}}))""")
    page.reload()
    page.evaluate('document.fonts.ready')
    before = page.evaluate('JSON.stringify(localStorage)')
    click('#reviewBtn')
    click('#fly')
    for name, (start, impact, early, late) in CASES.items():
        click('[data-flight='+name+']')
        at(impact-1)
        assert not page.is_checked('#audible')
        assert early in page.locator('.scope').first.inner_text()
        assert late in page.locator('.scope').last.inner_text()
        if name in ('sweep', 'mine'):
            capture(page, 'flight-'+name)
        click('#next')
        at(impact)
        data = export()
        assert data['comparison']['input'] == start
        a, b = data['recordings']
        assert a['flight'] and 'trail' not in a
        if name == 'repair':
            assert a['state']['score'] - b['state']['score'] == 400
        elif name == 'mine':
            assert a['state']['hp'] == b['state']['hp'] + 1
        else:
            assert a['state']['shield'] and not b['state']['shield']
        click('#jumps button:has-text("Steer")')
        at(start)
        click('#match')
        at(start)
        same = export()
        assert same['comparison']['input'] is None
        a, b = same['recordings']
        assert a['state'] == b['state'] and a['flight'] == b['flight']
        assert 'Reduced' in page.inner_text('#laneB .name')
        click('#jumps button:has-text("Last step")')
        at(impact-1)
        assert page.evaluate("""() => {
          const png = id=>document.querySelector(id+' canvas').toDataURL()
          return png('#laneA')!==png('#laneB') && png('.scope:first-child')===png('.scope:last-child')
        }""")
        if name == 'mirror':
            capture(page, 'flight-motion')
        click('#match')
        at(impact-1)
        click('#next')
        click('#prev')
        click('#next')
        at(impact)
        assert export() == data
        page.select_option('#sync', 'B')
        assert page.locator('.scope').count() == 1
        page.select_option('#leg', index=1)
        assert 'Peak projectiles' in page.inner_text('#legStats')
        assert page.input_value('#position') == '90'
        page.select_option('#sync', 'both')
    click('[data-flight=sweep]')
    page.select_option('#leg', label='A · 5688 · Sweep')
    at(5688)
    assert '0/149 warning ticks outside · clear' in page.inner_text('#legStats')
    click('#legMarks button:has-text("End")')
    at(5837)
    click('#overlay')
    click('#jumps button:has-text("Last step")')
    assert 'Climb to hull y' in page.inner_text('#laneA .routeNote')
    for width in [390, 844, 960, 1280]:
        page.set_viewport_size(dict(width=width,height=800))
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), width
    click('#laneB .remove')
    legacy = subprocess.check_output(['bun','tests/pilot.js','star','Arcade','1'], cwd=ROOT)
    page.locator('#laneA input').set_input_files(dict(name='local.json', mimeType='application/json', buffer=legacy))
    page.wait_for_function("document.querySelector('#laneA .meta').textContent.includes('run/1')",polling=20)
    click('#envelope summary')
    assert page.locator('#leg option').filter(has_text='Wave').count() == 12
    click('#pierExample')
    assert not page.is_visible('#sorties') and not page.is_visible('#envelope')
    click('#done')
    assert before == page.evaluate('JSON.stringify(localStorage)')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    previous = os.environ.get('RSL_COMPARE')
    runs = {key: dict(tape=example(key), input=v[0], impact=v[1]) for key,v in CASES.items()}
    with sync_playwright() as p, project() as base:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--disable-gpu'])
        print(browser.version,flush=True)
        for url in [base, (ROOT/'build/RailShooterLab.html').as_uri()]:
            page = browser.new_page(viewport=dict(width=1450,height=1160))
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text) if m.type=='error' else None)
            page.on('request', lambda r: errors.append(r.url[:100])
                    if not r.url.startswith((url,'blob:','data:')) else None)
            if url.startswith('file:'):
                page.context.set_offline(True)
            else:
                if previous:
                    sources = {base+'previous/'+f.name:f for f in (Path(previous)/'site/src').glob('*.js')}
                    page.route(base+'previous/*.js',lambda r:r.fulfill(path=sources[r.request.url],
                                                                         content_type='text/javascript'))
                page.goto(base)
                results = page.evaluate(FRAMES, dict(runs=runs,previous=bool(previous)))
                print(results['samples'],'rewound frames matched',flush=True)
                for name, content in results['sheets'].items():
                    (OUT / ('flight-'+name+'.webp')).write_bytes(base64.b64decode(content))
            page.set_default_timeout(9000)
            check(page, url)
            page.close()
            assert not errors, errors
            print(url.split(':')[0], 'flight controls, motion, diagnostics, legacy and storage OK',flush=True)
        browser.close()
