#!/usr/bin/env python3
"""
Builds Mode C Zero-Re-Feed binary-alpha (alpha in {0, 255}) Opened-State pixel-art overlays
for searchable 1980s containers (cardboard box & galvanized metal trash can), plus a
400% side-by-side Closed vs Opened QA sheet (with Depth16 foreground pole occlusion!).
"""
import os, math
import numpy as np
from PIL import Image, ImageDraw

REPO = '/home/antigravity/obtusecat12/zhuhaiskingame2'
ART = '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/37e60d51-c75c-4595-92dc-d1527119e97a'
SCENE = os.path.join(REPO, 'pixel_scenes', 'zhuhai_courtyard_640')
LAYERS = os.path.join(REPO, 'greybox', 'zhuhai-72x50', 'exports', 'pilot_640_layers')
OUT = os.path.join(SCENE, 'playable_25d')
os.makedirs(OUT, exist_ok=True)

master = np.array(Image.open(os.path.join(SCENE, 'Master_DP.png')).convert('RGB'))
depth_rgba = np.array(Image.open(os.path.join(LAYERS, '05_depth16.png')).convert('RGBA'))
sceneD = depth_rgba[:, :, 0].astype(np.int32) * 256 + depth_rgba[:, :, 2].astype(np.int32)
occA = depth_rgba[:, :, 3]

def fill_poly(buf, pts, color):
    im = Image.new('L', (buf.shape[1], buf.shape[0]), 0)
    ImageDraw.Draw(im).polygon(pts, fill=255)
    m = np.array(im) > 127
    buf[m] = color
    return m

def stroke_poly(buf, pts, color, closed=True):
    im = Image.new('L', (buf.shape[1], buf.shape[0]), 0)
    d = ImageDraw.Draw(im)
    seq = list(pts) + ([pts[0]] if closed else [])
    d.line(seq, fill=255, width=1)
    m = np.array(im) > 127
    buf[m] = color
    return m

