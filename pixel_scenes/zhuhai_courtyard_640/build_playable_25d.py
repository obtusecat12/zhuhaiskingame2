#!/usr/bin/env python3
"""
pixel_scenes/zhuhai_courtyard_640/build_playable_25d.py
Builds the 4-layer pixel-water-and-25d-layers asset pack + Mandatory 4-Frame Water QA
+ Original Pixel-Horror Night Lighting Proof + Self-Contained Interactive 2.5D HTML Demo!
"""
import os, io, base64, json, math
import numpy as np
from PIL import Image
from scipy import ndimage as nd

REPO = '/home/antigravity/obtusecat12/zhuhaiskingame2'
ART = '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/37e60d51-c75c-4595-92dc-d1527119e97a'
SCENE = os.path.join(REPO, 'pixel_scenes', 'zhuhai_courtyard_640')
LAYERS = os.path.join(REPO, 'greybox', 'zhuhai-72x50', 'exports', 'pilot_640_layers')
OUT = os.path.join(SCENE, 'playable_25d')
os.makedirs(OUT, exist_ok=True)

master = np.array(Image.open(os.path.join(SCENE, 'Master_DP.png')).convert('RGB'))
wmap_in = np.array(Image.open(os.path.join(LAYERS, '06_water_map.png')).convert('RGB'))
walk_in = np.array(Image.open(os.path.join(LAYERS, '05_walk_nav.png')).convert('RGB'))
depth_in = np.array(Image.open(os.path.join(LAYERS, '05_depth16.png')).convert('RGBA'))
norm_in = np.array(Image.open(os.path.join(LAYERS, '03_normal.png')).convert('RGB'))
hard_in = np.array(Image.open(os.path.join(LAYERS, '02_hard_mask.png')).convert('L'))
H, W, _ = master.shape

BAYER2 = np.array([[0, 2], [3, 1]], dtype=np.float32) / 4.0
BAYER4 = np.array([
    [ 0,  8,  2, 10],
    [12,  4, 14,  6],
    [ 3, 11,  1,  9],
    [15,  7, 13,  5],
], dtype=np.float32) / 16.0

# 1) Segment water & locate the 2 iron fountain nozzles strictly from 3D water_map holes
water = wmap_in[:, :, 0] > 0
ys, xs = np.where(water)
wx0, wx1, wy0, wy1 = int(xs.min()), int(xs.max()), int(ys.min()), int(ys.max())
print(f'Water bbox: ({wx0},{wy0})..({wx1},{wy1}), px={int(water.sum())}')

# Find small dry islands inside the water bounding box -> the two iron fountain nozzles!
inv_crop = ~water[wy0:wy1+1, wx0:wx1+1]
lbl, n_comp = nd.label(inv_crop)
nozzle_pts = []
for cid in range(1, n_comp + 1):
    cy, cx = np.where(lbl == cid)
    # Exclude outer boundary (touching crop edges) and huge central rockery boulder (>60 px)
    if cy.min() == 0 or cx.min() == 0 or cy.max() == inv_crop.shape[0]-1 or cx.max() == inv_crop.shape[1]-1:
        continue
    if 3 <= len(cy) <= 50:
        nozzle_pts.append((float(wx0 + cx.mean()), float(wy0 + cy.mean())))
print('Detected fountain nozzles:', nozzle_pts)
if len(nozzle_pts) < 2:
    nozzle_pts = [(wx0 + (wx1 - wx0) * 0.25, wy0 + (wy1 - wy0) * 0.45),
                  (wx0 + (wx1 - wx0) * 0.72, wy0 + (wy1 - wy0) * 0.62)]

# Compute shoreline SDF & nozzle impact distance strictly inside water
shore_sdf = nd.distance_transform_edt(water)
nozzle_seed = np.ones((H, W), dtype=bool)
for nx, ny in nozzle_pts:
    nozzle_seed[int(round(ny)), int(round(nx))] = False
nozzle_dist = nd.distance_transform_edt(nozzle_seed)

water_out = np.zeros((H, W, 3), dtype=np.uint8)
water_out[:, :, 0] = np.where(water, 96, 0).astype(np.uint8)
water_out[:, :, 1] = np.clip(np.where(water, 64 + 2.0 * shore_sdf, 0), 0, 255).astype(np.uint8)
water_out[:, :, 2] = np.clip(np.where(water, nozzle_dist * 4.0, 0), 0, 255).astype(np.uint8)
Image.fromarray(water_out, 'RGB').save(os.path.join(OUT, 'courtyard_water_640.png'))

# 2) Build clean turquoise-jade pond underbed (courtyard_base_clean_640.png) with dry_diff == 0!
base_clean = master.copy()
w_rgb = master[water].astype(np.float32)
med_rgb = np.median(w_rgb, axis=0)
deep_col = np.clip(med_rgb * 0.84, 0, 255)
mid_col  = np.clip(med_rgb * 1.00, 0, 255)
shallow_col = np.clip(med_rgb * 1.12, 0, 255)
print('Sampled pond median RGB:', np.round(med_rgb, 1).tolist())

