"""Exercise both distribution formats using public controls and a driven RAF clock."""
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import subprocess
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'build'


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@contextmanager
def serve():
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Static, directory=ROOT / 'site')) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            yield f'http://127.0.0.1:{server.server_port}/'
        finally:
            server.shutdown()


CLOCK = """
// Preserve a real layout barrier while gameplay uses a controlled clock.
const layoutFrame=window.requestAnimationFrame.bind(window)
window.settled=()=>new Promise(resolve=>layoutFrame(()=>layoutFrame(resolve)))
let pending=new Map(),seq=0,ts=1
window.requestAnimationFrame=f=>{pending.set(++seq,f);return seq}
window.cancelAnimationFrame=id=>pending.delete(id)
window.pump=()=>{
  const frames=[...pending.values()]
  pending.clear()
  for(const f of frames)f(ts)
  ts+=100.000001
}
window.drive=(inputs,begin,end)=>{
  const el=document.querySelector('canvas'), b=el.getBoundingClientRect()
  for(let tick=begin;tick<end;tick+=12){
    if(inputs[tick]){
      const i=inputs[tick]
      el.dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',pointerId:1,
        clientX:b.x+i.x*b.width/1280,clientY:b.y+i.y*b.height/720,buttons:i.fire?1:0}))
    }
    pump()
  }
}
"""


def validate(page, name):
    pilot = json.loads(subprocess.check_output(['bun', 'tests/pilot.js', name], cwd=ROOT))
    inputs = {str(k): v for k, v in pilot.pop('inputs')}
    page.locator('#'+name+' .start').evaluate('(b)=>b.click()')
    page.evaluate('pump()')
    start = 0
    shots = {'pier': [360, 1140, 1944, 2892, 3900, 4872, 5760, 6720, 7716], 'star': [360, 4056, 5748, 7068, 9948, 12192, 13440, 16404, 18756]}
    for stop in shots[name] + [pilot['ticks']+12]:
        page.evaluate('([inputs,a,b])=>drive(inputs,a,b)', [inputs, start, stop])
        if stop < pilot['ticks']:
            page.screenshot(path=OUT/f'{name}-{stop}.png')
        start = stop
    assert page.locator('#heading').inner_text().lower() == 'mission clear', name
    with page.expect_download() as download:
        page.get_by_role('button',name='Run JSON').evaluate('(b)=>b.click()')
    path = OUT / f'{name}-play.json'
    download.value.save_as(path)
    result = json.loads(subprocess.check_output(['bun', 'tools/replay.js', path], cwd=ROOT))
    assert result==pilot, (result, pilot)
    print(name, result, flush=True)
    damaged = json.loads(path.read_text())
    damaged['score'] += 1
    tampered = OUT / f'{name}-altered.json'
    tampered.write_text(json.dumps(damaged))
    assert subprocess.run(['bun','tools/replay.js',tampered],cwd=ROOT,capture_output=True).returncode != 0
    page.get_by_role('button',name='Review').evaluate('(b)=>b.click()')
    page.locator('#position').evaluate('e=>{e.value=0;e.dispatchEvent(new Event("input"))}')
    page.locator('#next').evaluate('(b)=>b.click()')
    assert page.locator('#counter').inner_text()==f"1 / {pilot['ticks']}"
    page.locator('#done').evaluate('(b)=>b.click()')
    page.get_by_role('button',name='Select game').evaluate('(b)=>b.click()')
    assert int(page.locator('#'+name+' output').inner_text())==pilot['score']
    for start in ['1','3','6','0']:
        page.locator('#route').evaluate('(el,value)=>{el.value=value;el.dispatchEvent(new Event("change"))}',start)
        assert int(page.locator('#'+name+' output').inner_text())==(pilot['score'] if start=='0' else 0)


