// js/engine.js — 深度重置渲染引擎：大师级 4×4 无缝宏观地表 / G-Buffer 合成 / Y-Sort 3/4 透视 / WebGL2 像素延迟光照
import { SPR, SPR_N, SPR_M } from './sprites.js';
import { SURF } from './assets_loader.js';
import { Audio } from './audio.js';
import { TILE } from './world.js';
import { DeferredGLRenderer } from './renderer_gl.js';

const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

export function initInput(canvas, G) {
  const target = (typeof window !== 'undefined' && window && window.addEventListener)
    ? window
    : (typeof globalThis !== 'undefined' && globalThis.addEventListener ? globalThis : null);
  if (!target) return;

  const startAudio = () => {
    if (G.audioStarted) return;
    G.audioStarted = true;
    try { Audio.init(); Audio.startAmbient(); } catch (_) { /* 静默 */ }
  };

  target.addEventListener('keydown', (e) => {
    const code = e.code || e.key;
    if (PREVENT.has(code) && e.preventDefault) e.preventDefault();
    if (e.repeat) return;
    G.keys[code] = true;
    G.pressed[code] = true;
    startAudio();
  });
  target.addEventListener('keyup', (e) => {
    G.keys[e.code || e.key] = false;
  });
  target.addEventListener('blur', () => {
    G.keys = {};
    G.pressed = {};
  });
  target.addEventListener('pointerdown', startAudio);
}

// ---------- 摄像机（跟随玩家，像素对齐防闪烁） ----------
export function updateCamera(G) {
  const p = G.player;
  if (!p) return;
  const maxX = Math.max(0, G.MAPW * G.TILE - G.W);
  const maxY = Math.max(0, G.MAPH * G.TILE - G.H);
  const tx = Math.max(0, Math.min(maxX, p.x - G.W / 2));
  const ty = Math.max(0, Math.min(maxY, p.y - G.H / 2));
  G.camera.x += (tx - G.camera.x) * 0.22;
  G.camera.y += (ty - G.camera.y) * 0.22;
  if (Math.abs(tx - G.camera.x) < 0.4) G.camera.x = tx;
  if (Math.abs(ty - G.camera.y) < 0.4) G.camera.y = ty;
}

// ---------- 离屏三缓冲 G-Buffer 画布 ----------
let glRenderer = null;
let glFailed = false;
let gBuf = null;

function ensureGBuf(G) {
  if (!gBuf && typeof document !== 'undefined') {
    const mk = () => {
      const c = document.createElement('canvas');
      c.width = G.W; c.height = G.H;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      return { c, g };
    };
    gBuf = { a: mk(), n: mk(), m: mk() };
  }
  return gBuf;
}

function ensureGL(G) {
  if (glRenderer || glFailed || !G.glCanvas) return glRenderer;
  try {
    glRenderer = new DeferredGLRenderer(G.glCanvas, G.W, G.H);
  } catch (err) {
    glFailed = true;
    if (typeof console !== 'undefined') console.warn('WebGL2 fallback:', err);
  }
  return glRenderer;
}

// 同步向 Albedo / Normal / Material 三张 G-Buffer 绘制一个精灵
function stamp(gb, name, dx, dy) {
  const sa = SPR[name];
  if (!sa) return;
  dx = Math.round(dx); dy = Math.round(dy);
  gb.a.g.drawImage(sa, dx, dy);
  const sn = SPR_N[name];
  if (sn) gb.n.g.drawImage(sn, dx, dy);
  const sm = SPR_M[name];
  if (sm) gb.m.g.drawImage(sm, dx, dy);
}

// 从 128×128 (4×4 无缝宏观地表) 按世界格坐标直接切块采样，彻底消除 32×32 网格重复感！
function stampSurf(gb, key, tx, ty, dx, dy) {
  const s = SURF[key];
  if (!s) return false;
  const sx = (tx & 3) * 32, sy = (ty & 3) * 32;
  dx = Math.round(dx); dy = Math.round(dy);
  gb.a.g.drawImage(s.a, sx, sy, 32, 32, dx, dy, 32, 32);
  gb.n.g.drawImage(s.n, sx, sy, 32, 32, dx, dy, 32, 32);
  gb.m.g.drawImage(s.m, sx, sy, 32, 32, dx, dy, 32, 32);
  return true;
}

