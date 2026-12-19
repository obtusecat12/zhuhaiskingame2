from test import *
import base64, json, sys
from pathlib import Path

page.goto(Path('Zhuhai-72x50.html').resolve().as_uri())
page.wait_for_function('window.__GREYBOX_API__!==undefined', timeout=20000)
page.evaluate('window.a=window.__GREYBOX_API__; true')
root = Path('exports')
root.mkdir(exist_ok=True)

def save(f, d):
    (root / (f + '.png')).write_bytes(base64.b64decode(d.split(',')[1]))

SPECS = {
    'cut':     (0, 2400, 1440, 21.5, 2),
    'all':     (1, 2400, 1620, 20.5, 2),
    'panel':   (2, 1400, 820, 56, 2),
    'play':    (3, 1400, 820, 50, 2),
    'pool':    (4, 1400, 820, 54, 2),
    'shops':   (5, 1400, 820, 48, 2),
    'gate':    (6, 1400, 820, 58, 2),
    'block_e': (10, 1400, 820, 44, 2),
    'map':     (0, 3840, 2304, 32, 1),
    # 640x360 Mode A Starter Pilot Slice centered on Central Courtyard Pond + B-Block/C-Block/D-Block + Shops Edge @ exact 32 px/m!
    'pilot_640': (4, 640, 360, 32, 1),
}

for key in sys.argv[1:]:
    if key == 'plan':
        save('Plan', page.evaluate('a.planView()'))
        print('plan', flush=True)
        continue
    k, w, h, ppm, aa = SPECS[key]
    page.evaluate('k=>a.frame(k)', k)
    save(key, page.evaluate('args=>a.photo(...args)', [w, h, ppm, aa]))
    print(key, f'{w}x{h}@{ppm}px/m', flush=True)
    if key in ('cut', 'all', 'map', 'pilot_640'):
        meta = page.evaluate('a.getSceneMeta()')
        (root / (key + '.json')).write_text(json.dumps(meta, indent=1))
        if key == 'cut':
            (root / 'layout.json').write_text(json.dumps(meta, indent=1))
    if key == 'map':
        for n, name in enumerate(['class', 'depth', '03_normal', '04_height']):
            save(name, page.evaluate('n=>a.pass(n)', n))
    if key == 'pilot_640':
        pdir = root / 'pilot_640'
        pdir.mkdir(exist_ok=True)
        (pdir / '01_color.png').write_bytes((root / 'pilot_640.png').read_bytes())
        (pdir / '06_scene_meta.json').write_text((root / 'pilot_640.json').read_text())
        for n, name in enumerate(['class', 'depth', '03_normal', '04_height']):
            (pdir / (name + '.png')).write_bytes(base64.b64decode(page.evaluate('n=>a.pass(n)', n).split(',')[1]))
b.close()