# Strip ONLY frozen bright static white ripple pixels inside water into 2x2 Bayer turquoise underbed
lum = master[:, :, 0].astype(np.float32) * 0.299 + master[:, :, 1].astype(np.float32) * 0.587 + master[:, :, 2].astype(np.float32) * 0.114
med_lum = float(np.median(lum[water]))
frozen_foam = water & (lum > med_lum + 14.0)
for y, x in zip(*np.where(frozen_foam)):
    b2 = BAYER2[y & 1, x & 1]
    t = min(1.0, shore_sdf[y, x] / 7.5)
    col = shallow_col if (1.0 - t) > b2 * 0.7 else (mid_col if t < 0.65 + b2 * 0.25 else deep_col)
    base_clean[y, x] = np.round(col).astype(np.uint8)

dry_diff = int(np.abs(base_clean[~water].astype(int) - master[~water].astype(int)).sum())
assert dry_diff == 0, f'dry_diff must be 0, got {dry_diff}'
print(f'Cleaned frozen static ripple px={int(frozen_foam.sum())}, dry_diff={dry_diff} (BIT-EXACT!)')

Image.fromarray(base_clean, 'RGB').save(os.path.join(OUT, 'courtyard_base_clean_640.png'))
Image.fromarray(walk_in, 'RGB').save(os.path.join(OUT, 'courtyard_walk_640.png'))
Image.fromarray(depth_in, 'RGBA').save(os.path.join(OUT, 'courtyard_depth_640.png'))
Image.fromarray(norm_in, 'RGB').save(os.path.join(OUT, 'courtyard_normal_640.png'))
Image.fromarray(hard_in, 'L').save(os.path.join(OUT, 'courtyard_hard_640.png'))

# 3) Stepped 7 FPS Pixel Water Renderer (mirrors pixel_water_25d.gdshader & Web Canvas2D!)
def render_stepped_water(base_rgb, wmap, time_s):
    out = base_rgb.copy()
    tq = math.floor(time_s * 7.0) / 7.0  # Strict 7 FPS stepped cadence!
    wt = wmap[:, :, 0]
    sdf = (wmap[:, :, 1].astype(np.float32) - 64.0) * 0.5
    ndist = wmap[:, :, 2].astype(np.float32) * 0.25
    yy, xx = np.where(wt == 96)
    for y, x in zip(yy, xx):
        d_shore = sdf[y, x]
        d_noz = ndist[y, x]
        b2 = BAYER2[y & 1, x & 1]
        r, g, b = float(out[y, x, 0]), float(out[y, x, 1]), float(out[y, x, 2])
        # A) Expanding concentric fountain ripples radiating outward from both iron nozzles!
        ring_wave = math.sin(d_noz * 0.72 - tq * 5.2)
        ring_falloff = max(0.0, 1.0 - d_noz / 26.0)
        # B) Gentle 2:1 isometric diagonal surface shimmer
        u = x * 0.22 + y * 0.44
        v = y * 0.34 - x * 0.12
        shimmer = math.sin(u + tq * 2.4) * math.cos(v - tq * 1.9)
        # C) Mossy shoreline / rockery edge broken highlight (edge_mod avoids cartoon solid outline!)
        edge_mod = math.sin(x * 0.35 - y * 0.28 + tq * 2.1)
        if d_noz < 22.0 and ring_wave * ring_falloff > 0.48 + b2 * 0.22:
            # Crisp pale jade-white fountain ripple pixel
            r = min(235, r * 0.45 + 115)
            g = min(245, g * 0.45 + 132)
            b = min(242, b * 0.45 + 128)
        elif d_shore < 2.2 and edge_mod > 0.22 + b2 * 0.28:
            # Broken subtle shore glint (zero cartoon white border!)
            r = min(220, r + 26)
            g = min(232, g + 34)
            b = min(230, b + 32)
        elif shimmer > 0.62 + b2 * 0.22 and d_shore >= 2.0:
            # Sparse silk water sparkle
            r = min(225, r + 22)
            g = min(236, g + 30)
            b = min(234, b + 28)
        elif shimmer < -0.58 - b2 * 0.18 and d_shore >= 2.5:
            # Subtle cool trough darkening
            r *= 0.88; g *= 0.90; b *= 0.92
        out[y, x] = (int(r), int(g), int(b))
    return out

