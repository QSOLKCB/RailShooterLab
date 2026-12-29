"""Exercise real playback scheduling, mute, lane selection and local PCM exports."""
import hashlib
import json
import os
from pathlib import Path
import subprocess

from review import CLOCK, OUT, ROOT, capture, project, sync_playwright


PROBE = """
window.starts = []
window.live = new Set()
for (const T of [AudioBufferSourceNode, OscillatorNode]) {
  const start = T.prototype.start, stop = T.prototype.stop
  T.prototype.start = function(...args) {
    const node = this
    starts.push([this.buffer?.length ?? 0, this.playbackRate?.value ?? 0])
    live.add(node)
    node.addEventListener('ended',()=>live.delete(node))
    return start.apply(node,args)
  }
  T.prototype.stop = function(...args) {
    if (!args.length) live.delete(this)
    return stop.apply(this,args)
  }
}
"""


def prior_image(browser, base, root):
    """Show the Sound check inputs at the same tick in the prior UI."""
    page = browser.new_page(viewport=dict(width=1440,height=1240))
    def archived(route):
        path = route.request.url[len(base):] or 'index.html'
        file = root / 'site' / path
        if (root / 'site').resolve() in file.resolve().parents and file.is_file():
            route.fulfill(path=file)
        else:
            route.abort()
    page.route(base + '**', archived)
    page.goto(base)
    page.locator('#reviewBtn').click()
    run = subprocess.check_output(['bun','tools/example.js','sound','A'], cwd=ROOT)
    page.locator('#laneA input').set_input_files(dict(name='sound.json', mimeType='application/json', buffer=run))
    page.locator('#transport').wait_for()
    page.locator('#position').evaluate('e=>{e.value=214;e.dispatchEvent(new Event("input"))}')
    page.evaluate('document.fonts.ready')
    capture(page, 'sound-before')
    page.close()


