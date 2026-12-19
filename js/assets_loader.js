// js/assets_loader.js — 大师级写实像素资产加载器 + 自动 Sobel 切线法线/材质(G-Buffer)烘焙 + 真实不规则水洼
import { paintSignText, N_UP, N_SOUTH } from './art_lib.js';

export const SURF = {}; // 128×128 (4×4无缝宏观地表) -> { a, n, m }

// 4×4 Bayer 矩阵（用于水洼边缘与接地阴影的纯像素抖动，杜绝一切平滑曲线！）
const BAYER4 = [
   0,  8,  2, 10,
  12,  4, 14,  6,
   3, 11,  1,  9,
  15,  7, 13,  5,
];

function mkCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  return { c, g };
}

function loadImg(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

// 从任意 Albedo 画布自动生成真实 3×3 Sobel 切线空间法线贴图 + 材质贴图 (R=自发光, G=光泽, B=遮光体)
export function bakeGBufferFromCanvas(albedoCanvas, opts = {}) {
  const w = albedoCanvas.width, h = albedoCanvas.height;
  const srcCtx = albedoCanvas.getContext('2d');
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const nc = mkCanvas(w, h);
  const mc = mkCanvas(w, h);
  const nImg = nc.g.createImageData(w, h);
  const mImg = mc.g.createImageData(w, h);
  const nd = nImg.data, md = mImg.data;

  const baseN = opts.normal || N_SOUTH;
  const bump = opts.bump == null ? 0.52 : opts.bump;
  const baseGloss = opts.gloss == null ? 36 : opts.gloss;
  const occFull = !!opts.occFull;
  const occTop = opts.occTop || 0;
  const emissiveRule = opts.emissiveRule || null;
  const glossRule = opts.glossRule || null;

  // 预计算灰度高度图
  const lum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const k = i * 4;
    if (src[k + 3] < 20) { lum[i] = 0; continue; }
    lum[i] = (src[k] * 0.299 + src[k + 1] * 0.587 + src[k + 2] * 0.114) / 255;
  }
  const sampleL = (x, y) => {
    const cx = x < 0 ? 0 : x >= w ? w - 1 : x;
    const cy = y < 0 ? 0 : y >= h ? h - 1 : y;
    return lum[cy * w + cx];
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const a = src[idx + 3];
      if (a < 20) continue;

      const r = src[idx], g = src[idx + 1], b = src[idx + 2];

      // 3×3 Sobel 高度场求法线扰动（让每一块红砖、青苔、木纹、锈迹都有立体凹凸光影！）
      const tl = sampleL(x - 1, y - 1), tc = sampleL(x, y - 1), tr = sampleL(x + 1, y - 1);
      const ml = sampleL(x - 1, y),                             mr = sampleL(x + 1, y);
      const bl = sampleL(x - 1, y + 1), bc = sampleL(x, y + 1), br = sampleL(x + 1, y + 1);
      const gx = (tr + 2 * mr + br) - (tl + 2 * ml + bl);
      const gy = (bl + 2 * bc + br) - (tl + 2 * tc + tr);

      let nx = baseN[0] - gx * bump;
      let ny = baseN[1] - gy * bump;
      let nz = baseN[2];
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;

      nd[idx]     = Math.max(0, Math.min(255, Math.round(nx * 127 + 128)));
      nd[idx + 1] = Math.max(0, Math.min(255, Math.round(ny * 127 + 128)));
      nd[idx + 2] = Math.max(0, Math.min(255, Math.round(nz * 127 + 128)));
      nd[idx + 3] = 255;

      let em = 0;
      if (emissiveRule) em = emissiveRule(x, y, r, g, b, w, h) | 0;
      let gl = baseGloss;
      if (glossRule) gl = glossRule(x, y, r, g, b, w, h) | 0;
      const occ = (occFull || (occTop > 0 && y < occTop)) ? 255 : 0;

      md[idx]     = Math.max(0, Math.min(255, em));
      md[idx + 1] = Math.max(0, Math.min(255, gl));
      md[idx + 2] = occ;
      md[idx + 3] = 255;
    }
  }

  nc.g.putImageData(nImg, 0, 0);
  mc.g.putImageData(mImg, 0, 0);
  return { a: albedoCanvas, n: nc.c, m: mc.c };
}

function imgToCanvas(img, sx = 0, sy = 0, sw = img.width, sh = img.height, dw = sw, dh = sh) {
  const { c, g } = mkCanvas(dw, dh);
  g.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
  return c;
}

