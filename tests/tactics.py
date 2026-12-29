"""Public controls, separated bests and the coordinated example on both distributions."""
import json
import os
import subprocess

from browser import ROOT, OUT, CLOCK, sync_playwright
from review import project, capture


def check(page):
    def click(selector):
        page.locator(selector).evaluate('e => e.click()')

    def download(selector, name):
        with page.expect_download() as event:
            click(selector)
        path = OUT / ('trial-' + name + '.json')
        event.value.save_as(path)
        return json.loads(path.read_text()), path

    key = 'qsol.railshooterlab.1'
    before = {'v4-6-pier-Arcade-100': 9876, 'v5-6-pier-Arcade-100': 99}
    page.evaluate('([k,saved])=>localStorage.setItem(k,JSON.stringify({start:6,saved,muted:true}))', [key, before])
    page.reload()
    page.evaluate('document.fonts.ready')
    assert int(page.locator('#pier output').inner_text()) == 9876
    click('#settings')
    assert page.locator('#tactics').input_value() == 'standard'
    page.select_option('#tactics', 'coordinated')
    click('#options .solid')
    assert 'trial' in page.locator('#preset').inner_text().lower()
    assert int(page.locator('#pier output').inner_text()) == 99
    click('#pier .start')
    page.evaluate('for(let i=0;i<32;i++) pump()')
    click('#pauseBtn')
    assert 'trial' in page.locator('#eyebrow').inner_text().lower()
    click('#options button:has-text("Restart")')
    page.evaluate('for(let n=0;n<32;n++)pump()')
    rect = page.locator('canvas').first.bounding_box()
    page.mouse.move(rect['x'] + rect['width'] * 1135 / 1280, rect['y'] + rect['height'] * 409 / 720)
    page.keyboard.down('z')
    page.evaluate('for(let i=0;i<500&&!document.querySelector("dialog").open;i++)pump()')
    page.keyboard.up('z')
    run, path = download('#options button:has-text("Run JSON")', 'pier')
    assert run['format'].endswith('/5') and run['tactics'] == 'coordinated'
    subprocess.run(['bun', 'tools/replay.js', path], cwd=ROOT, check=True, capture_output=True)
    click('#options button:has-text("Select game")')
    saved = page.evaluate('k=>JSON.parse(localStorage.getItem(k)).saved', key)
    assert saved['v4-6-pier-Arcade-100'] == 9876
    assert saved['v5-6-pier-Arcade-100'] == run['score'] > 99
    page.select_option('#route', '1')
    click('#settings')
    assert page.locator('#tactics').is_disabled()
    click('#options .solid')
    page.select_option('#route', '6')
    assert int(page.locator('#pier output').inner_text()) == 9876
    click('#reviewBtn')
    click('#crossfire')
    assert page.locator('#position').input_value() == '517'
    assert 'Steer now · Right' in page.locator('#laneA .routeNote').inner_text()
    assert 'No horizontal path' in page.locator('#laneB .routeNote').inner_text()
    assert page.locator('.detail svg').count() == 2
    assert 'Coordinated trial' in page.locator('#laneA .meta').inner_text()
    assert page.locator('.detail svg').first.bounding_box()['height'] > 100
    capture(page, 'last-approach')
    events, _ = download('#export', 'events')
    assert events['comparison']['damage'] == 518
    assert events['recordings'][0]['windows'][0]['start'] == 258
    assert events['recordings'][0]['flightPlan']['wait'] == 0
    assert events['recordings'][1]['flightPlan']['path'] is None
    for letter in 'AB':
        run, path = download('#lane' + letter + ' .save', letter)
        subprocess.run(['bun', 'tools/replay.js', path], cwd=ROOT, check=True, capture_output=True)
        assert run['format'].endswith('/5')
    click('#jumps button:has-text("Lock")')
    assert page.locator('#position').input_value() == '306'
    capture(page, 'bomber-lock')
    click('#jumps button:has-text("Launch")')
    assert page.locator('#position').input_value() == '336'
    page.select_option('#kind', 'decision')
    assert 'reserved' in page.locator('#event').text_content()
    page.set_viewport_size(dict(width=390, height=844))
    assert page.evaluate('document.body.scrollWidth<=innerWidth')
    click('#done')
    assert page.evaluate('k=>JSON.parse(localStorage.getItem(k)).saved', key) == saved


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p, project() as base:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM'), args=['--disable-gpu'])
        for url in [base, (ROOT / 'build/RailShooterLab.html').as_uri()]:
            page = browser.new_page(viewport=dict(width=1440, height=1200), reduced_motion='reduce')
            errors = []
            page.on('pageerror', lambda err: errors.append(str(err)))
            page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
            page.on('request', lambda req: errors.append(req.url[:100])
                    if not req.url.startswith((url, 'blob:', 'data:')) else None)
            page.set_default_timeout(6000)
            page.add_init_script(CLOCK)
            if url.startswith('file:'):
                page.context.set_offline(True)
            page.goto(url)
            check(page)
            page.close()
            assert not errors, errors
            print(url.split(':')[0], 'Tactics OK', flush=True)
        browser.close()
