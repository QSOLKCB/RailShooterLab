"""Qualify the public Review controls over project-relative HTTP and offline file URLs."""
import base64
from contextlib import contextmanager
from functools import partial
from http.server import ThreadingHTTPServer
import json
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from threading import Thread

from browser import CLOCK, OUT, ROOT, Static, sync_playwright


@contextmanager
def project():
    with TemporaryDirectory() as temp:
        (Path(temp) / 'RailShooterLab').symlink_to(ROOT / 'site', target_is_directory=True)
        with ThreadingHTTPServer(('127.0.0.1', 0), partial(Static, directory=temp)) as server:
            Thread(target=server.serve_forever, daemon=True).start()
            try:
                yield f'http://127.0.0.1:{server.server_port}/RailShooterLab/'
            finally:
                server.shutdown()


def capture(page, name):
    session = page.context.new_cdp_session(page)
    data = session.send('Page.captureScreenshot', dict(format='webp', quality=88))
    (OUT / (name + '.webp')).write_bytes(base64.b64decode(data['data']))
    session.detach()


def pilot(game, version=4):
    code = f"""import {{pilot}} from './tests/pilot.js'
    console.log(JSON.stringify(pilot('{game}','Arcade',24,{int(version == 1)},{{version:{version}}})))"""
    return json.loads(subprocess.check_output(['bun', '-e', code], cwd=ROOT))


