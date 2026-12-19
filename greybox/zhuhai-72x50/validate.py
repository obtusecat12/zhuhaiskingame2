import json
from collections import Counter
from pathlib import Path
import numpy as np
from scipy import ndimage as nd

p = Path('exports')
model = json.loads((p / 'layout.json').read_text())
s = json.loads(Path('src/map.json').read_text())
W, H = s['MAPW'], s['MAPH']

assert len(model['drawn']) == W * H, f"expected {W*H}, got {len(model['drawn'])}"
assert len(model['placed']) == len(s['objects']), "object count mismatch"
assert len(model['blocks']) == 7, "expected 7 buildings"

grid = np.array([list(row) for row in s['MAP']])
block = np.array([list(row) for row in s['blocked']]) == '1'

def nav(unlock=True):
    wall = block.copy()
    if unlock:
        wall[np.isin(grid, ['D', 'L'])] = False
    else:
        wall[grid == 'D'] = False
    # 5cm grid: 1.25m / 0.05m = 25 subcells per tile
    obstructed = wall.repeat(25, 0).repeat(25, 1)
    halfW, halfH = W * 1.25 / 2.0, H * 1.25 / 2.0

    def stamp(x, z, x2, z2):
        a = round((x + halfW) * 20)
        b = round((z + halfH) * 20)
        c = round((x2 + halfW) * 20)
        d = round((z2 + halfH) * 20)
        obstructed[max(0, b):max(0, d), max(0, a):max(0, c)] = True

    for x, z, u, v, hy, l in model['solids']:
        if not l.startswith(('Original-', 'Decor-')):
            stamp(x, z, u, v)
    for t in model['trees']:
        stamp(t['x'] - 0.68, t['z'] - 0.68, t['x'] + 0.68, t['z'] + 0.68)
    for d in model['extra']:
        k = d['name']
        x = (d['tx'] - (W - 1) / 2.0) * 1.25
        z = (d['ty'] - (H - 1) / 2.0) * 1.25
        if k in ('Play-Swings', 'Play-Bars', 'Yard-Shed'):
            bw, bh = {'Play-Swings': (2.05, 1.05), 'Play-Bars': (1.05, 1.95), 'Yard-Shed': (3.70, 0.98)}[k]
            stamp(x - bw, z - bh, x + bw, z + bh)

    area = nd.distance_transform_edt(~obstructed) > 0.22 * 20
    ids, _ = nd.label(area)
    px, py = s['player']['tx'], s['player']['ty']
    root_id = ids[py * 25 + 12, px * 25 + 12]
    assert root_id > 0, "player spawn obstructed!"
    ok = (ids == root_id)

    missing = []
    for o in s['objects']:
        if o['type'] not in ('cabinet', 'trash', 'box', 'phone', 'manhole', 'door', 'doorL', 'gate'):
            continue
        ox, oy = o['tx'], o['ty']
        # Allow any of the 8 neighbors (plus tile itself for openable doors/manholes) to touch walkable region
        if not any(
            ok[v * 25:(v + 1) * 25, u * 25:(u + 1) * 25].any()
            for u, v in [(ox, oy), (ox - 1, oy), (ox + 1, oy), (ox, oy - 1), (ox, oy + 1)]
            if 0 <= v < H and 0 <= u < W
        ):
            missing.append(o['id'])
    return ok, missing

if __name__ == '__main__':
    ok_locked, miss_locked = nav(False)
    ok_open, miss_open = nav(True)
    print('Locked unreachable (expect B-block only):', len(miss_locked), miss_locked)
    print('Unlocked unreachable (expect 0):', len(miss_open), miss_open)
    assert len(miss_open) == 0, f"Unreachable interactive objects: {miss_open}"
    cnt = Counter(o['type'] for o in s['objects'])
    report = {
        'reference': s['source'],
        'version': s['version'],
        'grid': [W, H],
        'buildings': len(model['blocks']),
        'objects_total': len(s['objects']),
        'trees_empty_pits': len(model['trees']),
        'canopy_px_max': max((t['canopy_px'] for t in model['trees']), default=0),
        'unreachable_after_unlock': miss_open,
        'player': s['player'],
        'enemy': s['enemy'],
        'gate': s['gate'],
    }
    (p / 'QA.json').write_text(json.dumps(report, indent=2, ensure_ascii=False))
    print('QA PASSED!', json.dumps(report, ensure_ascii=False))