function hash4(tx, ty) {
  let h = (Math.imul(tx, 374761393) + Math.imul(ty, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) & 3;
}

function surfKeyForTile(w, tx, ty, t) {
  switch (t) {
    case TILE.ROAD: return (ty === 16 || ty === 32) ? 'roadline' : 'asphalt';
    case TILE.SIDEWALK: return 'sidewalk';
    case TILE.COURTYARD: return 'courtyard';
    case TILE.GRASS:
    case TILE.BUSH: return 'grass';
    case TILE.FLOOR: return 'wood';
    case TILE.TERRAZZO: return 'terrazzo';
    case TILE.KTILE: return 'ktile';
    case TILE.WALL: return (w.wallKindAt(tx, ty) === 0) ? 'roof' : null;
    default: return null;
  }
}

// ---------- 瓦片名解析（外墙/门窗/广告/剥落红砖多变体） ----------
function tileSpriteName(G, w, tx, ty, t) {
  const v4 = hash4(tx, ty);
  switch (t) {
    case TILE.ROAD:
      if (ty === 16 || ty === 32) return 't_roadline';
      return 't_asphalt_' + v4;
    case TILE.SIDEWALK: return 't_sidewalk_' + v4;
    case TILE.COURTYARD: return 't_courtyard_' + v4;
    case TILE.GRASS:
    case TILE.BUSH: return 't_grass_' + v4;
    case TILE.FLOOR: return 't_floor_' + v4;
    case TILE.TERRAZZO: return 't_terrazzo_' + v4;
    case TILE.KTILE: return 't_ktile';
    case TILE.LOW_WALL: return (v4 & 1) && SPR.t_lowWall_1 ? 't_lowWall_1' : 't_lowWall';
    case TILE.WIN_LIT: return 't_wallWin';
    case TILE.WIN_DARK: return 't_wallWinOff';
    case TILE.SHUTTER: return 't_shutter';
    case TILE.DOOR_LOCKED: return 't_doorLocked';
    case TILE.GATE: return 't_gate';
    case TILE.DOOR: {
      const d = w.doorAt(tx, ty);
      const v = d && d.variant != null ? ((d.variant | 0) % 3 + 3) % 3 : 0;
      return (d && !d.open) ? ('t_doorClosed_' + v) : ('t_door_' + v);
    }
    case TILE.WALL: {
      const kind = w.wallKindAt(tx, ty);
      const v = w.wallVariantAt(tx, ty);
      if (kind === 0) return 't_wallTop_' + v4;
      if (kind === 2) return 't_wallIn' + (v >= 0 && v <= 3 ? v : 0);
      if (v >= 1 && v <= 3) return 't_wallAd' + v;
      return (hashN(tx, ty, 13) === 0 && SPR.t_wall_peel) ? 't_wall_peel' : ('t_wall_' + v4);
    }
    default: return null;
  }
}

const WALL_SET = new Set([TILE.WALL, TILE.WIN_LIT, TILE.WIN_DARK, TILE.SHUTTER, TILE.DOOR_LOCKED]);

function hashN(tx, ty, mod) {
  let h = (Math.imul(tx, 374761393) + Math.imul(ty, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) % mod;
}

// ---------- 瓦片层 + 4×4 无缝宏观贴图 + 无缝邻接女儿墙 + 潮湿墙根自然过渡 ----------
function drawTiles(G, gb, camX, camY) {
  const w = G.world, T = G.TILE;
  const tx0 = Math.max(0, Math.floor(camX / T) - 1);
  const ty0 = Math.max(0, Math.floor(camY / T) - 1);
  const tx1 = Math.min(G.MAPW - 1, Math.ceil((camX + G.W) / T) + 1);
  const ty1 = Math.min(G.MAPH - 1, Math.ceil((camY + G.H) / T) + 1);
  const ga = gb.a.g, gm = gb.m.g;

  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      const t = w.tileAt(tx, ty);
      if (t === TILE.VOID) continue;
      const sx = tx * T - camX;
      const sy = ty * T - camY;
      const sk = surfKeyForTile(w, tx, ty, t);
      if (!sk || !stampSurf(gb, sk, tx, ty, sx, sy)) {
        const name = tileSpriteName(G, w, tx, ty, t);
        if (name) stamp(gb, name, sx, sy);
      }

      // 1) 无缝邻接屋顶女儿墙压顶（只在建筑外轮廓绘制压顶檐口，屋顶浑然一体）
      if (t === TILE.WALL && w.wallKindAt(tx, ty) === 0) {
        const isW = (nx, ny) => WALL_SET.has(w.tileAt(nx, ny));
        if (!isW(tx, ty - 1)) {
          ga.fillStyle = '#3c424d'; ga.fillRect(sx, sy, T, 2);
          ga.fillStyle = '#505764'; ga.fillRect(sx, sy, T, 1);
          ga.fillStyle = 'rgba(8,10,16,0.45)'; ga.fillRect(sx, sy + 2, T, 2);
        }
        if (!isW(tx, ty + 1)) {
          ga.fillStyle = '#181b22'; ga.fillRect(sx, sy + T - 2, T, 2);
          ga.fillStyle = '#363c46'; ga.fillRect(sx, sy + T - 3, T, 1);
        }
        if (!isW(tx - 1, ty)) {
          ga.fillStyle = '#383e48'; ga.fillRect(sx, sy, 2, T);
          ga.fillStyle = '#4b5260'; ga.fillRect(sx, sy, 1, T);
        }
        if (!isW(tx + 1, ty)) {
          ga.fillStyle = '#1b1f27'; ga.fillRect(sx + T - 2, sy, 2, T);
        }
      }

      // 2) 北侧实体墙根柔和投影（立体接地）
      if (!WALL_SET.has(t) && ty > 0 && WALL_SET.has(w.tileAt(tx, ty - 1))) {
        ga.fillStyle = 'rgba(6,8,14,0.42)';
        ga.fillRect(sx, sy, T, 4);
        ga.fillStyle = 'rgba(6,8,14,0.20)';
        ga.fillRect(sx, sy + 4, T, 3);
      }

      // 3) 道路与人行道边缘路缘石 + 潮湿暗水沟过渡带
      if (t === TILE.ROAD && ty > 0 && w.tileAt(tx, ty - 1) === TILE.SIDEWALK) {
        ga.fillStyle = '#545a62'; ga.fillRect(sx, sy, T, 2);
        ga.fillStyle = 'rgba(0,0,0,0.42)'; ga.fillRect(sx, sy + 2, T, 2);
        if (hashN(tx, ty, 3) !== 0) {
          ga.fillStyle = 'rgba(10,15,24,0.38)'; ga.fillRect(sx, sy + 3, T, 4);
          gm.fillStyle = 'rgb(0,160,0)'; gm.fillRect(sx, sy + 3, T, 4);
        }
      }
      if (t === TILE.SIDEWALK && ty > 0 && w.tileAt(tx, ty - 1) === TILE.ROAD) {
        ga.fillStyle = '#5f656e'; ga.fillRect(sx, sy, T, 2);
      }
    }
  }
}

