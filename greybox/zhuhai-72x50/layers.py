import json, shutil
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from validate import nav, s, block, W as MW, H as MH

p = Path('exports')
out = p / 'layers'
out.mkdir(exist_ok=True)

def build_layers(src_dir, dst_dir, color_name, meta_name):
    dst_dir.mkdir(exist_ok=True)
    data = json.loads((src_dir / meta_name).read_text())
    assert data['sanity_gates']['ortho_axis_error_px'] < 1e-6, data['sanity_gates']
    W, H = data['logical_width'], data['logical_height']
    ppm = data['ortho_px_per_m']
    cx, cy, cz = data['camera']['center']

    shutil.copyfile(src_dir / color_name, dst_dir / '01_color.png')
    shutil.copyfile(src_dir / '03_normal.png', dst_dir / '03_normal.png')
    shutil.copyfile(src_dir / '04_height.png', dst_dir / '04_height.png')
    shutil.copyfile(src_dir / meta_name, dst_dir / '06_scene_meta.json')

    m = np.array(Image.open(src_dir / 'class.png').convert('RGB'))
    d = np.array(Image.open(src_dir / 'depth.png').convert('RGB'))
    water = m[:, :, 1] > 127
    hard = m[:, :, 0] > 127

    Image.fromarray((hard * 255).astype(np.uint8), mode='L').save(dst_dir / '02_hard_mask.png')
    depth16 = np.dstack([d, (hard * 255).astype(np.uint8)])
    Image.fromarray(depth16, mode='RGBA').save(dst_dir / '05_depth16.png')

    dist = nd.distance_transform_edt(water)
    wmap = np.stack([
        (water * 96).astype(np.uint8),
        np.clip(np.where(water, 64 + 2 * dist, 0), 0, 255).astype(np.uint8),
        np.clip(dist * 4, 0, 255).astype(np.uint8),
    ], axis=2)
    Image.fromarray(wmap, mode='RGB').save(dst_dir / '06_water_map.png')

    allowed, missing = nav(True)
    assert not missing, f'unreachable: {missing}'
    y_grid = np.array([r[5] for r in data['drawn']], np.float32).reshape(MH, MW).repeat(25, 0).repeat(25, 1)
    if dst_dir == out:
        wgrid = np.stack([
            (255 * allowed).astype(np.uint8),
            (255 * block.repeat(25, 0).repeat(25, 1)).astype(np.uint8),
            np.clip(y_grid * 1000, 0, 255).astype(np.uint8),
        ], axis=2)
        Image.fromarray(wgrid, mode='RGB').save(dst_dir / 'world_grid.png')

    # Base-plane inverse projection (2:1 ortho @ 45deg azimuth, 30deg elevation)
    v, u = np.ogrid[:H, :W]
    a = (u + 0.5 - W / 2.0) / (ppm * (2.0 ** 0.5))
    b = (v + 0.5 - H / 2.0 - cy * ppm * 0.8660254) / (ppm * (2.0 ** 0.5) / 2.0)
    wx = cx + b + a
    wz = cz + b - a
    halfW, halfH = MW * 1.25 / 2.0, MH * 1.25 / 2.0
    jj = np.floor((wx + halfW) * 20).astype(int)
    ii = np.floor((wz + halfH) * 20).astype(int)
    ok = (ii >= 0) & (jj >= 0) & (ii < MH * 25) & (jj < MW * 25)
    row, col = ii[ok], jj[ok]
    elev = np.zeros((H, W), np.float32)
    elev[ok] = y_grid[row, col]
    ok[ok] = allowed[row, col]
    sdf = nd.distance_transform_edt(ok) - nd.distance_transform_edt(~ok)
    walk_nav = np.stack([
        np.clip(128 + np.round(sdf * 2), 0, 255).astype(np.uint8),
        np.clip(np.where(ok, elev * ppm * 0.8660254 * 4, 0), 0, 255).astype(np.uint8),
        np.where(ok, np.where(elev > 0.1, 40, 200), 0).astype(np.uint8),
    ], axis=2)
    Image.fromarray(walk_nav, mode='RGB').save(dst_dir / '05_walk_nav.png')
    print(f'[{dst_dir}] {W}x{H} water_px={int(water.sum())} nav_px={int(ok.sum())} hard_px={int(hard.sum())}')

if (p / 'map.png').exists():
    build_layers(p, out, 'map.png', 'map.json')
if (p / 'pilot_640' / '01_color.png').exists():
    build_layers(p / 'pilot_640', p / 'pilot_640_layers', '01_color.png', '06_scene_meta.json')
