"""Check the cabinet clock under pause and synthesise effects into memory."""
import json
import os
import subprocess

from browser import CLOCK, OUT, ROOT, serve, sync_playwright


def effects(page):
    result = page.evaluate("""async () => {
        const original = window.AudioContext
        const peaks = {}
        try {
            for(const name of ['shot','rapid','scatter','rail','laser','fan','arc','plasma',
                               'hit','plate','miss','locked','optic','upgrade','alarm','blast','damage','block','reload','roll',
                               'heal','won','lost','select','vent','muted']){
                const ctx = new OfflineAudioContext(1, 48000, 48000)
                window.AudioContext = function(){return ctx}
                const {audio, sound} = await import('./src/audio.js?check='+name)
                audio(true)
                if(name==='muted') audio(false)
                sound(name==='muted'?'blast':name)
                const samples = (await ctx.startRendering()).getChannelData(0)
                let peak=0
                for(const value of samples) peak=Math.max(peak,Math.abs(value))
                peaks[name]=peak
            }
        } finally {
            window.AudioContext = original
        }
        return peaks
    }""")
    assert result.pop('muted') == 0
    assert all(0.001 < peak < 1 for peak in result.values()), result
    assert page.evaluate("""async () => {
        const original = window.AudioContext
        let resumed = 0
        try {
            const ctx = new OfflineAudioContext(1, 48000, 48000)
            Object.defineProperty(ctx, 'state', {value: 'interrupted'})
            ctx.resume = async () => { resumed++ }
            window.AudioContext = function(){return ctx}
            const {audio} = await import('./src/audio.js?check=interrupted')
            audio(true)
            audio(false)
            return resumed
        } finally { window.AudioContext = original }
    }""") == 1
    print(len(result), 'individual effects, mute and simulated interruption OK', flush=True)


def check_speed(browser, url, game, speed):
    page = browser.new_page(viewport={'width': 960, 'height': 624})
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.add_init_script(CLOCK)
    page.add_init_script("""Object.defineProperty(window, 'localStorage', {
        get(){throw new Error('Storage unavailable')}
    })""")
    page.context.set_offline(True)
    page.goto(url)
    page.evaluate("""([game,speed])=>{
        const click = s=>document.querySelector(s).click()
        click('#settings')
        document.querySelector('#speed').value=speed
        click('#options .solid')
        click('#'+game+' .start')
        for(let i=0;i<11;i++) pump()
        click('#pauseBtn')
        for(let i=0;i<30;i++) pump()
        click('#options .solid')
        pump()
    }""", [game, speed])
    page.keyboard.down('ArrowRight')
    page.evaluate('for(let i=0;i<10;i++) pump()')
    page.keyboard.up('ArrowRight')
    page.evaluate('for(let i=0;i<1200 && !document.querySelector("dialog").open;i++) pump()')
    assert not errors, errors
    with page.expect_download() as download:
        page.get_by_role('button', name='Run JSON').evaluate('b=>b.click()')
    path = OUT / f'{game}-clock-{speed}.json'
    download.value.save_as(path)
    run = json.loads(path.read_text())
    second = 120 * speed // 100
    assert run['speed'] == speed
    assert [(tick,i['dx']) for tick,i in run['inputs']] == [(0,0),(second,1),(second*2,0)]
    subprocess.run(['bun','tools/replay.js',path], cwd=ROOT, check=True, capture_output=True)
    print(game, speed, 'OK', flush=True)
    page.close()


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p, serve() as base:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM'), args=['--disable-gpu'])
        page = browser.new_page()
        page.goto(base)
        effects(page)
        page.close()
        for game in ['pier', 'star']:
            for speed in [70, 85, 100, 115, 130]:
                check_speed(browser, (ROOT/'build/RailShooterLab.html').as_uri(), game, speed)
        browser.close()
