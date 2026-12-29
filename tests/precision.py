"""Map public mouse/touch presses back from exported simulation coordinates."""
import json
import math
import os
import subprocess

from browser import CLOCK, OUT, ROOT, sync_playwright


def check(browser, scale, touch):
    page = browser.new_page(device_scale_factor=scale, has_touch=touch, viewport=dict(width=1280, height=720))
    page.add_init_script(CLOCK)
    page.context.set_offline(True)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.goto((ROOT / 'build/RailShooterLab.html').as_uri())
    page.locator('#pier .start').evaluate('b=>b.click()')
    page.evaluate('for(let i=0;i<16;i++)pump()')
    canvas = page.locator('canvas')
    # Loss before the first sampled tick is a cancellation, unlike normal pointerup.
    if not touch:
        page.mouse.move(530, 300)
        page.mouse.down()
        page.mouse.move(531, 301)
        canvas.evaluate("c=>c.dispatchEvent(new PointerEvent('lostpointercapture',{pointerId:1,bubbles:true}))")
        page.evaluate('pump()')
        page.mouse.up()
    sizes = [(390, 844), (844, 390)] if touch else [
        (1280, 720), (1920, 1080), (2560, 1440), (3440, 1440), (680, 800)]
    samples = []
    for width, height in sizes:
        page.set_viewport_size(dict(width=width, height=height))
        page.evaluate('settled()')
        rect = canvas.bounding_box()
        x, y, w, h = [rect[key] for key in ('x', 'y', 'width', 'height')]
        assert abs(w * 9 - h * 16) < 1, rect
        for u, v in [(0, 0), (1, 0), (0, 1), (1, 1), (.5, .5), (.5, 0), (0, .5), (1, .5), (.5, 1)]:
            px = max(math.ceil(x + 1), min(round(x + w * u), math.floor(x + w - 1)))
            py = max(math.ceil(y + 1), min(round(y + h * v), math.floor(y + h - 1)))
            if touch:
                page.touchscreen.tap(px, py)
            else:
                page.mouse.click(px, py)
            page.evaluate('pump()')
            samples.append((px, py, x, y, w, h))
    if not touch and page.evaluate('document.fullscreenEnabled'):
        page.keyboard.press('f')
        page.wait_for_function('!!document.fullscreenElement', polling=20, timeout=3000)
        page.evaluate('settled()')
        page.keyboard.press('f')
        page.wait_for_function('!document.fullscreenElement', polling=20, timeout=3000)
        print('Fullscreen enter/exit OK')
    page.evaluate("for(let i=0;i<600&&!document.querySelector('dialog').open;i++)pump()")
    with page.expect_download() as download:
        page.get_by_role('button', name='Run JSON').evaluate('b=>b.click()')
    path = OUT / f'edges-{scale}-{touch}.json'
    download.value.save_as(path)
    tape = json.loads(path.read_text())
    clicks = [i for tick, i in tape['inputs'] if i['fire']]
    assert len(clicks) == len(samples), (len(clicks), len(samples), errors)
    drift = max(max(abs(px - x - i['x'] * w / 1280), abs(py - y - i['y'] * h / 720))
                for (px, py, x, y, w, h), i in zip(samples, clicks))
    assert drift < .51, drift
    subprocess.run(['bun', 'tools/replay.js', path], cwd=ROOT, check=True, capture_output=True)
    assert not errors, errors
    print('touch' if touch else 'mouse', scale, len(samples), 'presses, max CSS px', drift, flush=True)
    page.close()


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM'), args=['--disable-gpu'])
        for scale in [1, 1.25, 2]:
            check(browser, scale, False)
        check(browser, 2, True)
        browser.close()
