"""Play the Pump Station fork through browser inputs and verify both recordings."""
import base64
import json
import os
import subprocess

from browser import CLOCK, OUT, ROOT, sync_playwright
from review import capture, project


def check(page, touch):
    def click(selector):
        page.locator(selector).evaluate('e => e.click()')

    def download(selector, name):
        with page.expect_download() as event:
            click(selector)
        path = OUT / ('pump-' + name + '.json')
        event.value.save_as(path)
        if name != 'events':
            subprocess.run(['bun', 'tools/replay.js', path], cwd=ROOT, check=True, capture_output=True)
        return json.loads(path.read_text())

    def pump(count):
        page.evaluate('n=>{for(let i=0;i<n;i++)pump()}', count)

    def shot(x, y):
        bounds = page.locator('#cabinet canvas').bounding_box()
        press = page.touchscreen.tap if touch else page.mouse.click
        press(bounds['x'] + x * bounds['width'] / 1280, bounds['y'] + y * bounds['height'] / 720)

    def jump(tick):
        page.locator('#position').evaluate('(e,n)=>{e.value=n;e.dispatchEvent(new Event("input"))}', tick)

    key = 'qsol.railshooterlab.1'
    bests = {'v4-3-pier-Arcade-100': 123, 'v5-3-pier-Arcade-100': 456, 'v4-3-star-Arcade-100': 789}
    page.evaluate('([k,saved])=>localStorage.setItem(k,JSON.stringify({start:3,saved,muted:true}))', [key, bests])
    page.reload()
    page.evaluate('document.fonts.ready')
    click('#settings')
    page.select_option('#tactics', 'demolition')
    click('#options .solid')
    assert int(page.locator('#pier output').inner_text()) == 0
    assert int(page.locator('#star output').inner_text()) == 789
    if not touch:
        click('#star .start')
        page.evaluate('for(let n=0;n<900&&!document.querySelector("dialog").open;n++)pump()')
        assert download('#options button:has-text("Run JSON")', 'star')['format'].endswith('/4')
        click('#options button:has-text("Select game")')
    click('#pier .start')
    pump(26)
    shot(520, 451)
    pump(3)
    shot(520, 451)
    pump(3)
    click('#pauseBtn')
    assert 'demolition' in page.locator('#eyebrow').inner_text().lower()
    pump(10)
    click('#options .solid')
    pump(1)
    shot(325, 441)
    page.evaluate('for(let n=0;n<450&&!document.querySelector("dialog").open;n++)pump()')
    played = download('#options button:has-text("Run JSON")', 'touch' if touch else 'mouse')
    assert played['format'].endswith('/6')
    assert played['crackTick'] < played['ruptureTick'] < played['ventTick'] < played['blockTick']
    assert played['ventTick'] - played['ruptureTick'] < 96 and played['burstTick'] is None
    click('#options button:has-text("Select game")')
    assert int(page.locator('#pier output').inner_text()) == played['score'] > 0
    bests['v6-3-pier-Arcade-100'] = played['score']
    page.select_option('#route', '6')
    click('#settings')
    assert page.locator('#tactics option[value="demolition"]').is_disabled()
    assert page.locator('#tactics').input_value() == 'standard'
    click('#options .solid')
    page.select_option('#route', '3')
    assert int(page.locator('#pier output').inner_text()) == 123
    click('#reviewBtn')
    click('#demolition')
    assert page.locator('#position').input_value() == '600'
    assert 'Raised' in page.locator('#laneA .machinery').inner_text()
    assert 'Burst' in page.locator('#laneB .machinery').inner_text()
    events = download('#export', 'events')
    assert events['comparison']['first']['scenery'] == 600
    assert events['comparison']['damage'] == 727
    assert events['recordings'][0]['state']['pump']['ventTick'] == 600
    burst = next(e for e in events['recordings'][1]['events'] if e['label'].startswith('Pressure drum burst'))
    assert [(t['kind'], t['damage']) for t in burst['targets']] == [('H', 3), ('S', 0)]
    page.select_option('#kind', 'fuel')
    assert 'Pressure drum burst' in page.locator('#event').text_content()
    click('#jumps button:has-text("Last input")')
    assert page.locator('#position').input_value() == '599'
    assert 'Last vent input 599' in page.locator('#laneA .detail').inner_text()
    for tick in [269, 290, 530, 599, 600, 610, 727]:
        jump(tick)
        canvas = page.locator('#laneB canvas')
        pixels = canvas.evaluate('e=>e.toDataURL()')
        jump(900)
        jump(0)
        jump(tick)
        assert canvas.evaluate('e=>e.toDataURL()') == pixels
        if not touch:
            if tick == 610:
                capture(page, 'valve-comparison')
            data = canvas.evaluate('e=>e.toDataURL("image/webp", 0.91).split(",")[1]')
            (OUT / f'pump-{tick}.webp').write_bytes(base64.b64decode(data))
    a = download('#laneA .save', 'A')
    b = download('#laneB .save', 'B')
    assert a['blockTick'] == 727 and b['burstTick'] == 600
    for run, failed in [(b, False), (dict(b, burstTick=601), True)]:
        page.locator('#laneB input').set_input_files(dict(
            name='pump.json', mimeType='application/json', buffer=json.dumps(run).encode()))
        page.wait_for_function("document.querySelector('#message').textContent!=='Verifying locally…'", polling=20)
        message = page.locator('#message').inner_text()
        assert ('burstTick' in message if failed else not message), message
        jump(600)
        assert 'Burst' in page.locator('#laneB .machinery').inner_text()
    page.set_viewport_size(dict(width=390, height=844))
    assert page.evaluate('document.body.scrollWidth<=innerWidth')
    click('#done')
    assert page.evaluate('k=>JSON.parse(localStorage.getItem(k)).saved', key) == bests


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p, project() as base:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM'), args=['--disable-gpu'])
        for url in [base, (ROOT / 'build/RailShooterLab.html').as_uri()]:
            touch = url.startswith('file:')
            page = browser.new_page(viewport=dict(width=1440, height=1150), has_touch=touch,
                                    reduced_motion='reduce' if touch else 'no-preference')
            errors = []
            page.on('pageerror', lambda err: errors.append(str(err)))
            page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
            page.on('request', lambda req: errors.append(req.url[:100])
                    if not req.url.startswith((url, 'blob:', 'data:')) else None)
            page.set_default_timeout(6000)
            page.add_init_script(CLOCK)
            if touch:
                page.context.set_offline(True)
            page.goto(url)
            check(page, touch)
            page.close()
            assert not errors, errors
            print(url.split(':')[0], 'Pump Station OK', flush=True)
        browser.close()