def smoke(page, touch):
    page.get_by_role('button', name='Lab settings').click()
    page.select_option('#difficulty','Expert')
    page.locator('#speed').press('ArrowLeft')
    page.get_by_role('button', name='Apply settings').click()
    assert '85%' in page.locator('#preset').inner_text()
    page.reload()
    assert '85%' in page.locator('#preset').inner_text()
    for name in ['pier','star']:
        page.locator('#'+name+' .help').click()
        page.locator('#options .solid').click()
        page.wait_for_timeout(1710)
        b=page.locator('canvas').bounding_box()
        assert b['width']>300 and abs(b['width']*9-b['height']*16)<1
        x,y=b['x']+b['width']*.25,b['y']+b['height']*.59
        if touch:
            page.set_viewport_size({'width':844,'height':390})
            assert page.locator('#guard').is_visible()
            page.set_viewport_size({'width':390,'height':844})
            page.touchscreen.tap(x,y)
            page.locator('#guard').tap()
            if name=='star':
                page.locator('#bomb').tap()
            page.locator('#pauseBtn').tap()
        else:
            page.mouse.click(x,y)
            page.mouse.down(button='right')
            page.wait_for_timeout(110)
            page.mouse.up(button='right')
            page.keyboard.press('Escape')
        assert page.locator('dialog').is_visible()
        page.get_by_role('button',name='Resume').click()
        page.evaluate("window.dispatchEvent(new Event('blur'))")
        page.get_by_role('button',name='Select game').click()
        assert page.evaluate('document.body.scrollWidth<=innerWidth')
    if not touch:
        page.locator('#arcade').click(position={'x':1,'y':1})
        page.keyboard.press('ArrowRight')
        page.keyboard.press('Enter')
        assert page.locator('#cabinet').is_visible()
        page.keyboard.press('p')
        page.get_by_role('button',name='Select game').click()
    for start, game, label in [('3','pier','Pump station'), ('6','star','Aurora belt'), ('1','pier','Breakwater')]:
        page.select_option('#route',start)
        page.reload()
        assert page.locator('#route').input_value()==start
        page.locator('#'+game+' .start').click()
        page.locator('#pauseBtn').click()
        assert label.lower() in page.locator('#eyebrow').inner_text().lower()
        page.get_by_role('button',name='Select game').click()
    page.locator('#volume').click()
    assert page.locator('#volume').get_attribute('aria-label')=='Unmute sound'


def aim_check(page):
    # The clock is stopped between press and move. Sweep the pointer well
    # away before the next tick, while a click on the red optic must still hit.
    page.locator('#pier .start').evaluate('(b)=>b.click()')
    page.evaluate("for(let i=0;i<18;i++)pump()")
    shots = []
    for width, height, x, y in [(1280, 800, 335, 372), (1920, 1080, 945, 371),
                                 (985, 830, 37, 47), (700, 560, 1231, 652)]:
        page.set_viewport_size(dict(width=width, height=height))
        page.evaluate('settled()')
        canvas = page.locator('canvas')
        rect = canvas.bounding_box()
        px = round(rect['x'] + x * rect['width']/1280)
        py = round(rect['y'] + y * rect['height']/720)
        assert 0<=px<width and 0<=py<height
        assert abs(rect['width']*9-rect['height']*16)<1
        page.mouse.click(px, py)
        page.mouse.move(rect['x'] + rect['width']/2, rect['y'] + rect['height']/2)
        cursor = canvas.evaluate("el=>getComputedStyle(el).cursor")
        assert '16 16' in cursor and 'crosshair' in cursor, cursor[:70]
        page.evaluate('pump();pump()')
        shots.append((px, py, rect))
    page.keyboard.press('ArrowRight')
    assert page.locator('canvas').evaluate('el=>getComputedStyle(el).cursor')=='none'
    page.evaluate("for(let i=0;i<280;i++)pump()")
    with page.expect_download() as download:
        page.get_by_role('button', name='Run JSON').evaluate('(b)=>b.click()')
    path=OUT/'pointer-test.json'
    download.value.save_as(path)
    tape=json.loads(path.read_text())
    clicks=[i for tick,i in tape['inputs'] if i['fire']]
    assert len(clicks)==4 and tape['opticHits']==2, (clicks,tape['opticHits'])
    for (px,py,b),i in zip(shots, clicks):
        assert abs(px-(b['x']+i['x']*b['width']/1280))<.51
        assert abs(py-(b['y']+i['y']*b['height']/720))<.51
    subprocess.run(['bun','tools/replay.js',path],cwd=ROOT,check=True,capture_output=True)


if __name__=='__main__':
    OUT.mkdir(exist_ok=True)
    with sync_playwright() as p, serve() as base:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--disable-gpu'])
        for url in [base, (OUT/'RailShooterLab.html').as_uri()]:
            for mode in ['desktop','touch','aim','pilot']:
                mobile=mode=='touch'
                page=browser.new_page(viewport={'width':390,'height':844} if mobile else {'width':1280,'height':800},has_touch=mobile, device_scale_factor=1.25 if mode=='aim' else 1)
                errors=[]
                page.on('pageerror',lambda err:errors.append(str(err)))
                page.on('request',lambda req: errors.append(req.url[:110]) if not req.url.startswith((url,'data:','blob:')) else None)
                page.on('response',lambda res:errors.append(str(res.status)+' '+res.url[:110]) if res.status>=400 else None)
                page.set_default_timeout(5000)
                if url.startswith('file:'):
                    page.context.set_offline(True)
                if mode in ('pilot','aim'):
                    page.add_init_script(CLOCK)
                page.goto(url)
                page.evaluate('document.fonts.ready')
                if mode=='aim':
                    aim_check(page)
                elif mode=='pilot':
                    for name in ['pier','star']:
                        validate(page,name)
                else:
                    smoke(page,mobile)
                page.close()
                assert not errors,errors
                print(url.split(':')[0],mode,'OK',flush=True)
        browser.close()