def review(page):
    def click(q):
        page.locator(q).evaluate('b=>b.click()')

    def load(lane, run, error=None):
        data = run if isinstance(run, bytes) else json.dumps(run).encode()
        page.locator('#lane' + lane + ' input').set_input_files(
            dict(name='local.json', mimeType='application/json', buffer=data))
        page.wait_for_function("document.querySelector('#message').textContent!=='Verifying locally…'", polling=20)
        message = page.locator('#message').inner_text()
        assert (error in message if error else not message), message

    def jump(n):
        page.locator('#position').evaluate('(e,n)=>{e.value=n;e.dispatchEvent(new Event("input"))}', n)

    def export(q, name):
        with page.expect_download() as download:
            click(q)
        path = OUT / name
        download.value.save_as(path)
        return json.loads(path.read_text())

    page.evaluate("""localStorage.setItem('qsol.railshooterlab.1',JSON.stringify({
        saved:{'v4-0-pier-Arcade-100':12345},muted:true,shake:false}))""")
    page.reload()
    page.evaluate('document.fonts.ready')
    original = page.evaluate('JSON.stringify(localStorage)')
    click('#reviewBtn')
    for game, impact in [('pier', 2013), ('star', 1483)]:
        click('#' + game + 'Example')
        assert page.locator('#position').input_value() == str(impact)
        assert '✓' in page.locator('#laneB .meta').inner_text()
        capture(page, game + '-comparison')
        click('#overlay')
        click('#prev')
        assert page.locator('#laneA .detail').is_visible()
        assert str(impact - 2) in page.locator('#laneA .detail').inner_text()
        click('#next')
        diagnostics = export('#export', game + '-events.json')
        assert diagnostics['comparison']['damage'] == impact
        for lane, item in zip('AB', diagnostics['recordings']):
            path = game + '-' + lane + '.json'
            run = export('#lane' + lane + ' .save', path)
            actual = json.loads(subprocess.check_output(['bun', 'tools/replay.js', OUT / path], cwd=ROOT))
            assert actual == item['summary']
            assert run['ticks'] == actual['ticks']
            assert item['state']['ticks'] == impact
        click('#overlay')
        page.select_option('#sync', 'A')
        click('#rewind')
        assert 'T 0 ' in page.locator('#laneA .telemetry').inner_text()
        assert f'T {impact} ' in page.locator('#laneB .telemetry').inner_text()
        page.select_option('#sync', 'both')
        page.select_option('#rate', '.25')
        click('#toggle')
        page.evaluate('pump();pump();pump()')
        click('#toggle')
        assert page.locator('#position').input_value() == '6'
        click('#toggle')
        page.evaluate("window.dispatchEvent(new Event('blur'))")
        assert page.locator('#toggle').inner_text().lower() == 'play'
        page.select_option('#kind', 'damage')
        click('#later')
        assert 'Damage' in page.locator('#now').text_content()
        page.evaluate("""() => {
          const pos=document.querySelector('#position')
          for (let j=0;j<40;j++) {
            pos.value=j*1987%pos.max
            pos.dispatchEvent(new Event('input'))
          }
        }""")
        jump(72000)
        assert 'held at end' in page.locator('#now').text_content()
        assert all('END' in t for t in page.locator('.telemetry').all_text_contents())
        for width, height in [(390, 844), (844, 390), (1280, 720), (1440, 1024)]:
            page.set_viewport_size(dict(width=width, height=height))
            assert page.evaluate('document.body.scrollWidth<=innerWidth')
            if width > 680:
                y = page.locator('#lanes canvas').evaluate_all('cs=>cs.map(c=>c.getBoundingClientRect().y)')
                assert abs(y[0] - y[1]) < 1, (width, y)

    before = page.locator('#lanes').inner_text()
    star = pilot('star')
    for run, error in [(b'', 'non-empty'), (b'{', 'Invalid JSON'), (dict(star, score=42), 'score'),
                       (dict(star, ticks=72001), '72,000'), (pilot('pier'), 'Incompatible'),
                       (dict(star, weapon='<img src="https://invalid.invalid/">'), 'weapon')]:
        load('B', run, error)
        assert page.locator('#lanes').inner_text() == before
    page.evaluate("""() => {
        const dt=new DataTransfer()
        dt.items.add(new File([new Uint8Array(16*1024*1024+1)],'oversize.json'))
        document.querySelector('#laneA').dispatchEvent(new DragEvent('drop',{dataTransfer:dt}))
    }""")
    page.wait_for_function("document.querySelector('#message').textContent.includes('16 MiB')", polling=20)
    assert page.locator('#lanes').inner_text() == before
    click('#laneB .remove')
    for version in [1, 2, 3, 5, 4]:
        for game in ['pier', 'star']:
            run = pilot(game, version)
            load('A', run)
            jump(run['ticks'])
            assert f'run/{version}' in page.locator('#laneA .meta').text_content()
            assert str(run['score']) + ' pts' in page.locator('#laneA .telemetry').text_content()
    page.evaluate("""run => {
        const dt=new DataTransfer()
        dt.items.add(new File([JSON.stringify(run)],'twin.json'))
        document.querySelector('#laneB').dispatchEvent(new DragEvent('drop',{dataTransfer:dt}))
    }""", star)
    page.wait_for_function("document.querySelector('#decision').textContent.includes('Identical')", polling=20)
    assert not export('#export', 'twins.json')['comparison']['first']
    click('#laneB .remove')
    long_run = subprocess.check_output(['bun', 'tests/marathon.js'], cwd=ROOT)
    load('A', long_run)
    jump(72000)
    assert '72000 END' in page.locator('#laneA .telemetry').text_content()
    click('#done')
    assert page.evaluate('JSON.stringify(localStorage)') == original
    assert int(page.locator('#pier output').inner_text()) == 12345
    for _ in range(3):
        click('#pier .start')
        page.evaluate('pump();pump()')
        page.keyboard.press('Escape')
        page.get_by_role('button', name='Restart').evaluate('b=>b.click()')
        page.keyboard.press('Escape')
        page.get_by_role('button', name='Select game').evaluate('b=>b.click()')
    assert page.evaluate('JSON.stringify(localStorage)') == original

    # Pause with the first boss active. Input after resume must start on
    # exactly the same boundary despite the intervening animation frames.
    click('#pier .start')
    page.evaluate('pump()')
    page.evaluate('inputs=>drive(inputs,0,1920)', {str(t): i for t, i in pilot('pier')['inputs']})
    page.keyboard.press('Escape')
    assert 'warden' in page.locator('#eyebrow').inner_text().lower()
    page.evaluate('for(let n=0;n<30;n++)pump()')
    page.get_by_role('button', name='Resume').evaluate('b=>b.click()')
    page.keyboard.down('Space')
    page.evaluate('pump();pump()')
    page.keyboard.up('Space')
    page.evaluate("for(let n=0;n<750&&!document.querySelector('dialog').open;n++)pump()")
    run = export('#options button:has-text("Run JSON")', 'boss-pause.json')
    assert next(t for t, i in run['inputs'] if i['guard']) == 1920
    subprocess.run(['bun', 'tools/replay.js', OUT / 'boss-pause.json'], cwd=ROOT, check=True, capture_output=True)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p, project() as base:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM'), args=['--disable-gpu'])
        for url in [base, (ROOT / 'build/RailShooterLab.html').as_uri()]:
            page = browser.new_page(viewport=dict(width=1440, height=1024), reduced_motion='reduce')
            errors = []
            page.on('pageerror', lambda err: errors.append(str(err)))
            page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
            page.on('request', lambda req: errors.append(req.url[:100])
                    if not req.url.startswith((url, 'blob:', 'data:')) else None)
            page.on('response', lambda res: errors.append(res.url[:100]) if res.status >= 400 else None)
            page.set_default_timeout(6000)
            page.add_init_script(CLOCK)
            if url.startswith('file:'):
                page.context.set_offline(True)
            page.goto(url)
            review(page)
            page.close()
            assert not errors, errors
            print(url.split(':')[0], 'Review OK', flush=True)
        browser.close()
