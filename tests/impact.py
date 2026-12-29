"""Render the same input traces from a source checkout or an archived baseline."""
import base64
import os
from pathlib import Path
import sys

baseline = os.environ.get('RSL_BASE')
if baseline:
    sys.path.insert(0, str(Path(baseline) / 'tests'))
from browser import ROOT, serve, sync_playwright

OUT = Path(__file__).resolve().parents[1] / 'build' / 'impact' / ('before' if baseline else 'after')
SCENES = """async current => {
    const { pilot } = await import('./src/pilot.js')
    const { verify } = await import('./src/tape.js')
    const { render } = await import('./src/view.js')
    const { shipY } = await import('./src/sim.js')
    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 720
    const c = canvas.getContext('2d', {alpha:false})
    const scenes = {}
    function frame(s, reduced, shake) {
        const state = JSON.stringify(s)
        render(c, s, shake, s.game === 'pier', reduced)
        if (JSON.stringify(s) !== state) throw Error('Rendering changed simulation')
        return canvas.toDataURL('image/png')
    }
    function capture(name, read, tick, reduced=false) {
        const s = read(tick)
        const image = frame(s, reduced, true)
        if (current && reduced && image !== frame(s, true, false))
            throw Error(name + ': reduced motion still shakes')
        read(0)
        if (frame(read(tick), reduced, true) !== image) throw Error(name + ': seek changed pixels')
        scenes[name] = {tick, image:canvas.toDataURL('image/webp', 0.88).split(',')[1]}
    }
    const dock = (start, tick, x, y) => verify(pilot('pier', 'Arcade', 24, start, {
        control: (s,i) => s.ticks < tick+200 ? {...i, x, y, fire:s.ticks===tick} : i
    }))
    const riot = dock(6,450,1135,451)
    capture('plate',riot,454)
    capture('plate-reduced',riot,454,true)
    capture('optic',dock(6,450,1135,409),454)
    capture('miss',dock(6,450,1010,450),454)
    capture('incoming',riot,480)
    const tank = dock(3,270,520,451)
    for (const tick of [270,296,420]) capture('cell-'+tick,tank,tick)
    const fleet = verify(pilot('star','Arcade',24,6,{
        control: (s,i) => ({...i,fire:false})
    }))
    capture('formation',fleet,280)
    capture('salvo',fleet,390)
    const eclipse = verify(pilot('star','Arcade',24,6,{
        control: (s,i) => s.boss ? {...i,x:s.boss.beam ? 640 : 340,y:305,fire:false} : i
    }))
    let tick = 5500
    while (tick < 6300 && !(eclipse(tick).boss?.beam?.charge > 0.65)) tick++
    const s = eclipse(tick)
    if (s.boss?.beam?.x !== 340 || s.x !== 640 || shipY(s) !== 441) throw Error('Lost lane lock')
    capture('eclipse',eclipse,tick,true)
    if (current) {
        // Exercise the actual drawing transforms at shot time, after CSS
        // input mapping (covered separately by precision.py).
        const { create, step, beamRadius } = await import('./src/sim.js')
        const { muzzle } = await import('./src/models.js')
        const { alerts } = await import('./src/orbit.js')
        const fills = []
        const fill = c.fillRect.bind(c)
        c.fillRect = (x,y,w,h) => { fills.push([x,y,w,h]); fill(x,y,w,h) }
        alerts(c,s,true)
        c.fillRect = fill
        for (const x of [340,940])
            if (!fills.some(([l,t,w,h]) => l===x-beamRadius && !t && w===2*beamRadius && h===720))
                throw Error('Beam width or position disagrees with damage')
        for (const [x,y] of [[0,0],[1280,0],[640,360],[0,720],[1280,720]]) {
            for (let slot=0; slot<4; slot++) {
                const state = create('pier')
                while (state.phase==='ride') step(state)
                step(state,{slot,x,y,fire:true})
                const [u,v] = muzzle(state,false)
                const points = []
                const line = c.lineTo.bind(c)
                c.lineTo = (a,b) => {
                    if ((a===u && b===v) || (a===x && b===y))
                        points.push(c.getTransform().transformPoint({x:a,y:b}))
                    line(a,b)
                }
                render(c,state,true,true,false)
                c.lineTo = line
                if (!points.some((p,i) => p.x===u && p.y===v && points[i+1]?.x===x && points[i+1]?.y===y))
                    throw Error('Recoil displaced the tracer')
            }
        }
    }
    if (current && scenes.plate.image === scenes['plate-reduced'].image)
        throw Error('No change under reduced motion')
    return scenes
}"""


def preferences(page, url):
    page.goto(url)
    page.locator('#settings').click()
    assert page.locator('#motion').input_value() == 'system'
    assert page.locator('#shake').is_disabled()
    page.select_option('#motion', 'full')
    assert page.locator('#shake').is_enabled()
    page.uncheck('#shake')
    page.select_option('#motion', 'reduced')
    page.get_by_role('button', name='Apply settings').click()
    page.emulate_media(reduced_motion='no-preference')
    page.reload()
    page.locator('#settings').click()
    assert page.locator('#motion').input_value() == 'reduced'
    assert page.locator('#shake').is_disabled()
    page.select_option('#motion', 'system')
    assert page.locator('#shake').is_enabled() and not page.locator('#shake').is_checked()


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p, serve() as base:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM'), args=['--disable-gpu'])
        page = browser.new_page(viewport={'width': 1280, 'height': 800}, reduced_motion='reduce')
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.set_default_timeout(6000)
        page.goto(base)
        page.evaluate('document.fonts.ready')
        for name, result in page.evaluate(SCENES, not baseline).items():
            (OUT / (name + '.webp')).write_bytes(base64.b64decode(result['image']))
            print(name, result['tick'])
        if not baseline:
            preferences(page, base)
            page.context.set_offline(True)
            page.emulate_media(reduced_motion='reduce')
            preferences(page, (ROOT / 'build/RailShooterLab.html').as_uri())
        assert not errors, errors
        browser.close()
