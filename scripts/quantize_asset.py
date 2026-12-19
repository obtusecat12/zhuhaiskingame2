#!/usr/bin/env python3
"""
scripts/quantize_asset.py — 《珠海剥皮人》真像素量化与正透视资产烘焙管线
支持两种输入源：
  1) 仓库内 assets_raw/<name>.png|.jpg（用户用 Google Flow / NB3 手动生成并放入即可覆盖！）
  2) 对话生成的母版图（默认自动读取）

核心处理保证「真像素图」质感：
  - 像素块网格降采样 + 边缘去品红防紫边
  - 强制有限调色板量化（24~40色受控色阶 + 4×4 Bayer 细微有序抖动，彻底消除1600万色高清插画模糊感！）
  - 柔化生硬纯黑漫画描边为写实深色内描边（sel-out）
  - 门/窗/卷帘门直接无缝合成在同一套「竖条黑缝马赛克」外墙基底上，彻底消灭 32×32 拼缝割裂！
"""
import os, glob, math
from PIL import Image, ImageEnhance, ImageFilter

REPO = '/home/antigravity/obtusecat12/zhuhaiskingame2'
RAW_DIR = os.path.join(REPO, 'assets_raw')
OUT_DIR = os.path.join(REPO, 'assets')
ART_DIR = '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/37e60d51-c75c-4595-92dc-d1527119e97a'
os.makedirs(RAW_DIR, exist_ok=True)
os.makedirs(OUT_DIR, exist_ok=True)

BAYER4 = [
   0,  8,  2, 10,
  12,  4, 14,  6,
   3, 11,  1,  9,
  15,  7, 13,  5,
]

def find_plate(prefix):
    # 优先读取用户手动放入 assets_raw/ 的同名素材
    for ext in ('.png', '.jpg', '.jpeg', '.webp'):
        p = os.path.join(RAW_DIR, prefix + ext)
        if os.path.exists(p):
            return Image.open(p).convert('RGB')
    matches = sorted(glob.glob(os.path.join(ART_DIR, prefix + '_*.jpg')))
    if not matches:
        matches = sorted(glob.glob(os.path.join(ART_DIR, prefix + '*.png')))
    if not matches:
        return None
    return Image.open(matches[-1]).convert('RGB')