# ------------------------------------------------------------------
# 1) CARDBOARD BOX OPENED OVERLAY (64x64 RGBA, anchor=(32,42) -> box_38_21)
#    Soft weathered umber outlines matching Master_DP closed box style!
# ------------------------------------------------------------------
def make_box_open():
    ov = np.zeros((64, 64, 4), dtype=np.uint8)
    C_OUTLINE   = (92, 74, 58, 255)
    C_OUT_DARK  = (68, 54, 43, 255)
    C_DEEP      = (44, 35, 30, 255)
    C_DARK_IN   = (62, 50, 41, 255)
    C_INNER_L   = (114, 94, 75, 255)
    C_INNER_R   = (90, 73, 58, 255)
    C_FLAP_BL   = (194, 166, 136, 255)
    C_FLAP_BL_H = (212, 186, 156, 255)
    C_FLAP_BR   = (166, 139, 112, 255)
    C_FLAP_BR_S = (148, 123, 98, 255)
    C_FLAP_FL   = (176, 148, 120, 255)
    C_FLAP_FR   = (138, 113, 89, 255)
    C_RIM_HI    = (216, 192, 162, 255)
    C_SHADOW_L  = (112, 92, 74, 255)
    C_SHADOW_R  = (86, 70, 56, 255)
    C_TAPE      = (186, 170, 145, 255)
    C_PAPER_HI  = (204, 198, 184, 255)
    C_PAPER_SH  = (156, 150, 138, 255)

    T = (31, 8)
    L = (14, 17)
    R = (49, 17)
    F = (31, 26)

    # A) Subtle soft cast shadow directly beneath hanging front flaps on box walls
    fill_poly(ov, [(14, 18), (31, 27), (28, 32), (12, 24)], C_SHADOW_L)
    fill_poly(ov, [(31, 27), (49, 18), (50, 24), (34, 32)], C_SHADOW_R)

    # B) Back-Left Flap folded upward & outward off edge L->T
    bl_flap = [(14, 17), (31, 8), (24, 3), (7, 12)]
    m_bl = fill_poly(ov, bl_flap, C_FLAP_BL)
    for y, x in zip(*np.where(m_bl)):
        if (x * 2 + y) % 7 == 0:
            ov[y, x] = (182, 154, 124, 255)
    stroke_poly(ov, [(8, 12), (24, 4)], C_FLAP_BL_H, closed=False)
    fill_poly(ov, [(15, 9), (19, 6), (22, 9), (17, 12)], C_TAPE)
    stroke_poly(ov, bl_flap, C_OUTLINE, closed=True)

    # C) Back-Right Flap folded upward & outward off edge T->R
    br_flap = [(31, 8), (49, 17), (56, 12), (38, 3)]
    m_br = fill_poly(ov, br_flap, C_FLAP_BR)
    for y, x in zip(*np.where(m_br)):
        if (x * 3 + y) % 7 == 0:
            ov[y, x] = C_FLAP_BR_S
    stroke_poly(ov, [(38, 4), (55, 12)], (184, 156, 126, 255), closed=False)
    fill_poly(ov, [(41, 7), (46, 10), (43, 13), (38, 10)], (162, 146, 122, 255))
    stroke_poly(ov, br_flap, C_OUTLINE, closed=True)

    # D) Hollow Box Opening strictly inside T-R-F-L diamond (smooth organic corrugated walls, zero checkerboard!)
    m_in = fill_poly(ov, [T, R, F, L], C_DEEP)
    fill_poly(ov, [T, (31, 17), (20, 20), L], C_INNER_R)
    fill_poly(ov, [T, R, (43, 20), (31, 17)], C_INNER_L)
    # Soft stepped depth shadow bands descending into hollow cavity
    for y, x in zip(*np.where(m_in)):
        if 15 <= y <= 18 and ov[y, x, 0] > 70:
            ov[y, x] = C_DARK_IN if (y >= 17) else (78, 63, 50, 255)
    for y in range(9, 18):
        ov[y, 31] = C_OUT_DARK

    # Folded 1980s newspaper / clue scrap resting inside open box
    fill_poly(ov, [(24, 19), (33, 17), (36, 21), (28, 23)], C_PAPER_HI)
    fill_poly(ov, [(28, 21), (35, 19), (36, 21), (28, 23)], C_PAPER_SH)
    ov[19, 27] = C_OUTLINE; ov[20, 30] = C_OUTLINE; ov[19, 32] = C_OUTLINE

    # Crisp 1px open corrugated cardboard rim highlight
    stroke_poly(ov, [L, T, R], C_RIM_HI, closed=False)
    stroke_poly(ov, [L, F, R], C_OUT_DARK, closed=False)

    # E) Front-Left Flap folded outward & slightly hanging over left upper face
    fl_flap = [(14, 17), (31, 26), (27, 31), (10, 22)]
    m_fl = fill_poly(ov, fl_flap, C_FLAP_FL)
    for y, x in zip(*np.where(m_fl)):
        if (x + y * 2) % 6 == 0:
            ov[y, x] = (162, 136, 108, 255)
    stroke_poly(ov, [(14, 17), (31, 26)], C_RIM_HI, closed=False)
    stroke_poly(ov, [(10, 22), (27, 31), (31, 26)], C_OUT_DARK, closed=False)
    stroke_poly(ov, [(14, 17), (10, 22)], C_OUTLINE, closed=False)

    # F) Front-Right Flap folded outward & hanging over right upper face
    fr_flap = [(31, 26), (49, 17), (53, 22), (35, 31)]
    m_fr = fill_poly(ov, fr_flap, C_FLAP_FR)
    for y, x in zip(*np.where(m_fr)):
        if (x * 2 + y) % 6 == 0:
            ov[y, x] = (124, 101, 79, 255)
    stroke_poly(ov, [(31, 26), (49, 17)], C_FLAP_BL, closed=False)
    stroke_poly(ov, [(31, 26), (35, 31), (53, 22), (49, 17)], C_OUT_DARK, closed=False)

    ov[:, :, 3] = np.where(ov[:, :, 3] > 0, 255, 0)
    return ov