// 物件类型 → 精灵名映射
const OBJ_SPR = {
  trash: 'o_trash', box: 'o_box', cabinet: 'o_cabinet', manhole: 'o_manhole',
  phone: 'o_phone', lamp: 'o_lamp', lampOff: 'o_lampOff', gate: 'o_gate_big',
  bush: 'o_bush', bike: 'o_bike', pole: 'o_pole', board: 'o_board',
  awning: 'o_awning', fencegate: 'o_fencegate', billboard: 'o_billboard',
  slogan: 'o_slogan', ac_unit: 'o_ac_unit',
  sign_shop: 'o_sign_shop', sign_barber: 'o_sign_barber',
  sign_video: 'o_sign_video', sign_tobacco: 'o_sign_tobacco',
  mailbox: 'o_mailbox', bike_shed: 'o_bike_shed',
  pingpong: 'o_pingpong', stone_table: 'o_stone_table',
  clothesline: 'o_clothesline', tree: 'o_tree',
  puddle: 'o_puddle', blood_stain: 'o_blood_stain',
  bed: 'o_bed', desk_lamp: 'o_desk_lamp', table: 'o_table',
  mahjong: 'o_mahjong', tv: 'o_tv', fan: 'o_fan',
  stove: 'o_stove', sink: 'o_sink', sewing: 'o_sewing',
  bookshelf: 'o_bookshelf', sofa: 'o_sofa', butcher_table: 'o_butcher_table',
  counter: 'o_counter', crates: 'o_crates', shelf: 'o_shelf',
  barber_chair: 'o_barber_chair', bench: 'o_bench', hall_light: 'o_hall_light',
  tricycle: 'o_tricycle', stall_table: 'o_stall_table', water_tap: 'o_water_tap',
  coal_pile: 'o_coal_pile', trash_bags: 'o_trash_bags', clutter_pots: 'o_clutter_pots',
  bamboo_broom: 'o_bamboo_broom', drain: 'o_drain', slippers_mat: 'o_slippers_mat',
};

const UNIT_MAP = { '1栋': 'o_unit_1', '2栋': 'o_unit_2', '3栋': 'o_unit_3', '4栋': 'o_unit_4', '5栋': 'o_unit_5' };

function sprNameForObj(o, time) {
  if (o.open && (o.type === 'box' || o.type === 'trash')) return 'o_' + o.type + '_open';
  if (o.type === 'barber_pole') return 'o_barber_pole_' + ((Math.floor(time * 7) % 4 + 4) % 4);
  if (o.type === 'unit_sign') return UNIT_MAP[o.label] || 'o_unit_1';
  if (o.type === 'lamp' && o.on === false) return 'o_lampOff';
  if (o.type === 'puddle') return 'o_puddle_' + (((o.tx * 3 + o.ty) % 3 + 3) % 3);
  return o.spr || OBJ_SPR[o.type] || null;
}

// ---------- 3态多层建筑遮挡切层逻辑 ----------
// full     : 户外正常态 → 完整 2F~5F 竖条黑缝马赛克立面 + 屋顶水箱 + 1层顶盖
// behind   : 玩家走到该栋北侧马路/巷弄 → 仅隐去 2F+ 高层防挡路，1层顶盖保持完全封闭不露内部！
// interior : 玩家进入该栋建筑内部 → 整栋隐去 2F+ 与 1层顶盖，露出完整 1层房间与正透视家具！
export function updateBuildingCutaway(G, instant = false) {
  const w = G.world, p = G.player;
  if (!w || !w.buildings || !p) return;
  const T = G.TILE || 32;
  const ptx = Math.floor(p.x / T);
  const pty = Math.floor(p.y / T);
  const snap = instant || !!G.__snapCutaway;
  if (G.__snapCutaway) G.__snapCutaway = false;

  for (let i = 0; i < w.buildings.length; i++) {
    const B = w.buildings[i];
    const inside = (ptx >= B.x0 && ptx <= B.x1 && pty >= B.y0 && pty <= B.y1);
    const overhangTiles = B.facadeH > 0 ? (Math.ceil(B.facadeH / T) + 1) : 0;
    const behind = !inside && overhangTiles > 0
      && ptx >= B.x0 - 1 && ptx <= B.x1 + 1
      && pty >= B.y0 - overhangTiles && pty <= B.y0 - 1;

    B.mode = inside ? 'interior' : (behind ? 'behind' : 'full');
    const targetUpper = (B.mode === 'full') ? 1 : 0;
    const targetRoofCap = (B.mode === 'interior') ? 0 : 1;

    if (snap) {
      B.upperAlpha = targetUpper;
      B.roofCapAlpha = targetRoofCap;
    } else {
      B.upperAlpha += (targetUpper - B.upperAlpha) * 0.18;
      if (Math.abs(targetUpper - B.upperAlpha) < 0.02) B.upperAlpha = targetUpper;
      B.roofCapAlpha += (targetRoofCap - B.roofCapAlpha) * 0.24;
      if (Math.abs(targetRoofCap - B.roofCapAlpha) < 0.02) B.roofCapAlpha = targetRoofCap;
    }
  }
}

