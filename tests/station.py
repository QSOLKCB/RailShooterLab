"""Drive public cabinet controls and compare the commands in completed local runs."""
import json
import os
from pathlib import Path
import subprocess

from review import CLOCK, OUT, ROOT, capture, project, sync_playwright


# A driven display. Default 12 ticks per frame, with shorter intervals and a zero-step probe.
FRAMES = CLOCK.replace('ts+=100.000001', 'ts+=window.interval ?? 100.000001')
PAD = """
window.subframe = ()=>{ts-=100; pump()}
window.pad = {buttons:Array.from({length:17},()=>({pressed:false,value:0})), axes:[0,0,0,0],
              mapping:'standard',index:0,connected:true}
window.pads = [pad]
Object.defineProperty(navigator,'getGamepads',{value:()=>window.pads})
window.press = (...buttons)=>pad.buttons.forEach((b,i)=>b.pressed=buttons.includes(i))
"""


def click(page, selector):
    page.locator(selector).evaluate("el=>el.click()")


def start(page, game):
    click(page, '#' + game + ' .start')
    page.evaluate('settled()')
    page.evaluate('pump()')


def finish(page, name):
    page.evaluate("for(let i=0;i<800&&!document.querySelector('dialog').open;i++)pump()")
    with page.expect_download(timeout=4000) as download:
        page.get_by_role('button', name='Run JSON').evaluate('b=>b.click()')
    path = OUT / ('station-' + name + '.json')
    download.value.save_as(path)
    subprocess.run(['bun', 'tools/replay.js', path], cwd=ROOT, capture_output=True, check=True)
    run = json.loads(path.read_text())
    page.get_by_role('button', name='Select game').evaluate('b=>b.click()')
    return run


def target(page, game, device, edition):
    pier = game == 'pier'
    if device == 'pad':
        click(page, '#station')
        click(page, '#padEnabled')
        click(page, '#options .solid')
    start(page, game)
    # Start 42 ticks left and 3 down from rest for the Pier optic.
    # The last display interval determines the next pump's step count.
    at = 216 if pier else 360
    defence = 540 if pier else 444
    page.evaluate("""n=>{
      for(let i=0;i<n-1;i++)pump()
      interval=25.000001
      pump()
    }""", (at - 48) // 12)
    if pier and device in ('keys', 'pad'):
        if device == 'keys':
            page.keyboard.down('ArrowLeft')
            page.keyboard.down('ArrowDown')
        else:
            page.evaluate('press(14,13)')
        page.evaluate('pump()')
        if device == 'keys':
            page.keyboard.up('ArrowDown')
        else:
            page.evaluate('press(14)')
        page.evaluate('for(let j=0;j<13;j++)pump()')
        if device == 'keys':
            page.keyboard.up('ArrowLeft')
        else:
            page.evaluate('press()')
        page.evaluate('pump(); interval=100.000001; pump()')
    else:
        page.evaluate('for(let j=0;j<15;j++)pump(); interval=100.000001; pump()')
    if device == 'keys':
        page.keyboard.press('z' if pier else 'Space')
    elif device == 'pad':
        # The poll sees the press on a frame with no simulation step.
        page.evaluate('press(0); subframe(); press()')
    else:
        rect = page.locator('#cabinet canvas').bounding_box()
        x = rect['x'] + rect['width'] * (332 if pier else 640) / 1280
        y = rect['y'] + rect['height'] * (372 if pier else 300) / 720
        if device == 'mouse':
            page.mouse.click(x, y)
        else:
            page.touchscreen.tap(x, y)
    page.evaluate('pump()')
    page.evaluate('n=>{for(let i=1;i<n;i++)pump()}', (defence - at) // 12)
    if device == 'mouse':
        page.mouse.down(button='right')
    elif device == 'touch':
        guard = page.locator('#guard').bounding_box()
        session = page.context.new_cdp_session(page)
        session.send('Input.dispatchTouchEvent', dict(type='touchStart', touchPoints=[
            dict(id=1, x=guard['x']+guard['width']/2, y=guard['y']+guard['height']/2)]))
    elif device == 'keys':
        page.keyboard.down('Space' if pier else 'Shift')
    else:
        page.evaluate('press(1)')
    page.evaluate('pump();pump();pump()')
    if device == 'mouse':
        page.mouse.up(button='right')
    elif device == 'touch':
        session.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))
        session.detach()
    elif device == 'keys':
        page.keyboard.up('Space' if pier else 'Shift')
    else:
        page.evaluate('press()')
    run = finish(page, f'{edition}-{game}-{device}')
    fires = [t for t, i in run['inputs'] if i['fire']]
    blocks = [t for t, i in run['inputs'] if i['guard']]
    print(edition, game, device, 'fire', fires, 'guard', blocks, 'hits', run['hits'],
          'score', run['score'], 'duration', run['ticks'], flush=True)
    if edition != 'before':
        assert fires == [at] and blocks == [defence], run['inputs']
        assert run['hits'] == 1 and (not pier or run['opticHits'] == 1)
        assert run['blocked' if pier else 'dodged'] == 1
        assert run['ticks'] == (2362 if pier else 1841)
    return {k: v for k, v in run.items() if k != 'inputs'}


