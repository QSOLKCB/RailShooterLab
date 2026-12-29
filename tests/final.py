"""Same-engine Review pixels, then two ten-minute recordings in the offline edition."""
import json
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from playtest import present
from review import ROOT, capture, OUT, pilot, project, sync_playwright

# Eighty steps after first active contact in each stage of each Arcade pilot.
FRAMES = {
    ('pier', 4): [236, 994, 1925, 2752, 3758, 4728, 5598, 6552, 7598],
    ('pier', 1): [237, 995, 1926, 2967, 4047],
    ('star', 4): [170, 2882, 5594, 6615, 9327, 12039, 13179, 15891, 18603],
    ('star', 1): [170, 2882, 5594, 8307],
}

PIXELS = """async tick=>{
  const slider=document.querySelector('#position')
  slider.value=tick
  slider.dispatchEvent(new Event('input'))
  if (+slider.value!==tick) throw Error('Failed seek')
  const canvas=document.querySelector('#laneA canvas')
  const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
  if (!data.some((x,n)=>n%4!==3 && x>64)) throw Error('Empty canvas')
  const hash=await crypto.subtle.digest('SHA-256',data)
  return Array.from(new Uint8Array(hash), x=>x.toString(16).padStart(2,'0')).join('')
}"""


def load(page, lane, path):
    page.locator('#lane'+lane+' input').set_input_files(path)
    page.wait_for_function("document.querySelector('#message').textContent!=='Verifying locally…'", polling=20)
    assert page.inner_text('#message') == ''


def visual(browser, url, before):
    errors = []
    page = browser.new_page(viewport=dict(width=1440, height=1000), reduced_motion='no-preference')
    present(page, url, 'chromium', errors)
    page.click('#reviewBtn')
    if before:
        page.click('#pierExample')
        page.evaluate('window.scrollTo(0,document.querySelector("#lanes").offsetTop-4)')
        capture(page, 'playtest-before')
        page.click('#laneB .remove')
    pixels = {}
    for (game, version), ticks in FRAMES.items():
        run = pilot(game, version)
        data = dict(name='pilot.json', mimeType='application/json', buffer=json.dumps(run).encode())
        load(page, 'A', data)
        for tick in ticks + ticks[::-1]:
            key = f'{game}-{version}-{tick}'
            digest = page.evaluate(PIXELS, tick)
            assert pixels.setdefault(key, digest) == digest, key
    assert len(set(pixels.values())) == 27
    page.context.close()
    assert not errors, errors
    return pixels


def long_pair(browser, url):
    errors = []
    page = browser.new_page(viewport=dict(width=1280, height=800))
    present(page, url, 'chromium', errors)
    cdp = page.context.new_cdp_session(page)

    def heap():
        cdp.send('HeapProfiler.collectGarbage')
        return cdp.send('Runtime.getHeapUsage')['usedSize']

    with TemporaryDirectory() as temp:
        tape = Path(temp) / 'ten.json'
        tape.write_bytes(subprocess.check_output(['bun', 'tests/marathon.js'], cwd=ROOT))
        size = tape.stat().st_size
        assert size <= 16 * 1024 * 1024
        page.evaluate("""()=>{
          const status=document.querySelector('#message')
          document.addEventListener('change',e=>{
            if(e.target.type==='file')window.start=performance.now()
          },true)
          new MutationObserver(()=>{
            if (!status.textContent && window.start) {
              window.elapsed=performance.now()-window.start
              window.start=null
            }
          }).observe(status,{childList:true})
        }""")
        heaps, imports = [heap()], []
        for _ in range(3):
            page.click('#reviewBtn')
            for lane in 'AB':
                load(page, lane, tape)
                imports.append(page.evaluate('window.elapsed'))
            assert 'Identical commands' in page.inner_text('#decision')
            last = page.evaluate(PIXELS, 72000)
            for tick in [71999, 601, 0, 600, 71999, 72000]:
                actual = page.evaluate(PIXELS, tick)
            assert actual == last
            assert all('72000 END' in el for el in page.locator('.telemetry').all_text_contents())
            page.click('#done')
            assert not page.locator('#sheets form, #lanes canvas').count()
            heaps.append(heap())
    page.context.close()
    assert not errors, errors
    return dict(bytesPerFile=size, changeToVerifiedMs=imports, collectedHeapBytes=heaps)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p, project() as base:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM'), args=['--disable-gpu'])
        offline = (ROOT/'build/RailShooterLab.html').as_uri()
        expected = visual(browser, base, False)
        editions = [offline]
        if 'RSL_COMPARE' in os.environ:
            editions.append((Path(os.environ['RSL_COMPARE']).resolve()/'build/RailShooterLab.html').as_uri())
        for url in editions:
            actual = visual(browser, url, url != offline)
            assert actual == expected, [k for k in expected if actual[k] != expected[k]]
        print(json.dumps(dict(browser=browser.version, editions=1+len(editions), stages=len(expected),
                              longPair=long_pair(browser, offline))))
