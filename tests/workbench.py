"""Compare Review exports with the headless JSON interface, on HTTP and offline."""
import json
import os
from pathlib import Path
import subprocess

from review import OUT, ROOT, capture, project, sync_playwright

FORMAT = 'railshooterlab.agent/1'


def agent(request):
    output = subprocess.check_output(['bun', 'tools/workbench.js'], cwd=ROOT,
                                     input=json.dumps(request).encode())
    reply = json.loads(output)
    assert reply['ok'], reply
    return reply


def exercise(page, edition):
    def click(q):
        page.locator(q).click()

    def jump(tick):
        page.locator('#position').evaluate("""(e,n)=>{
            e.value=n
            e.dispatchEvent(new Event('input'))
        }""", tick)

    downloads = 0

    def export(selector, name):
        nonlocal downloads
        # Chromium drops rapid bursts of downloads. Space the test in groups
        # of two lanes (run, sample and request for each).
        if downloads and downloads % 6 == 0:
            page.wait_for_timeout(1100)
        downloads += 1
        with page.expect_download() as save:
            click(selector)
        path = OUT / f'agent-{edition}-{name}.json'
        save.value.save_as(path)
        return json.loads(path.read_text())

    def load(run):
        page.locator('#laneA input').set_input_files(dict(
            name='local.json', mimeType='application/json', buffer=json.dumps(run).encode()))
        page.wait_for_function("document.querySelector('#message').textContent!=='Verifying locally…'", polling=20)
        assert page.inner_text('#message') == ''

    def check_lane(index, tick, recipe=True):
        lane = 'AB'[index]
        row = f'.pilotRow:nth-child({index+1})'
        run = export('#lane' + lane + ' .save', lane)
        sample = export(row + ' button:has-text("Sample JSON")', lane+'-sample')
        expected = agent(dict(format=FORMAT, op='inspect', run=run, ticks=[tick]))
        assert sample == expected, sample
        if recipe:
            request = export(row + ' button:has-text("Request JSON")', lane+'-request')
            result = agent(request)['result']
            # Cross-engine trig can change the final bits of aim. Compare each
            # command tick, the first action and the full authoritative summary.
            assert [i[0] for i in run['inputs']] == [i[0] for i in result['run']['inputs']]
            assert result['firstAction']['tick'] == sample['result']['firstAction']['tick']
            assert sample['result']['summary'] == {k: v for k, v in result['run'].items() if k != 'inputs'}
        else:
            assert not page.locator(row + ' button:has-text("Request JSON")').count()
        return run

    page.evaluate('document.fonts.ready')
    original = page.evaluate('JSON.stringify(localStorage)')
    click('#reviewBtn')
    click('#agents')
    click('#trial button')
    assert not page.inner_text('#message')
    assert page.input_value('#position') == '1065'
    assert 'Capacitor' in page.inner_text('.pilotRow:nth-child(2)')
    assert '1455' in page.inner_text('#decision')
    page.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
    if edition == 'http':
        capture(page, 'agent-osprey')
    # Editing an unsent recipe must leave request downloads intact.
    page.locator('#trialSeed').evaluate('e=>e.value=123')
    a = check_lane(0, 1065)
    b = check_lane(1, 1065)
    if edition == 'http':
        for lane, run in zip('AB', (a,b)):
            (OUT / ('agent-baseline-' + lane + '.json')).write_text(json.dumps(run))
    diff = agent(dict(format=FORMAT, op='compare', a=a, b=b))['result']
    assert [diff[k] for k in ('input','state','consequence','damage')] == [1065,1066,1455,11121]
    assert [a['score'], b['score']] == [37080,60840]
    page.select_option('#sync', 'A')
    jump(601)
    click('.pilotRow:nth-child(2) button:first-child')
    assert page.input_value('#sync') == 'B' and page.input_value('#position') == '117'
    check_lane(0, 601)
    check_lane(1, 117)
    page.select_option('#sync', 'both')
    jump(b['ticks'])
    check_lane(0, a['ticks'])
    jump(0)
    check_lane(1, 0)

    page.select_option('#trialGame', 'pier')
    page.select_option('#trialStart', '3')
    page.select_option('#trialMode', 'Arcade')
    page.select_option('#trialRules', '6')
    page.select_option('#trialSlot', '2')
    click('#trial button')
    at = int(page.input_value('#position'))
    assert check_lane(0, at)['format'] == 'railshooterlab.run/6'
    assert check_lane(1, at)['scenery'] == 'pump-station'
    if edition == 'file':
        capture(page, 'agent-pump')
    for w in [320,390,680,844,1061,1280,1440]:
        page.set_viewport_size(dict(width=w,height=844))
        page.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), w
    page.select_option('#trialStart', '6')
    assert page.input_value('#trialRules') == '4'
    assert page.is_disabled('#trialRules option[value="6"]')
    page.select_option('#trialGame', 'star')
    page.select_option('#trialRules', '5')
    page.locator('#trialSeed').evaluate('e=>e.value=4294967295')
    click('#trial button')
    assert check_lane(1, int(page.input_value('#position')))['tactics'] == 'coordinated'
    before = page.inner_text('#pilotRows')
    page.locator('#trialSeed').evaluate('e=>e.value=-1')
    click('#trial button')
    assert page.inner_text('#pilotRows') == before

    click('#laneB .remove')
    legacy = json.loads(subprocess.check_output(['bun','tests/pilot.js','pier','Arcade','1'], cwd=ROOT))
    load(legacy)
    assert page.locator('.pilotRow').count() == 1
    assert check_lane(0, 0, False) == legacy
    click('#agents')
    click('#done')
    click('#reviewBtn')
    assert page.locator('#workbench').is_hidden() and not page.locator('.pilotRow').count()
    assert page.evaluate('JSON.stringify(localStorage)') == original
    print(edition, 'paired requests, independent samples, trials, legacy, layout and storage OK', flush=True)


def before(browser, path):
    page = browser.new_page(viewport={'width':1440,'height':970})
    page.context.set_offline(True)
    page.goto(Path(path).resolve().as_uri())
    page.evaluate('document.fonts.ready')
    page.click('#reviewBtn')
    for lane in 'AB':
        page.locator('#lane' + lane + ' input').set_input_files(OUT / ('agent-baseline-' + lane + '.json'))
        page.wait_for_function("document.querySelector('#message').textContent===''")
    page.locator('#position').evaluate('e=>{e.value=1065;e.dispatchEvent(new Event("input"))}')
    assert page.input_value('#position') == '1065'
    capture(page, 'agent-before')
    page.close()


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with project() as base, sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM'), args=['--disable-gpu'])
        print(browser.version, flush=True)
        for edition, url in [('http',base), ('file',(ROOT/'build/RailShooterLab.html').as_uri())]:
            errors = []
            page = browser.new_page(viewport={'width':1440,'height':970})
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('request', lambda r: errors.append(r.url[:100]) if not r.url.startswith((url,'data:','blob:')) else None)
            if edition == 'file':
                page.context.set_offline(True)
            page.goto(url)
            page.set_default_timeout(6000)
            exercise(page, edition)
            page.close()
            assert not errors, errors
        if 'RSL_COMPARE' in os.environ:
            before(browser, os.environ['RSL_COMPARE'])
        browser.close()