// 为立式物体底部添加严格像素抖动的接地暗影（零圆弧矢量曲线！）
function addPixelShadow(srcCanvas, footPadY = 2) {
  const w = srcCanvas.width, h = srcCanvas.height + footPadY;
  const { c, g } = mkCanvas(w, h);
  const srcCtx = srcCanvas.getContext('2d');
  const data = srcCtx.getImageData(0, 0, srcCanvas.width, srcCanvas.height).data;
  // 找到底部实体像素范围
  let minX = w, maxX = 0;
  const yBandStart = Math.max(0, srcCanvas.height - Math.max(6, Math.floor(srcCanvas.height * 0.22)));
  for (let y = yBandStart; y < srcCanvas.height; y++) {
    for (let x = 0; x < srcCanvas.width; x++) {
      if (data[(y * srcCanvas.width + x) * 4 + 3] > 80) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
  }
  if (maxX > minX) {
    const cx = (minX + maxX) * 0.5;
    const rx = Math.max(4, (maxX - minX) * 0.52);
    const cy = h - 2.5;
    const ry = 3.2;
    for (let y = Math.max(0, Math.floor(cy - ry)); y < h; y++) {
      for (let x = Math.max(0, Math.floor(cx - rx)); x <= Math.min(w - 1, Math.ceil(cx + rx)); x++) {
        const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
        if (d <= 1.0) {
          const b = (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
          if (1.0 - d > b * 0.65) {
            g.fillStyle = d < 0.45 ? 'rgba(6,8,14,0.46)' : 'rgba(6,8,14,0.28)';
            g.fillRect(x, y, 1, 1);
          }
        }
      }
    }
  }
  g.drawImage(srcCanvas, 0, 0);
  return c;
}

// 水平翻转画布（同时翻转切线法线 X 通道）
function flipPackH(pack) {
  const w = pack.a.width, h = pack.a.height;
  const fa = mkCanvas(w, h), fn = mkCanvas(w, h), fm = mkCanvas(w, h);
  for (const [src, dst] of [[pack.a, fa], [pack.n, fn], [pack.m, fm]]) {
    dst.g.save();
    dst.g.translate(w, 0);
    dst.g.scale(-1, 1);
    dst.g.drawImage(src, 0, 0);
    dst.g.restore();
  }
  const nd = fn.g.getImageData(0, 0, w, h);
  for (let i = 0; i < nd.data.length; i += 4) {
    if (nd.data[i + 3] > 0) nd.data[i] = 255 - nd.data[i];
  }
  fn.g.putImageData(nd, 0, 0);
  return { a: fa.c, n: fn.c, m: fm.c };
}

// 生成写实像素步态帧（基于大师母版精细移位腿部与身体微起伏，绝不模糊！）
function makeWalkFrame(baseCanvas, f, isSide = false) {
  const w = baseCanvas.width, h = baseCanvas.height;
  const { c, g } = mkCanvas(w, h);
  const bob = (f === 1 || f === 3) ? -1 : 0;
  const splitY = Math.floor(h * 0.68);
  // 上半身随步态自然起伏 1px
  g.drawImage(baseCanvas, 0, 0, w, splitY, 0, Math.max(0, bob), w, splitY);
  if (isSide) {
    // 侧向行走：下身微幅前后交替迈步
    const dx = f === 1 ? -1 : f === 3 ? 1 : 0;
    g.drawImage(baseCanvas, 0, splitY, w, h - splitY, dx, splitY, w, h - splitY);
  } else {
    // 正/背向行走：左右腿交替抬落 1px
    const mid = Math.floor(w / 2);
    const ldy = f === 1 ? -1 : f === 3 ? 1 : 0;
    const rdy = f === 3 ? -1 : f === 1 ? 1 : 0;
    g.drawImage(baseCanvas, 0, splitY, mid, h - splitY, 0, splitY + ldy, mid, h - splitY);
    g.drawImage(baseCanvas, mid, splitY, w - mid, h - splitY, mid, splitY + rdy, w - mid, h - splitY);
  }
  return c;
}

// ---------------------------------------------------------------------------
// 真实不规则像素雨水水洼（3 种完全不同的自然地形凹洼形态，绝无圆圈/椭圆！）
// 外圈 Bayer 抖动湿润暗化柏油 + 内核 G=250 触发 WebGL2 实时倒映上方招牌与路灯！
// ---------------------------------------------------------------------------
function hash2(x, y, seed) {
  let h = (Math.imul(x + seed * 31, 374761393) + Math.imul(y + seed * 17, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function valueNoise(x, y, seed) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed), b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed), d = hash2(ix + 1, iy + 1, seed);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

function buildRealisticPuddle(seed) {
  const w = 68, h = 30;
  const ac = mkCanvas(w, h), nc = mkCanvas(w, h), mc = mkCanvas(w, h);
  const aImg = ac.g.createImageData(w, h);
  const nImg = nc.g.createImageData(w, h);
  const mImg = mc.g.createImageData(w, h);
  const ad = aImg.data, nd = nImg.data, md = mImg.data;

  // 2~3 个错落扁长凹坑，用多频值噪声彻底撕碎成自然不规则锯齿边界
  const lobes = seed === 0
    ? [[24, 14, 18, 7.5], [44, 16, 15, 6.2], [35, 11, 11, 4.5]]
    : seed === 1
    ? [[20, 16, 14, 6.8], [38, 13, 19, 7.2], [50, 17, 10, 4.8]]
    : [[30, 15, 22, 6.5], [47, 13, 13, 5.5], [16, 14, 10, 4.5]];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let field = 0;
      for (const [cx, cy, rx, ry] of lobes) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry;
        const f = 1.0 - Math.sqrt(dx * dx + dy * dy);
        if (f > field) field = f;
      }
      // 强烈多频噪声扭曲轮廓（完全杜绝圆弧！）
      const n1 = valueNoise(x * 0.14, y * 0.22, seed * 7 + 1) - 0.5;
      const n2 = valueNoise(x * 0.36, y * 0.42, seed * 7 + 3) - 0.5;
      const v = field + n1 * 0.46 + n2 * 0.24;
      if (v <= 0.02) continue;

      const idx = (y * w + x) * 4;
      const b = (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

      if (v > 0.25 + b * 0.14) {
        // 真正浅积水区：半透明湿暗水面 + G=250 激活 Pass 3 实时屏幕倒影！
        ad[idx] = 10; ad[idx + 1] = 14; ad[idx + 2] = 22; ad[idx + 3] = 128;
        nd[idx] = 128; nd[idx + 1] = 128; nd[idx + 2] = 255; nd[idx + 3] = 255;
        md[idx] = 0; md[idx + 1] = 250; md[idx + 2] = 0; md[idx + 3] = 255;
      } else if (v > 0.06 + b * 0.16) {
        // 外圈潮湿渗水柏油过渡带（自然暗化下方柏油裂缝，无硬边！）
        ad[idx] = 8; ad[idx + 1] = 10; ad[idx + 2] = 14; ad[idx + 3] = 96;
        nd[idx] = 128; nd[idx + 1] = 128; nd[idx + 2] = 255; nd[idx + 3] = 255;
        md[idx] = 0; md[idx + 1] = 135; md[idx + 2] = 0; md[idx + 3] = 255;
      }
    }
  }
  ac.g.putImageData(aImg, 0, 0);
  nc.g.putImageData(nImg, 0, 0);
  mc.g.putImageData(mImg, 0, 0);
  return { a: ac.c, n: nc.c, m: mc.c };
}

// ---------------------------------------------------------------------------
// 主入口：加载全部 70 张大师级写实像素 PNG 并注入 SPR / SPR_N / SPR_M / SURF
// ---------------------------------------------------------------------------
export async function loadMasterAssets(SPR, SPR_N, SPR_M) {
  const FILES = [
    // 128×128 无缝宏观地表与建筑表面
    'surf_asphalt', 'surf_sidewalk', 'surf_courtyard', 'surf_grass',
    'surf_roof', 'surf_terrazzo', 'surf_wood', 'surf_ktile',
    // 32×32 墙面、门窗、卷帘、矮墙 + 384×96 多层竖条马赛克外立面长卷
    'facade_upper',
    'wall_mosaic', 'wall_brick_peel', 'wall_ads', 'wall_interior',
    'tile_win_lit', 'tile_win_dark', 'tile_shutter', 'tile_low_wall',
    'tile_door_wood', 'tile_door_iron', 'tile_door_locked', 'tile_door_open',
    // 街景与院落物件（含侧视左开东大门、雨水篦子、屋顶水箱）
    'o_tree', 'o_tricycle', 'o_bike', 'o_pingpong', 'o_water_tap',
    'o_trash', 'o_trash_bags', 'o_coal_pile', 'o_clutter_pots', 'o_stall_table',
    'o_gate_big', 'o_gate_north', 'o_gate_south',
    'o_phone', 'o_board', 'o_barber_chair', 'o_barber_pole',
    'o_counter', 'o_bamboo_broom', 'o_sewing',
    'o_bookshelf', 'o_sofa', 'o_fan', 'o_stone_table', 'o_clothesline',
    'o_mailbox', 'o_shelf', 'o_crates', 'o_lamp', 'o_bush', 'o_box', 'o_manhole',
    'o_drain', 'o_roof_tank',
    // 室内家具
    'o_bed', 'o_cabinet', 'o_table', 'o_tv', 'o_desk_lamp', 'o_mahjong',
    'o_stove', 'o_butcher_table', 'o_sink', 'o_bench',
    // 招牌母版
    'o_sign_shop', 'o_sign_barber', 'o_sign_video', 'o_sign_tobacco',
    // 人物母版
    'p_down', 'p_up', 'p_left_0', 'p_left_1',
    'e_down', 'e_up', 'e_left_0', 'e_left_1',
  ];

  const loaded = {};
  await Promise.all(FILES.map(async (k) => {
    loaded[k] = await loadImg('./assets/' + k + '.png');
  }));

  const put = (name, pack) => {
    SPR[name] = pack.a;
    SPR_N[name] = pack.n;
    SPR_M[name] = pack.m;
  };

  // === 1. 128×128 宏观 4×4 无缝地表 ===
  const surfSpec = [
    ['asphalt',   'surf_asphalt',   { normal: N_UP, bump: 0.45, gloss: 34 }],
    ['sidewalk',  'surf_sidewalk',  { normal: N_UP, bump: 0.55, gloss: 32 }],
    ['courtyard', 'surf_courtyard', { normal: N_UP, bump: 0.62, gloss: 28 }],
    ['grass',     'surf_grass',     { normal: N_UP, bump: 0.68, gloss: 16 }],
    ['roof',      'surf_roof',      { normal: N_UP, bump: 0.48, gloss: 22, occFull: true }],
    ['terrazzo',  'surf_terrazzo',  { normal: N_UP, bump: 0.35, gloss: 62 }],
    ['wood',      'surf_wood',      { normal: N_UP, bump: 0.48, gloss: 44 }],
    ['ktile',     'surf_ktile',     { normal: N_UP, bump: 0.44, gloss: 76 }],
  ];
  for (const [key, fname, opts] of surfSpec) {
    if (!loaded[fname]) continue;
    const cv = imgToCanvas(loaded[fname]);
    SURF[key] = bakeGBufferFromCanvas(cv, opts);
  }

  // 同时生成带斑驳褪色虚线的马路中线宏贴图（在真实湿柏油上叠加风化黄白虚线！）
  if (loaded.surf_asphalt) {
    const cv = imgToCanvas(loaded.surf_asphalt);
    const g = cv.getContext('2d');
    for (let ty = 0; ty < 4; ty++) {
      for (let tx = 0; tx < 4; tx++) {
        const bx = tx * 32, by = ty * 32;
        for (const [sx, len] of [[3, 10], [19, 10]]) {
          g.fillStyle = 'rgba(176,162,114,0.72)';
          g.fillRect(bx + sx, by + 14, len, 3);
          g.fillStyle = 'rgba(34,38,46,0.45)';
          g.fillRect(bx + sx + ((tx * 3 + ty) % 6), by + 15, 2, 1);
          g.fillRect(bx + sx + len - 3, by + 16, 2, 1);
        }
      }
    }
    SURF.roadline = bakeGBufferFromCanvas(cv, { normal: N_UP, bump: 0.45, gloss: 34 });
  }

  // === 2. 多层竖条黑缝马赛克上层外立面长卷 (384×96) + 外墙、露红砖、小广告、内墙、门窗、卷帘、矮墙 ===
  if (loaded.facade_upper) {
    put('facade_upper', bakeGBufferFromCanvas(imgToCanvas(loaded.facade_upper), {
      normal: N_SOUTH,
      bump: 0.72,
      gloss: 36,
      occTop: 0,
      emissiveRule: (x, y, r, g, b) => (y >= 8 && r > 152 && g > 108 && r - b > 34)
        ? Math.min(220, Math.round((r - 115) * 1.9)) : 0,
    }));
  }
  if (loaded.wall_mosaic) {
    for (let i = 0; i < 4; i++) {
      const cv = imgToCanvas(loaded.wall_mosaic, i * 32, 0, 32, 32);
      put('t_wall_' + i, bakeGBufferFromCanvas(cv, { normal: N_SOUTH, bump: 0.65, gloss: 38, occTop: 9 }));
    }
    put('t_wall', { a: SPR.t_wall_0, n: SPR_N.t_wall_0, m: SPR_M.t_wall_0 });
  }
  if (loaded.wall_brick_peel) {
    const cv = imgToCanvas(loaded.wall_brick_peel);
    put('t_wall_peel', bakeGBufferFromCanvas(cv, { normal: N_SOUTH, bump: 0.85, gloss: 26, occTop: 9 }));
  }
  if (loaded.wall_ads) {
    for (let i = 0; i < 3; i++) {
      const cv = imgToCanvas(loaded.wall_ads, i * 32, 0, 32, 32);
      put('t_wallAd' + (i + 1), bakeGBufferFromCanvas(cv, { normal: N_SOUTH, bump: 0.65, gloss: 32, occTop: 9 }));
    }
  }
  if (loaded.wall_interior) {
    for (let i = 0; i < 4; i++) {
      const cv = imgToCanvas(loaded.wall_interior, i * 32, 0, 32, 32);
      put('t_wallIn' + i, bakeGBufferFromCanvas(cv, { normal: N_SOUTH, bump: 0.55, gloss: 30, occTop: 8 }));
    }
  }
  if (loaded.tile_win_lit) {
    const cv = imgToCanvas(loaded.tile_win_lit);
    put('t_wallWin', bakeGBufferFromCanvas(cv, {
      normal: N_SOUTH, bump: 0.72, gloss: 95, occTop: 8,
      emissiveRule: (x, y, r, g, b) => (x >= 5 && x <= 26 && y >= 5 && y <= 24 && r > 125 && g > 85 && r - b > 26)
        ? Math.min(235, Math.round((r - 95) * 1.85)) : 0,
    }));
  }
  if (loaded.tile_win_dark) {
    put('t_wallWinOff', bakeGBufferFromCanvas(imgToCanvas(loaded.tile_win_dark), {
      normal: N_SOUTH, bump: 0.72, gloss: 115, occTop: 8,
    }));
  }
  if (loaded.tile_shutter) {
    put('t_shutter', bakeGBufferFromCanvas(imgToCanvas(loaded.tile_shutter), {
      normal: N_SOUTH, bump: 0.78, gloss: 75, occTop: 10,
    }));
  }
  if (loaded.tile_low_wall) {
    put('t_lowWall', bakeGBufferFromCanvas(imgToCanvas(loaded.tile_low_wall, 0, 0, 32, 32), {
      normal: N_SOUTH, bump: 0.85, gloss: 22, occTop: 0,
    }));
    put('t_lowWall_1', bakeGBufferFromCanvas(imgToCanvas(loaded.tile_low_wall, 32, 0, 32, 32), {
      normal: N_SOUTH, bump: 0.85, gloss: 22, occTop: 0,
    }));
  }
  if (loaded.tile_door_wood) {
    const p = bakeGBufferFromCanvas(imgToCanvas(loaded.tile_door_wood), { normal: N_SOUTH, bump: 0.72, gloss: 48, occTop: 14 });
    put('t_doorClosed_0', p); put('t_doorClosed', p); put('t_doorClosed_2', p);
  }
  if (loaded.tile_door_iron) {
    put('t_doorClosed_1', bakeGBufferFromCanvas(imgToCanvas(loaded.tile_door_iron), { normal: N_SOUTH, bump: 0.75, gloss: 78, occTop: 14 }));
  }
  if (loaded.tile_door_locked) {
    put('t_doorLocked', bakeGBufferFromCanvas(imgToCanvas(loaded.tile_door_locked), {
      normal: N_SOUTH, bump: 0.85, gloss: 92, occTop: 14,
      glossRule: (x, y, r, g, b) => (r > 130 && g > 105 && b < 85) ? 200 : 75,
    }));
  }
  if (loaded.tile_door_open) {
    const p = bakeGBufferFromCanvas(imgToCanvas(loaded.tile_door_open), { normal: N_UP, bump: 0.50, gloss: 45, occTop: 0 });
    put('t_door_0', p); put('t_door_1', p); put('t_door_2', p); put('t_door', p);
  }

  // === 3. 真实像素化雨水水洼（3 变体，完全替代旧蓝椭圆！） ===
  for (let i = 0; i < 3; i++) {
    const pp = buildRealisticPuddle(i);
    put('o_puddle_' + i, pp);
  }
  put('o_puddle', { a: SPR.o_puddle_0, n: SPR_N.o_puddle_0, m: SPR_M.o_puddle_0 });

  // === 4. 大师级街景与室内物件精灵（自动 Sobel 法线 + 像素接地阴影 + 局部自发光） ===
  const propSpecs = [
    ['o_tree',          { bump: 0.85, gloss: 22, shadow: true }],
    ['o_tricycle',      { bump: 0.72, gloss: 64, shadow: true }],
    ['o_bike',          { bump: 0.68, gloss: 95, shadow: true }],
    ['o_pingpong',      { bump: 0.62, gloss: 44, shadow: true }],
    ['o_water_tap',     { bump: 0.70, gloss: 78, shadow: true, glossRule: (x, y, r, g, b) => (b > r + 10 ? 185 : 58) }],
    ['o_trash',         { bump: 0.72, gloss: 68, shadow: true }],
    ['o_trash_bags',    { bump: 0.70, gloss: 115, shadow: true }],
    ['o_coal_pile',     { bump: 0.85, gloss: 18, shadow: true }],
    ['o_clutter_pots',  { bump: 0.68, gloss: 34, shadow: true }],
    ['o_stall_table',   { bump: 0.65, gloss: 62, shadow: true }],
    ['o_bed',           { bump: 0.65, gloss: 20, shadow: true }],
    ['o_cabinet',       { bump: 0.72, gloss: 48, shadow: true, glossRule: (x, y, r, g, b) => (b > 110 && g > 110 ? 195 : 46) }],
    ['o_table',         { bump: 0.65, gloss: 52, shadow: true }],
    ['o_tv',            {
      bump: 0.68, gloss: 62, shadow: true,
      emissiveRule: (x, y, r, g, b, w, h) => (y > h * 0.25 && y < h * 0.72 && b > 130 && g > 125) ? 215 : 0,
      glossRule: (x, y, r, g, b, w, h) => (b > 125 && g > 120) ? 225 : 52,
    }],
    ['o_desk_lamp',     {
      bump: 0.65, gloss: 48, shadow: true,
      emissiveRule: (x, y, r, g, b, w, h) => (y < h * 0.48 && g > 110 && (g > r + 15 || (r > 180 && g > 170))) ? 210 : 0,
    }],
    ['o_mahjong',       { bump: 0.62, gloss: 42, shadow: true }],
    ['o_stove',         {
      bump: 0.72, gloss: 72, shadow: true,
      emissiveRule: (x, y, r, g, b) => (r > 170 && g > 75 && b < 75) ? 225 : 0,
    }],
    ['o_butcher_table', {
      bump: 0.72, gloss: 54, shadow: true,
      glossRule: (x, y, r, g, b) => ((r > 145 && g > 145 && b > 145) ? 248 : (r > 95 && g < 48 && b < 48) ? 195 : 38),
    }],
    ['o_phone',         {
      bump: 0.72, gloss: 85, shadow: true,
      emissiveRule: (x, y, r, g, b, w, h) => (y >= 3 && y <= 13 && r > 155 && g > 150 && b > 105) ? 205 : 0,
    }],
    ['o_board',         {
      bump: 0.68, gloss: 72, shadow: true,
      emissiveRule: (x, y, r, g, b, w, h) => (y > h * 0.25 && y < h * 0.72 && r > 155 && g > 140 && b > 95) ? 95 : 0,
    }],
    ['o_barber_chair',  { bump: 0.72, gloss: 95, shadow: true }],
    ['o_counter',       { bump: 0.65, gloss: 145, shadow: true }],
    ['o_bamboo_broom',  { bump: 0.75, gloss: 42, shadow: true }],
    ['o_sewing',        { bump: 0.72, gloss: 88, shadow: true }],
    ['o_bookshelf',     { bump: 0.72, gloss: 42, shadow: true }],
    ['o_sofa',          { bump: 0.68, gloss: 22, shadow: true }],
    ['o_fan',           { bump: 0.65, gloss: 110, shadow: true }],
    ['o_stone_table',   { bump: 0.74, gloss: 36, shadow: true }],
    ['o_clothesline',   { bump: 0.66, gloss: 20, shadow: true }],
    ['o_mailbox',       { bump: 0.72, gloss: 78, shadow: false }],
    ['o_shelf',         { bump: 0.70, gloss: 52, shadow: true }],
    ['o_crates',        { bump: 0.72, gloss: 64, shadow: true }],
    ['o_bush',          { bump: 0.85, gloss: 18, shadow: true }],
    ['o_box',           { bump: 0.66, gloss: 20, shadow: true }],
    ['o_manhole',       { normal: N_UP, bump: 0.82, gloss: 88, shadow: false }],
    ['o_drain',         { normal: N_UP, bump: 0.80, gloss: 76, shadow: false }],
    ['o_sink',          { bump: 0.70, gloss: 72, shadow: true }],
    ['o_bench',         { bump: 0.65, gloss: 32, shadow: true }],
    ['o_roof_tank',     { normal: N_SOUTH, bump: 0.72, gloss: 30, shadow: false }],
  ];
  for (const [name, opts] of propSpecs) {
    if (!loaded[name]) continue;
    let cv = imgToCanvas(loaded[name]);
    if (opts.shadow) cv = addPixelShadow(cv, 2);
    put(name, bakeGBufferFromCanvas(cv, opts));
  }

  // 路灯（亮 / 灭）
  if (loaded.o_lamp) {
    const onCv = addPixelShadow(imgToCanvas(loaded.o_lamp), 2);
    put('o_lamp', bakeGBufferFromCanvas(onCv, {
      bump: 0.70, gloss: 65,
      emissiveRule: (x, y, r, g, b, w, h) => (y < h * 0.35 && r > 175 && g > 135) ? 250 : 0,
    }));
    const offCv = addPixelShadow(imgToCanvas(loaded.o_lamp), 2);
    const og = offCv.getContext('2d');
    const od = og.getImageData(0, 0, offCv.width, offCv.height);
    for (let i = 0; i < od.data.length; i += 4) {
      if (od.data[i] > 175 && od.data[i + 1] > 135) {
        od.data[i] = 88; od.data[i + 1] = 86; od.data[i + 2] = 76;
      }
    }
    og.putImageData(od, 0, 0);
    put('o_lampOff', bakeGBufferFromCanvas(offCv, { bump: 0.70, gloss: 65 }));
  }

  // 旋转理发灯柱（4 帧平滑滚转动画！）
  if (loaded.o_barber_pole) {
    for (let f = 0; f < 4; f++) {
      const cv = addPixelShadow(imgToCanvas(loaded.o_barber_pole), 2);
      // 在玻璃柱内部垂直循环滚动条纹像素实现旋转动画
      const g = cv.getContext('2d');
      const y0 = 12, y1 = cv.height - 12, sh = y1 - y0;
      if (f > 0 && sh > 8) {
        const snap = imgToCanvas(cv, 3, y0, cv.width - 6, sh);
        const dy = Math.round((f / 4) * 8);
        g.clearRect(4, y0, cv.width - 8, sh);
        g.drawImage(snap, 1, 0, cv.width - 8, sh - dy, 4, y0 + dy, cv.width - 8, sh - dy);
        g.drawImage(snap, 1, sh - dy, cv.width - 8, dy, 4, y0, cv.width - 8, dy);
      }
      put('o_barber_pole_' + f, bakeGBufferFromCanvas(cv, {
        bump: 0.65, gloss: 175,
        emissiveRule: (x, y, r, g, b, w, h) => (y < 10 && r > 170) ? 230 : (y >= 10 && y <= h - 10 && (r > 130 || b > 130)) ? 145 : 0,
      }));
    }
  }

  // === 5. 大师级风化商铺招牌 + 侧视左开东大门（在精致风化母版上叠印硬边像素风化中文！） ===
  const stampSign = (name, text, tx, ty, fontPx, color, shadow, subText, emissiveRule) => {
    if (!loaded[name]) return;
    const cv = imgToCanvas(loaded[name]);
    const pack = bakeGBufferFromCanvas(cv, { normal: N_SOUTH, bump: 0.72, gloss: 75, emissiveRule });
    const fakeGC = {
      w: pack.a.width,
      h: pack.a.height,
      ga: pack.a.getContext('2d'),
      gm: pack.m.getContext('2d'),
      px(x, y, col, o = {}) {
        this.ga.fillStyle = col;
        this.ga.fillRect(x | 0, y | 0, 1, 1);
        if (o.e) {
          this.gm.fillStyle = `rgb(${o.e | 0},110,0)`;
          this.gm.fillRect(x | 0, y | 0, 1, 1);
        }
      },
    };
    paintSignText(fakeGC, text, tx, ty, fontPx, color, { shadow, emissive: 195, weather: 0.08 });
    if (subText) {
      paintSignText(fakeGC, subText.text, subText.x, subText.y, subText.size, subText.color, { emissive: 175 });
    }
    put(name, pack);
  };

  stampSign('o_sign_shop', '康宁副食小卖部', 48, 13, 9.5, '#fae08c', '#4a120e', null,
    (x, y, r, g, b) => (y < 6 && r > 165 && g > 155) ? 245 : (y >= 5 && y <= 21 && r > 100 && g < 72) ? 45 : 0);

  stampSign('o_sign_barber', '★ 红星理发 ★', 44, 11, 9, '#a8221a', '#cfc4a4', null,
    (x, y, r, g, b) => (y >= 3 && y <= 18 && r > 155 && g > 145 && b > 105) ? 125 : 0);

  stampSign('o_sign_video', '百乐录像厅', 46, 12, 9.5, '#ffe26a', '#0c1c36',
    { text: '通宵港片 · 镭射影碟', x: 46, y: 20.5, size: 5.2, color: '#9ee8ff' },
    (x, y, r, g, b) => (b > 160 && g > 155) ? 250 : (y >= 5 && y <= 25 && b > 55) ? 55 : 0);

  stampSign('o_sign_tobacco', '烟酒 · 副食士多', 44, 9.5, 8.5, '#f8dc84', '#122c24', null,
    (x, y, r, g, b) => (y >= 2 && y <= 16 && g > 65 && r < 95) ? 58 : 0);

  // 侧视左开东大门（北半柱+上铁门 + 南半柱+下铁门，支持玩家从左往右穿过时精确 Y-Sort！）
  if (loaded.o_gate_north) {
    const cv = imgToCanvas(loaded.o_gate_north);
    const pack = bakeGBufferFromCanvas(cv, {
      normal: N_SOUTH, bump: 0.78, gloss: 82,
      emissiveRule: (x, y, r, g, b) => (y >= 1 && y <= 17 && x >= 24 && x <= 39 && r > 175 && g > 165 && b > 130) ? 245 : 0,
    });
    put('o_gate_north', pack);
  }
  if (loaded.o_gate_south) {
    const cv = imgToCanvas(loaded.o_gate_south);
    const pack = bakeGBufferFromCanvas(cv, {
      normal: N_SOUTH, bump: 0.78, gloss: 82,
      emissiveRule: (x, y, r, g, b) => (y >= 11 && y <= 28 && x >= 24 && x <= 39 && r > 175 && g > 165 && b > 130) ? 245 : 0,
    });
    put('o_gate_south', pack);
  }

  if (loaded.o_gate_big) {
    const cv = addPixelShadow(imgToCanvas(loaded.o_gate_big), 2);
    const pack = bakeGBufferFromCanvas(cv, {
      normal: N_SOUTH, bump: 0.78, gloss: 85,
      emissiveRule: (x, y, r, g, b, w, h) => (y < 28 && r > 195 && g > 170 && b > 95) ? 235 : 0,
    });
    const fakeGC = {
      w: pack.a.width,
      h: pack.a.height,
      ga: pack.a.getContext('2d'),
      gm: pack.m.getContext('2d'),
      px(x, y, col, o = {}) {
        this.ga.fillStyle = col;
        this.ga.fillRect(x | 0, y | 0, 1, 1);
        if (o.e) {
          this.gm.fillStyle = `rgb(${o.e | 0},110,0)`;
          this.gm.fillRect(x | 0, y | 0, 1, 1);
        }
      },
    };
    paintSignText(fakeGC, '康 宁 小 区', 56, 12, 8.5, '#fae08c', { shadow: '#0d1a26', emissive: 205, weather: 0.06 });
    put('o_gate_big', pack);
  }

  // === 6. 大师级写实人物精灵（主角蒋阳宏 & 剥皮人刘铮铮：4方向 × 4帧！） ===
  if (loaded.p_down && loaded.p_up && loaded.p_left_0 && loaded.p_left_1) {
    const pOpts = { normal: N_SOUTH, bump: 0.65, gloss: 26 };
    for (let f = 0; f < 4; f++) {
      const dCv = addPixelShadow(makeWalkFrame(imgToCanvas(loaded.p_down), f, false), 2);
      put('p_down' + f, bakeGBufferFromCanvas(dCv, pOpts));

      const uCv = addPixelShadow(makeWalkFrame(imgToCanvas(loaded.p_up), f, false), 2);
      put('p_up' + f, bakeGBufferFromCanvas(uCv, pOpts));

      const lSrc = (f === 1 || f === 3) ? loaded.p_left_1 : loaded.p_left_0;
      const lCv = addPixelShadow(makeWalkFrame(imgToCanvas(lSrc), f, true), 2);
      const lPack = bakeGBufferFromCanvas(lCv, pOpts);
      put('p_left' + f, lPack);
      put('p_right' + f, flipPackH(lPack));
    }
  }

  if (loaded.e_down && loaded.e_up && loaded.e_left_0 && loaded.e_left_1) {
    const eOpts = {
      normal: N_SOUTH, bump: 0.78, gloss: 48,
      // 菜刀刀刃强烈冷钢高光 + 血围裙湿润光泽！
      glossRule: (x, y, r, g, b) => (r > 155 && g > 155 && b > 155) ? 252 : (r > 95 && g < 45 && b < 45) ? 145 : 34,
    };
    for (let f = 0; f < 4; f++) {
      const dCv = addPixelShadow(makeWalkFrame(imgToCanvas(loaded.e_down), f, false), 2);
      put('e_down' + f, bakeGBufferFromCanvas(dCv, eOpts));

      const uCv = addPixelShadow(makeWalkFrame(imgToCanvas(loaded.e_up), f, false), 2);
      put('e_up' + f, bakeGBufferFromCanvas(uCv, eOpts));

      const lSrc = (f === 1 || f === 3) ? loaded.e_left_1 : loaded.e_left_0;
      const lCv = addPixelShadow(makeWalkFrame(imgToCanvas(lSrc), f, true), 2);
      const lPack = bakeGBufferFromCanvas(lCv, eOpts);
      put('e_left' + f, lPack);
      put('e_right' + f, flipPackH(lPack));
    }
  }
}