// 绘制单栋建筑的「1层封闭顶盖 + 2F~5F 竖条黑缝马赛克高立面 + 抬升天台女儿墙与水箱」
function drawBuildingCutaway(G, gb, B, camX, camY) {
  if (B.roofCapAlpha <= 0.02 && B.upperAlpha <= 0.02) return;
  const T = G.TILE, w = G.world;
  const ga = gb.a.g, gn = gb.n.g, gm = gb.m.g;
  const bx = Math.round(B.x0 * T - camX);
  const bw = (B.x1 - B.x0 + 1) * T;
  const by0 = Math.round(B.y0 * T - camY);
  const by1 = Math.round(B.y1 * T - camY);
  const roofH = (B.y1 - B.y0) * T;
  const fh = B.facadeH || 0;

  if (bx + bw < -32 || bx > G.W + 32 || by1 < -32 || (by0 - fh - 48) > G.H + 32) return;

  const roofSurf = SURF.roof;

  // 辅助：平铺无缝混凝土天台材质并画女儿墙压顶
  const drawRoofDeck = (rx, ry, rw, rh, alpha, writeOcc) => {
    if (alpha <= 0.02 || rw <= 0 || rh <= 0) return;
    const vx0 = Math.max(0, rx), vy0 = Math.max(0, ry);
    const vx1 = Math.min(G.W, rx + rw), vy1 = Math.min(G.H, ry + rh);
    if (vx1 <= vx0 || vy1 <= vy0) return;

    ga.save();
    ga.globalAlpha = alpha;
    if (roofSurf) {
      const startTx = Math.floor((vx0 - rx) / T);
      const endTx = Math.floor((vx1 - 1 - rx) / T);
      const startTy = Math.floor((vy0 - ry) / T);
      const endTy = Math.floor((vy1 - 1 - ry) / T);
      for (let ty = startTy; ty <= endTy; ty++) {
        for (let tx = startTx; tx <= endTx; tx++) {
          const sx = ((B.x0 + tx) & 3) * 32;
          const sy = ((B.y0 + ty) & 3) * 32;
          const dx = rx + tx * T, dy = ry + ty * T;
          ga.drawImage(roofSurf.a, sx, sy, 32, 32, dx, dy, 32, 32);
          if (writeOcc && alpha > 0.45) {
            gn.drawImage(roofSurf.n, sx, sy, 32, 32, dx, dy, 32, 32);
            gm.drawImage(roofSurf.m, sx, sy, 32, 32, dx, dy, 32, 32);
          }
        }
      }
    } else {
      ga.fillStyle = '#252932';
      ga.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0);
      if (writeOcc && alpha > 0.45) {
        gm.fillStyle = 'rgb(0,22,255)';
        gm.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0);
      }
    }
    // 水泥女儿墙立体压顶檐口（像素硬边，零曲线！）
    ga.fillStyle = '#4e5563'; ga.fillRect(rx, ry, rw, 2);
    ga.fillStyle = '#363c48'; ga.fillRect(rx, ry + 2, rw, 2);
    ga.fillStyle = 'rgba(8,10,16,0.52)'; ga.fillRect(rx, ry + 4, rw, 3);
    ga.fillStyle = '#444b58'; ga.fillRect(rx, ry, 2, rh);
    ga.fillStyle = '#181c24'; ga.fillRect(rx + rw - 2, ry, 2, rh);
    ga.fillStyle = '#161a22'; ga.fillRect(rx, ry + rh - 2, rw, 2);
    ga.fillStyle = '#383f4c'; ga.fillRect(rx, ry + rh - 3, rw, 1);
    ga.restore();
  };

  // A) 1层封闭顶盖（在 behind 态或 full 态下 100% 封住1层室内房间与家具，绝不漏出内部！）
  if (B.roofCapAlpha > 0.02) {
    drawRoofDeck(bx, by0, bw, roofH, B.roofCapAlpha, true);
    // 若北墙或东西侧墙有门，在1层顶盖对应边缘留一个清晰门眉凹口提示入口位置
    if (B.roofCapAlpha > 0.5) {
      ga.fillStyle = '#232830';
      for (let tx = B.x0; tx <= B.x1; tx++) {
        if (w.tileAt(tx, B.y0) === TILE.DOOR) {
          const dx = Math.round(tx * T - camX);
          ga.fillStyle = '#6c5a44'; ga.fillRect(dx + 4, by0, 24, 3);
          ga.fillStyle = '#151820'; ga.fillRect(dx + 6, by0 + 3, 20, 2);
        }
      }
    }
  }

  // B) 2F~5F 多层外立面 + 抬升天台 + 屋顶水箱天线（仅在 full 态显示，behind/interior 态整栋隐去2层以上！）
  if (fh > 0 && B.upperAlpha > 0.02) {
    const topY = by1 - fh;
    const elevRoofY = by0 - fh;

    // B1) 抬升屋顶天台（带女儿墙压顶与屋顶老式混凝土水箱/鱼骨电视天线）
    drawRoofDeck(bx, elevRoofY, bw, roofH, B.upperAlpha, false);
    if (B.hasRoofTank && SPR.o_roof_tank && B.upperAlpha > 0.25) {
      ga.save();
      ga.globalAlpha = B.upperAlpha;
      const tk = SPR.o_roof_tank;
      const tx1 = Math.round(bx + bw * 0.26 - tk.width / 2);
      const ty1 = Math.round(elevRoofY + roofH * 0.48 - tk.height / 2);
      if (tx1 + tk.width > -16 && tx1 < G.W + 16 && ty1 + tk.height > -16 && ty1 < G.H + 16) {
        ga.drawImage(tk, tx1, ty1);
        if (B.upperAlpha > 0.55) {
          if (SPR_N.o_roof_tank) gn.drawImage(SPR_N.o_roof_tank, tx1, ty1);
          if (SPR_M.o_roof_tank) gm.drawImage(SPR_M.o_roof_tank, tx1, ty1);
        }
      }
      if (bw >= 540) {
        const tx2 = Math.round(bx + bw * 0.72 - tk.width / 2);
        const ty2 = Math.round(elevRoofY + roofH * 0.36 - tk.height / 2);
        if (tx2 + tk.width > -16 && tx2 < G.W + 16 && ty2 + tk.height > -16 && ty2 < G.H + 16) {
          ga.drawImage(tk, tx2, ty2);
          if (B.upperAlpha > 0.55) {
            if (SPR_N.o_roof_tank) gn.drawImage(SPR_N.o_roof_tank, tx2, ty2);
            if (SPR_M.o_roof_tank) gm.drawImage(SPR_M.o_roof_tank, tx2, ty2);
          }
        }
      }
      ga.restore();
    }

    // B2) 2F~5F 竖条黑缝马赛克无缝外立面（支持 2层=48px, 4层=96px, 5层=128px！）
    const fa = SPR.facade_upper, fn = SPR_N.facade_upper, fm = SPR_M.facade_upper;
    if (fa) {
      const sw = fa.width; // 384
      const drawBand = (srcY, bandH, dstY, xShift) => {
        if (dstY + bandH < 0 || dstY > G.H) return;
        let drawn = 0;
        while (drawn < bw) {
          const sx = (B.facadeOff + xShift + drawn) % sw;
          const chunk = Math.min(bw - drawn, sw - sx);
          const dx = bx + drawn;
          if (dx + chunk > 0 && dx < G.W) {
            ga.drawImage(fa, sx, srcY, chunk, bandH, dx, dstY, chunk, bandH);
            if (B.upperAlpha > 0.45) {
              if (fn) gn.drawImage(fn, sx, srcY, chunk, bandH, dx, dstY, chunk, bandH);
              if (fm) gm.drawImage(fm, sx, srcY, chunk, bandH, dx, dstY, chunk, bandH);
            }
          }
          drawn += chunk;
        }
      };

      ga.save();
      ga.globalAlpha = B.upperAlpha;
      if (fh <= 48) {
        // 2层沿街底商：顶檐 12px + 2楼立面 36px
        drawBand(0, 12, topY, 0);
        drawBand(60, 36, topY + 12, 0);
      } else if (fh <= 96) {
        // 4层老居民楼：完整 2F/3F/4F + 女儿墙檐口 (96px)
        drawBand(0, 96, topY, 0);
      } else {
        // 5层高居民楼：顶檐+5F(24px) + 错位中层4F(32px) + 3F/2F(72px) = 128px 巍峨老楼！
        drawBand(0, 24, topY, 0);
        drawBand(28, 32, topY + 24, 96);
        drawBand(24, 72, topY + 56, 0);
      }
      // 左右山墙暗边收口 + 2楼悬挑屋檐阴影线（衔接 1层竖条马赛克墙毫无违和感！）
      ga.fillStyle = 'rgba(14,18,26,0.55)';
      ga.fillRect(bx, topY, 2, fh);
      ga.fillRect(bx + bw - 2, topY, 2, fh);
      ga.fillStyle = 'rgba(8,10,16,0.48)';
      ga.fillRect(bx, by1 - 2, bw, 2);
      ga.restore();
    }
  }
}