def true_pixel_quantize(rgba, n_colors=28, bright=0.86, sat=0.86, contrast=1.08, soften_black=True):
    """将任意高分辨率原图转化为严格受控色阶、硬边缘、零模糊插画感的真像素画！"""
    w, h = rgba.size
    alpha = rgba.getchannel('A') if rgba.mode == 'RGBA' else Image.new('L', (w, h), 255)
    rgb = rgba.convert('RGB')
    rgb = ImageEnhance.Color(rgb).enhance(sat)
    rgb = ImageEnhance.Contrast(rgb).enhance(contrast)
    rgb = ImageEnhance.Brightness(rgb).enhance(bright)

    # 先叠加极轻微 4×4 Bayer 预抖动再做 Median-Cut 有限调色板量化（经典大师级真像素质感！）
    px = rgb.load()
    ap = alpha.load()
    for y in range(h):
        for x in range(w):
            if ap[x, y] < 128:
                px[x, y] = (0, 0, 0)
                continue
            r, g, b = px[x, y]
            # 柔化死黑漫画线 (#000000 -> 写实冷暗灰蓝深色描边)
            if soften_black and r < 22 and g < 22 and b < 24:
                r = max(20, r + 14)
                g = max(22, g + 15)
                b = max(28, b + 20)
            d = ((BAYER4[(y & 3) * 4 + (x & 3)] / 16.0) - 0.5) * 10.0
            px[x, y] = (
                max(0, min(255, int(r * 0.98 + d))),
                max(0, min(255, int(g + d))),
                max(0, min(255, int(b * 1.03 + d))),
            )

    # 强制索引化有限色板（真像素核心！）
    q = rgb.quantize(colors=n_colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGBA')
    qp = q.load()
    for y in range(h):
        for x in range(w):
            if ap[x, y] < 128:
                qp[x, y] = (0, 0, 0, 0)
            else:
                r, g, b, _ = qp[x, y]
                qp[x, y] = (r, g, b, 255)
    return q

def remove_magenta(im_rgb):
    w, h = im_rgb.size
    rgba = im_rgb.convert('RGBA')
    px = rgba.load()
    is_bg = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            r, g, b, _ = px[x, y]
            mag = min(r, b) - g
            if (mag > 48 and r > 125 and b > 125) or (r > 180 and b > 180 and g < 135):
                is_bg[y][x] = True
                px[x, y] = (0, 0, 0, 0)
    # 清除 1px 粉红抗锯齿残留边
    clr = []
    for y in range(h):
        for x in range(w):
            if is_bg[y][x]:
                continue
            r, g, b, _ = px[x, y]
            mag = min(r, b) - g
            near = False
            for dy in (-1, 0, 1):
                ny = y + dy
                if 0 <= ny < h:
                    for dx in (-1, 0, 1):
                        nx = x + dx
                        if 0 <= nx < w and is_bg[ny][nx]:
                            near = True; break
                if near: break
            if near and mag > 22 and r > 90 and b > 90:
                clr.append((x, y))
    for x, y in clr:
        is_bg[y][x] = True
        px[x, y] = (0, 0, 0, 0)
    # 抑制残留紫红反光
    for y in range(h):
        for x in range(w):
            if is_bg[y][x]:
                continue
            r, g, b, a = px[x, y]
            mag = min(r, b) - g
            if mag > 16 and abs(r - b) < 62 and r > 65:
                t = min(1.0, (mag - 12) / 50.0)
                px[x, y] = (int(r * (1 - t * 0.6) + g * (t * 0.6)), g, int(b * (1 - t * 0.6) + g * (t * 0.6)), a)
    return rgba

def tight_bbox(rgba, pad=1):
    w, h = rgba.size
    px = rgba.load()
    x0, y0, x1, y1 = w, h, -1, -1
    for y in range(h):
        for x in range(w):
            if px[x, y][3] > 20:
                if x < x0: x0 = x
                if y < y0: y0 = y
                if x > x1: x1 = x
                if y > y1: y1 = y
    if x1 < x0:
        return (0, 0, w, h)
    return (max(0, x0 - pad), max(0, y0 - pad), min(w, x1 + 1 + pad), min(h, y1 + 1 + pad))

def extract_ortho(sheet, box, out_name, max_w, max_h, n_colors=26, bright=0.86, sat=0.86, erase=None, exact=None):
    # 若用户手动在 assets_raw/ 放了单张独立覆盖图，优先使用用户图！
    base_key = os.path.splitext(out_name)[0]
    custom = find_plate(base_key)
    sub = custom if custom is not None else sheet.crop(box)
    rgba = remove_magenta(sub)
    if erase and custom is None:
        pxe = rgba.load()
        sw, sh = rgba.size
        for (ex0, ey0, ex1, ey1) in erase:
            for y in range(max(0, ey0), min(sh, ey1)):
                for x in range(max(0, ex0), min(sw, ex1)):
                    pxe[x, y] = (0, 0, 0, 0)
    rgba = rgba.crop(tight_bbox(rgba, 1))
    bw, bh = rgba.size
    if exact:
        tw, th = exact
    else:
        sc = min(max_w / max(1, bw), max_h / max(1, bh))
        tw = max(4, int(round(bw * sc)))
        th = max(4, int(round(bh * sc)))
    # 使用 BOX 区域平均降采样（比 Lanczos 少振铃、保留像素块结构）后直接做有限色板真像素量化
    ds = rgba.resize((tw, th), Image.BOX)
    out = true_pixel_quantize(ds, n_colors=n_colors, bright=bright, sat=sat)
    out.save(os.path.join(OUT_DIR, out_name))
    print('TruePixel Sprite:', out_name, out.size)
    return out

# =====================================================================
# 1. 统一无缝「竖条黑缝小白条马赛克」多层外立面系统 (tp_facade_mosaic)
# =====================================================================
fm = find_plate('tp_facade_mosaic')
if fm:
    # 建筑本体在 x=42..1302, y=68..730 (宽 1260, 高 662)
    bldg = fm.crop((44, 72, 1300, 728))
    # A) 多层上层外立面整幅长卷（384×96 = 12格宽 × 3格高，包含 2F/3F/阳台/晾衣/防盗窗/空调/落水管/女儿墙檐口！）
    #    这样整栋楼 2~5 层可无缝拼接平铺，互不重样且与 1 层材质完全一致！
    upper_raw = bldg.crop((0, 0, bldg.width, int(bldg.height * 0.72)))
    upper_px = upper_raw.resize((384, 96), Image.BOX)
    upper_q = true_pixel_quantize(upper_px.convert('RGBA'), n_colors=36, bright=0.84, sat=0.82)
    upper_q.save(os.path.join(OUT_DIR, 'facade_upper.png'))
    print('TruePixel Multi-Story Upper Facade: facade_upper.png', upper_q.size)

    # B) 1层统一竖条黑缝马赛克无缝墙带（256×32 = 8 格完全不重样的无缝连续 1 层墙体！）
    #    取建筑主体 1 层高度（含完整竖条黑缝马赛克 + 水泥防潮勒脚 + 青苔 + 落水管 + 小广告 + 局部露红砖）
    g_raw = bldg.crop((0, int(bldg.height * 0.73), bldg.width, bldg.height))
    g_px = g_raw.resize((256, 32), Image.BOX)
    g_q = true_pixel_quantize(g_px.convert('RGBA'), n_colors=32, bright=0.84, sat=0.82)
    g_q.save(os.path.join(OUT_DIR, 'wall_mosaic_strip.png'))
    print('TruePixel 1F Mosaic Strip (8 seamless tiles): wall_mosaic_strip.png', g_q.size)

    # 提取 100% 纯净无窗洞的竖条黑缝小白条马赛克柱段（中央干净柱 x=602..670 + 完整防潮水泥勒脚），
    # 左右边缘无缝拼接，作为所有普通外墙、门、窗、卷帘门、小广告的统一基底！
    clean_band = bldg.crop((602, int(bldg.height * 0.74), 670, bldg.height)).resize((32, 32), Image.BOX)
    clean_wall_base = true_pixel_quantize(clean_band.convert('RGBA'), n_colors=20, bright=0.84, sat=0.82)
    wall4 = Image.new('RGBA', (128, 32))
    for i in range(4):
        wall4.paste(clean_wall_base, (i * 32, 0))
    # 4 格在保持左右砖缝 100% 连续的前提下，加入各异的潮湿雨渍、墙根青苔与老旧落水管/明线！
    wp = wall4.load()
    for i in range(4):
        ox = i * 32
        for y in range(32):
            for x in range(32):
                r, g, b, a = wp[ox + x, y]
                if i == 1 and y < 16 and ((x + 3) % 9 < 2) and x > 4 and x < 28:
                    r, g, b = max(0, r - 18), max(0, g - 15), max(0, b - 12)
                elif i == 2 and y > 21 and ((x * 5 + y * 3) % 6 < 2) and x > 3 and x < 29:
                    r, g, b = max(0, r - 14), min(255, g + 10), max(0, b - 16)
                elif i == 3 and (x == 15 or x == 16):
                    # 细锈暗铸铁落水管贯穿墙面
                    r, g, b = (78, 62, 54) if x == 15 else (52, 42, 38)
                wp[ox + x, y] = (r, g, b, 255)
    wall4.save(os.path.join(OUT_DIR, 'wall_mosaic.png'))
    print('TruePixel Seamless Base Wall: wall_mosaic.png', wall4.size)

    # 红砖剥落变体（取自原楼 1 层真实红砖剥落处 x=415..510，柔和融回 clean_wall_base 左右边缘！）
    peel_raw = bldg.crop((412, int(bldg.height * 0.74), 510, bldg.height)).resize((32, 32), Image.BOX)
    peel_q = true_pixel_quantize(peel_raw.convert('RGBA'), n_colors=24, bright=0.84, sat=0.86)
    peel_tile = clean_wall_base.copy()
    pp = peel_q.load(); rp = peel_tile.load()
    for y in range(4, 24):
        for x in range(5, 27):
            r, g, b, _ = pp[x, y]
            # 保留红砖与灰泥裂边（r 显著高于 b 或深裂阴影）
            if (r - b > 14) or (r < 75 and g < 75 and b < 75):
                rp[x, y] = (r, g, b, 255)
    peel_tile.save(os.path.join(OUT_DIR, 'wall_brick_peel.png'))
    # 小广告片段（与现有 wall_ads 统一色板且边缘无缝接回马赛克！）
    ads_src = find_plate('tex_walls_macro')
    if ads_src:
        a_bl = ads_src.crop((4, 516, 508, 1020)).resize((64, 64), Image.BOX)
        ads4 = Image.new('RGBA', (128, 32))
        for i, (ax, ay) in enumerate([(0, 0), (32, 0), (8, 30), (28, 24)]):
            tile = clean_wall_base.copy()
            patch = true_pixel_quantize(a_bl.crop((ax, ay, ax + 32, ay + 32)).convert('RGBA'), n_colors=22, bright=0.84, sat=0.84)
            # 只把小广告纸片区域（高亮米黄/泛黄纸张）自然叠印到同一套竖条黑缝马赛克墙上！
            pp = patch.load(); tp = tile.load()
            for y in range(4, 26):
                for x in range(3, 29):
                    r, g, b, _ = pp[x, y]
                    if r > 125 and g > 112 and (r - b) > 10:
                        tp[x, y] = (r, g, b, 255)
            ads4.paste(tile, (i * 32, 0))
        ads4.save(os.path.join(OUT_DIR, 'wall_ads.png'))
        print('TruePixel Seamless Mosaic Ads: wall_ads.png', ads4.size)

    # =====================================================================
    # 2. 正透视门窗与卷帘门（直接无缝合成在 clean_wall_base 竖条黑缝马赛克上！）
    # =====================================================================
    op = find_plate('tp_openings_doors')
    if op:
        def composite_on_wall(box, out_name, dw, dh, ox, oy, n_colors=26, bright=0.88):
            sub = remove_magenta(op.crop(box))
            sub = sub.crop(tight_bbox(sub, 0)).resize((dw, dh), Image.BOX)
            sub_q = true_pixel_quantize(sub, n_colors=n_colors, bright=bright, sat=0.90)
            tile = clean_wall_base.copy()
            tile.paste(sub_q, (ox, oy), sub_q)
            tile.save(os.path.join(OUT_DIR, out_name))
            print('Seamless Wall Opening:', out_name, tile.size)

        composite_on_wall((50, 45, 290, 330),    'tile_win_lit.png',    22, 22, 5, 4, n_colors=24, bright=0.96)
        composite_on_wall((380, 45, 625, 330),   'tile_win_dark.png',   22, 22, 5, 4, n_colors=22, bright=0.84)
        composite_on_wall((690, 35, 985, 355),   'tile_shutter.png',    28, 29, 2, 3, n_colors=24, bright=0.84)
        composite_on_wall((1065, 40, 1280, 355), 'tile_door_wood.png',  22, 29, 5, 3, n_colors=24, bright=0.88)
        composite_on_wall((65, 415, 275, 730),   'tile_door_iron.png',  22, 29, 5, 3, n_colors=24, bright=0.86)
        composite_on_wall((395, 415, 610, 730),  'tile_door_locked.png',22, 29, 5, 3, n_colors=24, bright=0.88)
        composite_on_wall((730, 415, 945, 730),  'tile_door_open.png',  22, 29, 5, 3, n_colors=22, bright=0.86)

        # 红砖矮墙（无缝 64×32 两格不重样）
        lw = remove_magenta(op.crop((1000, 485, 1344, 730)))
        lw = lw.crop(tight_bbox(lw, 0)).resize((64, 32), Image.BOX)
        lw_q = true_pixel_quantize(lw, n_colors=24, bright=0.84, sat=0.86)
        lw_q.save(os.path.join(OUT_DIR, 'tile_low_wall.png'))
        print('TruePixel Low Brick Wall: tile_low_wall.png', lw_q.size)

# =====================================================================
# 3. 侧视左开「康宁小区」东大门 + 写实 80 年代正立面商铺招牌 (tp_east_gate_true_side)
# =====================================================================
eg = find_plate('tp_east_gate_true_side')
if eg:
    # A) 侧视左开东大门：剔除背景马路像素，仅保留南北马赛克柱、球灯、铁门楼横梁与左开双铁门！
    #    并拆分为北柱+上铁门(o_gate_north) 与 南柱+下铁门(o_gate_south)，让玩家从西往东穿过时完美 Y-Sort 遮挡！
    gate_crop = eg.crop((230, 38, 425, 715))
    gw, gh = gate_crop.size
    g_rgba = remove_magenta(gate_crop)
    # 清除门柱左右两侧残留的灰柏油路面背景（马路为 y=250..570 且 x 不在柱/门区域）
    gp = g_rgba.load()
    for y in range(gh):
        for x in range(gw):
            r, g, b, a = gp[x, y]
            if a == 0: continue
            # 识别平滑中性灰路面 (low sat, mid brightness) 在门柱右侧/最左侧
            is_grey_road = (abs(r - g) < 12 and abs(g - b) < 14 and 82 < r < 148)
            if is_grey_road and (x < 18 or x > 168 or (y > 265 and y < 445 and x < 112 and (r > 105 and g > 105))):
                # 保留铁栅栏锈红/深铁与白马赛克高光，清除平灰柏油
                if r < 152 and abs(r - b) < 12:
                    gp[x, y] = (0, 0, 0, 0)
    # 拆成北半段 (上柱+上铁门+横梁) 与 南半段 (下铁门+南柱)
    gn_raw = g_rgba.crop((0, 0, gw, 358)).resize((46, 84), Image.BOX)
    gs_raw = g_rgba.crop((0, 352, gw, gh)).resize((46, 84), Image.BOX)
    gn_q = true_pixel_quantize(gn_raw, n_colors=26, bright=0.88, sat=0.88)
    gs_q = true_pixel_quantize(gs_raw, n_colors=26, bright=0.88, sat=0.88)
    # 彻底清理左右多余灰路沿与铁栅栏缝隙中的灰底，让实际游戏柏油路面与人物完全自然穿透！
    gnp, gsp = gn_q.load(), gs_q.load()
    for y in range(84):
        for x in range(46):
            if x < 4 or x > 41:
                gnp[x, y] = (0, 0, 0, 0)
                gsp[x, y] = (0, 0, 0, 0)
                continue
            r, g, b, a = gnp[x, y]
            if a > 0 and x < 23 and y > 54 and abs(r - g) < 10 and abs(g - b) < 12 and r > 85:
                gnp[x, y] = (0, 0, 0, 0)
            r, g, b, a = gsp[x, y]
            if a > 0:
                if x < 23 and y > 49:
                    gsp[x, y] = (0, 0, 0, 0)
                elif x < 23 and abs(r - g) < 10 and abs(g - b) < 12 and r > 82:
                    gsp[x, y] = (0, 0, 0, 0)
    gn_q.save(os.path.join(OUT_DIR, 'o_gate_north.png'))
    gs_q.save(os.path.join(OUT_DIR, 'o_gate_south.png'))
    print('TruePixel Side-View Left-Opening East Gate:', gn_q.size, gs_q.size)

    # B) 四大 80 年代正立面写实招牌（锈铁皮棚 / 泛黄亚克力灯箱 / 霓虹录像厅 / 搪瓷烟酒）
    extract_ortho(eg, (765, 25, 1255, 210),  'o_sign_shop.png',    96, 48, n_colors=26, bright=0.90, sat=0.92)
    extract_ortho(eg, (775, 208, 1245, 385), 'o_sign_barber.png',  88, 44, n_colors=24, bright=0.92, sat=0.88)
    extract_ortho(eg, (795, 380, 1225, 560), 'o_sign_video.png',   92, 46, n_colors=26, bright=0.94, sat=0.96)
    extract_ortho(eg, (765, 560, 1255, 730), 'o_sign_tobacco.png', 88, 44, n_colors=24, bright=0.90, sat=0.88)

# =====================================================================
# 4. 严格正 3/4 俯视真像素室内家具（零斜角二透视！）
# =====================================================================
f1 = find_plate('tp_furniture_ortho_1')
if f1:
    extract_ortho(f1, (45, 25, 290, 375),    'o_bookshelf.png', 36, 48, n_colors=24)
    extract_ortho(f1, (385, 115, 610, 375),  'o_stove.png',     36, 40, n_colors=24, bright=0.88)
    extract_ortho(f1, (705, 30, 975, 375),   'o_cabinet.png',   38, 52, n_colors=24)
    extract_ortho(f1, (1035, 55, 1315, 375), 'o_bed.png',       44, 48, n_colors=26)
    extract_ortho(f1, (30, 425, 325, 725),   'o_table.png',     42, 42, n_colors=24)
    extract_ortho(f1, (375, 415, 640, 725),  'o_tv.png',        36, 42, n_colors=24, bright=0.90)
    extract_ortho(f1, (705, 445, 975, 725),  'o_desk_lamp.png', 42, 40, n_colors=24, bright=0.90)
    extract_ortho(f1, (1045, 470, 1310, 725),'o_mahjong.png',   44, 44, n_colors=24)

f2 = find_plate('tp_furniture_ortho_2')
if f2:
    extract_ortho(f2, (70, 125, 335, 345),   'o_butcher_table.png', 46, 38, n_colors=24, bright=0.88)
    extract_ortho(f2, (355, 115, 705, 345),  'o_sofa.png',          52, 36, n_colors=24)
    extract_ortho(f2, (725, 80, 955, 345),   'o_sink.png',          36, 38, n_colors=22)
    extract_ortho(f2, (980, 130, 1275, 345), 'o_counter.png',       50, 36, n_colors=26)
    extract_ortho(f2, (70, 390, 355, 705),   'o_shelf.png',         40, 46, n_colors=26)
    extract_ortho(f2, (415, 400, 585, 705),  'o_barber_chair.png',  32, 42, n_colors=24)
    extract_ortho(f2, (635, 415, 915, 705),  'o_sewing.png',        38, 40, n_colors=24)
    extract_ortho(f2, (970, 425, 1130, 575), 'o_crates.png',        28, 26, n_colors=22)
    extract_ortho(f2, (1135, 385, 1270, 575),'o_fan.png',           24, 38, n_colors=22)
    extract_ortho(f2, (960, 575, 1280, 705), 'o_bench.png',         44, 24, n_colors=20)

# =====================================================================
# 5. 严格正 3/4 俯视街景道具 + 真像素马路雨水篦子 + 屋顶水箱天线 (tp_street_ortho)
# =====================================================================
st = find_plate('tp_street_ortho')
if st:
    extract_ortho(st, (55, 70, 295, 345),    'o_mailbox.png',     32, 34, n_colors=22)
    extract_ortho(st, (325, 115, 680, 340),  'o_pingpong.png',    66, 40, n_colors=24)
    extract_ortho(st, (725, 100, 985, 340),  'o_water_tap.png',   44, 42, n_colors=24)
    extract_ortho(st, (1010, 120, 1315, 340),'o_stall_table.png', 52, 38, n_colors=26)
    # 彻底替代附图中违和的代码排水口：正90°俯视真像素铸铁雨水篦子！
    extract_ortho(st, (55, 465, 290, 655),   'o_drain.png',       26, 20, n_colors=20, bright=0.76, sat=0.82)
    extract_ortho(st, (690, 410, 990, 705),  'o_board.png',       54, 48, n_colors=24)
    extract_ortho(st, (1035, 415, 1320, 705),'o_roof_tank.png',   44, 44, n_colors=22, bright=0.78)

# 正宗 1980 年代中国邮电绿铁框玻璃公用电话亭（绝非英式红电话亭！）
ph80 = find_plate('o_phone') or find_plate('tp_phone_china80s')
if ph80:
    pw, ph = ph80.size
    extract_ortho(ph80, (0, 0, pw, ph), 'o_phone.png', 38, 60, n_colors=26, bright=0.90, sat=0.92)

# =====================================================================
# 6. 仅当用户向 assets_raw/ 放入了新的地表宏贴图时，才重新量化该地表（避免重复运行逐次变暗）
# =====================================================================
for sname, ncol in [
    ('surf_asphalt.png', 22), ('surf_sidewalk.png', 24),
    ('surf_courtyard.png', 26), ('surf_grass.png', 24),
    ('surf_roof.png', 20), ('surf_terrazzo.png', 24),
    ('surf_wood.png', 22), ('surf_ktile.png', 22),
    ('wall_interior.png', 24),
]:
    base_key = os.path.splitext(sname)[0]
    raw_surf = None
    for ext in ('.png', '.jpg', '.jpeg', '.webp'):
        p = os.path.join(RAW_DIR, base_key + ext)
        if os.path.exists(p):
            raw_surf = Image.open(p).convert('RGBA')
            break
    if raw_surf is not None:
        fp = os.path.join(OUT_DIR, sname)
        sz = (128, 32) if base_key == 'wall_interior' else (128, 128)
        q = true_pixel_quantize(raw_surf.resize(sz, Image.BOX), n_colors=ncol, bright=0.90, sat=0.90, contrast=1.05, soften_black=False)
        q.save(fp)
        print('Quantized Custom Surface to True Pixel:', sname, ncol, 'colors')

# =====================================================================
# 7. 输出 2× 放大真像素 QA 检视图（逐像素检视透视与颗粒感！）
# =====================================================================
qa_list = [
    'facade_upper.png', 'wall_mosaic.png', 'wall_ads.png', 'wall_brick_peel.png',
    'tile_win_lit.png', 'tile_win_dark.png', 'tile_shutter.png', 'tile_door_wood.png',
    'tile_door_iron.png', 'tile_door_locked.png', 'tile_door_open.png', 'tile_low_wall.png',
    'o_gate_north.png', 'o_gate_south.png', 'o_drain.png', 'o_roof_tank.png',
    'o_sign_shop.png', 'o_sign_barber.png', 'o_sign_video.png', 'o_sign_tobacco.png',
    'o_bookshelf.png', 'o_stove.png', 'o_cabinet.png', 'o_bed.png',
    'o_table.png', 'o_tv.png', 'o_desk_lamp.png', 'o_mahjong.png',
    'o_butcher_table.png', 'o_sofa.png', 'o_sink.png', 'o_counter.png',
    'o_shelf.png', 'o_barber_chair.png', 'o_sewing.png', 'o_crates.png',
    'o_fan.png', 'o_bench.png', 'o_mailbox.png', 'o_pingpong.png',
    'o_water_tap.png', 'o_stall_table.png', 'o_phone.png', 'o_board.png',
]
cols, cell = 8, 128
rows = math.ceil(len(qa_list) / cols)
qa = Image.new('RGB', (cols * cell, rows * cell), (22, 26, 34))
for idx, fn in enumerate(qa_list):
    fp = os.path.join(OUT_DIR, fn)
    if not os.path.exists(fp): continue
    im = Image.open(fp).convert('RGBA')
    cx, cy = (idx % cols) * cell, (idx // cols) * cell
    w, h = im.size
    if w <= 56 and h <= 56:
        im = im.resize((w * 2, h * 2), Image.NEAREST)
    elif w > cell - 4:
        im = im.resize((cell - 4, max(4, int(h * (cell - 4) / w))), Image.NEAREST)
    w, h = im.size
    qa.paste(im, (cx + max(0, (cell - w) // 2), cy + max(0, (cell - h) // 2)), im)
qa_out = os.path.join(ART_DIR, 'scratch', 'true_pixel_qa.png')
qa.save(qa_out)
print('DONE! True-pixel QA sheet saved to:', qa_out)