# ------------------------------------------------------------------
# 2) METAL TRASH CAN OPENED OVERLAY (64x64 RGBA, anchor=(32,42))
#    Extrapolates exact surrounding sidewalk pixels (with real tile grout!) into the
#    exposed top-left rim where the closed lid dome used to sit, and renders soft steel outlines!
# ------------------------------------------------------------------
def make_trash_open(crop_rgb):
    ov = np.zeros((64, 64, 4), dtype=np.uint8)
    C_OUTLINE  = (64, 70, 78, 255)
    C_OUT_DARK = (46, 51, 58, 255)
    C_HOLLOW   = (36, 40, 46, 255)
    C_HOLLOW2  = (50, 56, 64, 255)
    C_RIM_HI   = (188, 193, 195, 255)
    C_RIM_MID  = (136, 144, 148, 255)
    C_RIM_SH   = (84, 92, 98, 255)
    C_LID_HI   = (194, 198, 196, 255)
    C_LID_MID  = (156, 162, 164, 255)
    C_LID_SH   = (112, 118, 122, 255)
    C_BAG      = (56, 62, 68, 255)
    C_PAPER    = (196, 193, 182, 255)
    C_RUST     = (104, 86, 72, 255)

    yy, xx = np.mgrid[0:64, 0:64]
    old_lid = (((xx - 31.5) / 14.0) ** 2 + ((yy - 16.5) / 7.5) ** 2) <= 1.0
    old_dome_top = old_lid & (yy <= 17)
    # Seamless isometric diagonal pavement continuation from real pixels just above & left of the lid!
    for y, x in zip(*np.where(old_dome_top)):
        # Copy along 2:1 isometric sidewalk diagonal (-2k, -k) until outside old_lid!
        sx, sy = x, y
        for _ in range(12):
            sx -= 2; sy -= 1
            if sy >= 0 and sx >= 0 and not old_lid[sy, sx]:
                break
        sx = int(np.clip(sx, 0, 63)); sy = int(np.clip(sy, 0, 63))
        r, g, b = crop_rgb[sy, sx]
        ov[y, x] = (int(r), int(g), int(b), 255)

    # A) Open circular galvanized metal bin rim at (cx=31.5, cy=18.5)
    outer_rim = (((xx - 31.5) / 12.6) ** 2 + ((yy - 18.5) / 5.4) ** 2) <= 1.0
    mid_rim   = (((xx - 31.5) / 11.4) ** 2 + ((yy - 18.5) / 4.4) ** 2) <= 1.0
    inner_pit = (((xx - 31.5) / 10.2) ** 2 + ((yy - 18.5) / 3.6) ** 2) <= 1.0

    ov[outer_rim] = C_OUTLINE
    ov[mid_rim] = C_RIM_MID
    ov[mid_rim & (yy <= 18) & (xx <= 35)] = C_RIM_HI
    ov[mid_rim & (yy >= 20)] = C_RIM_SH
    ov[inner_pit] = C_HOLLOW
    inner_wall = inner_pit & (yy <= 17)
    for y, x in zip(*np.where(inner_wall)):
        ov[y, x] = C_RIM_SH if (x % 3 == 0) else C_HOLLOW2
    fill_poly(ov, [(23, 18), (29, 17), (32, 20), (25, 21)], C_BAG)
    ov[18, 26] = (74, 80, 88, 255); ov[19, 27] = (74, 80, 88, 255)
    fill_poly(ov, [(31, 18), (35, 18), (34, 20), (31, 20)], C_PAPER)
    ov[19, 33] = (158, 155, 146, 255)
    ov[20, 23] = C_RUST; ov[21, 38] = C_RUST

    front_lip = (((xx - 31.5) / 12.6) ** 2 + ((yy - 19.6) / 5.2) ** 2 <= 1.0) & (yy >= 22) & (~inner_pit)
    ov[front_lip] = C_RIM_SH
    front_lip_out = (((xx - 31.5) / 12.6) ** 2 + ((yy - 20.4) / 5.2) ** 2 <= 1.0) & (yy >= 23) & (~front_lip)
    ov[front_lip_out] = C_OUT_DARK

    # B) Tilted / Hinged-Off Metal Lid resting crooked on the BACK-RIGHT rim
    ang = math.radians(-38.0)
    ca, sa = math.cos(ang), math.sin(ang)
    dx = xx - 40.5; dy = yy - 11.2
    rx_rot = dx * ca - dy * sa; ry_rot = dx * sa + dy * ca
    lid_out = ((rx_rot / 10.2) ** 2 + (ry_rot / 4.8) ** 2) <= 1.0
    lid_in  = ((rx_rot / 9.0) ** 2 + (ry_rot / 3.7) ** 2) <= 1.0
    lid_hi  = ((rx_rot / 7.0) ** 2 + ((ry_rot + 0.8) / 2.3) ** 2) <= 1.0
    dx2 = xx - 39.8; dy2 = yy - 12.6
    rx2 = dx2 * ca - dy2 * sa; ry2 = dx2 * sa + dy2 * ca
    lid_under = ((rx2 / 9.8) ** 2 + (ry2 / 4.5) ** 2) <= 1.0

    ov[lid_under] = C_OUT_DARK
    ov[lid_out] = C_OUTLINE
    ov[lid_in] = C_LID_MID
    ov[lid_in & (ry_rot > 0.9)] = C_LID_SH
    ov[lid_hi] = C_LID_HI
    for y, x in zip(*np.where(lid_in)):
        if (x + y * 3) % 7 == 0:
            ov[y, x] = C_LID_SH
    fill_poly(ov, [(39, 9), (42, 7), (44, 8), (41, 10)], C_OUT_DARK)
    ov[8, 41] = C_RIM_HI; ov[8, 42] = C_RIM_MID

    ov[:, :, 3] = np.where(ov[:, :, 3] > 0, 255, 0)
    return ov