def hardware(page, edition):
    # Emulate a standard mapping. The fake samples never leave the page.
    page.evaluate('document.fonts.ready')
    for width in [320, 390, 440, 680, 721, 941, 1280]:
        page.set_viewport_size(dict(width=width, height=840))
        page.evaluate('settled()')
        assert page.evaluate("""document.body.scrollWidth<=innerWidth &&
          [...document.querySelectorAll('nav button')].every(b=>!b.offsetWidth||b.scrollWidth<=b.clientWidth+1)"""), width
    if edition == 'http':
        capture(page, 'station-after')
    click(page, '#station')
    click(page, '#padEnabled')
    click(page, '#meter')
    page.evaluate('press(0);pump()')
    assert 'release' in page.locator('#port').inner_text()
    page.evaluate('press();pump();pad.axes=[.5,-.4];press(0,1);pump();settled()')
    assert 'fire + guard' in page.locator('#signal').text_content()
    if edition == 'http':
        capture(page, 'station-pad')
    page.evaluate('pad.axes=[0,0];press(9);pump();press();pump()')
    assert not page.locator('dialog').is_visible()
    # Use only D-pad, face and Start buttons from here until focus loss.
    page.evaluate('press(15);pump();press();pump()')
    assert page.locator('#star .start').evaluate('b=>b===document.activeElement')
    page.evaluate('press(0);pump();pump();pump();press();pump()')
    assert page.locator('canvas').is_visible()
    # Releasing the launch button must not fire. Swap, then roll, fire
    # and nova. Holding B should never reactivate after a cooldown.
    page.evaluate("""pad.axes=[.18,0];press(5);pump();pump();press();pump()
       pad.axes=[.6,0];press(7,6,2);pump();pad.axes=[0,0];press(6);pump()
       for(let j=0;j<30;j++)pump()
       press(9);pump();pump()""")
    assert page.locator('#heading').inner_text().lower() == 'paused'
    page.evaluate('press();pump();press(9);pump();press();pump();press(3);pump()')
    assert page.locator('.bench').is_visible()
    page.evaluate('press();pump();press(1);pump();press();pump();press(0);pump();pads=[];pump()')
    assert page.locator('#heading').inner_text().lower() == 'paused'
    page.evaluate('pads=[pad];pump();pump()')
    assert page.locator('dialog').is_visible()
    page.evaluate("""press();pump();press(9);pump();press();pump()
        press(0);subframe();window.dispatchEvent(new Event('blur'));pump()""")
    assert page.locator('dialog').is_visible()
    page.evaluate("window.dispatchEvent(new Event('focus'));press(9);pump()")
    assert page.locator('dialog').is_visible()
    page.evaluate('press();pump();press(9);pump();press(0);pump();pump();press();pump()')
    run = finish(page, edition+'-hotplug')
    rows = run['inputs']
    assert rows[0][1]['slot'] == 0 and 'x' not in rows[0][1]
    assert [i['slot'] for t,i in rows[:2]] == [0,1]
    assert [t for t,i in rows if i['guard'] or i['bomb']] == [60], rows
    assert abs(next(i['x'] for t,i in rows if 'x' in i) - (640+635/240)) < .001
    assert [(t,i['fire']) for t,i in rows if i['fire'] and 'x' not in i] == [(444, True)], rows
    click(page, '#station')
    page.evaluate('pads=[{connected:true,mapping:""}];pump();pump()')
    assert 'mapping' in page.locator('#port').inner_text()
    page.evaluate('pads=undefined;pump()')
    assert 'unavailable' in page.locator('#port').inner_text()
    print(edition, 'gamepad arming, focus, hotplug, pause, combo and unsupported mapping OK', flush=True)


