"""Matched boss frames, phase navigation and the six one-tick comparisons."""
import base64
import json
import os
from pathlib import Path
import subprocess

from review import CLOCK, OUT, ROOT, capture, project, sync_playwright

NAMES = ['The Warden', 'Kiln Walker', 'Icebreaker', 'The Citadel', 'Parallax', 'Eclipse']
IMPACTS = [2149, 5249, 8132, 6233, 12678, 19242]

FRAMES = """async ({runs, previous}) => {
  const {verify} = await import('./src/tape.js')
  const {render} = await import('./src/view.js')
  const {inspect} = await import('./src/inspect.js')
  const old = previous ? await import('./previous/view.js') : null
  await Promise.all([...document.images].map(img => img.decode()))
  await document.fonts.ready
  const canvas = document.createElement('canvas')
  const c = canvas.getContext('2d', {alpha:false, willReadFrequently:true})
  const sheets = {}
  let samples = 0
  for(const [game,run] of Object.entries(runs)) {
    const {seek, encounters} = inspect(run)
    const ticks = game === 'pier' ? [2113, 5190, 8108] : [5801,12246,19206]
    for (const [version, renderer] of [['before',old?.render],['after',render]]) {
      if(!renderer) continue
      const sheet = document.createElement('canvas')
      sheet.width = 960
      sheet.height = 1620
      canvas.width = 1280
      canvas.height = 720
      ticks.forEach((tick,i)=>{
        const s = seek(tick)
        if(s.act !== i || !s.boss) throw Error('Incorrect portrait')
        const state = JSON.stringify(s)
        renderer(c,s,false,false,false)
        if (JSON.stringify(s)!==state) throw Error('Renderer changed state')
        sheet.getContext('2d').drawImage(canvas,0,i*540,960,540)
      })
      sheets[game+'-'+version] = sheet.toDataURL('image/webp',.92).split(',')[1]
    }
    const fresh = verify(run)
    const labels = []
    const fillText = c.fillText.bind(c)
    c.fillText = (label,...args) => { labels.push(label); fillText(label,...args) }
    function draw(s, reduced) {
      labels.length = 0
      const state = JSON.stringify(s)
      render(c,s,true,false,reduced)
      if (JSON.stringify(s)!==state) throw Error('Rendering changed the recording')
      if (s.boss) {
        const core = s.targets.find(t=>!t.side)
        if (!labels.some(t=>t.startsWith(core.shielded ? 'CORE LOCKED' : 'CORE OPEN')))
          throw Error('HUD shield mismatch at '+s.ticks)
        for (const port of ['A','B','C'].slice(0,s.targets.length-1))
          if (!labels.includes(port)) throw Error('Missing component')
      }
      if (s.end?.won && (!labels.includes('CORE DOWN') || labels.includes('EVADE')))
        throw Error('Post-victory warning')
      return canvas.toDataURL()
    }
    for(const f of encounters) {
      const attack = f.attacks.find(a=>a.impact)
      for(const width of [960,1280]) for(const reduced of [false,true]) {
        canvas.width = width
        canvas.height = width*9/16
        for(const n of [f.entry,attack.start,attack.impact-1,attack.impact,
            ...f.ports.map(p=>p.tick),f.open-1,f.open,f.hit,f.down-1,f.down]) {
          const first = draw(fresh(n), reduced)
          seek(0)
          if (first !== draw(seek(n),reduced)) throw Error('Rewind mismatch at '+n)
          samples++
        }
      }
    }
    if(game==='pier') {
      const reload = seek(5145)
      draw(reload,true)
      if (!reload.reload || !labels.includes('SHOCKWAVE') || !labels.includes('HOLD COVER'))
        throw Error('Slam lost during reload')
      draw(seek(8108),true)
      if (!labels.includes('B · SECOND SHOT')) throw Error('Lost follow-up')
    }
    c.fillText = fillText
  }
  return {sheets,samples}
}"""