def check(page, url):
    def click(selector):
        page.locator(selector).evaluate('b=>b.click()')

    def jump(tick):
        page.locator('#position').evaluate('(e,t)=>{e.value=t;e.dispatchEvent(new Event("input"))}', tick)

    def save(selector, path):
        with page.expect_download() as dl:
            click(selector)
        dl.value.save_as(OUT / path)
        return (OUT / path).read_bytes()

    def pump():
        page.evaluate('pump();pump();pump()')

    page.add_init_script(CLOCK)
    page.add_init_script(PROBE)
    page.goto(url)
    page.evaluate('document.fonts.ready')
    click('#reviewBtn')
    click('#soundCheck')
    assert not page.is_checked('#audible')
    click('#toggle')
    pump()
    click('#toggle')
    assert not page.evaluate('starts.length')
    jump(214)
    assert 'Frame 85200' in page.inner_text('#cueReadout')
    click('#prevCue')
    assert page.input_value('#position') == '196'
    click('#nextCue')
    assert page.input_value('#position') == '214'
    click('#audible')
    page.evaluate('settled()')
    capture(page, 'sound-check')
    click('#toggle')
    pump()
    assert page.evaluate('starts.at(-1)') == [4800, 1]
    jump(154)
    assert not page.evaluate('live.size')
    click('#toggle')
    pump()
    page.keyboard.press('m')
    assert not page.evaluate('live.size')
    assert 'muted' in page.inner_text('#monitorStatus')
    n = page.evaluate('starts.length')
    pump()
    assert page.evaluate('starts.length') == n
    click('#toggle')
    jump(214)
    first = save('#wav', 'sound.wav')
    assert len(first) == 960044
    assert hashlib.sha256(first).hexdigest() == 'a658135d3f14f69727f37dc8668948c9f820ed1a36edf1fff2d45a8064ebc910'
    save('#laneA .save', 'sound.json')
    cmd = ['bun', 'tools/sound.js', OUT / 'sound.json']
    assert first == subprocess.check_output(cmd, cwd=ROOT)
    if url.startswith('file:'):
        full = subprocess.check_output([*cmd, '--full'], cwd=ROOT)
        assert len(full) == 44 + (7055 + 120)*1600
        assert int.from_bytes(full[40:44], 'little') == len(full)-44
        assert first[44:] == full[44:len(first)]
        for start, end in [(590, 620), (7054, 7175)]:
            clip = subprocess.check_output([*cmd, str(start), str(end-start)], cwd=ROOT)
            assert full[44+1600*start:44+1600*end] == clip[44:]
        run = json.loads((OUT/'sound.json').read_text())
        run['score'] += 1
        bad = OUT / 'sound-invalid.json'
        bad.write_text(json.dumps(run))
        rejected = subprocess.run(['bun', 'tools/sound.js', bad, '--full'], cwd=ROOT, capture_output=True)
        assert rejected.returncode and not rejected.stdout
    data = json.loads(save('#export', 'sound-events.json'))['recordings'][0]
    assert data['state']['ticks'] == 214
    assert [e['cue'] for e in data['soundtrack'] if e['tick']==214] == ['windup','rapid','miss']
    page.keyboard.press('m')
    page.select_option('#mix', 'classic')
    assert page.is_disabled('#wav')
    jump(154)
    click('#toggle')
    pump()
    assert page.evaluate('starts.some(([size])=>!size)')
    page.evaluate("window.dispatchEvent(new Event('blur'))")
    assert not page.evaluate('live.size')
    assert page.text_content('#toggle') == 'Play'
    page.select_option('#mix','mono')
    page.select_option('#rate','.25')
    click('#toggle')
    pump()
    assert page.evaluate('starts.at(-1)') == [1200, .25]
    click('#toggle')
    assert not page.evaluate('live.size')
    click('#demolition')
    assert not page.is_checked('#audible')
    page.locator('#desk').evaluate('el=>el.open=true')
    jump(600)
    a = save('#wav','vent.wav')
    page.select_option('#mixLane','B')
    b = save('#wav','drum.wav')
    assert '300–899' in page.text_content('#clipRange')
    assert a != b and a[:44+299*1600] == b[:44+299*1600]
    page.evaluate('settled()')
    capture(page, 'sound-drum')
    page.select_option('#sync','A')
    assert page.is_disabled('#mixLane') and page.input_value('#mixLane') == 'A'
    assert a == save('#wav','vent-rewind.wav')
    page.set_viewport_size({'width':390,'height':844})
    page.evaluate('settled()')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    click('#done')
    click('#settings')
    page.select_option('#mixMode','mono')
    click('#options .solid')
    page.reload()
    click('#settings')
    assert page.input_value('#mixMode') == 'mono'
    click('#options .solid')
    click('#star .start')
    page.evaluate('settled()')
    pump()
    assert page.evaluate('starts.at(-1)') == [4800,1]
    page.evaluate('''() => {
      const ctx=[...live][0].context
      Object.defineProperty(ctx, 'state', {value:'interrupted',configurable:true})
      ctx.dispatchEvent(new Event('statechange'))
      delete ctx.state
    }''')
    assert not page.evaluate('live.size')
    pump()
    click('#pauseBtn')
    assert not page.evaluate('live.size')
    print(url.split(':')[0], 'cabinet, Review and WAV OK')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p, project() as base:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),
            args=['--disable-gpu', '--autoplay-policy=no-user-gesture-required'])
        proof = browser.new_page()
        previous = os.environ.get('RSL_COMPARE')
        if previous:
            proof.route(base + 'old-audio.js', lambda route: route.fulfill(
                path=Path(previous)/'site/src/audio.js', content_type='text/javascript'))
        proof.goto(base)
        print(browser.version, proof.evaluate((ROOT/'tests/sound-render.js').read_text(), bool(previous)))
        proof.close()
        if previous:
            prior_image(browser, base, Path(previous))
        for url in [base, (ROOT/'build/RailShooterLab.html').as_uri()]:
            page = browser.new_page(viewport=dict(width=1440,height=1240))
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text) if m.type=='error' else None)
            page.on('request', lambda r: errors.append(r.url[:100])
                    if not r.url.startswith((url,'blob:','data:')) else None)
            page.set_default_timeout(7000)
            if url.startswith('file:'):
                page.context.set_offline(True)
            check(page, url)
            page.close()
            assert not errors, errors
        page = browser.new_page()
        page.add_init_script("Object.defineProperty(window,'AudioContext',{value:undefined})")
        page.add_init_script(CLOCK)
        page.goto(base)
        page.evaluate('''() => {
          for (const id of ['reviewBtn','soundCheck','audible','toggle']) document.getElementById(id).click()
          pump();pump()
        }''')
        assert 'unavailable' in page.inner_text('#monitorStatus')
        assert page.input_value('#position') == '166'
        assert page.is_enabled('#wav')
        browser.close()