def calibration(page, edition):
    page.evaluate("""localStorage.setItem('qsol.railshooterlab.1',JSON.stringify({
       muted:true, saved:{'v4-0-pier-Arcade-100':98765}, loadouts:{star:2}
    }))""")
    page.reload()
    page.evaluate('document.fonts.ready')
    click(page, '#station')
    click(page, '#meter')
    click(page, '#align')
    marks = [(160,90),(1120,90),(1120,630),(160,630),(640,360)]

    def shoot(x, y, selector='#alignment'):
        b = page.locator(selector).bounding_box()
        page.mouse.click(b['x'] + (.91*x+25)*b['width']/1280, b['y'] + (.89*y+36)*b['height']/720)

    shoot(*marks[0])
    assert '2 / 5' in page.locator('#progress').inner_text()
    page.set_viewport_size(dict(width=1190, height=758))
    page.evaluate('settled()')
    assert '1 / 5' in page.locator('#progress').inner_text()
    if edition == 'http':
        capture(page, 'station-marks')
    bounds = page.locator('#alignment').bounding_box()
    for mark in marks:
        shoot(*mark)
    assert page.locator('#accept').is_visible()
    print(edition, 'synthetic five-mark fit', page.locator('#progress').text_content(), flush=True)
    click(page, '#accept')
    read = "JSON.parse(localStorage.getItem('qsol.railshooterlab.1'))"
    stored = page.evaluate(read)
    assert stored['station']['trim'] and stored['loadouts']['star'] == 2
    click(page, '#align')
    # Uniform drift is invisible to a fresh affine fit. Measure against
    # the saved correction before accepting or rejecting its replacement.
    for x, y in marks:
        shoot(x+6, y-8)
    message = page.locator('#progress').text_content()
    print(edition, message, flush=True)
    assert 'Max error 0.0 / 16 px · Saved aim error 10.0 px' in message, message
    assert page.evaluate(read) == stored
    click(page, '#retry')
    for mark in marks:
        shoot(640,360)
    assert page.locator('#retry').is_visible() and not page.locator('#accept').is_visible()
    click(page, '#retry')
    page.keyboard.press('Escape')
    assert page.evaluate(read) == stored
    page.reload()
    start(page, 'pier')
    canvas = '#cabinet canvas'
    assert page.locator(canvas).bounding_box() == bounds
    page.evaluate('for(let i=0;i<18;i++)pump()')
    for n, (x,y) in enumerate([(332,372),(640,360),(1080,572)]):
        if n:
            page.keyboard.press('f')
            page.wait_for_function('!!document.fullscreenElement===' + ('true' if n==1 else 'false'), polling=20)
            page.evaluate('settled()')
        shoot(x, y, canvas)
        page.evaluate('pump()')
        assert page.locator(canvas).evaluate("el=>getComputedStyle(el).cursor") == 'none'
        assert '#' + str(216+n*12) in page.locator('#sample').inner_text()
        if not n and edition=='http':
            capture(page, 'station-hit')
    # Keyboard precision must take over from the absolute destination.
    page.keyboard.down('Shift')
    page.keyboard.down('ArrowLeft')
    page.evaluate('pump()')
    page.keyboard.up('ArrowLeft')
    page.keyboard.up('Shift')
    page.keyboard.press('r')
    page.evaluate('pump()')
    run = finish(page, edition+'-fit')
    shots = [(t,i['x'],i['y']) for t,i in run['inputs'] if i['fire']]
    assert run['opticHits'] == 1 and len(shots)==3
    assert [t for t,_,_ in shots] == [216,228,240]
    drift = max(max(abs(x-xx),abs(y-yy)) for (_,x,y),(xx,yy) in
                zip(shots,[(332,372),(640,360),(1080,572)]))
    assert drift < .05, shots
    assert abs(next(i['x'] for t,i in run['inputs'] if t==263) - (shots[-1][1]-880/30)) < .001
    assert [t for t,i in run['inputs'] if i['reload']] == [264]
    assert page.evaluate(read) == stored
    click(page, '#station')
    click(page, '#clearTrim')
    assert page.evaluate(read)['station']['trim'] is None
    print(edition, 'fullscreen max sight error', drift, 'reset and storage OK', flush=True)


def fingers(page, edition):
    click(page, '#station')
    click(page, '#separate')
    click(page, '#mirror')
    click(page, '#meter')
    click(page, '#options .solid')
    start(page, 'star')
    for w,h in [(320,568),(390,844),(844,390)]:
        page.set_viewport_size(dict(width=w, height=h))
        page.evaluate('settled()')
        assert page.evaluate("""document.body.scrollWidth<=innerWidth &&
          document.querySelector('#trigger').getBoundingClientRect().x >
          document.querySelector('#guard').getBoundingClientRect().x &&
          document.querySelector('canvas').getBoundingClientRect().bottom <=
          document.querySelector('.touch').getBoundingClientRect().top + 1"""), (w,h)
    page.evaluate('for(let i=0;i<30;i++)pump()')
    session = page.context.new_cdp_session(page)
    def point(selector, finger):
        b = page.locator(selector).bounding_box()
        return dict(id=finger,x=b['x']+.5*b['width'],y=b['y']+.5*b['height'])
    def touch(kind, *contacts):
        session.send('Input.dispatchTouchEvent', dict(type=kind, touchPoints=list(contacts)))
    aim, fire, roll = point('canvas',1), point('#trigger',2), point('#guard',3)
    for q in ['#trigger','#guard','#bomb']:
        touch('touchStart',point(q,1))
        touch('touchCancel')
    touch('touchStart',aim)
    page.evaluate('pump()')
    touch('touchStart',aim,fire)
    touch('touchStart',aim,fire,roll)
    page.evaluate('pump()')
    assert '#372 Fire + Roll' in page.locator('#sample').text_content()
    if edition == 'file':
        capture(page, 'station-touch')
    touch('touchCancel')
    session.detach()
    page.evaluate('pump()')
    page.keyboard.press('z')
    page.evaluate("window.dispatchEvent(new Event('blur'))")
    click(page, '#options .solid')
    run = finish(page, edition+'-touch')
    assert [t for t,i in run['inputs'] if i['guard'] or i['bomb']] == [372]
    assert [t for t,i in run['inputs'] if i['fire']] == [372,373]
    assert 'x' not in next(i for t,i in run['inputs'] if t==384)
    print(edition, 'split touch, three contacts, cancellation and focus OK', flush=True)