box_ov = make_box_open()
trash1_ov = make_trash_open(master[112:176, 44:108])
trash2_ov = make_trash_open(master[267:331, 185:249])

Image.fromarray(box_ov, 'RGBA').save(os.path.join(OUT, 'prop_box_open.png'))
Image.fromarray(trash1_ov, 'RGBA').save(os.path.join(OUT, 'prop_trash_26_27_open.png'))
Image.fromarray(trash2_ov, 'RGBA').save(os.path.join(OUT, 'prop_trash_34_30_open.png'))

def stamp_with_depth(canvas_rgb, ov_rgba, x0, y0, prop_max_depth):
    out = canvas_rgb.copy()
    h, w, _ = ov_rgba.shape
    for sy in range(h):
        dy = y0 + sy
        if dy < 0 or dy >= out.shape[0]: continue
        for sx in range(w):
            dx = x0 + sx
            if dx < 0 or dx >= out.shape[1]: continue
            if ov_rgba[sy, sx, 3] < 128: continue
            if occA[dy, dx] > 127 and sceneD[dy, dx] > prop_max_depth: continue
            out[dy, dx] = ov_rgba[sy, sx, :3]
    return out

opened_master = master.copy()
opened_master = stamp_with_depth(opened_master, box_ov, 553, 197, prop_max_depth=265)
opened_master = stamp_with_depth(opened_master, trash1_ov, 44, 112, prop_max_depth=175)
opened_master = stamp_with_depth(opened_master, trash2_ov, 185, 267, prop_max_depth=332)

mask_all = np.zeros(master.shape[:2], dtype=bool)
for ov, x0, y0 in [(box_ov, 553, 197), (trash1_ov, 44, 112), (trash2_ov, 185, 267)]:
    mask_all[y0:y0+64, x0:x0+64] |= (ov[:, :, 3] > 0)
outer_mae = float(np.abs(opened_master[~mask_all].astype(float) - master[~mask_all].astype(float)).mean())
print(f"Polished Zero-Re-Feed outer_MAE = {outer_mae:.6f} (changed px = {int(mask_all.sum())})")

Z = 4
cw, ch = 64 * Z, 54 * Z
pad, hdr = 12, 28
sheet = Image.new('RGB', (cw * 3 + pad * 4, ch * 2 + hdr * 2 + pad * 3), (18, 21, 27))
draw = ImageDraw.Draw(sheet)

items = [
    ("Cardboard Box (box_38_21)", 553, 197),
    ("Metal Trash Can (trash_26_27)", 44, 112),
    ("Trash Can Behind Pole (Depth16 Occlusion!)", 185, 267),
]
for i, (label, x0, y0) in enumerate(items):
    px = pad + i * (cw + pad)
    closed_crop = Image.fromarray(master[y0:y0+54, x0:x0+64]).resize((cw, ch), Image.Resampling.NEAREST)
    open_crop   = Image.fromarray(opened_master[y0:y0+54, x0:x0+64]).resize((cw, ch), Image.Resampling.NEAREST)
    draw.text((px + 4, pad + 6), f"CLOSED: {label}", fill=(190, 200, 214))
    sheet.paste(closed_crop, (px, pad + hdr))
    draw.text((px + 4, pad * 2 + hdr + ch + 6), f"OPENED (Mode C Zero-Re-Feed Overlay)", fill=(242, 206, 112))
    sheet.paste(open_crop, (px, pad * 2 + hdr * 2 + ch))

out_qa = os.path.join(ART, 'zhuhai72_open_props_qa.png')
sheet.save(out_qa)
print("Saved polished Closed vs Opened QA sheet ->", out_qa)
