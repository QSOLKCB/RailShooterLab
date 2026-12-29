"""Opt-in local WebGL 2 comparison. Neither the adapter nor the shaders ship."""
import json
import os

from browser import ROOT, serve, sync_playwright


def run(page, base):
    # Exercise the real render graph with one test-only substitution. Both
    # alternatives return bitmaps through the existing actor view cache.
    mesh = (ROOT / 'site/src/mesh.js').read_text()
    assert mesh.count('export function raster(') == 1
    assert mesh.count('const img = build()') == 1
    mesh = mesh.replace('const img = build()', 'view = id; const img = build()')
    instrumented = mesh.replace('export function raster(', 'function software(') + """
        let draw = software, view
        export function resetViews(alternate) {
          bank.clear()
          used = 0
          draw = alternate || software
        }
        export function raster(...args) { return draw(...args, view) }
    """
    page.route(base + 'src/mesh.js', lambda route: route.fulfill(
        body=instrumented, content_type='text/javascript'))
    page.goto(base)
    return page.evaluate((ROOT / 'tests/gl-bake.js').read_text())


if __name__ == '__main__':
    with sync_playwright() as p, serve() as base:
        backend = os.environ.get('RSL_GPU')
        options = {}
        if backend:
            if backend not in ('gl', 'vulkan'):
                raise ValueError('RSL_GPU must be gl or vulkan')
            options = dict(channel='chromium', args=['--enable-gpu', '--use-angle=' + backend,
                                                     '--disable-software-rasterizer'])
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM'), **options)
        page = browser.new_page(viewport={'width': 1280, 'height': 800})
        result = run(page, base)
        if backend and not result.get('renderer'):
            raise RuntimeError(result.get('unavailable', 'Renderer not reported'))
        if backend and any(s in result['renderer'].lower() for s in ('swiftshader', 'llvmpipe', 'software')):
            raise RuntimeError('Software fallback detected: ' + result['renderer'])
        print(json.dumps(dict(version=browser.version, result=result)))
        browser.close()