def pacing(page, edition):
    # Alternate 60 Hz and 144 Hz intervals. The next available simulation
    # command follows one second exactly, before or after an explicit pause.
    page.evaluate("""Object.defineProperty(window, 'localStorage', {
        get(){throw new Error('Storage unavailable')}
    })""")
    click(page, '#station')
    click(page, '#padEnabled')
    click(page, '#options .solid')
    for n, speed in enumerate((70, 85, 100, 115, 130)):
        click(page, '#settings')
        page.locator('#speed').evaluate('(e,v)=>e.value=v', speed)
        click(page, '#options .solid')
        hz = (60,144)[n%2]
        page.evaluate('hz=>interval=1000/hz+.000001', hz)
        start(page, 'pier')
        page.evaluate('hz=>{for(let n=0;n<hz;n++)pump()}', hz)
        click(page, '#pauseBtn')
        page.evaluate('press(0);pump();pump();press();pump()')
        click(page, '#options .solid')
        page.evaluate('pump()')
        page.keyboard.press('z')
        page.keyboard.press('ArrowLeft')
        page.evaluate('press(1);pump();press();pump();interval=100.000001;pump()')
        run = finish(page, edition+'-speed-'+str(speed))
        t = 120*speed//100
        changes = [(tick, i['dx'], i['guard'], i['fire']) for tick,i in run['inputs']]
        # Short key taps last one tick. B is held for a whole display frame,
        # which can span two ticks or none (latched until the first tick).
        hold = max(1, t // hz)
        expected = [(0,0,False,False),(t,-1,True,True)]
        if hold > 1:
            expected.append((t+1,0,True,False))
        assert changes == expected + [(t+hold,0,False,False)], changes
    print(edition, 'mixed key/pad inputs at 84, 102, 120, 138 and 156 with storage denied OK', flush=True)


def extras(browser, url, edition):
    for probe in (hardware, calibration, fingers, pacing):
        page = browser.new_page(viewport=dict(width=1280, height=840), has_touch=probe==fingers,
                                device_scale_factor=1.25 if probe==calibration else 1)
        if edition == 'file':
            page.context.set_offline(True)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('request', lambda r: errors.append(r.url[:100]) if not r.url.startswith((url,'data:','blob:')) else None)
        page.add_init_script(FRAMES + PAD)
        page.goto(url)
        page.set_default_timeout(4500)
        probe(page, edition)
        page.close()
        assert not errors, errors


def check(browser, url, edition):
    if edition != 'before':
        extras(browser, url, edition)
    for game in ['pier', 'star']:
        summaries = []
        for device in ['keys', 'mouse', 'touch'] + ([] if edition == 'before' else ['pad']):
            page = browser.new_page(viewport=dict(width=1280, height=840), has_touch=device=='touch')
            errors = []
            page.on('pageerror', lambda err: errors.append(str(err)))
            page.add_init_script(FRAMES + PAD)
            if url.startswith('file:'):
                page.context.set_offline(True)
            page.goto(url)
            if edition == 'before' and game == 'pier' and device == 'keys':
                page.evaluate('document.fonts.ready')
                capture(page, 'station-before')
            summaries.append(target(page, game, device, edition))
            assert not errors, errors
            page.close()
        if edition != 'before':
            assert all(s == summaries[0] for s in summaries), summaries


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with project() as base, sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM'), args=['--disable-gpu'])
        print(browser.version, flush=True)
        if 'RSL_COMPARE' in os.environ:
            check(browser, Path(os.environ['RSL_COMPARE']).resolve().as_uri(), 'before')
        check(browser, base, 'http')
        check(browser, (ROOT/'build/RailShooterLab.html').as_uri(), 'file')
        browser.close()