# Render Mandatory 4-Frame 2x2 QA Filmstrip (t = 0.0, 0.5, 1.0, 1.5s @ 300% zoom around pond!)
pad = 16
cx0, cy0, cx1, cy1 = max(0, wx0 - pad), max(0, wy0 - pad), min(W, wx1 + pad), min(H, wy1 + pad)
cw, ch = (cx1 - cx0) * 3, (cy1 - cy0) * 3
strip = Image.new('RGB', (cw * 2 + 8, ch * 2 + 8), (18, 22, 28))
for idx, ts in enumerate([0.0, 0.5, 1.0, 1.5]):
    fr = render_stepped_water(base_clean, water_out, ts)
    crop = Image.fromarray(fr[cy0:cy1, cx0:cx1]).resize((cw, ch), Image.NEAREST)
    strip.paste(crop, ((idx % 2) * (cw + 8), (idx // 2) * (ch + 8)))
qa4_path = os.path.join(OUT, 'qa_courtyard_4frames.png')
strip.save(qa4_path)
strip.save(os.path.join(ART, 'zhuhai72_qa_water_4frames.png'))
print('Saved Mandatory 4-Frame Stepped Water QA:', qa4_path)

# 4) Original Pixel-Horror Night Lighting Proof (directly answering user's question!)
#    Uses exact Master_DP + 03_normal + 02_hard_mask + stepped 7 FPS pond + 4x4 Bayer pixel light rays!
def render_pixel_night(day_rgb, norm_rgb, hard_mask, wmap):
    alb = day_rgb.astype(np.float32) / 255.0
    # World normal from 03_normal.png (tangent-ish bump modulation!)
    n = (norm_rgb.astype(np.float32) / 255.0) * 2.0 - 1.0
    n_len = np.maximum(1e-4, np.linalg.norm(n, axis=-1, keepdims=True))
    n = n / n_len

    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    b4 = BAYER4[np.arange(H)[:, None] & 3, np.arange(W)[None, :] & 3]

    # Ambient ~90% dark Zhuhai humid midnight (deep cold navy-slate)
    light = np.zeros((H, W, 3), dtype=np.float32)
    light[:, :, 0] = 0.048
    light[:, :, 1] = 0.062
    light[:, :, 2] = 0.105

    def pixel_band(val, levels=7.0):
        return np.clip(np.floor(np.clip(val, 0.0, 1.0) * levels + b4) / levels, 0.0, 1.0)

    # 4 Courtyard Sodium Streetlamps + 1 Notice Board warm dim bulb (exact pixel coordinates on 640x360!)
    lamps = [
        (338.0, 38.0,  155.0, (1.00, 0.66, 0.28), 1.32), # Top-center streetlamp
        (478.0, 132.0, 160.0, (1.00, 0.66, 0.28), 1.35), # Right streetlamp
        (238.0, 286.0, 145.0, (1.00, 0.66, 0.28), 1.22), # Bottom-left road lamp
        (454.0, 316.0, 125.0, (1.00, 0.66, 0.28), 1.05), # Bottom-right lamp
        (82.0,  196.0,  78.0, (0.95, 0.84, 0.56), 0.58), # Notice board dim bulb
    ]
    for lx, ly, rad, col, inten in lamps:
        dx = xx - lx
        dy = (yy - ly) * 1.18  # 2:1 iso ellipse
        dist = np.sqrt(dx * dx + dy * dy)
        att = np.maximum(0.0, 1.0 - dist / rad)
        att = att * att * (3.0 - 2.0 * att)
        # Subtle volumetric pixel light rays radiating from sodium lamp!
        ang = np.arctan2(dy, dx)
        rays = 0.90 + 0.12 * np.sin(ang * 14.0 + lx * 0.1) * np.sin(ang * 5.0 - 0.6)
        # Normal directional bump shading
        ldir_x = -dx / np.maximum(8.0, dist)
        ldir_z = -dy / np.maximum(8.0, dist)
        ndotl = np.clip(0.58 + 0.42 * (n[:, :, 0] * ldir_x + n[:, :, 1] * 0.72 + n[:, :, 2] * ldir_z), 0.25, 1.2)
        q = pixel_band(att * rays, 7.0) * inten * ndotl
        light[:, :, 0] += q * col[0]
        light[:, :, 1] += q * col[1]
        light[:, :, 2] += q * col[2]

    # Player Flashlight Beam aimed at the octagonal rockery fountain pond! (Player standing at 362, 232 aiming NW-W)
    fx, fy = 368.0, 230.0
    fdx, fdy = -0.88, -0.47
    rx = xx - fx
    ry = yy - fy
    fdist = np.sqrt(rx * rx + ry * ry)
    cos_a = (rx * fdx + ry * fdy) / np.maximum(1.0, fdist)
    cone = np.clip((cos_a - 0.80) / 0.15, 0.0, 1.0)
    f_att = np.maximum(0.0, 1.0 - fdist / 225.0)
    f_att = f_att * f_att
    # Pixel ray shafts inside flashlight cone!
    fang = np.arctan2(ry, rx)
    f_rays = 0.92 + 0.10 * np.sin(fang * 28.0)
    f_q = pixel_band(cone * f_att * f_rays, 8.0) * 1.55
    # Soft immediate personal visibility halo around player feet
    halo = pixel_band(np.maximum(0.0, 1.0 - fdist / 36.0) ** 2, 5.0) * 0.34
    tot_f = f_q + halo
    light[:, :, 0] += tot_f * 0.96
    light[:, :, 1] += tot_f * 0.98
    light[:, :, 2] += tot_f * 1.05

    # Pond specular moonlight + sodium reflection shimmer strictly inside water!
    is_w = (wmap[:, :, 0] == 96)
    lit = alb * light
    # Water reflects cool moon-blue + warm amber glint on ripples
    lit[is_w, 0] += 0.055 * (0.4 + 0.6 * b4[is_w])
    lit[is_w, 1] += 0.085 * (0.4 + 0.6 * b4[is_w])
    lit[is_w, 2] += 0.125 * (0.4 + 0.6 * b4[is_w])

    # Emissive warm bulbs tucked strictly INSIDE the underside rim of each lamp hood (never protruding above hood cap!)
    lamp_bulbs = [
        (335.0, 42.5), # Top-center streetlamp underside
        (476.0, 136.5), # Right streetlamp underside
        (237.5, 290.5), # Bottom-left road lamp underside
        (454.0, 321.5), # Bottom-right lamp underside
    ]
    for bx, by in lamp_bulbs:
        # Tight 2x1.5px horizontal filament glow strictly under the metal hood lip (skip dark top hood pixels!)
        el = ((xx - bx) ** 2) / 4.2 + ((yy - by) ** 2) / 1.8
        bulb = (el < 1.0) & (yy >= by - 0.6)
        lit[bulb, 0] = np.maximum(lit[bulb, 0], 1.05)
        lit[bulb, 1] = np.maximum(lit[bulb, 1], 0.84)
        lit[bulb, 2] = np.maximum(lit[bulb, 2], 0.42)

    # Subtle vignette + crisp 8-bit tone curve
    vx = (xx / W - 0.5) * 2.0
    vy = (yy / H - 0.5) * 2.0
    vig = np.clip(1.0 - 0.32 * (vx * vx + vy * vy), 0.55, 1.0)
    lit *= vig[:, :, None]
    out = np.clip(lit / (1.0 + lit * 0.25) * 255.0, 0, 255).astype(np.uint8)
    return out

fr0 = render_stepped_water(base_clean, water_out, 0.5)
night_img = render_pixel_night(fr0, norm_in, hard_in, water_out)
Image.fromarray(night_img, 'RGB').save(os.path.join(OUT, 'qa_courtyard_night_proof.png'))
Image.fromarray(night_img, 'RGB').resize((1280, 720), Image.NEAREST).save(os.path.join(ART, 'zhuhai72_courtyard_night_proof.png'))
Image.fromarray(fr0, 'RGB').resize((1280, 720), Image.NEAREST).save(os.path.join(ART, 'zhuhai72_courtyard_day_master.png'))
# Also copy upgraded shops.png & cut.png to artifacts so user sees Barber & Video Hall fixes!
Image.open(os.path.join(REPO, 'greybox', 'zhuhai-72x50', 'exports', 'shops.png')).save(os.path.join(ART, 'zhuhai72_shops_v2.png'))
Image.open(os.path.join(REPO, 'greybox', 'zhuhai-72x50', 'exports', 'cut.png')).save(os.path.join(ART, 'zhuhai72_cut_v2.png'))
print('Saved Day Master + Pixel Horror Night Proof + Updated Shops!')

# 5) Build Self-Contained Interactive 2.5D HTML Explorer Artifact (Day/Night + 7 FPS Pond + Mouse Flashlight + WASD Walk & Depth!)
def to_b64(path):
    return 'data:image/png;base64,' + base64.b64encode(open(path, 'rb').read()).decode('ascii')

b64_base = to_b64(os.path.join(OUT, 'courtyard_base_clean_640.png'))
b64_water = to_b64(os.path.join(OUT, 'courtyard_water_640.png'))
b64_walk = to_b64(os.path.join(OUT, 'courtyard_walk_640.png'))
b64_depth = to_b64(os.path.join(OUT, 'courtyard_depth_640.png'))
b64_norm = to_b64(os.path.join(OUT, 'courtyard_normal_640.png'))
b64_player = to_b64(os.path.join(REPO, 'assets', 'p_down.png'))
b64_box_open = to_b64(os.path.join(OUT, 'prop_box_open.png'))
b64_trash1_open = to_b64(os.path.join(OUT, 'prop_trash_26_27_open.png'))
b64_trash2_open = to_b64(os.path.join(OUT, 'prop_trash_34_30_open.png'))

html = f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>《珠海剥皮人》640×360 2.5D 像素水体 · 可开合箱子垃圾桶 · 恐怖黑夜实时验证</title>
<style>
*{{box-sizing:border-box;margin:0;padding:0}}
body{{background:#0d1118;color:#e6eaef;font:13px/1.4 system-ui,'Microsoft YaHei',sans-serif;height:100vh;display:flex;flex-direction:column;overflow:hidden}}
header{{display:flex;align-items:center;justify-content:space-between;padding:8px 14px;background:#151b24;border-bottom:1px solid #283242;gap:8px;flex-wrap:wrap}}
.title{{font-weight:700;letter-spacing:.04em;color:#f2d28b}}
.controls{{display:flex;gap:6px;flex-wrap:wrap;align-items:center}}
button{{background:#222c3b;color:#d6dde8;border:1px solid #35445a;border-radius:4px;padding:5px 10px;cursor:pointer;font-size:12px}}
button:hover{{background:#2d3b4e}}
button.on{{background:#d4a548;color:#11161f;border-color:#f0c96b;font-weight:700}}
#wrap{{flex:1;display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden;background:#090c12}}
canvas{{image-rendering:pixelated;image-rendering:crisp-edges;max-width:100%;max-height:100%;box-shadow:0 12px 40px rgba(0,0,0,.75);cursor:crosshair}}
#toast{{position:absolute;bottom:14px;left:50%;transform:translateX(-50%);background:rgba(14,18,26,.92);border:1px solid #d4a548;color:#f5deb0;padding:6px 14px;border-radius:4px;font-size:12px;pointer-events:none;opacity:0;transition:opacity .18s}}
#toast.show{{opacity:1}}
footer{{padding:6px 14px;background:#151b24;border-top:1px solid #283242;font-size:11px;color:#8fa0b5;display:flex;justify-content:space-between;gap:12px}}
</style>
</head>
<body>
<header>
  <span class="title">《珠海剥皮人》Mode A 中心院落 · 7 FPS 水体 + 2.5D 遮挡 + 可开合箱子/垃圾桶 + 修正钠灯</span>
  <div class="controls">
    <button id="btnNight" class="on">恐怖像素黑夜</button>
    <button id="btnDay">冷灰昼间底图</button>
    <button id="btnFlash" class="on">手电筒: 开 [F]</button>
    <button id="btnOpenAll">容器全部打开 [O]</button>
    <button id="btnLayer">图层诊断: 关 [L]</button>
  </div>
</header>
<div id="wrap">
  <canvas id="cv" width="640" height="360"></canvas>
  <div id="toast"></div>
</div>
<footer>
  <span id="hud">WASD 移动｜靠近纸箱/垃圾桶按 [E] 或直接点击开合（Zero-Re-Feed 状态贴片 + Depth16 遮挡）｜鼠标手电光锥</span>
  <span id="pos">pos: (368, 232)</span>
</footer>
<script>
const W=640,H=360;
const cv=document.getElementById('cv'), ctx=cv.getContext('2d');
ctx.imageSmoothingEnabled=false;
const BAYER2=[[0,2],[3,1]];
const BAYER4=[[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]];

function loadImg(src){{return new Promise(r=>{{const i=new Image();i.onload=()=>r(i);i.src=src;}})}}
function getPixels(img){{const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const g=c.getContext('2d');g.drawImage(img,0,0);return g.getImageData(0,0,img.width,img.height).data;}}

let nightMode=true, flashOn=true, layerDbg=0;
const keys={{}};
let px=368, py=232, mx=260, my=175;
const LAMPS=[
  [338,38,155,[1.0,0.66,0.28],1.30],
  [478,132,160,[1.0,0.66,0.28],1.32],
  [238,286,145,[1.0,0.66,0.28],1.20],
  [454,316,125,[1.0,0.66,0.28],1.02],
  [82,196,78,[0.95,0.84,0.56],0.55],
];
// Tucked strictly beneath each metal sodium lamp hood lip (zero protrusion!)
const BULBS=[[338,40.2],[478,134.2],[238,287.8],[454,317.8]];

// Interactive Mode C Zero-Re-Feed State-Overlay Containers (strictly read-only base master!)
const CONTAINERS=[
  {{id:'box_38_21',name:'旧纸箱',x0:553,y0:197,cx:585,cy:226,maxD:265,open:false,ov:null,msgOpen:'翻开旧纸箱：里头露出半张 1988 年旧报纸与空盒',msgClose:'合上了旧纸箱盖'}},
  {{id:'trash_26_27',name:'西侧铁皮垃圾桶',x0:44,y0:112,cx:76,cy:142,maxD:175,open:false,ov:null,msgOpen:'掀开西侧铁皮垃圾桶盖：里头有黑塑料袋与揉皱的纸团',msgClose:'盖回了西侧垃圾桶盖'}},
  {{id:'trash_34_30',name:'路灯后铁皮垃圾桶',x0:185,y0:267,cx:217,cy:296,maxD:332,open:false,ov:null,msgOpen:'掀开路灯后的垃圾桶盖（Depth16 自动保持灯杆在最前！）',msgClose:'盖回了路灯后的垃圾桶盖'}},
];

let toastTimer=null;
function showToast(msg){{
  const el=document.getElementById('toast');
  el.textContent=msg; el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>el.classList.remove('show'),2600);
}}

function syncBtns(){{
  document.getElementById('btnNight').classList.toggle('on',nightMode);
  document.getElementById('btnDay').classList.toggle('on',!nightMode);
  document.getElementById('btnFlash').classList.toggle('on',flashOn);
  document.getElementById('btnFlash').textContent='手电筒: '+(flashOn?'开 [F]':'关 [F]');
  const allOpen=CONTAINERS.every(c=>c.open);
  document.getElementById('btnOpenAll').classList.toggle('on',allOpen);
  document.getElementById('btnOpenAll').textContent=allOpen?'容器全部合上 [O]':'容器全部打开 [O]';
  const names=['关 [L]','水体区 [L]','可行走SDF [L]','2.5D深度遮挡 [L]'];
  document.getElementById('btnLayer').textContent='图层诊断: '+names[layerDbg];
}}
function toggleAllContainers(){{
  const next=!CONTAINERS.every(c=>c.open);
  CONTAINERS.forEach(c=>c.open=next);
  syncBtns();
  showToast(next?'已全部打开：纸箱与两个金属垃圾桶切换为 Mode C 无损开启态':'已全部复原为原始闭合底图（Master_DP 0 字节改动）');
}}
function interactNearest(){{
  let best=null, bestD=72;
  for(const c of CONTAINERS){{
    const d=Math.hypot(px-c.cx, py-c.cy);
    if(d<bestD){{bestD=d;best=c;}}
  }}
  if(best){{
    best.open=!best.open; syncBtns();
    showToast(best.open?best.msgOpen:best.msgClose);
  }} else {{
    showToast('靠近纸箱或铁皮垃圾桶再按 [E]，也可以直接用鼠标点击任意容器切换开合！');
  }}
}}

document.getElementById('btnNight').onclick=()=>{{nightMode=true;syncBtns();}};
document.getElementById('btnDay').onclick=()=>{{nightMode=false;syncBtns();}};
document.getElementById('btnFlash').onclick=()=>{{flashOn=!flashOn;syncBtns();}};
document.getElementById('btnOpenAll').onclick=toggleAllContainers;
document.getElementById('btnLayer').onclick=()=>{{layerDbg=(layerDbg+1)%4;syncBtns();}};

window.addEventListener('keydown',e=>{{
  keys[e.code]=true;
  if(e.code==='KeyF'){{flashOn=!flashOn;syncBtns();}}
  if(e.code==='KeyL'){{layerDbg=(layerDbg+1)%4;syncBtns();}}
  if(e.code==='KeyO') toggleAllContainers();
  if(e.code==='KeyE'||e.code==='Space'){{e.preventDefault();interactNearest();}}
}});
window.addEventListener('keyup',e=>{{keys[e.code]=false;}});
cv.addEventListener('mousemove',e=>{{
  const r=cv.getBoundingClientRect();
  mx=(e.clientX-r.left)*(W/r.width);
  my=(e.clientY-r.top)*(H/r.height);
}});
cv.addEventListener('click',e=>{{
  const r=cv.getBoundingClientRect();
  const cx=(e.clientX-r.left)*(W/r.width), cy=(e.clientY-r.top)*(H/r.height);
  for(const c of CONTAINERS){{
    if(Math.hypot(cx-c.cx, cy-c.cy)<28){{
      c.open=!c.open; syncBtns();
      showToast(c.open?c.msgOpen:c.msgClose);
      return;
    }}
  }}
}});

Promise.all([
  loadImg("{b64_base}"), loadImg("{b64_water}"), loadImg("{b64_walk}"),
  loadImg("{b64_depth}"), loadImg("{b64_norm}"), loadImg("{b64_player}"),
  loadImg("{b64_box_open}"), loadImg("{b64_trash1_open}"), loadImg("{b64_trash2_open}")
]).then(([iBase,iWater,iWalk,iDepth,iNorm,iPlayer,iBoxO,iT1O,iT2O])=>{{
  const basePx=getPixels(iBase), waterPx=getPixels(iWater), walkPx=getPixels(iWalk), depthPx=getPixels(iDepth), normPx=getPixels(iNorm);
  const plW=iPlayer.width, plH=iPlayer.height, plPx=getPixels(iPlayer);
  CONTAINERS[0].ov=getPixels(iBoxO);
  CONTAINERS[1].ov=getPixels(iT1O);
  CONTAINERS[2].ov=getPixels(iT2O);

  const wIdx=[];
  for(let i=0;i<W*H;i++) if(waterPx[i*4]===96) wIdx.push(i);
  const frameImg=ctx.createImageData(W,H), fd=frameImg.data;

  function canWalk(x,y){{
    const ix=Math.round(x), iy=Math.round(y);
    if(ix<4||iy<4||ix>=W-4||iy>=H-4) return false;
    return walkPx[(iy*W+ix)*4]>=128;
  }}

  let last=performance.now();
  function tick(now){{
    const dt=Math.min(0.05,(now-last)/1000); last=now;
    let vx=0,vy=0;
    if(keys.KeyW||keys.ArrowUp) vy-=1;
    if(keys.KeyS||keys.ArrowDown) vy+=1;
    if(keys.KeyA||keys.ArrowLeft) vx-=1;
    if(keys.KeyD||keys.ArrowRight) vx+=1;
    if(vx||vy){{
      const l=Math.hypot(vx,vy); vx/=l; vy/=l;
      const spd=66*dt;
      const nx=px+vx*spd, ny=py+vy*spd*0.65;
      if(canWalk(nx,ny)){{px=nx;py=ny;}}
      else if(canWalk(nx,py)) px=nx;
      else if(canWalk(px,ny)) py=ny;
      document.getElementById('pos').textContent=`pos: (${{px|0}}, ${{py|0}})`;
    }}

    // 1) Copy frozen Read-Only base_clean
    fd.set(basePx);

    // 1.5) Stamp opened Mode C Zero-Re-Feed container state overlays with per-pixel Depth16 occlusion!
    for(const c of CONTAINERS){{
      if(!c.open || !c.ov) continue;
      const ov=c.ov;
      for(let sy=0;sy<64;sy++){{
        const dy=c.y0+sy; if(dy<0||dy>=H) continue;
        for(let sx=0;sx<64;sx++){{
          const dx=c.x0+sx; if(dx<0||dx>=W) continue;
          const sp=(sy*64+sx)*4;
          if(ov[sp+3]<128) continue;
          const dp=(dy*W+dx)*4;
          const occA=depthPx[dp+3];
          const sceneD=depthPx[dp]*256+depthPx[dp+2];
          if(occA>127 && sceneD>c.maxD) continue;
          fd[dp]=ov[sp]; fd[dp+1]=ov[sp+1]; fd[dp+2]=ov[sp+2];
        }}
      }}
    }}

    // 2) Stepped 7 FPS pixel water on octagonal rockery fountain pond!
    const tq=Math.floor((now/1000)*7.0)/7.0;
    for(let k=0;k<wIdx.length;k++){{
      const i=wIdx[k], x=i%W, y=(i/W)|0, p4=i*4;
      const dShore=(waterPx[p4+1]-64)*0.5, dNoz=waterPx[p4+2]*0.25;
      const b2=BAYER2[y&1][x&1]*0.25;
      let r=fd[p4],g=fd[p4+1],b=fd[p4+2];
      const ringW=Math.sin(dNoz*0.72-tq*5.2)*Math.max(0,1-dNoz/26);
      const shim=Math.sin(x*0.22+y*0.44+tq*2.4)*Math.cos(y*0.34-x*0.12-tq*1.9);
      const emod=Math.sin(x*0.35-y*0.28+tq*2.1);
      if(dNoz<22 && ringW>0.48+b2*0.22){{r=Math.min(235,r*0.45+115);g=Math.min(245,g*0.45+132);b=Math.min(242,b*0.45+128);}}
      else if(dShore<2.2 && emod>0.22+b2*0.28){{r=Math.min(220,r+26);g=Math.min(232,g+34);b=Math.min(230,b+32);}}
      else if(shim>0.62+b2*0.22 && dShore>=2){{r=Math.min(225,r+22);g=Math.min(236,g+30);b=Math.min(234,b+28);}}
      else if(shim<-0.58-b2*0.18 && dShore>=2.5){{r*=0.88;g*=0.90;b*=0.92;}}
      fd[p4]=r;fd[p4+1]=g;fd[p4+2]=b;
    }}

    // 3) Draw 1:1 pixel character with true 2.5D uint16 Depth16 occlusion (D = R*256 + B)!
    const footD=py;
    const ox=Math.round(px-plW/2), oy=Math.round(py-plH+3);
    for(let sy=0;sy<plH;sy++){{
      const dy=oy+sy; if(dy<0||dy>=H) continue;
      for(let sx=0;sx<plW;sx++){{
        const dx=ox+sx; if(dx<0||dx>=W) continue;
        const sp=(sy*plW+sx)*4; if(plPx[sp+3]<128) continue;
        const dp=(dy*W+dx)*4;
        const occA=depthPx[dp+3];
        const sceneD=depthPx[dp]*256+depthPx[dp+2];
        if(occA>127 && sceneD>footD+2) continue;
        fd[dp]=plPx[sp]; fd[dp+1]=plPx[sp+1]; fd[dp+2]=plPx[sp+2];
      }}
    }}

    // 4) Original Pixel-Horror Night Lighting (4x4 Bayer dithering + normal shading + tucked sodium lamp bulbs + mouse flashlight!)
    if(nightMode){{
      const t=now/1000;
      const fx=px, fy=py-14;
      const adx=mx-fx, ady=my-fy, al=Math.hypot(adx,ady)||1;
      const fdx=adx/al, fdy=ady/al;
      const flick=0.95+0.04*Math.sin(t*7.2)+0.02*Math.sin(t*19.1);
      for(let y=0;y<H;y++){{
        const bRow=BAYER4[y&3];
        for(let x=0;x<W;x++){{
          const i=y*W+x, p4=i*4;
          const b4=bRow[x&3]/16.0;
          let lr=0.048, lg=0.062, lb=0.105;
          const nx=(normPx[p4]/255)*2-1, ny=(normPx[p4+1]/255)*2-1, nz=(normPx[p4+2]/255)*2-1;
          for(let li=0;li<LAMPS.length;li++){{
            const L=LAMPS[li], dx=x-L[0], dy=(y-L[1])*1.18;
            const d2=dx*dx+dy*dy, r=L[2];
            if(d2>=r*r) continue;
            const d=Math.sqrt(d2);
            let att=1-d/r; att=att*att*(3-2*att);
            const nd=Math.max(0.28,Math.min(1.18,0.58+0.42*(nx*(-dx/Math.max(8,d))+ny*0.72+nz*(-dy/Math.max(8,d)))));
            const q=Math.floor(att*7+b4)/7 * L[4] * (li<4?flick:1) * nd;
            lr+=q*L[3][0]; lg+=q*L[3][1]; lb+=q*L[3][2];
          }}
          const rx=x-fx, ry=y-fy, fd2=rx*rx+ry*ry;
          if(fd2<225*225){{
            const d=Math.sqrt(fd2);
            let tot=0;
            if(d<36){{const h=(1-d/36); tot+=Math.floor(h*h*5+b4)/5 * 0.34;}}
            if(flashOn){{
              const ca=(rx*fdx+ry*fdy)/Math.max(1,d);
              if(ca>0.80){{
                const cone=Math.min(1,(ca-0.80)/0.15);
                const att=(1-d/225);
                tot+=Math.floor(cone*att*att*8+b4)/8 * 1.55;
              }}
            }}
            lr+=tot*0.96; lg+=tot*0.98; lb+=tot*1.05;
          }}
          let r=(fd[p4]/255)*lr, g=(fd[p4+1]/255)*lg, b=(fd[p4+2]/255)*lb;
          if(waterPx[p4]===96){{r+=0.05*(0.4+0.6*b4);g+=0.08*(0.4+0.6*b4);b+=0.12*(0.4+0.6*b4);}}
          fd[p4]=Math.min(255,(r/(1+r*0.25))*255)|0;
          fd[p4+1]=Math.min(255,(g/(1+g*0.25))*255)|0;
          fd[p4+2]=Math.min(255,(b/(1+b*0.25))*255)|0;
        }}
      }}
      // Tucked-under warm amber sodium lamp filaments (strictly below metal hood rim!)
      for(let bi=0;bi<BULBS.length;bi++){{
        const bx=BULBS[bi][0], by=BULBS[bi][1];
        for(let y=Math.floor(by-1);y<=Math.ceil(by+2);y++){{
          if(y<0||y>=H||y<by-0.6) continue;
          for(let x=Math.floor(bx-3);x<=Math.ceil(bx+3);x++){{
            if(x<0||x>=W) continue;
            const el=((x-bx)*(x-bx))/4.2 + ((y-by)*(y-by))/1.8;
            if(el<1.0){{
              const p4=(y*W+x)*4;
              fd[p4]=Math.max(fd[p4],232); fd[p4+1]=Math.max(fd[p4+1],192); fd[p4+2]=Math.max(fd[p4+2],98);
            }}
          }}
        }}
      }}
    }}

    // 5) Optional Layer Diagnostic Overlay [L]
    if(layerDbg===1){{for(let k=0;k<wIdx.length;k++){{const p4=wIdx[k]*4;fd[p4]=40;fd[p4+1]=220;fd[p4+2]=255;}}}}
    else if(layerDbg===2){{for(let i=0;i<W*H;i++){{const p4=i*4;if(walkPx[p4]>=128){{fd[p4+1]=Math.min(255,fd[p4+1]+60);}}}}}}
    else if(layerDbg===3){{for(let i=0;i<W*H;i++){{const p4=i*4;if(depthPx[p4+3]>127){{fd[p4]=Math.min(255,fd[p4]+75);fd[p4+2]=Math.min(255,fd[p4+2]+75);}}}}}}

    ctx.putImageData(frameImg,0,0);

    // Subtle pixel hover bracket over clickable interactive containers
    for(const c of CONTAINERS){{
      if(Math.hypot(mx-c.cx, my-c.cy)<28 || Math.hypot(px-c.cx, py-c.cy)<58){{
        ctx.strokeStyle=c.open?'#7ee0a8':'#f2d28b';
        ctx.lineWidth=1;
        ctx.strokeRect((c.cx-16)|0, (c.cy-18)|0, 32, 32);
      }}
    }}
    requestAnimationFrame(tick);
  }}
  requestAnimationFrame(tick);
}});
</script>
</body>
</html>"""

html_path = os.path.join(ART, 'zhuhai_courtyard_25d_live.html')
with open(html_path, 'w', encoding='utf-8') as f:
    f.write(html)
print('Wrote self-contained interactive 2.5D HTML artifact:', html_path, f'({os.path.getsize(html_path)//1024} KB)')