// ---------- Y-Sorted 场景层 + 多层建筑切层 + 墙面招牌 + 地面水洼 + 架空电线 + 夜蛾 ----------
function drawWorldEntities(G, gb, camX, camY) {
  const w = G.world, T = G.TILE, t = G.time || 0;
  const objs = w.objects || [];

  // 1) 地面贴花层（雨水洼、井盖、排水口、凶宅血迹）
  for (let i = 0; i < objs.length; i++) {
    const o = objs[i];
    if (!o || o.removed) continue;
    if (!o.ground && o.type !== 'manhole') continue;
    const name = sprNameForObj(o, t);
    const s = SPR[name];
    if (!s) continue;
    const sx = o.x - camX - s.width / 2;
    const sy = o.y - camY - s.height / 2;
    if (sx + s.width < -16 || sy + s.height < -16 || sx > G.W + 16 || sy > G.H + 16) continue;
    stamp(gb, name, sx, sy);
  }

  // 2) 收集全部 Y-Sort 实体（建筑多层立面/顶盖 + 墙面招牌装饰 + 物件 + 侧视东大门 + 灌木 + 玩家 + 剥皮人）
  const drawList = [];

  // 2a) 7 栋建筑的 1层顶盖 & 2F~5F 多层外立面（sortY 置于南墙根 B.y1 * T + 2，完美区分室内/楼北/楼南遮挡！）
  for (let i = 0; i < (w.buildings || []).length; i++) {
    const B = w.buildings[i];
    if (B.roofCapAlpha <= 0.02 && B.upperAlpha <= 0.02) continue;
    drawList.push({
      sortY: B.y1 * T + 2,
      draw: () => drawBuildingCutaway(G, gb, B, camX, camY),
    });
  }

  // 2b) 墙面装饰层（沿街招牌、遮雨棚、单元牌、标语、空调外机、信报箱；sortY = ty*T + 6，永不被2楼立面遮挡，且在街灯/人物之后！）
  for (let i = 0; i < objs.length; i++) {
    const o = objs[i];
    if (!o || o.removed || !o.decor || o.type === 'bike_shed') continue;
    const name = sprNameForObj(o, t);
    const s = SPR[name];
    if (!s) continue;
    let sx = o.x - camX - s.width / 2;
    let sy = o.y - camY - s.height / 2;
    if (o.type.startsWith('sign_')) sy = o.y - camY - s.height + 2;
    else if (o.type === 'awning') sy = o.y - camY - 14;
    else if (o.type === 'unit_sign') sy = o.y - camY - 12;
    else if (o.type === 'slogan') sy = o.y - camY - 13;
    else if (o.type === 'ac_unit') sy = o.y - camY - 10;
    else if (o.type === 'mailbox') sy = o.y - camY - 14;
    if (sx + s.width < -56 || sy + s.height < -56 || sx > G.W + 56 || sy > G.H + 56) continue;
    const sortY = o.ty * T + 6;
    drawList.push({ sortY, draw: () => stamp(gb, name, sx, sy) });
  }

  // 2c) 街景物件与室内家具
  for (let i = 0; i < objs.length; i++) {
    const o = objs[i];
    if (!o || o.removed || o.decor || o.ground) continue;
    if (o.type === 'door' || o.type === 'doorL' || o.type === 'manhole' || o.type === 'window') continue;

    // 侧视左开东大门：拆成北柱+上铁门(sortY在路北) 与 南柱+下铁门(sortY在路南)，玩家从左往右穿过时精准前后遮挡！
    if (o.type === 'gate' && SPR.o_gate_north && SPR.o_gate_south) {
      const gx = o.x - camX - 32;
      const ny = o.y - camY - 82;
      const sy = o.y - camY - 2;
      if (gx + 56 >= -32 && gx <= G.W + 32) {
        drawList.push({ sortY: o.y - 18, draw: () => stamp(gb, 'o_gate_north', gx, ny) });
        drawList.push({ sortY: o.y + 52, draw: () => stamp(gb, 'o_gate_south', gx, sy) });
      }
      continue;
    }

    const name = sprNameForObj(o, t);
    const s = SPR[name];
    if (!s) continue;
    let sx = o.x - camX - s.width / 2;
    let sy = o.y + T / 2 - camY - s.height;
    let sortY = o.y + T / 2 - 2;
    if (o.type === 'gate') {
      sx = o.x - camX - s.width / 2;
      sy = o.y + T / 2 - camY - s.height + 8;
      sortY = o.y + T;
    } else if (o.type === 'tree') {
      sy = o.y + T / 2 - camY - s.height + 6;
      sortY = o.y + 8;
    } else if (o.type === 'clothesline') {
      // 晾晒衣服随微风轻柔摆动 1px
      sx += Math.round(Math.sin(t * 1.8 + o.tx) * 0.8);
    }
    if (sx + s.width < -32 || sy + s.height < -32 || sx > G.W + 32 || sy > G.H + 32) continue;
    drawList.push({ sortY, draw: () => stamp(gb, name, sx, sy) });
  }

  // 灌木丛（Tile.BUSH）加入 Y-Sort（按精灵实际尺寸底边对齐）
  const bushSpr = SPR.o_bush;
  const bw = bushSpr ? bushSpr.width : 32, bh = bushSpr ? bushSpr.height : 32;
  for (let i = 0; i < w.bushes.length; i++) {
    const b = w.bushes[i];
    const sx = b.x - camX - bw / 2, sy = b.y + T / 2 - camY - bh + 2;
    if (sx + bw < -16 || sy + bh < -16 || sx > G.W + 16 || sy > G.H + 16) continue;
    drawList.push({ sortY: b.y + 10, draw: () => stamp(gb, 'o_bush', sx, sy) });
  }

  // 木板障碍（纯整数像素裂痕）
  for (const b of (w.barricades || [])) {
    const sx = Math.round(b.x - camX - 16), sy = Math.round(b.y - camY - 16);
    if (sx < -32 || sy < -32 || sx > G.W + 32 || sy > G.H + 32) continue;
    drawList.push({
      sortY: b.y + 10,
      draw: () => {
        stamp(gb, 'o_plank', sx, sy);
        const hp = b.hp == null ? 3 : b.hp;
        if (hp < 3) {
          const ga = gb.a.g;
          ga.fillStyle = 'rgba(10,8,6,0.82)';
          for (let k = 0; k < 20; k++) ga.fillRect(sx + 5 + k, sy + 6 + Math.round(k * 0.9), 2, 2);
          if (hp < 2) {
            for (let k = 0; k < 18; k++) ga.fillRect(sx + 25 - k, sy + 5 + Math.round(k * 1.1), 2, 2);
          }
        }
      },
    });
  }

  // 鞭炮
  for (const c of (w.crackers || [])) {
    const sx = Math.round(c.x - camX), sy = Math.round(c.y - camY);
    drawList.push({
      sortY: c.y + 4,
      draw: () => {
        gb.a.g.fillStyle = 'rgba(0,0,0,0.4)';
        gb.a.g.fillRect(sx - 4, sy + 4, 8, 3);
        const s = SPR.i_cracker;
        if (s) gb.a.g.drawImage(s, sx - 7, sy - 7);
        gb.a.g.fillStyle = (G.frame % 4 < 2) ? '#fff08a' : '#ff7b28';
        gb.a.g.fillRect(sx + 2, sy - 9, 3, 3);
        gb.m.g.fillStyle = 'rgb(255,120,0)';
        gb.m.g.fillRect(sx + 2, sy - 9, 3, 3);
      },
    });
  }

  // 玩家（蒋阳宏，按实际大师级精灵尺寸脚底精准对齐碰撞中心）
  const p = G.player;
  if (p && !p.hidden) {
    const pf = (p.frame | 0) % 4;
    const pname = 'p_' + p.dir + pf;
    const ps = SPR[pname];
    const pw = ps ? ps.width : 32, ph = ps ? ps.height : 48;
    const sx = p.x - camX - pw / 2;
    const sy = p.y - camY - ph + 8;
    drawList.push({
      sortY: p.y + 6,
      draw: () => {
        stamp(gb, pname, sx, sy);
        if (G.flashlightOn) {
          const ox = p.dir === 'left' ? -7 : p.dir === 'right' ? 7 : 5;
          const oy = p.dir === 'up' ? -15 : p.dir === 'down' ? -11 : -13;
          const fx = Math.round(p.x - camX + ox), fy = Math.round(p.y - camY + oy);
          gb.a.g.fillStyle = '#fff5cc';
          gb.a.g.fillRect(fx, fy, 2, 2);
          gb.m.g.fillStyle = 'rgb(255,210,0)';
          gb.m.g.fillRect(fx, fy, 2, 2);
        }
      },
    });
  }

  // 剥皮人（刘铮铮，高大压迫感脚底精准对齐）
  const e = G.enemy;
  if (e) {
    const ef = (e.frame | 0) % 4;
    const ename = 'e_' + e.dir + ef;
    const es = SPR[ename];
    const ew = es ? es.width : 32, eh = es ? es.height : 48;
    const sx = e.x - camX - ew / 2;
    const sy = e.y - camY - eh + 8;
    drawList.push({
      sortY: e.y + 6,
      draw: () => stamp(gb, ename, sx, sy),
    });
  }

  drawList.sort((a, b) => a.sortY - b.sortY);
  for (let i = 0; i < drawList.length; i++) drawList[i].draw();

  // 4) 顶部遮盖层：自行车棚顶棚 + 纯整数像素阶梯架空电线（严禁平滑矢量曲线！） + 夜蛾
  const poles = [];
  for (let i = 0; i < objs.length; i++) {
    const o = objs[i];
    if (!o) continue;
    if (o.type === 'bike_shed') {
      const s = SPR.o_bike_shed;
      if (s) stamp(gb, 'o_bike_shed', o.x - camX - 18, o.y - camY - 12);
    } else if (o.type === 'pole') {
      poles.push(o);
    }
  }
  if (poles.length >= 2) {
    const ga = gb.a.g;
    ga.fillStyle = 'rgba(14,16,22,0.78)';
    for (let i = 0; i < poles.length; i++) {
      for (let j = i + 1; j < poles.length; j++) {
        const a = poles[i], b = poles[j];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (dist > 980) continue;
        const ax = a.x - camX, ay = a.y - 44 - camY;
        const bx = b.x - camX, by = b.y - 44 - camY;
        if (Math.max(ax, bx) < -20 || Math.min(ax, bx) > G.W + 20) continue;
        if (Math.max(ay, by) < -20 || Math.min(ay, by) > G.H + 20) continue;
        const steps = Math.max(8, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
        for (const off of [-3, 3]) {
          let prevX = -9999, prevY = -9999;
          for (let s = 0; s <= steps; s++) {
            const u = s / steps;
            const sag = 4 * u * (1 - u) * 10;
            const px = Math.round(ax + (bx - ax) * u);
            const py = Math.round(ay + (by - ay) * u + sag + off);
            if (px === prevX && py === prevY) continue;
            prevX = px; prevY = py;
            if (px >= 0 && px < G.W && py >= 0 && py < G.H) ga.fillRect(px, py, 1, 1);
          }
        }
      }
    }
  }
  // 路灯灯头绕飞的微型夜蛾（活世界微动态）
  for (let i = 0; i < w.lamps.length; i++) {
    const lp = w.lamps[i];
    const lx = lp.x + 8 - camX, ly = lp.y - 26 - camY;
    if (lx < -24 || ly < -24 || lx > G.W + 24 || ly > G.H + 24) continue;
    for (let m = 0; m < 2; m++) {
      const ang = t * (2.6 + m * 1.1) + lp.phase + m * 3.1;
      const mx = Math.round(lx + Math.cos(ang) * (7 + m * 4));
      const my = Math.round(ly + Math.sin(ang * 1.4) * (4 + m * 2));
      gb.a.g.fillStyle = '#fae09c';
      gb.a.g.fillRect(mx, my, 1, 1);
      gb.m.g.fillStyle = 'rgb(220,100,0)';
      gb.m.g.fillRect(mx, my, 1, 1);
    }
  }
}

// ---------- 收集当前视口内的所有动态氛围光源 ----------
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

function collectLights(G, camX, camY) {
  const w = G.world, t = G.time || 0;
  const list = [];
  const push = (wx, wy, z, r, color, intensity) => {
    const sx = wx - camX, sy = wy - camY;
    if (sx < -r - 20 || sy < -r - 20 || sx > G.W + r + 20 || sy > G.H + r + 20) return;
    list.push({ x: sx, y: sy, z, r, color, i: intensity, d2: (sx - G.W / 2) ** 2 + (sy - G.H / 2) ** 2 });
  };

  // 1) 高压钠灯（温暖琥珀橙 + 细微电流明暗闪烁）
  for (let i = 0; i < w.lamps.length; i++) {
    const lp = w.lamps[i];
    const ph = lp.phase || (i * 1.7);
    let flick = 0.94 + 0.045 * Math.sin(t * 6.8 + ph) + 0.025 * Math.sin(t * 17.3 + ph * 2.1);
    if (Math.sin(t * 5.2 + ph * 3.0) > 0.985) flick *= 0.62;
    push(lp.x + 8, lp.y + 4, 48, 148 * flick, [1.0, 0.68, 0.30], 1.18 * flick);
  }

  // 2) 居民楼亮窗（南墙窗暖黄光晕倾泻到窗下人行道，北墙窗仅向北倾泻到北人行道绝不照穿封闭屋顶！）
  const bldgs = w.buildings || [];
  for (let i = 0; i < w.windows.length; i++) {
    const wn = w.windows[i];
    const breathe = 0.96 + 0.04 * Math.sin(t * 2.1 + i * 1.3);
    let isNorthWall = false;
    for (let bi = 0; bi < bldgs.length; bi++) {
      const B = bldgs[bi];
      if (wn.ty === B.y0 && wn.tx >= B.x0 && wn.tx <= B.x1) { isNorthWall = true; break; }
    }
    push(wn.x, wn.y + (isNorthWall ? -12 : 18), 28, isNorthWall ? 68 : 84, [1.0, 0.80, 0.44], (isNorthWall ? 0.62 : 0.78) * breathe);
  }

  // 3) 商铺霓虹/灯箱/理发灯柱/彩电雪花/台灯/电话亭/宣传栏/楼道灯
  for (let i = 0; i < (w.decorLights || []).length; i++) {
    const dl = w.decorLights[i];
    // 封闭建筑（roofCapAlpha > 0.5）严禁泄漏内部彩电/台灯/楼道灯光源到屋顶外！
    let sealedInterior = false;
    for (let bi = 0; bi < bldgs.length; bi++) {
      const B = bldgs[bi];
      if (B.roofCapAlpha > 0.5 && dl.tx > B.x0 && dl.tx < B.x1 && dl.ty > B.y0 && dl.ty < B.y1) {
        sealedInterior = true;
        break;
      }
    }
    if (sealedInterior) continue;
    let mult = 1.0;
    if (dl.tv) {
      // 显像管电视蓝白雪花跳动感
      mult = 0.78 + 0.22 * Math.sin(t * 19.0 + (dl.phase || 0)) * Math.cos(t * 7.3 + i);
    } else if (dl.kind === 'hall_light') {
      mult = 0.90 + 0.10 * Math.sin(t * 11.0 + (dl.phase || 0));
    }
    push(dl.x, dl.y, 32, dl.r, dl.color, dl.i * mult);
  }

  // 4) 鞭炮爆炸瞬时耀眼火光！
  if (w.flashLight && w.flashLight.t > 0) {
    const fl = w.flashLight;
    push(fl.x, fl.y, 26, 220 * fl.t, [1.0, 0.75, 0.35], 2.4 * fl.t);
  }

  // 按距视口中心最近优先（保留最关键的 32 盏灯）
  if (list.length > 32) {
    list.sort((a, b) => a.d2 - b.d2);
    list.length = 32;
  }
  return list;
}

// ---------- Canvas2D 降级保底（仅无 WebGL2 时启用） ----------
function fallback2D(G, gb, camX, camY) {
  const ctx = G.glCanvas && G.glCanvas.getContext('2d');
  if (!ctx) return;
  ctx.drawImage(gb.a.c, 0, 0);
  ctx.fillStyle = 'rgba(6,10,20,0.72)';
  ctx.fillRect(0, 0, G.W, G.H);
}

// ---------- 主渲染入口 ----------
const DEBUG_VIEWS = { final: 0, albedo: 1, normal: 2, emissive: 3, occluder: 4, light: 5 };

export function render(G) {
  if (G.state !== 'playing' && G.state !== 'paused') return;
  const w = G.world;
  if (!w) return;
  const gb = ensureGBuf(G);
  if (!gb) return;

  if (typeof window !== 'undefined' && !window.__snapCutaway) {
    window.__snapCutaway = () => updateBuildingCutaway(G, true);
  }
  updateBuildingCutaway(G);

  const camX = Math.round(G.camera.x);
  const camY = Math.round(G.camera.y);

  // 清空三张 G-Buffer
  gb.a.g.fillStyle = '#0a0d16';
  gb.a.g.fillRect(0, 0, G.W, G.H);
  gb.n.g.fillStyle = 'rgb(128,128,255)'; // 默认朝上法线 (0,0,1)
  gb.n.g.fillRect(0, 0, G.W, G.H);
  gb.m.g.fillStyle = 'rgb(0,18,0)';      // 默认无自发光、微光泽、无遮挡
  gb.m.g.fillRect(0, 0, G.W, G.H);

  // 绘制场景到 G-Buffer
  drawTiles(G, gb, camX, camY);
  drawWorldEntities(G, gb, camX, camY);

  // WebGL2 延迟光照 + 阴影 + Bloom 呈现
  const gl = ensureGL(G);
  if (!gl) { fallback2D(G, gb, camX, camY); return; }

  const p = G.player;
  const pv = p ? [p.x - camX, p.y - camY - 12] : [G.W / 2, G.H / 2];
  const fdir = p ? (DIRV[p.dir] || DIRV.down) : [0, 1];
  const dbgName = (typeof window !== 'undefined' && window.__pxDebugView) || 'final';
  const debugView = DEBUG_VIEWS[dbgName] || 0;

  gl.uploadGBuffer(gb.a.c, gb.n.c, gb.m.c);
  gl.renderFrame({
    lights: collectLights(G, camX, camY),
    flashOn: !!(G.flashlightOn && p && !p.hidden),
    flashPos: [pv[0] + fdir[0] * 6, pv[1] + fdir[1] * 6],
    flashDir: fdir,
    playerPos: [p ? p.x - camX : G.W / 2, p ? p.y - camY - 6 : G.H / 2],
    playerVisible: !!(p && !p.hidden),
    time: G.time || 0,
    debugView,
  });
}
