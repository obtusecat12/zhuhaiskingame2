// js/art_lib.js — 深度重置程序化 G-Buffer 像素绘板（Albedo + Normal + Material）
// 遵循 pixelcore 原则：2px+ 色块聚类（拒绝杂乱1px噪点霉斑）、确定性种子、
// 同步绘制反照率(Albedo)、法线(Normal: +X东/+Y南/+Z上)、材质(R=自发光, G=光泽, B=遮挡)。

let _seed = 19881107;
export function resetSeed(s = 19881107) { _seed = s | 0; }
export function rnd() {
  _seed |= 0; _seed = (_seed + 0x6D2B79F5) | 0;
  let t = Math.imul(_seed ^ (_seed >>> 15), 1 | _seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function pick(a) { return a[(rnd() * a.length) | 0]; }

// 1980年代珠海老式小区统一调色板（未受光中明度 Albedo，供 WebGL2 动态光着色）
export const PAL = {
  // 沥青与人行道
  asphalt0: '#252932', asphalt1: '#2c313b', asphalt2: '#1e222a', asphalt3: '#343a46',
  sidewalk0: '#494e56', sidewalk1: '#555b64', sidewalk2: '#3c4048', sidewalkHi: '#646b75',
  curb0: '#5d626a', curbHi: '#747a83', curbSh: '#393d44',
  court0: '#4e524d', court1: '#585c56', court2: '#424641', courtGro: '#323531',
  // 绿地与岭南植物（榕树/芭蕉/灌木）
  grass0: '#213825', grass1: '#2a462e', grass2: '#192b1d', grassHi: '#375a3b',
  bush0: '#1f3e24', bush1: '#2b5330', bush2: '#3b6a3e', bushHi: '#4e804c', bushSh: '#142818',
  // 80年代外墙：老式小白条瓷砖 + 水刷石/女儿墙 + 绿墙裙
  wtile: ['#c9c5b8', '#c2beb0', '#d0ccc0', '#bab6a8', '#c5c1b4'],
  wtileGrout: '#4c4940',
  roof0: '#2c2f36', roof1: '#353942', roofHi: '#474c57', roofSh: '#1c1f25',
  dado0: '#3f6a56', dado1: '#4a7a63', dadoSh: '#2e5141', dadoLine: '#274336',
  plaster0: '#c7c1ae', plaster1: '#bdb7a4', plasterSh: '#9f9986',
  // 室内地坪：老木地板 / 80年代水磨石 / 厨卫复古花砖
  wood0: '#76543b', wood1: '#694a34', wood2: '#825e42', woodHi: '#946d4e', woodSh: '#4a3322', woodGap: '#2d1e13',
  terr0: '#70756e', terr1: '#7a7f78', terr2: '#636862', terrJoint: '#999482',
  ktile0: '#b6bdb8', ktile1: '#a6afa9', ktile2: '#78948a', ktileGro: '#586460',
  // 红砖围墙
  brick0: '#7e4335', brick1: '#8e4e3e', brick2: '#6b372b', mortar: '#9e9788',
  // 铁门 / 卷闸 / 招牌 / 家具
  shutter0: '#4c5b5d', shutterHi: '#627375', shutterSh: '#344042',
  iron0: '#4b525a', ironHi: '#666f78', ironSh: '#2e3339', rust: '#7a442a',
  redSign: '#9c2c24', redSignHi: '#bd3d32', redSignSh: '#6b1c17',
  greenSign: '#255a48', greenSignHi: '#35745e',
  blueSign: '#224c78', blueSignHi: '#346ca6',
  gold: '#e8c468', goldHi: '#fae08c', cream: '#dfd8c2',
  winWarm: '#f0cf78', winHot: '#fff0b8', winDark: '#232c3b',
  phoneRed: '#a2322b', phoneHi: '#c4463d', phoneSh: '#6b1f1a',
  skin0: '#d4a076', skinHi: '#e4b48c', skinSh: '#a87854',
  blood0: '#8f1818', blood1: '#610d0d', bloodHi: '#b52626',
};

// 法线快捷常量（+X东, +Y南朝镜头, +Z上朝天）
export const N_UP      = [0, 0, 1];
export const N_SOUTH   = [0, 0.78, 0.62];
export const N_NORTH   = [0, -0.78, 0.62];
export const N_EAST    = [0.72, 0.25, 0.64];
export const N_WEST    = [-0.72, 0.25, 0.64];
export const N_TILT_S  = [0, 0.45, 0.89];
export const N_TILT_SE = [0.35, 0.55, 0.76];
export const N_TILT_SW = [-0.35, 0.55, 0.76];

export function encNorm(n) {
  const len = Math.hypot(n[0], n[1], n[2]) || 1;
  const r = Math.max(0, Math.min(255, Math.round((n[0] / len) * 127 + 128)));
  const g = Math.max(0, Math.min(255, Math.round((n[1] / len) * 127 + 128)));
  const b = Math.max(0, Math.min(255, Math.round((n[2] / len) * 127 + 128)));
  return `rgb(${r},${g},${b})`;
}

export function encMat(e = 0, gloss = 20, occ = 0) {
  return `rgb(${e | 0},${gloss | 0},${occ | 0})`;
}

function makeCv(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function ctx2d(c) {
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  return g;
}

// ---------------------------------------------------------------------------
// GCanvas：同步绘制 Albedo / Normal / Material 三张对齐画布
// ---------------------------------------------------------------------------
export class GCanvas {
  constructor(w, h, defaultOcc = 0, defaultGloss = 18) {
    this.w = w; this.h = h;
    this.a = makeCv(w, h);
    this.n = makeCv(w, h);
    this.m = makeCv(w, h);
    this.ga = ctx2d(this.a);
    this.gn = ctx2d(this.n);
    this.gm = ctx2d(this.m);
    this.defN = encNorm(N_UP);
    this.defM = encMat(0, defaultGloss, defaultOcc);
  }

  // 基础实心矩形（同步写入 A/N/M）
  rr(x, y, w, h, col, opt) {
    if (w <= 0 || h <= 0) return;
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    this.ga.fillStyle = col;
    this.ga.fillRect(x, y, w, h);
    const nCol = opt && opt.n ? (typeof opt.n === 'string' ? opt.n : encNorm(opt.n)) : this.defN;
    if (!opt || opt.writeN !== false) {
      this.gn.fillStyle = nCol;
      this.gn.fillRect(x, y, w, h);
    }
    if (!opt || opt.writeM !== false) {
      const mCol = opt && (opt.e != null || opt.g != null || opt.occ != null)
        ? encMat(opt.e || 0, opt.g != null ? opt.g : 18, opt.occ || 0)
        : this.defM;
      this.gm.fillStyle = mCol;
      this.gm.fillRect(x, y, w, h);
    }
  }

  // 仅更新 Albedo（保留底层 Normal/Material，用于墙面装饰、磨损、阴影贴花）
  ra(x, y, w, h, col) {
    this.ga.fillStyle = col;
    this.ga.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  // 仅更新 Material（例如只刷光泽/自发光/遮挡层）
  rm(x, y, w, h, e, gloss, occ) {
    this.gm.fillStyle = encMat(e, gloss, occ);
    this.gm.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  // 仅更新 Normal
  rn(x, y, w, h, n) {
    this.gn.fillStyle = typeof n === 'string' ? n : encNorm(n);
    this.gn.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  px(x, y, col, opt) { this.rr(x, y, 1, 1, col, opt); }

  // 清除区域（透明抠洞）
  clear(x, y, w, h) {
    this.ga.clearRect(x, y, w, h);
    this.gn.clearRect(x, y, w, h);
    this.gm.clearRect(x, y, w, h);
  }

  // 圆形 / 椭圆（支持同步法线与材质）
  circle(cx, cy, r, col, opt) {
    const draw = (g, fill) => {
      g.fillStyle = fill;
      g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    };
    draw(this.ga, col);
    if (!opt || opt.writeN !== false) {
      draw(this.gn, opt && opt.n ? encNorm(opt.n) : this.defN);
    }
    if (!opt || opt.writeM !== false) {
      draw(this.gm, opt && (opt.e != null || opt.g != null || opt.occ != null)
        ? encMat(opt.e || 0, opt.g != null ? opt.g : 18, opt.occ || 0) : this.defM);
    }
  }

  // 球形法线团块（灌木叶团、榕树华盖、圆形灯罩、水果等）
  dome(cx, cy, rx, ry, col, opt = {}) {
    const x0 = Math.floor(cx - rx), x1 = Math.ceil(cx + rx);
    const y0 = Math.floor(cy - ry), y1 = Math.ceil(cy + ry);
    const gVal = opt.g != null ? opt.g : 18;
    const eVal = opt.e || 0;
    const occVal = opt.occ || 0;
    const mStr = encMat(eVal, gVal, occVal);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (x < 0 || y < 0 || x >= this.w || y >= this.h) continue;
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        const d2 = dx * dx + dy * dy;
        if (d2 > 1) continue;
        const nz = Math.sqrt(Math.max(0.05, 1 - d2));
        this.ga.fillStyle = col;
        this.ga.fillRect(x, y, 1, 1);
        this.gn.fillStyle = encNorm([dx * 0.85, dy * 0.85, nz]);
        this.gn.fillRect(x, y, 1, 1);
        this.gm.fillStyle = mStr;
        this.gm.fillRect(x, y, 1, 1);
      }
    }
  }

  // 圆柱体（路灯杆、电线杆、理发灯柱、垃圾桶、暖水瓶）：X 方向平滑曲面法线
  cyl(x, y, w, h, cols, opt = {}) {
    const gVal = opt.g != null ? opt.g : 45;
    const eVal = opt.e || 0;
    const occVal = opt.occ || 0;
    const mStr = encMat(eVal, gVal, occVal);
    for (let i = 0; i < w; i++) {
      const u = w > 1 ? (i / (w - 1)) * 2 - 1 : 0; // -1..1
      const nx = u * 0.78;
      const nz = Math.sqrt(Math.max(0.1, 1 - nx * nx));
      const ci = Math.min(cols.length - 1, Math.max(0, Math.floor((u * 0.5 + 0.5) * cols.length)));
      this.ga.fillStyle = cols[ci];
      this.ga.fillRect(x + i, y, 1, h);
      this.gn.fillStyle = encNorm([nx, 0.32, nz]);
      this.gn.fillRect(x + i, y, 1, h);
      this.gm.fillStyle = mStr;
      this.gm.fillRect(x + i, y, 1, h);
    }
  }

  // 3/4 透视立体箱体（顶面朝上 + 正面朝南 + 斜角法线高光棱），非常适合家具/建筑/电器！
  box34(x, y, w, h, topH, pal, opt = {}) {
    const gVal = opt.g != null ? opt.g : 28;
    const occVal = opt.occ || 0;
    const eVal = opt.e || 0;
    // 顶面（朝上 N_UP，前棱微倾）
    if (topH > 0) {
      this.rr(x, y, w, topH, pal.top, { n: N_UP, g: gVal, occ: occVal, e: eVal });
      this.ra(x, y, w, 1, pal.topHi || pal.top);
      this.rn(x, y, w, 1, [0, -0.3, 0.95]);
      this.ra(x, y + topH - 1, w, 1, pal.topEdge || pal.frontHi || pal.top);
      this.rn(x, y + topH - 1, w, 1, [0, 0.42, 0.90]);
    }
    // 正立面（朝南 N_SOUTH）
    const fh = h - topH;
    if (fh > 0) {
      this.rr(x, y + topH, w, fh, pal.front, { n: N_SOUTH, g: gVal, occ: opt.frontOcc != null ? opt.frontOcc : occVal, e: eVal });
      if (pal.sideL) {
        this.ra(x, y + topH, 1, fh, pal.sideL);
        this.rn(x, y + topH, 1, fh, N_WEST);
      }
      if (pal.sideR) {
        this.ra(x + w - 1, y + topH, 1, fh, pal.sideR);
        this.rn(x + w - 1, y + topH, 1, fh, N_EAST);
      }
      if (pal.base) {
        this.ra(x, y + h - 1, w, 1, pal.base);
      }
    }
  }

  // 物件底部椭圆接触阴影（仅绘制在 Albedo 上，半透明柔和接地）
  shadow(cx, cy, rx, ry, a = 0.42) {
    this.ga.fillStyle = `rgba(6,8,14,${a})`;
    this.ga.beginPath();
    this.ga.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    this.ga.fill();
  }

  // Bresenham 1px 直线
  line(x0, y0, x1, y1, col, opt) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.px(x0, y0, col, opt);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  // 2px 像素色块纹理（pixelcore 规范：色块 >= 2px，不产生霉斑噪点）
  clusters(x, y, w, h, cols, count, cw = 2, ch = 1) {
    for (let i = 0; i < count; i++) {
      const px = x + ((rnd() * Math.max(1, w - cw + 1)) | 0);
      const py = y + ((rnd() * Math.max(1, h - ch + 1)) | 0);
      this.ra(px, py, cw, ch, pick(cols));
    }
  }

  // 水平镜像（用于人物左/右转身，同步翻转法线 X 分量！）
  flipH() {
    const out = new GCanvas(this.w, this.h);
    const mirror = (src, dst) => {
      dst.save(); dst.translate(this.w, 0); dst.scale(-1, 1);
      dst.drawImage(src, 0, 0);
      dst.restore();
    };
    mirror(this.a, out.ga);
    mirror(this.m, out.gm);
    mirror(this.n, out.gn);
    // 翻转法线的 X 通道（R = 255 - R）
    const id = out.gn.getImageData(0, 0, this.w, this.h);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] > 0) d[i] = 255 - d[i];
    }
    out.gn.putImageData(id, 0, 0);
    return out;
  }
}

// ---------------------------------------------------------------------------
// 招牌锐利硬像素中文文字（彻底消除浏览器模糊抗锯齿，可选斑驳掉漆风化！）
// ---------------------------------------------------------------------------
let _txtCv = null, _txtCtx = null;
export function paintSignText(gc, text, cx, cy, fontSize, color, opts = {}) {
  const tw = gc.w, th = gc.h;
  if (!_txtCv || _txtCv.width < tw || _txtCv.height < th) {
    _txtCv = makeCv(Math.max(tw, 160), Math.max(th, 80));
    _txtCtx = ctx2d(_txtCv);
  }
  const tg = _txtCtx;
  tg.clearRect(0, 0, tw, th);
  tg.font = `bold ${fontSize}px "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", monospace`;
  tg.textAlign = 'center';
  tg.textBaseline = 'middle';
  tg.fillStyle = '#ffffff';
  tg.fillText(text, Math.round(cx), Math.round(cy));
  const id = tg.getImageData(0, 0, tw, th).data;
  const thresh = opts.threshold != null ? opts.threshold : 108;
  const weather = opts.weather || 0;
  const emStr = opts.emissive ? encMat(opts.emissive, opts.gloss || 120, 0) : null;

  for (let y = 0; y < th; y++) {
    for (let x = 0; x < tw; x++) {
      if (id[(y * tw + x) * 4 + 3] < thresh) continue;
      // 可选轻微斑驳掉漆（避免文字死板崭新）
      if (weather > 0 && ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) & 255) < weather * 255) continue;
      if (opts.shadow) {
        gc.ga.fillStyle = opts.shadow;
        gc.ga.fillRect(x + 1, y + 1, 1, 1);
      }
      gc.ga.fillStyle = color;
      gc.ga.fillRect(x, y, 1, 1);
      if (emStr) {
        gc.gm.fillStyle = emStr;
        gc.gm.fillRect(x, y, 1, 1);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// 80年代写实建筑材质绘制模块（斑驳潮湿、墙皮脱落露砖、非对称岁月痕迹）
// ---------------------------------------------------------------------------

// 1) 广东/珠海 80年代老楼写实外墙：变色旧小白条瓷砖 + 潮湿雨渍 + 脱落露砖变体 + 青苔勒脚
export function paintWhiteTiles(gc, x, y, w, h, opt = {}) {
  const occTop = opt.occTop != null ? opt.occTop : 8;
  const wear = opt.wear != null ? opt.wear : 0; // 0=普通斑驳, 1=墙皮脱落露红砖, 2=重度潮湿雨痕青苔, 3=明装黑电线管+旧漆修补
  gc.rr(x, y, w, h, PAL.wtileGrout, { n: N_SOUTH, g: 76, occ: 0 });
  if (occTop > 0) gc.rm(x, y, w, occTop, 0, 22, 255);

  const agedTiles = ['#c8c3b4', '#beb9a8', '#cfc9bc', '#b4ae9e', '#c2bcb0', '#a9a292'];
  for (let ry = y; ry < y + h; ry += 8) {
    const off = (((ry - y) / 8) | 0) % 2 ? 2 : 0;
    for (let cx = x - 4 + off; cx < x + w; cx += 4) {
      const bx = Math.max(cx, x);
      const bw = Math.min(cx + 3, x + w) - bx;
      const by = ry, bh = Math.min(7, y + h - ry);
      if (bw <= 0 || bh <= 0) continue;
      const base = pick(agedTiles);
      gc.ra(bx, by, bw, bh, base);
      gc.ra(bx, by, bw, 1, 'rgba(255,250,238,0.14)');
      gc.rn(bx, by, bw, 1, [0, 0.55, 0.83]);
      gc.ra(bx + bw - 1, by, 1, bh, 'rgba(38,34,26,0.16)');
      // 偶发缺角/空鼓暗砖
      if (rnd() < 0.05) gc.ra(bx, by, bw, bh, '#7c7668');
    }
  }

  // 写实风化变体：脱落露出80年代老红砖与水泥灰底！
  if (wear === 1) {
    const px = x + 6 + ((rnd() * 8) | 0);
    const py = y + 8 + ((rnd() * 6) | 0);
    gc.rr(px - 1, py - 1, 13, 11, '#686258', { n: N_SOUTH, g: 16, occ: 0 });
    gc.ra(px, py, 5, 3, PAL.brick0); gc.ra(px + 6, py, 5, 3, PAL.brick2);
    gc.ra(px + 2, py + 4, 6, 3, PAL.brick1); gc.ra(px + 9, py + 4, 3, 3, PAL.brick0);
    gc.ra(px, py + 8, 7, 2, PAL.brick2);
    gc.ra(px - 1, py - 1, 13, 1, 'rgba(20,16,12,0.45)'); // 剥落内边缘影
  } else if (wear === 2) {
    // 珠海潮湿季风黑绿雨痕瀑布
    for (let i = 0; i < 4; i++) {
      const sx = x + 3 + i * 7 + ((rnd() * 3) | 0);
      const len = 12 + ((rnd() * 16) | 0);
      gc.ra(sx, y + 2, 2, Math.min(len, h - 4), 'rgba(38,44,34,0.28)');
      gc.ra(sx + 1, y + 4, 1, Math.min(len - 3, h - 6), 'rgba(24,28,22,0.22)');
    }
  } else if (wear === 3) {
    // 墙面外露黑胶皮电线与铁钉线卡 + 灰水泥补丁
    gc.rr(x + 2, y + 12, w - 4, 1, '#1e2026', { n: N_SOUTH, g: 35, occ: 0 });
    gc.ra(x + 6, y + 13, w - 12, 1, 'rgba(0,0,0,0.25)');
    gc.ra(x + 18, y + 17, 9, 8, '#8a867c'); // 水泥抹灰补丁
    gc.ra(x + 18, y + 17, 9, 1, '#9c988e');
  }

  // 墙底不规则水刷石勒脚 + 潮湿青苔
  if (y + h >= 30 && !opt.noPlinth) {
    gc.rr(x, y + h - 5, w, 5, '#555852', { n: N_SOUTH, g: 20, occ: 0 });
    gc.ra(x, y + h - 5, w, 1, '#6f736b');
    gc.clusters(x, y + h - 4, w, 3, ['#3f4a3a', '#2e3a2b', '#494c46'], 7, 3, 2);
  }
  // 竖向自然雨水污渍
  for (let i = 2; i < w - 2; i += 6) {
    if (rnd() < 0.65) {
      const sx = x + i + ((rnd() * 3) | 0);
      const len = 5 + ((rnd() * 15) | 0);
      const sy = y + ((rnd() * 6) | 0);
      gc.ra(sx, sy, 2, Math.min(len, h - sy), 'rgba(52,46,36,0.18)');
    }
  }
  // 顶部水泥檐口
  gc.ra(x, y, w, 2, '#78746a');
  gc.rn(x, y, w, 2, N_UP);
  gc.ra(x, y + 2, w, 1, 'rgba(20,18,14,0.48)');
}

// 2) 80年代写实室内墙：泛黄受潮灰墙 + 磨损绿漆墙裙 + 歪斜挂历/奖状/漏水斑/明装电线
export function paintInteriorWall(gc, x, y, w, h, variant = 0) {
  gc.rr(x, y, w, h, PAL.plaster0, { n: N_SOUTH, g: 16, occ: 0 });
  gc.rm(x, y, w, 8, 0, 15, 255);
  gc.ra(x, y, w, 2, '#545047');
  gc.rn(x, y, w, 2, N_UP);
  // 受潮泛黄水渍与不规则石灰斑
  gc.clusters(x, y + 3, w, 13, [PAL.plaster1, '#cfc8b2', '#aca58f', '#b8ad94'], 12, 3, 2);
  // 绿漆墙裙（带磨损划痕与腰线）
  gc.rr(x, y + 17, w, 1, PAL.dadoLine, { n: [0, 0.55, 0.83], g: 52, occ: 0 });
  gc.rr(x, y + 18, w, 11, PAL.dado0, { n: N_SOUTH, g: 56, occ: 0 });
  gc.clusters(x, y + 19, w, 9, [PAL.dado1, PAL.dadoSh, '#365a48'], 9, 3, 2);
  // 暗木踢脚线
  gc.rr(x, y + 29, w, 3, '#483022', { n: N_SOUTH, g: 30, occ: 0 });
  gc.ra(x, y + 29, w, 1, '#64432f');

  if (variant === 1) {
    // 微微偏左的80年代老挂历（卷边+阴影）
    gc.ra(x + 8, y + 19, 11, 1, 'rgba(0,0,0,0.32)');
    gc.rr(x + 7, y + 5, 11, 14, '#e4dbc2', { n: N_SOUTH, g: 30, occ: 0 });
    gc.ra(x + 8, y + 6, 9, 6, '#b23e30');
    gc.ra(x + 10, y + 7, 5, 3, '#e8c468');
    gc.ra(x + 8, y + 13, 9, 1, '#2a2622');
    gc.ra(x + 8, y + 15, 6, 1, '#842420');
    gc.ra(x + 8, y + 17, 8, 1, '#2a2622');
    // 旁边一处剥落墙皮
    gc.ra(x + 23, y + 9, 5, 4, '#9e9784');
  } else if (variant === 2) {
    // 老式烫金奖状镜框 + 拉线开关 + 垂线
    gc.rr(x + 5, y + 6, 14, 9, '#5a3a22', { n: N_SOUTH, g: 52, occ: 0 });
    gc.ra(x + 6, y + 7, 12, 7, '#eae0c2');
    gc.ra(x + 7, y + 8, 10, 1, '#b62820');
    gc.ra(x + 8, y + 10, 8, 1, '#584e40');
    gc.ra(x + 8, y + 12, 6, 1, '#584e40');
    gc.ra(x + 15, y + 11, 2, 2, '#c83028');
    gc.rr(x + 24, y + 13, 3, 4, '#242220', { n: N_SOUTH, g: 45, occ: 0 });
    gc.ra(x + 25, y + 17, 1, 8, '#cfc9b6');
    gc.ra(x + 24, y + 25, 3, 1, '#e0d8c4'); // 塑料拉绳坠
  } else if (variant === 3) {
    // 墙皮大块剥落露灰砖 + 老式电表盒 + 歪斜电线
    gc.ra(x + 4, y + 6, 10, 7, '#8e8776');
    gc.ra(x + 6, y + 8, 6, 4, '#6a6256');
    gc.rr(x + 20, y + 5, 7, 9, '#363b42', { n: N_SOUTH, g: 60, occ: 0 });
    gc.ra(x + 21, y + 6, 5, 3, '#94a296');
    gc.ra(x + 23, y + 14, 2, 15, '#26282e');
    gc.ra(x + 18, y + 22, 6, 3, '#2d4b3d'); // 绿墙裙蹭脏斑
  }
}

// 3) 牛皮癣小广告贴纸（32×32 高清版）
export function paintAdPaper(gc, cx, cy, w, h, paperCol, inkCol, pin = false) {
  const x = cx - (w >> 1), y = cy - (h >> 1);
  gc.ra(x, y + h, w, 1, 'rgba(0,0,0,0.28)');
  gc.rr(x, y, w, h, paperCol, { n: N_SOUTH, g: 20, occ: 0 });
  gc.ra(x, y, w, 1, 'rgba(255,255,255,0.28)');
  gc.ra(x + 1, y + 1, w - 2, 2, inkCol); // 标题粗字（办证/疏通）
  for (let row = y + 4; row < y + h - 1; row += 2) {
    gc.ra(x + 1, row, Math.max(2, w - 2 - ((row * 3) % 3)), 1, inkCol);
  }
  if (pin) gc.ra(cx, y, 2, 2, '#b83028');
}
