"""Qualify reports on the public UI. All inputs and observations here are synthetic."""
import json
import os

from review import CLOCK, ROOT, OUT, capture, pilot, project, sync_playwright


def present(page, url, engine, errors):
    # WebKit rejects even file: navigations in offline mode. Reject network
    # requests at the context boundary there, including accidental subresources.
    def allow(route):
        if route.request.url.startswith((url, 'data:', 'blob:')):
            route.continue_()
        else:
            errors.append(route.request.url[:100])
            route.abort()

    page.context.route('**/*', allow)
    if url.startswith('file:') and engine != 'webkit':
        page.context.set_offline(True)
    page.on('response', lambda r: errors.append(r.url[:100]) if r.status >= 400 else None)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:180]) if m.type == 'error' else None)
    page.set_default_timeout(12000)
    page.goto(url)
    page.evaluate("Promise.all([document.fonts.ready, ...Array.from(document.images, i=>i.decode())])")


def exercise(page, screenshots):
    def click(q):
        page.locator(q).evaluate('b=>b.click()')

    def load(id, run):
        page.locator('#lane'+id+' input').set_input_files(dict(
            name='test.json', mimeType='application/json', buffer=json.dumps(run).encode()))
        page.wait_for_function("document.querySelector('#message').textContent!=='Verifying locally…'", polling=20)
        return page.inner_text('#message')

    def save(n=0):
        with page.expect_download() as download:
            page.locator('#sheets form').nth(n).locator('button').first.evaluate('b=>b.click()')
        # Read the download from Playwright's temporary context.
        return json.loads(download.value.path().read_text())

    stored = 'JSON.stringify(localStorage)'
    original = page.evaluate(stored)
    click('#reviewBtn')
    click('#agents')
    click('#trial button')
    click('#playtests > summary')
    assert not page.locator('#sheets input').count()
    a, b = save(), save(1)
    assert a['origin'] == b['origin'] == 'pilot'
    assert a['replay']['moved48'] == dict(count=9, medianTicks=30)
    assert b['replay']['moved48'] == dict(count=10, medianTicks=13.5)
    assert b['replay']['firstPurchase'] == 1066
    assert b['selfReport'] is b['frameIntervalsMs'] is None
    page.select_option('#sync', 'A')
    click('#sheets form:nth-child(2) button:has-text("Warning")')
    assert page.input_value('#sync') == 'B'
    assert int(page.input_value('#position')) == b['windows'][0]['start']
    click('#agents')
    click('#pierExample')
    example = save()
    assert example['origin'] == 'example'
    assert 'inputs' not in example['summary']
    pos = next(n for n,w in enumerate(example['windows']) if w['guardInput'] == 2004)
    page.select_option('#sheets form:first-child select', str(pos))
    page.select_option('#sheets form:nth-child(2) select', str(pos))
    assert '+291' in page.inner_text('#sheets form:nth-child(2)')
    click('#sheets form:first-child button:has-text("Guard")')
    assert page.input_value('#position') == '2004'
    click('#sheets form:first-child button:has-text("Protected")')
    assert page.input_value('#position') == '2013'
    if screenshots:
        page.evaluate('window.scrollTo(0,document.querySelector("#lanes").offsetTop-4)')
        page.evaluate('settled()')
        capture(page, 'playtest-pair')

    click('#laneB .remove')
    assert not load('A', pilot('pier', 1))
    click('#sheets details summary')
    page.select_option('[name=control]', 'Touch')
    for name, value in [('reactionMs', '325.5'), ('beforePx', '0'), ('missedWarnings', '2')]:
        page.locator('[name='+name+']').fill(value)
    assert page.locator('#sheets form').evaluate('f=>f.checkValidity()')
    assert 'Incompatible' in load('B', pilot('star'))
    assert 'Run JSON' in load('A', example)
    assert not load('B', pilot('pier', 1))
    report = save()
    assert report['origin'] == 'import' and report['replay']['initialWeapon'] is None
    assert report['selfReport'] == dict(control='Touch', reactionMs=325.5, beforePx=0, missedWarnings=2)
    assert save(1)['selfReport'] is None
    for w in (320, 390, 680, 1080, 1440):
        page.set_viewport_size({'width': w, 'height': 960})
        page.evaluate('settled()')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), w
    assert not load('A', pilot('pier', 1))
    assert save()['selfReport'] is None
    click('#done')
    assert page.evaluate(stored) == original

    # A short loss under a driven clock. Resume must exclude all paused time.
    click('#station')
    click('#measureFrames')
    click('#options button')
    click('#pier .start')
    page.evaluate('pump();pump();pump()')
    click('#pauseBtn')
    page.evaluate('for(let n=0;n<100;n++)pump()')
    click('#options button:first-child')
    page.evaluate('for(let n=0;n<1000&&!document.querySelector("dialog").open;n++)pump()')
    click('#options button:has-text("Review")')
    report = save()
    assert report['origin'] == 'cabinet'
    assert report['selfReport'] is None
    timing = report['frameIntervalsMs']
    assert timing['median'] == timing['max'] == 100, timing
    assert timing['count'] == (report['summary']['ticks']+11)//12, timing
    assert timing['over120'] == 0
    page.reload()
    click('#station')
    assert not page.is_checked('#measureFrames')
    print('paired warning navigation, local reports, imports and live RAF clock OK', flush=True)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    engine = os.environ.get('RSL_ENGINE', 'chromium')
    with project() as base, sync_playwright() as p:
        options = dict(executable_path=os.environ.get('CHROMIUM'), args=['--disable-gpu']) if engine == 'chromium' else {}
        browser = getattr(p, engine).launch(**options)
        for url in (base, (ROOT/'build/RailShooterLab.html').as_uri()):
            print(engine, browser.version, url.split(':')[0], flush=True)
            page = browser.new_page(viewport=dict(width=1440, height=1000))
            page.add_init_script(CLOCK)
            errors = []
            present(page, url, engine, errors)
            exercise(page, engine == 'chromium' and url == base)
            page.context.close()
            assert not errors, errors
        browser.close()
