"""Replay and display each Foundry slot. Optionally compare a local pinned reference."""
import base64
import hashlib
import json
import os
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parents[1]
baseline = os.environ.get('RSL_BASE')
if baseline:
    sys.path.insert(0, str(Path(baseline) / 'tests'))
from browser import CLOCK, ROOT, serve, sync_playwright

OUT = HERE / 'build/armoury' / ('before' if baseline else 'after')


def reference(root):
    # Use only the pinned Python handoff from the documented local archive.
    sys.path.insert(0, str(HERE / 'tools'))
    from foundry import PARTS, generate
    assert generate(root) == (HERE / 'site/src/foundry-data.js').read_bytes()
    handoff = root / 'handoff/002A/model.py'
    source = handoff.read_bytes()
    if hashlib.sha256(source).hexdigest() != '6ea82de0e1a7ea3d5a8f7beb3c66626c1a91d1dd9bdab5a60c82660fd49c8740':
        raise ValueError('Use the pinned Foundry handoff')
    # Load exactly the verified bytes, without putting an external
    # directory on the module search path or reading cached bytecode.
    namespace = {'__file__': str(handoff)}
    exec(compile(source, str(handoff), 'exec'), namespace)
    colours, parse = namespace['colours'], namespace['parse']
    result = {}
    for key, groups in PARTS.items():
        art = json.loads((root / 'art' / (key + '.json')).read_text())
        result[art['model']] = [[int(colours[role], 16), rings]
                                for group in groups.split() for row in art['parts'][group]
                                for role, rings in parse(row)]
    return result


def controls(browser, url, game, offline):
    page = browser.new_page(viewport={'width': 1280, 'height': 800}, has_touch=True,
                            reduced_motion='reduce' if offline else 'no-preference')
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    if offline:
        page.context.set_offline(True)
        page.on('request', lambda r: errors.append(r.url) if r.url.startswith('http') else None)
    page.add_init_script(CLOCK)
    page.goto(url)
    page.evaluate("document.fonts.ready.then(()=>settled())")
    find = page.locator
    find('#'+game+' .locker').tap()
    assert 'Preview only' in find('.funds').text_content()
    bench = find('.viewer canvas')
    def pixels():
        return bench.evaluate('c=>c.toDataURL()')

    for i in range(4):
        find('.model').nth(i).tap()
        initial = pixels()
        find('[aria-label="Rotate right"]').tap()
        assert pixels() != initial
        find('[aria-label="Rotate left"]').press('Enter')
        assert pixels() == initial
        find('.testFire').tap()
        page.evaluate('pump()')
        shot = pixels()
        assert shot != initial
        page.evaluate('for (let i=0;i<12;i++)pump()')
        end = pixels()
        assert (shot == end) == offline
        page.evaluate('pump()')
        assert end == pixels()
        find('.testFire').tap()
        assert pixels() == initial
    storage = page.evaluate('JSON.stringify(localStorage)')
    for i in range(3):
        card = find('.mod').nth(i)
        card.tap()
        card.tap()
        assert card.is_disabled()
    assert page.evaluate('JSON.stringify(localStorage)') == storage
    assert ('8 rounds' if game == 'pier' else '35 ticks / shot') in find('#spec').text_content()
    find('.undo').tap()
    assert find('.mod:enabled').count() == 3
    find('.mod').first.tap()
    find('.testFire').tap()
    page.evaluate('pump()')
    find('.model').first.tap()
    reset = pixels()
    page.evaluate('pump()')
    assert pixels() == reset
    for w,h in [(320,640), (390,844), (568,320), (740,360), (1280,720)]:
        page.set_viewport_size({'width': w, 'height': h})
        page.evaluate('settled()')
        assert find('dialog').evaluate('el=>el.scrollWidth<=el.clientWidth+1'), (game,w)
        if w == 390:
            page.screenshot(path=OUT / f'{game}-touch.png')
    find('.testFire').tap()
    page.evaluate('pump()')
    find('#options .solid').tap()
    page.evaluate('pump();pump()')
    assert find('canvas').count() == 1
    page.keyboard.press('u')
    assert find('.mod span').all_text_contents() == ['0/2']*3
    assert find('.undo').is_disabled()
    assert '0 mod points' in find('.funds').text_content()
    find('.testFire').tap()
    page.evaluate('pump()')
    page.keyboard.press('Escape')
    page.evaluate('pump()')
    assert find('canvas').count() == 1
    assert not errors, errors
    print('offline' if offline else 'HTTP', game, 'controls OK')
    page.context.close()


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    parts = reference(Path(os.environ['RSL_FOUNDRY'])) if 'RSL_FOUNDRY' in os.environ else None
    with sync_playwright() as p, serve() as base:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM'), args=['--disable-gpu'])
        page = browser.new_page(viewport={'width': 1280, 'height': 800})
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))
        page.goto(base)
        data = page.evaluate((HERE / 'tests/armoury-frames.js').read_text(),
                             dict(reference=parts, current=not baseline))
        for game, result in data.items():
            (OUT / f'{game}.webp').write_bytes(base64.b64decode(result['sheet']))
            (OUT / f'{game}-volley.webp').write_bytes(base64.b64decode(result['volley']))
            print(game, result['stats'])
            page.locator(f'#{game} .locker').click()
            page.locator('.model').nth(2).click()
            png = page.locator('dialog').screenshot(path=OUT / f'{game}.png')
            encoded = page.evaluate("""async src => {
                const img = new Image()
                img.src = 'data:image/png;base64,' + src
                await img.decode()
                const c = document.createElement('canvas')
                c.width = img.width
                c.height = img.height
                c.getContext('2d').drawImage(img,0,0)
                return c.toDataURL('image/webp',0.94).split(',')[1]
            }""", base64.b64encode(png).decode())
            (OUT / f'{game}-menu.webp').write_bytes(base64.b64decode(encoded))
            page.locator('.close').click()
        assert not errors, errors
        if not baseline:
            for game in data:
                controls(browser, base, game, False)
                controls(browser, (ROOT / 'build/RailShooterLab.html').as_uri(), game, True)
        browser.close()