def check(page, url):
    def click(selector):
        page.locator(selector).evaluate('b=>b.click()')

    def jump(label):
        page.locator('#phases button, #impacts button').filter(has_text=label).first.evaluate('b=>b.click()')
        return int(page.input_value('#position'))

    def export():
        with page.expect_download() as download:
            click('#export')
        return json.loads(download.value.path().read_bytes())

    page.add_init_script(CLOCK)
    page.goto(url)
    page.evaluate('document.fonts.ready')
    page.evaluate("localStorage.setItem('qsol.railshooterlab.1',JSON.stringify({muted:true, saved:{pier:1234}}))")
    page.reload()
    original = page.evaluate('JSON.stringify(localStorage)')
    click('#reviewBtn')
    for i, name in enumerate(NAMES):
        click('#guardians')
        buttons = page.locator('#roster section button')
        assert buttons.count() == 6
        buttons.nth(i).evaluate('b=>b.click()')
        assert name in page.inner_text('#roster [aria-pressed=true]')
        assert name in page.inner_text('#encounter option:checked')
        assert not page.is_checked('#audible')
        page.evaluate('settled()')
        if i == 4:
            capture(page, 'guardian-tour')
        last = jump('Last lock')
        assert jump('Core open') == last + 1
        assert jump('Core hit') > last + 1
        assert jump('Final hit') > last + 1
        assert jump('Warning') < jump('Impact')
        if i == 3:
            page.select_option('#attack', index=2)
            assert jump('Stopped') == 6445
            assert '6503' in page.inner_text('#lead')
        click('#roster .solid')
        assert int(page.input_value('#position')) == IMPACTS[i]
        assert name in page.inner_text('#decision')
        page.evaluate('settled()')
        if i == 2:
            capture(page, 'guardian-pair')
        data = export()
        a, b = data['recordings']
        assert data['comparison']['input'] == IMPACTS[i] - (9 if i < 3 else 1)
        assert a['encounters'][i % 3]['name'] == name
        if i in (3,4):
            assert a['state']['shield'] and not b['state']['shield']
        else:
            assert a['state']['hp'] == b['state']['hp'] + 1
        click('#chapters summary')
        page.select_option('#sync','B')
        assert page.inner_text('#encounter option:checked') == 'B · ' + name
        jump('Arrival')
        click('#toggle')
        page.evaluate('pump();pump()')
        jump('Last lock')
        assert page.text_content('#toggle') == 'Play'
    click('#guardians')
    page.select_option('#encounter', index=2)
    assert 'Icebreaker' in page.inner_text('#roster [aria-pressed=true]')
    for width in [390, 844, 960, 1280]:
        page.set_viewport_size(dict(width=width,height=844 if width==390 else 720))
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), width
    # A failed replacement keeps the tour. A good legacy import replaces
    # it and exposes that format's one-state delay in the phase controls.
    def load(data):
        page.locator('#laneA input').set_input_files(
            dict(name='test.json', mimeType='application/json', buffer=data))
        page.wait_for_function("document.querySelector('#message').textContent!=='Verifying locally…'",polling=20)

    load(b'{}')
    assert page.is_visible('#roster')
    load(subprocess.check_output(['bun','tests/pilot.js','pier','Arcade','1'],cwd=ROOT))
    assert not page.locator('#roster').count()
    click('#chapters summary')
    last = jump('B out')
    assert jump('Core open') == last + 1
    click('#done')
    assert page.evaluate('JSON.stringify(localStorage)') == original
    print(url.split(':')[0], 'six defences, both lanes, rewind, legacy and storage OK')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    previous = os.environ.get('RSL_COMPARE')
    runs = {g: json.loads(subprocess.check_output(
        ['bun','tools/example.js','guardians',g], cwd=ROOT)) for g in ['pier', 'star']}
    with sync_playwright() as p, project() as base:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--disable-gpu'])
        print(browser.version)
        for url in [base, (ROOT/'build/RailShooterLab.html').as_uri()]:
            page = browser.new_page(viewport=dict(width=1450,height=1240))
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text) if m.type=='error' else None)
            page.on('request', lambda r: errors.append(r.url[:90])
                    if not r.url.startswith((url,'blob:','data:')) else None)
            if url.startswith('file:'):
                page.context.set_offline(True)
            else:
                if previous:
                    sources = {base+'previous/'+f.name:f for f in (Path(previous)/'site/src').glob('*.js')}
                    page.route(base+'previous/*.js',lambda r:r.fulfill(path=sources[r.request.url],
                                                                         content_type='text/javascript'))
                page.goto(base)
                results = page.evaluate(FRAMES,dict(runs=runs,previous=bool(previous)))
                print(results['samples'],'matched frames')
                for name, content in results['sheets'].items():
                    (OUT / ('guardian-'+name+'.webp')).write_bytes(base64.b64decode(content))
            page.set_default_timeout(8000)
            check(page, url)
            page.close()
            assert not errors, errors
        browser.close()
