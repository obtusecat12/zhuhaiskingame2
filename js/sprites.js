// js/sprites.js — 《珠海剥皮人》深度重置高精度程序化 G-Buffer 美术资产
// 32×32 建筑瓦片 / 1980年代全套家具与招牌 / 32×48 四方向四帧精细角色
// 同步导出 SPR (Albedo), SPR_N (Normal), SPR_M (Material: R=自发光, G=光泽, B=遮挡)
import {
  GCanvas, PAL, N_UP, N_SOUTH, N_NORTH, N_EAST, N_WEST, N_TILT_S,
  encNorm, encMat, resetSeed, rnd, pick,
  paintWhiteTiles, paintInteriorWall, paintAdPaper, paintSignText,
} from './art_lib.js';

export const SPR = {};
export const SPR_N = {};
export const SPR_M = {};
let _built = false;

function store(name, gc) {
  SPR[name] = gc.a;
  SPR_N[name] = gc.n;
  SPR_M[name] = gc.m;
}

/* ============================================================================
   1. 32×32 瓦片（道路 / 人行道 / 院落 / 草地 / 室内地坪 / 建筑立面 / 窗 / 门）
   ============================================================================ */
function asphaltBase(gc) {
  gc.rr(0, 0, 32, 32, PAL.asphalt0, { n: N_UP, g: 34, occ: 0 });
  gc.clusters(0, 0, 32, 32, [PAL.asphalt1, PAL.asphalt2, PAL.asphalt3], 34, 2, 2);
  // 细微沥青骨料光泽斑点
  for (let i = 0; i < 10; i++) {
    const x = (rnd() * 30) | 0, y = (rnd() * 30) | 0;
    gc.rm(x, y, 2, 1, 0, 72, 0);
  }
}

function drawWindow(gc, lit) {
  // 80年代老式水泥窗框 + 外凸防盗铁栏杆(防盗网花窗)
  gc.rr(4, 5, 24, 20, '#36332d', { n: N_SOUTH, g: 30, occ: 0 });
  gc.ra(4, 4, 24, 2, '#6c685d'); // 窗楣凸沿
  gc.rn(4, 4, 24, 2, [0, 0.35, 0.93]);
  if (lit) {
    gc.rr(6, 7, 20, 16, PAL.winWarm, { n: N_SOUTH, e: 185, g: 120, occ: 0 });
    gc.rr(7, 8, 9, 7, PAL.winHot, { n: N_SOUTH, e: 230, g: 140, occ: 0 });
    // 室内隐约窗帘剪影
    gc.rr(6, 7, 4, 16, '#b88f4c', { n: N_SOUTH, e: 110, g: 40, occ: 0 });
    gc.rr(22, 7, 4, 16, '#b88f4c', { n: N_SOUTH, e: 110, g: 40, occ: 0 });
    gc.ra(16, 15, 6, 8, '#c89e52'); // 暖暗部
  } else {
    gc.rr(6, 7, 20, 16, PAL.winDark, { n: N_SOUTH, e: 0, g: 185, occ: 0 });
    // 玻璃斜反光
    gc.line(8, 20, 18, 9, '#39465c', { n: N_SOUTH, g: 210, occ: 0 });
    gc.line(9, 20, 19, 9, '#313d52', { n: N_SOUTH, g: 210, occ: 0 });
    gc.line(14, 20, 22, 12, '#2d3749', { n: N_SOUTH, g: 200, occ: 0 });
  }
  // 十字木窗棂
  const bar = lit ? '#6e5832' : '#181e28';
  gc.rr(15, 7, 2, 16, bar, { n: N_SOUTH, e: 0, g: 24, occ: 0 });
  gc.rr(6, 14, 20, 2, bar, { n: N_SOUTH, e: 0, g: 24, occ: 0 });
  // 外置铁防盗网（80/90年代珠海小区标配！）
  const cage = lit ? '#403b32' : '#2a3038';
  for (const gx of [9, 13, 19, 23]) gc.rr(gx, 7, 1, 16, cage, { n: N_SOUTH, e: 0, g: 70, occ: 0 });
  gc.rr(6, 10, 20, 1, cage, { n: N_SOUTH, e: 0, g: 70, occ: 0 });
  gc.rr(6, 19, 20, 1, cage, { n: N_SOUTH, e: 0, g: 70, occ: 0 });
  // 水泥窗台（高光+下方投影）
  gc.rr(3, 24, 26, 2, '#928e82', { n: N_UP, e: 0, g: 35, occ: 0 });
  gc.ra(3, 26, 26, 2, 'rgba(18,16,14,0.45)');
}

const DOOR_STYLES = [
  { // 0 老式棕漆木门
    frame: '#422e1f', frameHi: '#5e432d',
    panelA: '#6b4932', panelB: '#60412c',
    core: '#513624', coreHi: '#7d563c', rail: '#382518',
    grain: ['#553927', '#79533a'], sill: '#2b221a',
  },
  { // 1 80年代墨绿铆钉铁防盗门
    frame: '#293b31', frameHi: '#3d5748',
    panelA: '#3b5c48', panelB: '#345240',
    core: '#2a4536', coreHi: '#4f755e', rail: '#1e3328',
    grain: ['#304e3d', '#496e57'], sill: '#1c2420', rivets: '#1c2b23',
  },
  { // 2 老式海蓝漆单位房门
    frame: '#26364c', frameHi: '#3c5372',
    panelA: '#3a5275', panelB: '#334968',
    core: '#293c58', coreHi: '#4e6c96', rail: '#1e2c40',
    grain: ['#304564', '#4a668d'], sill: '#1a222d',
  },
];

function drawOpenDoor(gc, v) {
  const S = DOOR_STYLES[v | 0] || DOOR_STYLES[0];
  // 敞开状态：露出水磨石门槛 + 敞开的门框 + 侧向折入墙边的门扇（清晰可通行！）
  gc.rr(0, 0, 32, 32, PAL.terr0, { n: N_UP, g: 45, occ: 0 });
  gc.clusters(0, 0, 32, 32, [PAL.terr1, PAL.terr2, '#91948a'], 14, 2, 2);
  // 门洞两侧门框立柱
  gc.rr(0, 0, 5, 32, S.frame, { n: N_SOUTH, g: 30, occ: 0 });
  gc.ra(4, 0, 1, 32, S.frameHi);
  gc.rr(27, 0, 5, 32, S.frame, { n: N_SOUTH, g: 30, occ: 0 });
  gc.ra(27, 0, 1, 32, S.frameHi);
  // 顶部过梁
  gc.rr(0, 0, 32, 4, S.frame, { n: N_SOUTH, g: 30, occ: 0 });
  gc.ra(0, 0, 32, 1, S.frameHi);
  // 折开在一侧的门扇（厚度感）
  gc.rr(5, 4, 4, 22, S.panelA, { n: N_EAST, g: 42, occ: 0 });
  gc.ra(8, 4, 1, 22, S.coreHi);
  gc.ra(5, 26, 5, 2, 'rgba(0,0,0,0.35)');
  // 门槛石条
  gc.rr(4, 28, 24, 3, '#6e6a5e', { n: N_UP, g: 40, occ: 0 });
  gc.ra(4, 28, 24, 1, '#8c8779');
}

function drawClosedDoor(gc, v, locked = false) {
  const S = DOOR_STYLES[v | 0] || DOOR_STYLES[0];
  // 关着的门：整扇厚重门板，上部遮挡视线与光（occ=255）
  gc.rr(0, 0, 32, 32, S.frame, { n: N_SOUTH, g: 35, occ: 0 });
  gc.rm(0, 0, 32, 14, 0, 30, 255); // 上部阻挡手电和灯光穿透房间
  gc.ra(0, 0, 32, 2, S.frameHi);
  // 门板拼条
  for (let x = 4; x < 28; x += 4) {
    gc.rr(x, 3, 4, 26, (x % 8 === 4) ? S.panelA : S.panelB, { n: N_SOUTH, g: 40, occ: 0 });
  }
  // 四个凹凸门芯板（带斜角法线！）
  for (const [qx, qy] of [[6, 5], [17, 5], [6, 17], [17, 17]]) {
    gc.rr(qx, qy, 9, 9, S.core, { n: N_SOUTH, g: 35, occ: 0 });
    gc.ra(qx, qy, 9, 1, S.coreHi);
    gc.rn(qx, qy, 9, 1, [0, 0.4, 0.91]);
    gc.ra(qx, qy + 8, 9, 1, S.rail);
  }
  gc.rr(4, 14, 24, 2, S.rail, { n: N_SOUTH, g: 35, occ: 0 });
  gc.clusters(5, 4, 22, 23, S.grain, 12, 2, 3);
  if (S.rivets) {
    for (const [rx, ry] of [[5,4],[26,4],[5,15],[26,15],[5,27],[26,27]]) {
      gc.rr(rx, ry, 2, 2, S.rivets, { n: N_SOUTH, g: 95, occ: 0 });
    }
  }
  // 黄铜门把手 + 钥匙孔
  gc.rr(23, 14, 3, 4, PAL.gold, { n: N_SOUTH, g: 180, occ: 0 });
  gc.ra(23, 14, 3, 1, PAL.goldHi);
  gc.ra(24, 17, 1, 1, '#261e12');
  // 猫眼
  gc.rr(15, 9, 2, 2, '#9ea4ad', { n: N_SOUTH, g: 160, occ: 0 });
  // 门槛与底影
  gc.rr(0, 29, 32, 3, S.sill, { n: N_UP, g: 25, occ: 0 });
  if (locked) {
    // 粗铁链 + 黄铜大挂锁
    gc.line(6, 7, 25, 22, '#6f757e', { n: N_SOUTH, g: 130, occ: 0 });
    gc.line(6, 8, 25, 23, '#464b52', { n: N_SOUTH, g: 110, occ: 0 });
    gc.line(6, 22, 25, 7, '#6f757e', { n: N_SOUTH, g: 130, occ: 0 });
    gc.line(6, 23, 25, 8, '#464b52', { n: N_SOUTH, g: 110, occ: 0 });
    gc.box34(12, 13, 8, 9, 2, { top: PAL.goldHi, front: '#c69d3b', sideL: '#8f6d24', sideR: '#8f6d24', base: '#5c4414' }, { g: 170 });
    gc.ra(14, 10, 4, 3, '#a4abb5');
    gc.clear(15, 11, 2, 2);
    gc.ra(15, 17, 2, 3, '#221808');
  }
}

function paintAsphaltVariant(gc, v) {
  asphaltBase(gc);
  if (v === 1) {
    gc.clusters(3, 6, 25, 20, ['#21252e', '#2f3540'], 9, 3, 2);
  } else if (v === 2) {
    // 柔和不规则磨损暗区（彻底去掉生硬重复方块补丁）
    gc.clusters(4, 5, 24, 22, ['#222630', '#1d212a', '#2b303b'], 10, 4, 2);
  } else if (v === 3) {
    // 路边细碎石粒与浅微磨损
    gc.clusters(4, 5, 24, 22, ['#353b46', '#1f232c'], 10, 2, 1);
  }
}

function paintSidewalkVariant(gc, v) {
  gc.rr(0, 0, 32, 32, PAL.sidewalk2, { n: N_UP, g: 28, occ: 0 });
  for (const by of [0, 16]) for (const bx of [0, 16]) {
    const tone = ((bx + by + v * 7) % 3 === 0) ? '#464b53' : ((bx + by + v * 5) % 3 === 1 ? PAL.sidewalk0 : '#4d535c');
    gc.rr(bx + 1, by + 1, 14, 14, tone, { n: N_UP, g: 30, occ: 0 });
    gc.ra(bx + 1, by + 1, 14, 1, PAL.sidewalkHi);
    gc.rn(bx + 1, by + 1, 14, 1, [0, -0.35, 0.93]);
    gc.ra(bx + 1, by + 1, 1, 14, PAL.sidewalk1);
    gc.ra(bx + 1, by + 14, 14, 1, '#363a42');
    gc.rn(bx + 1, by + 14, 14, 1, [0, 0.35, 0.93]);
    gc.clusters(bx + 2, by + 2, 12, 11, [PAL.sidewalk1, '#41464f'], 3, 2, 2);
  }
  // 极微妙的风化差异（不放高对比度重复斜裂纹）
  if (v === 1) { gc.ra(15, 2, 2, 5, '#333840'); gc.clusters(3, 18, 10, 10, ['#3f444d', '#494f58'], 3, 3, 2); }
  else if (v === 2) gc.clusters(17, 17, 12, 12, ['#2e402d', '#384c34'], 3, 2, 1); // 砖缝苔藓
  else if (v === 3) { gc.clusters(6, 5, 18, 18, ['#41464f', '#525862'], 4, 3, 2); }
}

function paintCourtyardVariant(gc, v) {
  gc.rr(0, 0, 32, 32, PAL.courtGro, { n: N_UP, g: 24, occ: 0 });
  for (let y = 0; y < 32; y += 8) {
    const off = ((y / 8) % 2) ? 8 : 0;
    for (let x = -8 + off; x < 32; x += 16) {
      const bx = Math.max(0, x), bw = Math.min(x + 15, 32) - bx;
      if (bw <= 1) continue;
      gc.rr(bx, y, bw, 7, pick([PAL.court0, PAL.court1, PAL.court2]), { n: N_UP, g: 26, occ: 0 });
      gc.ra(bx, y, bw, 1, 'rgba(255,255,255,0.08)');
    }
  }
  if (v === 1) gc.clusters(0, 0, 32, 32, ['#2b432b', '#354f32'], 5, 2, 1);
  if (v === 2) gc.clusters(4, 4, 24, 24, ['#3a3c38', '#4d504a'], 5, 3, 2);
}

function paintGrassVariant(gc, v) {
  gc.rr(0, 0, 32, 32, PAL.grass0, { n: N_UP, g: 14, occ: 0 });
  gc.clusters(0, 0, 32, 32, [PAL.grass1, PAL.grass2], 20, 3, 2);
  const blades = 10 + (v % 3) * 3;
  for (let i = 0; i < blades; i++) {
    const x = 1 + ((rnd() * 28) | 0), y = 2 + ((rnd() * 26) | 0);
    gc.rr(x, y, 2, 3, rnd() < 0.65 ? PAL.grassHi : '#2f5434', { n: [0, 0.28, 0.96], g: 18, occ: 0 });
    gc.ra(x + 1, y - 1, 1, 2, '#436e46');
  }
  if (v === 2) { gc.ra(10, 12, 2, 2, '#9c864e'); gc.ra(22, 21, 2, 1, '#846e3c'); } // 几片岭南枯叶
}

function paintWallTopVariant(gc, v) {
  // 无四边刻板框线——由 engine.js 按邻格自动拼接建筑女儿墙连续檐口！
  gc.rr(0, 0, 32, 32, PAL.roof0, { n: N_UP, g: 18, occ: 255 });
  gc.clusters(0, 0, 32, 32, [PAL.roof1, PAL.roofSh, '#252830'], 16, 4, 3);
  if (v === 1) {
    // 屋顶老式铸铁通气帽/检修口细节
    gc.rr(10, 11, 10, 9, '#20232a', { n: N_UP, g: 30, occ: 255 });
    gc.ra(11, 12, 8, 7, '#383d48');
    gc.ra(11, 12, 8, 1, '#4f5664');
  } else if (v === 2) {
    gc.ra(0, 14, 32, 2, '#22252c'); // 防水卷材接缝
    gc.clusters(6, 5, 18, 8, ['#323b32', '#283028'], 4, 3, 2); // 屋顶青苔
  } else if (v === 3) {
    // 屋顶灰旧水泥修补斑块
    gc.ra(7, 8, 13, 9, '#393e48');
    gc.ra(8, 9, 11, 7, '#323740');
  }
}

function paintFloorVariant(gc, v) {
  gc.rr(0, 0, 32, 32, PAL.woodGap, { n: N_UP, g: 36, occ: 0 });
  for (let row = 0; row < 4; row++) {
    const y = row * 8;
    gc.rr(0, y, 32, 7, pick([PAL.wood0, PAL.wood1, PAL.wood2]), { n: N_UP, g: 38, occ: 0 });
    gc.ra(0, y, 32, 1, 'rgba(255,235,205,0.10)');
    gc.ra(0, y + 6, 32, 1, 'rgba(20,12,6,0.22)');
    const seam = ((row * 13 + v * 7) % 24) + 4;
    gc.ra(seam, y, 1, 7, PAL.woodGap);
    gc.ra(2, y + 3, 10 + ((v * 3) % 6), 1, 'rgba(70,45,28,0.40)');
  }
  if (v === 1) gc.ra(12, 19, 3, 2, PAL.woodSh);
  if (v === 3) gc.clusters(4, 4, 24, 24, ['rgba(30,20,12,0.18)'], 5, 4, 2); // 脚踩磨损暗斑
}

function paintTerrazzoVariant(gc, v) {
  gc.rr(0, 0, 32, 32, PAL.terr0, { n: N_UP, g: 64, occ: 0 });
  gc.clusters(0, 0, 32, 32, [PAL.terr1, PAL.terr2, '#9fa59c', '#4e544d', '#b8b09a', '#5d635c'], 24, 2, 2);
  // 仅偶发细黄铜分隔条（不再每格画成网格模板！）
  if (v === 0) gc.rr(0, 0, 32, 1, 'rgba(153,148,130,0.48)', { n: N_UP, g: 120, occ: 0 });
  if (v === 2) gc.line(6, 18, 19, 25, '#4c514b', { n: N_UP, g: 24 });
  if (v === 3) gc.clusters(5, 6, 20, 18, ['rgba(45,48,42,0.22)'], 6, 4, 3); // 潮湿脚印脏痕
}

const TILE_BUILDERS = {
  t_asphalt: gc => paintAsphaltVariant(gc, 0),
  t_asphalt_0: gc => paintAsphaltVariant(gc, 0),
  t_asphalt_1: gc => paintAsphaltVariant(gc, 1),
  t_asphalt_2: gc => paintAsphaltVariant(gc, 2),
  t_asphalt_3: gc => paintAsphaltVariant(gc, 3),
  t_asphalt2: gc => paintAsphaltVariant(gc, 2),
  t_roadline(gc) {
    asphaltBase(gc);
    for (const seg of [[2, 12], [19, 29]]) {
      gc.rr(seg[0], 14, seg[1] - seg[0], 4, '#b8a872', { n: N_UP, g: 30, occ: 0 });
      gc.ra(seg[0], 14, seg[1] - seg[0], 1, '#cfc088');
      gc.clusters(seg[0], 14, seg[1] - seg[0], 4, [PAL.asphalt0, '#96875a'], 4, 2, 1);
    }
  },
  t_sidewalk: gc => paintSidewalkVariant(gc, 0),
  t_sidewalk_0: gc => paintSidewalkVariant(gc, 0),
  t_sidewalk_1: gc => paintSidewalkVariant(gc, 1),
  t_sidewalk_2: gc => paintSidewalkVariant(gc, 2),
  t_sidewalk_3: gc => paintSidewalkVariant(gc, 3),
  t_courtyard: gc => paintCourtyardVariant(gc, 0),
  t_courtyard_0: gc => paintCourtyardVariant(gc, 0),
  t_courtyard_1: gc => paintCourtyardVariant(gc, 1),
  t_courtyard_2: gc => paintCourtyardVariant(gc, 2),
  t_courtyard_3: gc => paintCourtyardVariant(gc, 3),
  t_grass: gc => paintGrassVariant(gc, 0),
  t_grass_0: gc => paintGrassVariant(gc, 0),
  t_grass_1: gc => paintGrassVariant(gc, 1),
  t_grass_2: gc => paintGrassVariant(gc, 2),
  t_grass_3: gc => paintGrassVariant(gc, 3),
  t_wallTop: gc => paintWallTopVariant(gc, 0),
  t_wallTop_0: gc => paintWallTopVariant(gc, 0),
  t_wallTop_1: gc => paintWallTopVariant(gc, 1),
  t_wallTop_2: gc => paintWallTopVariant(gc, 2),
  t_wallTop_3: gc => paintWallTopVariant(gc, 3),
  t_wall: gc => paintWhiteTiles(gc, 0, 0, 32, 32, { wear: 0 }),
  t_wall_0: gc => paintWhiteTiles(gc, 0, 0, 32, 32, { wear: 0 }),
  t_wall_1: gc => paintWhiteTiles(gc, 0, 0, 32, 32, { wear: 1 }), // 脱落露老红砖！
  t_wall_2: gc => paintWhiteTiles(gc, 0, 0, 32, 32, { wear: 2 }), // 潮湿黑绿雨痕
  t_wall_3: gc => paintWhiteTiles(gc, 0, 0, 32, 32, { wear: 3 }), // 明线+灰补丁
  t_wallAd1(gc) {
    paintWhiteTiles(gc, 0, 0, 32, 32, { wear: 0 });
    paintAdPaper(gc, 9, 10, 10, 12, '#e2d7b4', '#9c2420', true);
    paintAdPaper(gc, 23, 19, 9, 10, '#d6ca9e', '#262420', false);
  },
  t_wallAd2(gc) {
    paintWhiteTiles(gc, 0, 0, 32, 32, { wear: 2 });
    paintAdPaper(gc, 8, 20, 10, 10, '#e8dec0', '#262420', false);
    paintAdPaper(gc, 19, 9, 9, 11, '#dfd3ac', '#9c2420', true);
    paintAdPaper(gc, 26, 21, 7, 8, '#cfc39b', '#9c2420', false);
  },
  t_wallAd3(gc) {
    paintWhiteTiles(gc, 0, 0, 32, 32, { wear: 0 });
    gc.cyl(4, 0, 4, 32, ['#3d4248', '#565d65', '#494f56', '#2c3036'], { g: 75, occ: 0 });
    gc.ra(3, 10, 6, 2, '#2a2e33'); gc.ra(3, 24, 6, 2, '#2a2e33');
    paintAdPaper(gc, 19, 13, 11, 13, '#e2d7b4', '#9c2420', true);
    paintAdPaper(gc, 25, 22, 8, 8, '#d8cca4', '#262420', false);
  },
  t_wallIn0(gc) { paintInteriorWall(gc, 0, 0, 32, 32, 0); },
  t_wallIn1(gc) { paintInteriorWall(gc, 0, 0, 32, 32, 1); },
  t_wallIn2(gc) { paintInteriorWall(gc, 0, 0, 32, 32, 2); },
  t_wallIn3(gc) { paintInteriorWall(gc, 0, 0, 32, 32, 3); },
  t_wallWin(gc) {
    paintWhiteTiles(gc, 0, 0, 32, 32, { occTop: 6 });
    drawWindow(gc, true);
  },
  t_wallWinOff(gc) {
    paintWhiteTiles(gc, 0, 0, 32, 32, { occTop: 6 });
    drawWindow(gc, false);
  },
  t_shutter(gc) {
    gc.rr(0, 0, 32, 32, PAL.shutter0, { n: N_SOUTH, g: 95, occ: 0 });
    gc.rm(0, 0, 32, 12, 0, 60, 255);
    for (let y = 2; y < 29; y += 4) {
      gc.ra(2, y, 28, 1, PAL.shutterHi);
      gc.rn(2, y, 28, 1, [0, 0.45, 0.89]);
      gc.ra(2, y + 2, 28, 1, PAL.shutterSh);
      gc.rn(2, y + 2, 28, 1, [0, 0.92, 0.39]);
    }
    gc.rr(0, 0, 2, 32, '#2d3738', { n: N_SOUTH, g: 70, occ: 0 });
    gc.rr(30, 0, 2, 32, '#2d3738', { n: N_SOUTH, g: 70, occ: 0 });
    gc.rr(0, 0, 32, 3, '#3c484a', { n: N_UP, g: 70, occ: 255 });
    gc.rr(13, 25, 6, 3, '#222a2b', { n: N_SOUTH, g: 110, occ: 0 });
    gc.clusters(3, 18, 26, 10, [PAL.rust, '#5a3d2b'], 5, 3, 2);
  },
  t_lowWall(gc) {
    gc.rr(0, 0, 32, 32, PAL.grass0, { n: N_UP, g: 14, occ: 0 });
    gc.rr(0, 6, 32, 6, '#7a7e78', { n: N_UP, g: 24, occ: 0 });
    gc.ra(0, 6, 32, 1, '#969a94');
    gc.rr(0, 12, 32, 16, PAL.mortar, { n: N_SOUTH, g: 18, occ: 0 });
    for (let row = 0; row < 3; row++) {
      const y = 13 + row * 5, off = (row % 2) ? 4 : 0;
      for (let x = -4 + off; x < 32; x += 9) {
        const bx = Math.max(0, x), bw = Math.min(x + 8, 32) - bx;
        if (bw <= 1) continue;
        gc.ra(bx, y, bw, 4, pick([PAL.brick0, PAL.brick1, PAL.brick2]));
        gc.ra(bx, y, bw, 1, 'rgba(255,220,190,0.14)');
      }
    }
    gc.ra(0, 28, 32, 3, 'rgba(10,12,16,0.42)');
  },
  t_floor: gc => paintFloorVariant(gc, 0),
  t_floor_0: gc => paintFloorVariant(gc, 0),
  t_floor_1: gc => paintFloorVariant(gc, 1),
  t_floor_2: gc => paintFloorVariant(gc, 2),
  t_floor_3: gc => paintFloorVariant(gc, 3),
  t_terrazzo: gc => paintTerrazzoVariant(gc, 0),
  t_terrazzo_0: gc => paintTerrazzoVariant(gc, 0),
  t_terrazzo_1: gc => paintTerrazzoVariant(gc, 1),
  t_terrazzo_2: gc => paintTerrazzoVariant(gc, 2),
  t_terrazzo_3: gc => paintTerrazzoVariant(gc, 3),
  t_ktile(gc) {
    // 80年代复古厨卫/理发店拼花小瓷砖
    gc.rr(0, 0, 32, 32, PAL.ktileGro, { n: N_UP, g: 95, occ: 0 });
    for (let y = 0; y < 32; y += 8) {
      for (let x = 0; x < 32; x += 8) {
        const checker = ((x / 8) + (y / 8)) % 2 === 0;
        gc.rr(x, y, 7, 7, checker ? PAL.ktile0 : PAL.ktile2, { n: N_UP, g: 105, occ: 0 });
        gc.ra(x, y, 7, 1, 'rgba(255,255,255,0.16)');
      }
    }
  },
  t_door_0(gc) { drawOpenDoor(gc, 0); },
  t_door_1(gc) { drawOpenDoor(gc, 1); },
  t_door_2(gc) { drawOpenDoor(gc, 2); },
  t_doorClosed_0(gc) { drawClosedDoor(gc, 0, false); },
  t_doorClosed_1(gc) { drawClosedDoor(gc, 1, false); },
  t_doorClosed_2(gc) { drawClosedDoor(gc, 2, false); },
  t_doorLocked(gc) { drawClosedDoor(gc, 1, true); },
  t_gate(gc) {
    gc.rr(0, 0, 32, 32, '#181c24', { n: N_UP, g: 24, occ: 0 });
    for (let x = 3; x < 30; x += 5) {
      gc.rr(x, 0, 2, 32, PAL.iron0, { n: N_SOUTH, g: 100, occ: 0 });
      gc.ra(x, 0, 1, 32, PAL.ironHi);
    }
    gc.rr(0, 5, 32, 3, PAL.iron0, { n: N_SOUTH, g: 100, occ: 0 });
    gc.rr(0, 24, 32, 3, PAL.iron0, { n: N_SOUTH, g: 100, occ: 0 });
  },
};

/* ============================================================================
   2. 物件 / 招牌 / 80年代家具 / 街景地标
   ============================================================================ */
function drawLamp(gc, on) {
  gc.shadow(14, 60, 10, 3, 0.45);
  // 铸铁底座法兰
  gc.cyl(10, 55, 8, 6, ['#2b2e35', '#424750', '#383c44', '#22252b'], { g: 65 });
  // 细长灯杆（柱面法线）
  gc.cyl(12, 14, 4, 42, ['#353942', '#525864', '#40454f', '#272a31'], { g: 75 });
  gc.ra(13, 38, 2, 4, PAL.rust); // 锈斑
  // 弧形挑臂
  gc.rr(13, 9, 13, 3, '#444954', { n: N_SOUTH, g: 75 });
  gc.ra(13, 9, 13, 1, '#606674');
  // 高压钠灯灯罩外壳
  gc.box34(20, 6, 11, 7, 3, { top: '#4a505c', topHi: '#626978', front: '#2c3038', sideL: '#202329', sideR: '#202329' }, { g: 80 });
  if (on) {
    // 发光玻璃罩（强自发光 → WebGL2 Bloom 产生自然真实暖晕！）
    gc.rr(21, 13, 9, 3, '#f7cf78', { n: N_SOUTH, e: 240, g: 180 });
    gc.rr(23, 13, 5, 2, '#fff5cc', { n: N_SOUTH, e: 255, g: 200 });
  } else {
    gc.rr(21, 13, 9, 3, '#3b404a', { n: N_SOUTH, g: 120 });
  }
}

function drawBarberPole(gc, phase) {
  gc.shadow(12, 45, 7, 2.5, 0.4);
  // 金属底座与顶帽（镀铬反光）
  gc.cyl(7, 38, 10, 8, ['#484d57', '#7b8290', '#5e6572', '#31353d'], { g: 150 });
  gc.cyl(6, 5, 12, 5, ['#484d57', '#89909e', '#656c7a', '#31353d'], { g: 165 });
  gc.dome(12, 5, 5, 3, '#aeb6c4', { g: 185 });
  // 旋转红白蓝三色发光玻璃灯筒
  for (let y = 10; y < 38; y++) {
    for (let x = 8; x < 16; x++) {
      const band = Math.floor(((y + (x - 8) * 1.4 + phase * 3) % 12 + 12) % 12);
      let col = '#f2f0e6', em = 195;
      if (band < 4) { col = '#d93832'; em = 215; }
      else if (band >= 7 && band < 10) { col = '#2e68c4'; em = 200; }
      const u = ((x - 8) / 7) * 2 - 1;
      const nz = Math.sqrt(Math.max(0.1, 1 - u * u * 0.65));
      gc.px(x, y, col, { n: [u * 0.8, 0.35, nz], e: em, g: 210 });
    }
  }
  // 玻璃柱高光竖线
  gc.ra(9, 10, 1, 28, 'rgba(255,255,255,0.45)');
}

function drawUnitSign(gc, label) {
  gc.box34(2, 2, 20, 12, 1, { top: '#4a7ab0', front: '#224878', sideL: '#183357', sideR: '#183357' }, { g: 120 });
  gc.ra(3, 3, 18, 10, '#224878');
  gc.ga.strokeStyle = '#dfd8c2';
  gc.ga.lineWidth = 1;
  gc.ga.strokeRect(3.5, 3.5, 17, 9);
  paintSignText(gc, label, 12, 8.5, 8, '#f4efe0', { emissive: 45 });
}

const OBJECT_SPECS = {
  o_box_open: [32, 32, gc => {
    gc.shadow(16, 28, 11, 3.5, .40);
    gc.box34(5, 8, 22, 20, 7, { top: '#a98861', topHi: '#ceb488', topEdge: '#725332',
      front: '#85673e', sideL: '#53432b', sideR: '#5a432a', base: '#362b1b' }, { g: 16 });
    gc.rr(6, 4, 20, 5, '#ac8552', { n: N_SOUTH, g: 15 });
    gc.rr(7, 9, 18, 6, '#211d1a', { n: N_UP, g: 3 });
    gc.rr(2, 10, 5, 6, '#caa370', { n: N_UP, g: 20 });
    gc.rr(25, 10, 5, 6, '#9d7543', { n: N_UP, g: 20 });
    gc.rr(6, 15, 20, 4, '#b89261', { n: N_SOUTH, g: 18 });
    gc.ra(17, 21, 7, 4, '#ded4bc'); gc.ra(18, 22, 4, 1, PAL.rust);
  }],
  o_trash_open: [32, 32, gc => {
    gc.shadow(16, 28, 10, 3.5, .45);
    gc.rr(8, 1, 16, 10, '#395846', { n: N_SOUTH, g: 69 });
    gc.ra(10, 3, 12, 6, '#243a30');
    gc.cyl(8, 10, 16, 18, ['#284534','#3d644c','#335742','#233c2d','#192c21'], { g: 68 });
    gc.rr(7, 9, 18, 5, '#648672', { n: N_UP, g: 75 });
    gc.rr(9, 10, 14, 3, '#111c17', { n: N_UP, g: 4 });
    for (const x of [11, 16, 21]) gc.ra(x, 15, 1, 11, '#1c3326');
    gc.ra(19, 20, 3, 3, PAL.rust);
  }],
  o_lamp: [32, 64, gc => drawLamp(gc, true)],
  o_lampOff: [32, 64, gc => drawLamp(gc, false)],
  o_barber_pole_0: [24, 48, gc => drawBarberPole(gc, 0)],
  o_barber_pole_1: [24, 48, gc => drawBarberPole(gc, 1)],
  o_barber_pole_2: [24, 48, gc => drawBarberPole(gc, 2)],
  o_barber_pole_3: [24, 48, gc => drawBarberPole(gc, 3)],
  o_unit_1: [24, 16, gc => drawUnitSign(gc, '1栋')],
  o_unit_2: [24, 16, gc => drawUnitSign(gc, '2栋')],
  o_unit_3: [24, 16, gc => drawUnitSign(gc, '3栋')],
  o_unit_4: [24, 16, gc => drawUnitSign(gc, '4栋')],
  o_unit_5: [24, 16, gc => drawUnitSign(gc, '5栋')],

  // 热带灌木丛（饱满叶片团块 + 球面法线）
  o_bush: [32, 32, gc => {
    gc.shadow(16, 27, 13, 4, 0.42);
    gc.dome(10, 19, 8, 7, PAL.bush0, { g: 18 });
    gc.dome(22, 19, 8, 7, PAL.bush0, { g: 18 });
    gc.dome(16, 15, 10, 8, PAL.bush1, { g: 22 });
    gc.dome(12, 12, 6, 5, PAL.bush2, { g: 26 });
    gc.dome(20, 14, 5, 4, PAL.bush2, { g: 24 });
    // 顶部受光叶簇
    for (const [lx, ly] of [[10,9],[14,8],[18,10],[8,14],[22,12],[15,14]]) {
      gc.ra(lx, ly, 3, 2, PAL.bushHi);
    }
    gc.clusters(6, 17, 20, 9, [PAL.bushSh, PAL.bush0], 8, 2, 2);
  }],

  // 绿漆铁皮垃圾桶（可搜刮）
  o_trash: [32, 32, gc => {
    gc.shadow(16, 28, 10, 3.5, 0.45);
    gc.cyl(8, 10, 16, 18, ['#284534', '#3d644c', '#335742', '#233c2d', '#192c21'], { g: 68 });
    // 桶身加强筋竖棱
    for (const rx of [11, 16, 21]) gc.ra(rx, 12, 1, 14, '#1c3326');
    // 桶盖 + 提手
    gc.box34(6, 6, 20, 5, 3, { top: '#4a755b', topHi: '#5e8e71', front: '#2c4c39', sideL: '#20382a', sideR: '#20382a' }, { g: 82 });
    gc.rr(13, 4, 6, 2, '#3a5e48', { n: N_SOUTH, g: 85 });
    // 锈斑与边角磕碰
    gc.ra(19, 20, 3, 3, PAL.rust);
    gc.ra(10, 23, 2, 2, '#5c3a24');
  }],

  // 封胶带瓦楞纸箱（可搜刮）
  o_box: [32, 32, gc => {
    gc.shadow(16, 28, 11, 3.5, 0.40);
    gc.box34(5, 8, 22, 20, 7, {
      top: '#9e8258', topHi: '#b49668', topEdge: '#7a6340',
      front: '#826945', sideL: '#634f33', sideR: '#58462d', base: '#423420',
    }, { g: 16 });
    // 封箱透明/牛皮胶带
    gc.rr(14, 8, 4, 15, '#b8a06e', { n: N_UP, g: 62 });
    gc.rn(14, 15, 4, 8, N_SOUTH);
    // 货运旧标签 + 红印字
    gc.rr(19, 18, 6, 5, '#dfd6be', { n: N_SOUTH, g: 24 });
    gc.ra(20, 19, 4, 1, '#9c2c24');
    gc.ra(20, 21, 3, 1, '#3a342c');
  }],

  // 80年代老式双开门大衣柜（可躲藏！32×48 雕花木框 + 柜顶旧皮箱报纸 + 右门微掩 + 斑驳玻璃镜）
  o_cabinet: [32, 48, gc => {
    gc.shadow(16, 45, 13, 3.5, 0.48);
    // 柜顶堆放的棕色旧皮箱（偏左）与捆扎旧报纸（偏右）
    gc.box34(4, 1, 13, 6, 2, { top: '#6e4a2e', topHi: '#8a5e3c', front: '#523620', sideL: '#3a2415', sideR: '#3a2415' }, { g: 38 });
    gc.ra(9, 1, 3, 1, '#9c8648'); // 皮箱扣
    gc.box34(19, 3, 9, 4, 1, { top: '#cfc6ae', topHi: '#e0d8c2', front: '#9e9680' }, { g: 16 });
    gc.ra(23, 3, 1, 4, '#6b5238'); // 麻绳捆报纸
    // 衣柜主体
    gc.box34(3, 6, 26, 38, 5, {
      top: '#785237', topHi: '#916545', topEdge: '#523622',
      front: '#62412b', sideL: '#442d1d', sideR: '#3a2518', base: '#281910',
    }, { g: 44 });
    // 木纹深浅起伏与底部磕碰掉漆
    gc.clusters(4, 11, 24, 30, ['#553723', '#6e4a31', '#4c311f'], 10, 2, 4);
    gc.ra(5, 41, 6, 2, '#422a1b'); gc.ra(22, 40, 5, 3, '#3b2517');
    // 中缝（右门微掩留出一道幽暗门缝！）
    gc.ra(15, 11, 2, 30, '#18100a');
    gc.ra(17, 12, 1, 29, '#24170f');
    // 左门雕花凹框 + 老化略起雾的玻璃试衣镜
    gc.rr(5, 13, 9, 16, '#4f3320', { n: N_SOUTH, g: 40 });
    gc.ra(5, 13, 9, 1, '#7a5438');
    gc.rr(6, 14, 7, 14, '#566a74', { n: N_SOUTH, g: 198 });
    gc.line(7, 25, 12, 16, '#8da4ae', { n: N_SOUTH, g: 222 });
    gc.ra(6, 26, 3, 2, '#3d4c52'); // 镜角氧化黑斑
    gc.rr(5, 31, 9, 8, '#4e321f', { n: N_SOUTH, g: 38 });
    // 右门（略微错位 1px 显示未关严）
    gc.rr(18, 12, 9, 16, '#563823', { n: [0.12, 0.76, 0.63], g: 42 });
    gc.ra(18, 12, 9, 1, '#825a3c');
    gc.rr(18, 30, 9, 9, '#533622', { n: [0.12, 0.76, 0.63], g: 40 });
    // 略旧的黄铜拉手（右侧略低 1px）
    gc.rr(14, 23, 1, 4, PAL.gold, { n: N_SOUTH, g: 185 });
    gc.rr(18, 24, 1, 4, '#a68b44', { n: N_SOUTH, g: 160 });
    // 柜脚
    gc.rr(4, 44, 4, 2, '#362316', { n: N_SOUTH, g: 28 });
    gc.rr(24, 44, 4, 2, '#362316', { n: N_SOUTH, g: 28 });
  }],

  // 市政铸铁井盖（可传送）
  o_manhole: [32, 32, gc => {
    gc.circle(16, 17, 12, 'rgba(0,0,0,0.35)', { writeN: false, writeM: false });
    gc.circle(16, 16, 12, '#474d56', { n: N_UP, g: 82 });
    gc.circle(16, 16, 10, '#3a3f47', { n: N_UP, g: 78 });
    gc.circle(16, 16, 7.5, '#4c525c', { n: N_UP, g: 88 });
    gc.circle(16, 16, 4.5, '#3b4049', { n: N_UP, g: 82 });
    // 铸铁网格凸纹与提孔
    gc.ra(15, 7, 2, 18, '#5a616c');
    gc.ra(7, 15, 18, 2, '#5a616c');
    gc.rr(10, 14, 2, 4, '#181b22', { n: N_UP, g: 15 });
    gc.rr(20, 14, 2, 4, '#181b22', { n: N_UP, g: 15 });
    gc.ra(12, 10, 2, 2, PAL.rust);
  }],

  // 红色公用电话亭（存档点！32×64 发光顶灯箱 + 玻璃门 + 话机）
  o_phone: [32, 64, gc => {
    gc.shadow(16, 61, 13, 3.5, 0.48);
    // 亭顶与自发光「公用电话」灯箱
    gc.box34(2, 4, 28, 12, 4, {
      top: PAL.phoneHi, topHi: '#de5b52', front: PAL.phoneRed, sideL: PAL.phoneSh, sideR: PAL.phoneSh,
    }, { g: 70 });
    gc.rr(4, 9, 24, 6, '#f4ebd4', { n: N_SOUTH, e: 175, g: 130 });
    paintSignText(gc, '公用电话', 16, 12.5, 5.5, '#a81e18', { emissive: 110 });
    // 红漆铁立柱
    gc.rr(3, 16, 4, 44, PAL.phoneRed, { n: N_SOUTH, g: 75 });
    gc.ra(5, 16, 1, 44, PAL.phoneHi);
    gc.rr(25, 16, 4, 44, PAL.phoneRed, { n: N_SOUTH, g: 75 });
    gc.ra(26, 16, 1, 44, PAL.phoneHi);
    // 半透明发光内部与玻璃窗格
    gc.rr(7, 16, 18, 26, '#394652', { n: N_SOUTH, e: 45, g: 195 });
    gc.rr(7, 17, 18, 4, '#6e5c4a', { n: N_SOUTH, e: 75, g: 160 }); // 顶灯照亮内部
    // 玻璃斜反光
    gc.line(9, 38, 22, 19, '#8aa6ba', { n: N_SOUTH, g: 220 });
    // 老式投币/IC 电话机
    gc.rr(11, 23, 10, 12, '#2a2e36', { n: N_SOUTH, g: 85 });
    gc.rr(12, 24, 2, 9, '#464d59', { n: N_SOUTH, g: 95 }); // 听筒
    gc.rr(16, 25, 4, 5, '#9ea4ad', { n: N_SOUTH, e: 35, g: 120 }); // 拨号键
    // 红色下挡板
    gc.box34(7, 42, 18, 18, 1, { top: PAL.phoneHi, front: '#872822', sideL: PAL.phoneSh, sideR: PAL.phoneSh }, { g: 68 });
    gc.rr(9, 45, 14, 12, '#6b1f1a', { n: N_SOUTH, g: 55 });
  }],

  // 交叉钉木板障碍
  o_plank: [32, 32, gc => {
    gc.shadow(16, 27, 13, 3, 0.38);
    for (let i = -2; i <= 2; i++) {
      gc.line(4, 26 + i, 27, 5 + i, i === -2 ? '#966c48' : i === 2 ? '#4a321e' : '#735034', { n: N_SOUTH, g: 24 });
    }
    gc.box34(2, 12, 28, 8, 2, { top: '#9c714c', front: '#755235', sideL: '#4d3520', sideR: '#4d3520', base: '#3d2817' }, { g: 26 });
    for (const [nx, ny] of [[6,15],[16,16],[25,15]]) gc.rr(nx, ny, 2, 2, '#22262e', { n: N_SOUTH, g: 150 });
  }],

  // 宏伟 80年代「康宁小区」东侧大铁门（96×72，带风化锈迹、贴纸通知、青苔门柱）
  o_gate_big: [96, 72, gc => {
    // 左右马赛克瓷砖门柱（非对称风化）
    for (const bx of [0, 82]) {
      gc.shadow(bx + 7, 69, 9, 3, 0.45);
      paintWhiteTiles(gc, bx, 12, 14, 57, { occTop: 10, noPlinth: false, wear: bx === 0 ? 0 : 2 });
      gc.box34(bx - 1, 6, 16, 7, 3, { top: '#747a82', topHi: '#8e959e', front: '#525760' }, { g: 38 });
      // 柱顶球灯（左侧微亮，右侧略暗带玻璃老化泛黄）
      gc.dome(bx + 7, 4, 4, 3, bx === 0 ? '#f7d88a' : '#dec074', { e: bx === 0 ? 185 : 135, g: 160 });
    }
    // 左门柱贴着一张歪斜的红头通知，右门柱底角生出青苔
    gc.rr(2, 34, 9, 11, '#dfd6be', { n: N_SOUTH, g: 24 });
    gc.ra(3, 35, 7, 2, '#a82a22');
    gc.ra(3, 39, 6, 1, '#4c463c'); gc.ra(3, 41, 5, 1, '#4c463c');
    gc.clusters(82, 56, 12, 12, [PAL.moss, PAL.mossD], 6, 3, 2);
    // 门楼铁艺横梁 + 「康宁小区」风化发光珐琅招牌
    gc.box34(14, 4, 68, 22, 4, { top: '#464e58', topHi: '#5e6874', front: '#283644', sideL: '#1b2630', sideR: '#1b2630' }, { g: 76 });
    gc.rr(17, 9, 62, 15, '#1d384f', { n: N_SOUTH, e: 55, g: 108 });
    gc.clusters(18, 10, 60, 13, ['#172e42', '#23445e'], 8, 3, 2);
    for (const rx of [20, 52, 74]) gc.ra(rx, 8, 2, 5, 'rgba(72,34,18,0.52)'); // 铁锈雨痕
    gc.ga.strokeStyle = PAL.gold; gc.ga.lineWidth = 1;
    gc.ga.strokeRect(18.5, 10.5, 59, 12);
    paintSignText(gc, '康 宁 小 区', 48, 17, 10, '#fae08c', { shadow: '#0d1a26', emissive: 195, weather: 0.06 });
    // 宏大双开铁栅栏门（带锈斑与剥落绿漆）
    gc.rr(14, 26, 68, 44, 'rgba(14,18,26,0.45)', { writeN: false, writeM: false });
    for (let x = 18; x < 80; x += 6) {
      gc.rr(x, 26, 2, 44, PAL.iron0, { n: N_SOUTH, g: 112 });
      gc.ra(x, 26, 1, 44, PAL.ironHi);
      gc.ra(x, 24, 2, 2, '#86909c'); // 矛尖
      if (x === 30 || x === 60 || x === 72) gc.ra(x, 48 + (x % 9), 2, 7, PAL.rust);
    }
    gc.rr(14, 30, 68, 3, '#444c56', { n: N_SOUTH, g: 108 });
    gc.rr(14, 58, 68, 3, '#444c56', { n: N_SOUTH, g: 108 });
    gc.ra(22, 58, 10, 3, PAL.rust); gc.ra(64, 30, 8, 3, PAL.rustD);
    gc.rr(47, 26, 2, 44, '#1a1e26', { n: N_SOUTH, g: 40 }); // 门缝
    // 铁门中间双锁盒 + 缠绕铁链 + 褪色红五星
    gc.rr(44, 42, 8, 9, '#30363e', { n: N_SOUTH, g: 120 });
    gc.ra(42, 46, 12, 2, '#626a74'); // 粗锁链
    gc.rr(46, 34, 4, 4, '#a62c24', { n: N_SOUTH, e: 35, g: 75 });
  }],

  // === 沿街四大写实风化招牌（带铁支架、铆钉锈流痕、斑驳掉漆、歪斜贴纸） ===
  o_sign_shop: [96, 40, gc => {
    gc.box34(2, 2, 92, 22, 2, { top: '#78221b', front: PAL.redSign, sideL: PAL.redSignSh, sideR: PAL.redSignSh }, { g: 70 });
    gc.rr(4, 5, 88, 17, '#9e2b24', { n: N_SOUTH, e: 44, g: 82 });
    gc.ga.strokeStyle = PAL.gold; gc.ga.lineWidth = 1; gc.ga.strokeRect(5.5, 6.5, 85, 14);
    // 斑驳褪色与雨水锈流痕
    gc.clusters(5, 6, 86, 15, ['#84221b', '#b2362d', '#73251d'], 14, 3, 2);
    for (const rx of [9, 34, 78, 86]) gc.ra(rx, 4, 2, 7 + (rx % 5), 'rgba(72,30,16,0.58)');
    paintSignText(gc, '康宁副食小卖部', 48, 13.5, 10, '#fce08a', { shadow: '#4a120e', emissive: 185, weather: 0.08 });
    // 上沿荧光灯管（右端略暗老化）
    gc.rr(16, 2, 54, 2, '#fff5d4', { n: N_SOUTH, e: 235, g: 180 });
    gc.rr(70, 2, 10, 2, '#9c947e', { n: N_SOUTH, e: 45, g: 90 });
    // 红绿旧条纹遮阳棚（右侧略破损）
    for (let x = 2; x < 94; x += 6) {
      const c = ((x - 2) / 6) % 2 ? '#39504e' : '#8e2d26';
      const sh = x > 78 ? 11 : 13;
      gc.rr(x, 24, 6, sh, c, { n: N_TILT_S, g: 24 });
      gc.ra(x, 24 + sh - 1, 6, 2, 'rgba(0,0,0,0.38)');
    }
    gc.ra(6, 29, 8, 3, 'rgba(30,24,18,0.35)'); // 污渍
  }],

  o_sign_barber: [80, 36, gc => {
    gc.box34(2, 2, 76, 22, 2, { top: '#686e76', front: '#444a52' }, { g: 85 });
    gc.rr(5, 5, 70, 16, '#ebe2c8', { n: N_SOUTH, e: 112, g: 125 });
    // 泛黄灯箱老化与四角锈迹
    gc.clusters(6, 6, 68, 14, ['#dcd2b4', '#cfc4a4'], 10, 4, 2);
    gc.ra(5, 5, 4, 3, '#7a482c'); gc.ra(71, 18, 4, 3, '#6e4028');
    gc.ga.strokeStyle = '#b02820'; gc.ga.lineWidth = 1; gc.ga.strokeRect(6.5, 6.5, 67, 13);
    paintSignText(gc, '★ 红星理发 ★', 40, 13.5, 9.5, '#b2241c', { emissive: 85, weather: 0.06 });
    for (let x = 4; x < 76; x += 6) {
      gc.rr(x, 24, 6, 9, ((x - 4) / 6) % 2 ? '#345684' : '#d6d0bc', { n: N_TILT_S, g: 26 });
      if (x === 46) gc.ra(x, 27, 5, 4, '#243a58'); // 补丁
    }
  }],

  o_sign_video: [88, 40, gc => {
    gc.box34(2, 2, 84, 26, 2, { top: '#2c3d58', front: '#162844' }, { g: 120 });
    gc.rr(4, 5, 80, 20, '#163460', { n: N_SOUTH, e: 90, g: 145 });
    // 霓虹蓝边管（右下方一段接触不良微暗！）
    gc.rr(4, 5, 80, 2, '#58c4ff', { n: N_SOUTH, e: 240, g: 200 });
    gc.rr(4, 23, 56, 2, '#58c4ff', { n: N_SOUTH, e: 240, g: 200 });
    gc.rr(60, 23, 24, 2, '#24527a', { n: N_SOUTH, e: 45, g: 110 });
    paintSignText(gc, '百乐录像厅', 44, 13, 10, '#ffe26a', { shadow: '#0c1c36', emissive: 225, weather: 0.06 });
    paintSignText(gc, '通宵港片 · 镭射影碟', 44, 20.5, 5.5, '#9ce4ff', { emissive: 180 });
    // 招牌下略微掀开一角的暗红绒布门帘
    gc.rr(8, 28, 72, 9, '#561c22', { n: N_SOUTH, g: 18 });
    for (let x = 10; x < 78; x += 7) gc.ra(x, 28, 2, 9, '#3a1016');
    gc.clear(56, 33, 12, 4); // 门帘一角微掀
  }],

  o_sign_tobacco: [80, 36, gc => {
    gc.box34(2, 2, 76, 20, 2, { top: '#1d4538', front: PAL.greenSign }, { g: 82 });
    gc.rr(4, 5, 72, 15, '#275e4c', { n: N_SOUTH, e: 60, g: 92 });
    gc.clusters(5, 6, 70, 13, ['#1e4c3d', '#32705b'], 10, 3, 2);
    gc.ga.strokeStyle = PAL.gold; gc.ga.lineWidth = 1; gc.ga.strokeRect(5.5, 6.5, 69, 12);
    paintSignText(gc, '烟酒 · 副食士多', 40, 12.5, 9, '#f8dc84', { shadow: '#122c24', emissive: 165, weather: 0.08 });
    for (let x = 2; x < 78; x += 6) {
      gc.rr(x, 22, 6, 11, ((x - 2) / 6) % 2 ? '#2a564c' : '#cfc8b0', { n: N_TILT_S, g: 24 });
    }
  }],

  // 蓝白条纹老式遮雨棚
  o_awning: [36, 18, gc => {
    gc.rr(0, 0, 36, 2, '#3b4048', { n: N_SOUTH, g: 80 });
    for (let x = 0; x < 36; x += 4) {
      const blue = (x / 4) % 2 === 0;
      gc.rr(x, 2, 4, 11, blue ? '#3a6298' : '#e0dcd0', { n: N_TILT_S, g: 26 });
      gc.ra(x, 2, 4, 2, blue ? '#4e7ab4' : '#f0ece0');
      gc.rr(x, 13, 3, 2, blue ? '#2b4a75' : '#bdb8aa', { n: N_SOUTH, g: 20 });
    }
    gc.ra(0, 15, 36, 3, 'rgba(0,0,0,0.34)');
  }],

  // 喷绘老式广告牌（VCD影碟 / 录像出租）
  o_billboard: [48, 32, gc => {
    gc.box34(0, 0, 48, 30, 1, { top: '#4a505a', front: '#242932' }, { g: 60 });
    gc.rr(2, 2, 44, 26, '#23466e', { n: N_SOUTH, g: 55 });
    gc.rr(2, 2, 44, 7, '#b53226', { n: N_SOUTH, g: 55 });
    paintSignText(gc, '爱多 VCD', 24, 6, 6.5, '#fae08c', {});
    paintSignText(gc, '影碟出租', 24, 17, 8, '#f0e8d2', { shadow: '#142840' });
    paintSignText(gc, '搬家·疏通·办证', 24, 25, 5, '#d8c47a', {});
    gc.ra(2, 24, 6, 4, '#242932'); // 卷边破损
  }],

  // 绿铁皮小区信报箱（6 格）
  o_mailbox: [32, 28, gc => {
    gc.box34(2, 2, 28, 24, 3, { top: '#4a7a5c', topHi: '#5e9472', front: '#2f5840', sideL: '#213f2d', sideR: '#213f2d' }, { g: 82 });
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
      const bx = 4 + c * 8, by = 7 + r * 9;
      gc.rr(bx, by, 7, 7, '#39684c', { n: N_SOUTH, g: 80 });
      gc.ra(bx + 1, by + 1, 5, 1, '#1a2c20'); // 投信口
      gc.ra(bx + 2, by + 4, 3, 2, '#dfd8c2'); // 门牌白贴
    }
  }],

  // 玻璃橱窗小区宣传栏（带顶灯管 + 红头文件 + 寻人启事！）
  o_board: [52, 48, gc => {
    gc.shadow(26, 45, 22, 4, 0.44);
    gc.cyl(7, 28, 3, 18, ['#3c4048', '#565c68', '#2a2e34'], { g: 75 });
    gc.cyl(42, 28, 3, 18, ['#3c4048', '#565c68', '#2a2e34'], { g: 75 });
    // 绿色铁皮雨棚顶
    gc.box34(1, 3, 50, 6, 3, { top: '#3c6a52', topHi: '#52876b', front: '#264636' }, { g: 78 });
    // 橱窗框 + 发光玻璃内部
    gc.box34(4, 9, 44, 24, 1, { top: '#785236', front: '#583b26' }, { g: 55 });
    gc.rr(6, 11, 40, 20, '#dcd4be', { n: N_SOUTH, e: 85, g: 135 });
    gc.rr(8, 11, 36, 2, '#fff4cc', { n: N_SOUTH, e: 215, g: 180 }); // 内置灯管
    // 红头横幅「康宁宣传栏」
    gc.rr(7, 13, 38, 5, '#b22c24', { n: N_SOUTH, e: 45, g: 60 });
    paintSignText(gc, '安全防火 · 寻人启事', 26, 15.8, 4.5, '#fae08c', { emissive: 65 });
    // 左侧通知 + 右侧寻人照片贴纸
    gc.ra(8, 20, 16, 1, '#4c463c'); gc.ra(8, 22, 14, 1, '#4c463c'); gc.ra(8, 24, 15, 1, '#4c463c');
    gc.ra(27, 20, 16, 9, '#ebe4cf');
    gc.ra(28, 21, 5, 6, '#383634'); // 黑白寻人照
    gc.ra(35, 21, 7, 1, '#a8221e');
    gc.ra(35, 23, 6, 1, '#4c463c');
    gc.ra(35, 25, 7, 1, '#4c463c');
  }],

  // 水泥电线杆（含横担、瓷瓶、变压器箱与架空线）
  o_pole: [32, 72, gc => {
    gc.shadow(16, 69, 9, 3, 0.44);
    gc.cyl(13, 10, 6, 59, ['#4c5058', '#686d76', '#5a5f68', '#383b42'], { g: 24 });
    // 爬梯脚钉
    for (let y = 26; y < 56; y += 8) gc.ra(19, y, 3, 1, '#2c3038');
    // 顶部角铁横担 + 陶瓷绝缘子
    gc.rr(3, 12, 26, 3, '#444850', { n: N_SOUTH, g: 75 });
    for (const ix of [5, 11, 21, 27]) gc.rr(ix, 9, 2, 3, '#d6d2c2', { n: N_SOUTH, g: 140 });
    // 灰色柱上配电箱
    gc.box34(18, 22, 9, 13, 2, { top: '#5a6266', front: '#434b4f', sideL: '#2f363a', sideR: '#2f363a' }, { g: 75 });
    gc.ra(20, 26, 4, 2, '#d8b448'); // 高压警示标
    // 架空黑电线
    gc.line(0, 6, 5, 10, '#16181e', { n: N_SOUTH, g: 20 });
    gc.line(31, 6, 27, 10, '#16181e', { n: N_SOUTH, g: 20 });
  }],

  // 半掩铁栅栏门
  o_fencegate: [32, 36, gc => {
    gc.shadow(16, 33, 14, 3, 0.4);
    gc.rr(0, 4, 4, 30, '#444a52', { n: N_SOUTH, g: 85 });
    gc.rr(28, 4, 4, 30, '#444a52', { n: N_SOUTH, g: 85 });
    for (const x of [17, 21, 25]) {
      gc.rr(x, 6, 2, 25, PAL.iron0, { n: N_SOUTH, g: 100 });
      gc.ra(x, 4, 2, 2, PAL.ironHi);
    }
    for (const [x, dy] of [[6, 5], [10, 3], [14, 1]]) {
      gc.rr(x, 6 + dy, 2, 24 - dy, '#3c424a', { n: N_SOUTH, g: 95 });
    }
    gc.rr(5, 10, 23, 2, PAL.iron0, { n: N_SOUTH, g: 100 });
    gc.rr(5, 25, 23, 2, PAL.iron0, { n: N_SOUTH, g: 100 });
    gc.ra(20, 17, 4, 5, '#2b3038');
  }],

  // 经典二八凤凰自行车
  o_bike: [36, 28, gc => {
    gc.shadow(18, 24, 13, 3, 0.38);
    for (const wx of [9, 27]) {
      gc.circle(wx, 18, 6.5, '#3b4048', { n: N_SOUTH, g: 90 });
      gc.circle(wx, 18, 4.5, 'rgba(0,0,0,0)', { writeN: false, writeM: false });
      gc.clear(wx - 4, 14, 8, 8);
      gc.ra(wx, 14, 1, 8, '#666e78'); gc.ra(wx - 4, 18, 8, 1, '#666e78'); // 辐条
      gc.px(wx, 18, '#a0a8b2', { n: N_SOUTH, g: 160 });
    }
    // 车架（墨绿/黑色二八杠）
    const fr = '#284a3c';
    gc.line(9, 18, 14, 9, fr, { n: N_SOUTH, g: 110 });
    gc.line(14, 9, 24, 9, fr, { n: N_SOUTH, g: 110 });
    gc.line(24, 9, 16, 17, fr, { n: N_SOUTH, g: 110 });
    gc.line(9, 18, 16, 17, fr, { n: N_SOUTH, g: 110 });
    gc.line(27, 18, 24, 6, '#7a828c', { n: N_SOUTH, g: 160 }); // 镀铬前叉车把
    gc.rr(22, 5, 5, 2, '#9ca4ae', { n: N_SOUTH, g: 170 });
    gc.rr(11, 7, 5, 2, '#3a281c', { n: N_SOUTH, g: 45 }); // 棕色皮座
    gc.rr(4, 11, 6, 2, '#5a626c', { n: N_SOUTH, g: 120 }); // 后货架
  }],

  // 有顶自行车棚（波纹石棉瓦雨棚）
  o_bike_shed: [128, 40, gc => {
    gc.shadow(64, 36, 58, 6, 0.35);
    // 4 根铁柱
    for (const px of [6, 44, 82, 120]) gc.cyl(px, 16, 4, 22, ['#3a4048', '#58606a', '#282d34'], { g: 80 });
    // 波纹铁皮棚顶
    gc.rr(2, 2, 124, 16, '#4c565e', { n: N_TILT_S, g: 55 });
    for (let x = 4; x < 124; x += 6) {
      gc.ra(x, 2, 2, 16, '#626d76');
      gc.ra(x + 3, 2, 2, 16, '#394148');
    }
    gc.ra(2, 17, 124, 2, '#2a3036');
  }],

  // 80年代小区标志地标：水泥乒乓球台（64×44）
  o_pingpong: [64, 44, gc => {
    gc.shadow(32, 39, 28, 6, 0.45);
    // 红砖底座桌腿
    gc.box34(10, 26, 12, 14, 0, { front: '#7e4335', sideL: '#5c2e24', sideR: '#5c2e24' }, { g: 20 });
    gc.box34(42, 26, 12, 14, 0, { front: '#7e4335', sideL: '#5c2e24', sideR: '#5c2e24' }, { g: 20 });
    // 绿漆磨石水泥球台桌面
    gc.box34(4, 6, 56, 26, 20, {
      top: '#32634c', topHi: '#458064', topEdge: '#244a38',
      front: '#6e726c', sideL: '#545852', sideR: '#4c504a', base: '#383c36',
    }, { g: 52 });
    // 白漆球台边线 + 中线
    gc.ga.strokeStyle = '#e4dec8'; gc.ga.lineWidth = 1;
    gc.ga.strokeRect(6.5, 8.5, 51, 15);
    gc.ra(6, 16, 52, 1, 'rgba(228,222,200,0.65)');
    // 标志性水泥砌球网（永不坏的80年代回忆！）
    gc.rr(31, 4, 2, 22, '#9ea29a', { n: N_EAST, g: 35 });
    gc.ra(32, 4, 1, 22, '#6c7068');
    // 遗留的一只红胶乒乓球拍和白球
    gc.circle(16, 14, 2.5, '#b2342c', { n: N_UP, g: 50 });
    gc.px(48, 12, '#f6f4ec', { n: N_UP, g: 120 });
  }],

  // 石桌石凳（院落/公园）
  o_stone_table: [40, 36, gc => {
    gc.shadow(20, 31, 16, 5, 0.42);
    // 4 只圆形石凳
    for (const [sx, sy] of [[6, 18], [34, 18], [20, 7], [20, 30]]) {
      gc.circle(sx, sy + 2, 4.5, '#4e524e', { n: N_SOUTH, g: 26 });
      gc.circle(sx, sy, 4.5, '#868b84', { n: N_UP, g: 38 });
    }
    // 中心圆石桌（刻棋盘格！）
    gc.cyl(16, 18, 8, 11, ['#525652', '#70756e', '#464a46'], { g: 28 });
    gc.circle(20, 17, 10, '#6a6f68', { n: N_SOUTH, g: 35 });
    gc.circle(20, 15, 10, '#969c92', { n: N_UP, g: 48 });
    gc.ga.strokeStyle = '#5a5f58'; gc.ga.lineWidth = 1;
    gc.ga.strokeRect(15.5, 11.5, 9, 7);
    gc.ra(15, 15, 10, 1, '#5a5f58');
  }],

  // 竹竿晾衣架（随风轻晃的80年代花床单与白背心）
  o_clothesline: [64, 40, gc => {
    gc.shadow(32, 37, 28, 3, 0.32);
    gc.cyl(4, 8, 3, 29, ['#6b5838', '#8a7248', '#4c3e26'], { g: 30 });
    gc.cyl(57, 8, 3, 29, ['#6b5838', '#8a7248', '#4c3e26'], { g: 30 });
    gc.line(5, 10, 58, 10, '#a49c88', { n: N_SOUTH, g: 20 });
    // 挂着的牡丹红碎花大床单
    gc.rr(11, 10, 18, 19, '#c86a62', { n: N_SOUTH, g: 16 });
    gc.clusters(12, 12, 16, 15, ['#e4a296', '#9e443e', '#f0d8a8'], 10, 2, 2);
    gc.ra(11, 28, 18, 1, '#8c3b36');
    // 白衬衫与蓝裤子
    gc.rr(34, 10, 10, 13, '#dfd9c8', { n: N_SOUTH, g: 18 });
    gc.ra(32, 11, 2, 5, '#cfc8b4'); gc.ra(44, 11, 2, 5, '#cfc8b4');
    gc.rr(47, 10, 7, 15, '#3b5278', { n: N_SOUTH, g: 18 });
    gc.clear(50, 19, 1, 6);
  }],

  // 岭南老榕树（气生根 + 粗树干 + 宽阔球面叶冠，64×72）
  o_tree: [64, 72, gc => {
    gc.shadow(32, 65, 22, 6, 0.48);
    // 粗壮盘结树干与气生根
    gc.cyl(26, 38, 12, 27, ['#3a2c20', '#5a4432', '#4c3a2a', '#2b2016'], { g: 18 });
    gc.ra(23, 59, 6, 6, '#423224'); gc.ra(35, 58, 6, 7, '#34261c');
    for (const rx of [21, 24, 40, 43]) gc.ra(rx, 36, 1, 16, '#4e3c2c'); // 气生须根
    // 层叠饱满大华盖（球面法线，月光与路灯照射极具立体感！）
    gc.dome(18, 30, 16, 13, '#1a361f', { g: 16 });
    gc.dome(46, 30, 16, 13, '#1a361f', { g: 16 });
    gc.dome(32, 26, 22, 16, '#234729', { g: 20 });
    gc.dome(24, 18, 15, 11, '#2f5e34', { g: 22 });
    gc.dome(40, 20, 14, 10, '#2a552f', { g: 22 });
    gc.dome(32, 14, 14, 9, '#3c723e', { g: 26 });
    // 叶团明暗聚类
    gc.clusters(14, 10, 36, 16, ['#4e864c', '#5a9454'], 12, 3, 2);
    gc.clusters(12, 30, 40, 10, ['#132717', '#19321d'], 10, 3, 2);
  }],

  // 80年代红底白字文明标语铁牌
  o_slogan: [44, 14, gc => {
    gc.box34(0, 0, 44, 13, 1, { top: '#b83c32', front: '#94261e', sideL: '#621812', sideR: '#621812' }, { g: 75 });
    gc.ga.strokeStyle = '#e8dec8'; gc.ga.lineWidth = 1; gc.ga.strokeRect(1.5, 1.5, 41, 10);
    paintSignText(gc, '讲文明 树新风', 22, 7, 5.5, '#f2ead4', {});
  }],

  // 80年代老旧锈蚀空调外机（带三角铁支架与排风扇网罩）
  o_ac_unit: [24, 18, gc => {
    gc.box34(2, 2, 20, 13, 3, { top: '#a8aca6', topHi: '#c2c6c0', front: '#8c908a', sideL: '#686c66', sideR: '#5e625c' }, { g: 55 });
    gc.circle(9, 10, 4.2, '#2b3036', { n: N_SOUTH, g: 45 });
    gc.ra(5, 10, 8, 1, '#585e66'); gc.ra(9, 6, 1, 8, '#585e66');
    gc.ra(16, 7, 4, 1, '#525652'); gc.ra(16, 9, 4, 1, '#525652'); gc.ra(16, 11, 4, 1, '#525652');
    gc.ra(4, 15, 2, 3, PAL.rust); gc.ra(18, 15, 2, 3, PAL.rust); // 铁支架
  }],

  // 雨水洼（高光泽 G=252，在 WebGL2 下映射路灯与霓虹的波光倒影！）
  o_puddle: [54, 32, gc => {
    // 外圈潮湿深暗柏油边缘
    gc.circle(27, 16, 15, 'rgba(14,18,26,0.48)', { n: N_UP, g: 135 });
    gc.circle(15, 17, 10, 'rgba(14,18,26,0.45)', { n: N_UP, g: 135 });
    gc.circle(39, 15, 11, 'rgba(14,18,26,0.45)', { n: N_UP, g: 135 });
    // 镜面水洼本体（最高光泽度 G=252）
    gc.circle(27, 16, 12, 'rgba(26,38,56,0.78)', { n: N_UP, g: 252 });
    gc.circle(16, 17, 7.5, 'rgba(26,38,56,0.75)', { n: N_UP, g: 252 });
    gc.circle(38, 15, 8.5, 'rgba(26,38,56,0.76)', { n: N_UP, g: 252 });
    // 细微夜空水面涟漪反光线
    gc.ra(18, 12, 14, 1, 'rgba(145,180,220,0.28)');
    gc.ra(24, 18, 12, 1, 'rgba(145,180,220,0.22)');
    gc.ra(13, 16, 7, 1, 'rgba(145,180,220,0.20)');
  }],

  // 凶宅血迹（高光泽湿润暗红）
  o_blood_stain: [36, 26, gc => {
    gc.circle(18, 13, 9, 'rgba(115,16,16,0.82)', { n: N_UP, g: 210 });
    gc.circle(11, 15, 5, 'rgba(92,12,12,0.75)', { n: N_UP, g: 200 });
    gc.circle(26, 11, 4, 'rgba(130,20,20,0.78)', { n: N_UP, g: 215 });
    gc.ra(15, 11, 4, 2, 'rgba(165,30,30,0.75)');
  }],

  /* ================= 1980 年代室内全套精美家具（写实生活化、打破刻板对称） ================= */
  // 老式木板床 + 略显凌乱的牡丹花棉被 + 蓝白格床单 + 歪斜枕头
  o_bed: [40, 48, gc => {
    gc.shadow(20, 44, 17, 4, 0.42);
    // 床头老红漆木背板（带竖栅格）
    gc.box34(4, 2, 32, 11, 3, { top: '#785035', topHi: '#926544', front: '#5c3b25' }, { g: 42 });
    for (const bx of [8, 14, 20, 26, 31]) gc.ra(bx, 6, 1, 5, '#422818');
    // 裸露的蓝白条纹老床单（右上方掀开一角！）
    gc.box34(5, 11, 30, 31, 25, {
      top: '#bfc8cc', topHi: '#d4dce0', topEdge: '#8e989c',
      front: '#6c4830', sideL: '#4a301e', sideR: '#4a301e',
    }, { g: 16 });
    for (let sx = 7; sx < 33; sx += 4) gc.ra(sx, 12, 1, 24, '#7c96b2');
    // 枕头（左正右歪、带凹陷褶皱）
    gc.rr(7, 12, 11, 6, '#e2dac4', { n: [0, -0.25, 0.96], g: 16 });
    gc.ra(9, 14, 6, 2, '#ccc3ac'); // 枕心凹陷
    gc.rr(21, 13, 10, 5, '#d6ceb8', { n: [0.15, -0.22, 0.96], g: 16 });
    gc.ra(22, 13, 2, 5, '#e8e0cc');
    // 斜着掀开一角的红底牡丹花棉被（不对称折叠白被里！）
    gc.rr(6, 20, 28, 16, '#a4403a', { n: N_UP, g: 18 });
    gc.rr(6, 18, 19, 4, '#ded6c0', { n: N_UP, g: 16 }); // 左半折叠白被里
    gc.rr(22, 20, 12, 3, '#d4ccb6', { n: [0.18, 0.1, 0.97], g: 16 }); // 右半斜折
    gc.line(18, 22, 32, 30, '#7a2a26', { n: N_UP, g: 16 }); // 被面斜褶皱
    gc.line(11, 27, 24, 34, '#7a2a26', { n: N_UP, g: 16 });
    gc.clusters(7, 23, 26, 12, ['#e09488', '#e6c064', '#822824'], 14, 3, 2);
    // 床尾矮档 + 床边踢歪的一只蓝塑料拖鞋
    gc.box34(4, 39, 32, 6, 2, { top: '#785035', front: '#583822' }, { g: 40 });
    gc.rr(32, 44, 4, 2, '#3a668c', { n: N_UP, g: 45 });
  }],

  // 书桌 + 80年代绿色玻璃罩老台灯（发光暖光！）
  o_desk_lamp: [36, 36, gc => {
    gc.shadow(18, 33, 15, 3.5, 0.40);
    gc.box34(3, 8, 30, 24, 12, {
      top: '#845b3d', topHi: '#9c6e4c', topEdge: '#5e3f29',
      front: '#66452d', sideL: '#4a311f', sideR: '#4a311f',
    }, { g: 45 });
    // 抽屉与拉手（右侧抽屉微拉开 1px！）
    gc.rr(5, 22, 10, 7, '#543824', { n: N_SOUTH, g: 40 });
    gc.rr(21, 23, 10, 7, '#5c3e28', { n: N_SOUTH, g: 42 });
    gc.ra(21, 22, 10, 1, '#22150c');
    gc.ra(9, 25, 2, 1, PAL.gold); gc.ra(25, 26, 2, 1, PAL.gold);
    // 桌上斜摊的日记本 + 红色圆珠笔
    gc.rr(17, 12, 10, 6, '#e6dec6', { n: N_UP, g: 24 });
    gc.ra(18, 13, 3, 1, '#3a342c'); gc.ra(23, 14, 3, 1, '#3a342c');
    gc.line(25, 11, 29, 16, '#b82e26', { n: N_UP, g: 60 });
    // 复古绿罩台灯（灯罩微透光 + 灯泡强自发光！）
    gc.cyl(8, 12, 3, 5, ['#967838', '#d4b258', '#6e5624'], { g: 150 });
    gc.dome(9.5, 9, 5, 3.5, '#348c5c', { e: 110, g: 135 });
    gc.rr(7, 11, 5, 2, '#ffefb8', { n: N_SOUTH, e: 235, g: 180 });
  }],

  // 折叠木方桌 + 偏放红双喜暖水瓶 + 搪瓷杯 + 报纸 + 半拉出的木圆凳
  o_table: [36, 36, gc => {
    gc.shadow(18, 33, 15, 4, 0.40);
    // 右侧略斜拉出的小木圆凳
    gc.circle(31, 26, 4, '#5a3c26', { n: N_SOUTH, g: 32 });
    gc.circle(31, 24, 4, '#845b3d', { n: N_UP, g: 42 });
    gc.box34(4, 8, 25, 23, 15, {
      top: '#8a6040', topHi: '#a47652', topEdge: '#62422b',
      front: '#69472e', sideL: '#4a311f', sideR: '#4a311f',
    }, { g: 48 });
    // 略偏左的白蕾丝钩花方巾 + 右下角折起的旧报纸
    gc.rr(8, 11, 13, 8, '#ded8c4', { n: N_UP, g: 18 });
    gc.rr(18, 15, 8, 6, '#cfc8b0', { n: N_UP, g: 18 });
    gc.ra(19, 16, 5, 1, '#48443c'); gc.ra(19, 18, 4, 1, '#48443c');
    // 80年代红铁壳暖水瓶（偏左放置）
    gc.cyl(10, 5, 5, 10, ['#8e241e', '#c83c32', '#a82c24', '#6b1814'], { g: 120 });
    gc.rr(11, 4, 3, 2, '#d8c89c', { n: N_UP, g: 40 }); // 软木塞
    // 白色蓝边磕瓷搪瓷缸
    gc.rr(18, 11, 4, 4, '#ece8dc', { n: N_SOUTH, g: 135 });
    gc.ra(18, 11, 4, 1, '#2c5896');
    gc.px(21, 14, '#242220', { n: N_SOUTH, g: 60 }); // 磕掉一块瓷
  }],

  // 老式八仙麻将方桌（绿色呢绒桌面 + 打到一半零散的麻将牌 + 茶杯）
  o_mahjong: [40, 40, gc => {
    gc.shadow(20, 36, 17, 4, 0.42);
    gc.box34(4, 6, 32, 29, 22, {
      top: '#6e4a30', topHi: '#8a6040', front: '#543722', sideL: '#3d2718', sideR: '#3d2718',
    }, { g: 45 });
    gc.rr(7, 9, 26, 16, '#2b6340', { n: N_UP, g: 16 }); // 绿绒布
    gc.clusters(8, 10, 24, 14, ['#245436', '#33704a'], 8, 3, 2);
    // 牌局中途散落的麻将牌（非对称！）
    gc.rr(11, 11, 13, 2, '#f0ead8', { n: N_UP, g: 95 });
    gc.rr(15, 21, 14, 2, '#f0ead8', { n: N_UP, g: 95 });
    gc.rr(9, 13, 2, 7, '#f0ead8', { n: N_UP, g: 95 });
    gc.rr(29, 14, 2, 6, '#f0ead8', { n: N_UP, g: 95 });
    // 中央牌河里零乱打出的牌
    for (const [mx, my] of [[15,15],[18,16],[22,15],[16,18],[20,18],[24,17]]) {
      gc.rr(mx, my, 2, 2, '#e4dcc4', { n: N_UP, g: 88 });
    }
    // 桌角放着一个搪瓷茶杯
    gc.rr(29, 9, 3, 3, '#e8e2d4', { n: N_UP, g: 130 });
  }],

  // 80年代木壳显像管电视机（长短不一歪羊角天线 + 蕾丝防尘布 + 蓝白雪花屏！）
  o_tv: [32, 36, gc => {
    gc.shadow(16, 33, 13, 3.5, 0.44);
    // 非对称拉杆羊角天线（左长右弯，右端还缠着一点锡纸增强信号！）
    gc.line(14, 7, 6, 0, '#9ca4ae', { n: N_SOUTH, g: 175 });
    gc.line(17, 7, 25, 3, '#9ca4ae', { n: N_SOUTH, g: 175 });
    gc.ra(24, 2, 2, 2, '#dce4ec'); // 锡纸小团
    // 电视机木纹外壳
    gc.box34(4, 7, 24, 18, 4, {
      top: '#764e34', topHi: '#8e6042', front: '#4a3222', sideL: '#362317', sideR: '#362317',
    }, { g: 52 });
    // 机顶略歪垂下一角的钩花防尘白巾
    gc.rr(7, 7, 15, 3, '#ded8c6', { n: N_UP, g: 18 });
    gc.rr(17, 10, 5, 2, '#cec8b6', { n: N_SOUTH, g: 18 });
    // 发光蓝白 CRT 显像管玻璃屏（强烈自发光！）
    gc.rr(6, 12, 15, 11, '#78c8f8', { n: [0, 0.55, 0.83], e: 215, g: 215 });
    gc.clusters(7, 13, 13, 9, ['#b8e8ff', '#4898d4', '#eef8ff'], 12, 2, 1);
    // 机械调频旋钮 + 扬声器栅格
    gc.rr(22, 12, 4, 11, '#2d221a', { n: N_SOUTH, g: 40 });
    gc.ra(23, 13, 2, 2, '#b4b8bc'); gc.ra(23, 16, 2, 2, '#b4b8bc');
    gc.ra(23, 20, 2, 1, '#e83c32'); // 红色电源指示灯
    gc.rm(23, 20, 2, 1, 220, 120, 0);
    // 电视柜底脚（下层隔板塞着两盒录像带）
    gc.box34(5, 25, 22, 8, 1, { top: '#68462e', front: '#4e3320' }, { g: 38 });
    gc.rr(8, 28, 7, 3, '#222630', { n: N_SOUTH, g: 50 });
    gc.ra(9, 29, 4, 1, '#dcd4be');
  }],

  // 80年代经典薄荷绿铁叶落地电风扇
  o_fan: [24, 34, gc => {
    gc.shadow(12, 31, 7, 2.5, 0.38);
    gc.circle(12, 30, 5.5, '#3b6b5c', { n: N_UP, g: 95 });
    gc.cyl(11, 18, 2, 12, ['#78828a', '#b2bcc4', '#565e66'], { g: 165 });
    gc.circle(12, 11, 8, '#366052', { n: N_SOUTH, g: 115 });
    gc.circle(12, 11, 6.5, '#244238', { n: N_SOUTH, g: 95 });
    // 扇叶与网罩
    gc.ra(11, 5, 2, 12, '#629c86');
    gc.ra(6, 10, 12, 2, '#629c86');
    gc.circle(12, 11, 2, '#a6b2b8', { n: N_SOUTH, g: 170 });
  }],

  // 80年代白瓷砖蜂窝煤炉灶台 + 铝锅 + 微红煤火
  o_stove: [36, 36, gc => {
    gc.shadow(18, 33, 15, 3.5, 0.42);
    gc.box34(3, 6, 30, 26, 12, {
      top: '#b2b8b4', topHi: '#ced4d0', front: '#949c96', sideL: '#727a74', sideR: '#68706a',
    }, { g: 85 });
    // 灶面瓷砖缝
    gc.ra(18, 6, 1, 26, '#5c6460');
    // 左侧蜂窝煤炉火口（微红余烬自发光！）
    gc.circle(11, 12, 4.5, '#2b2624', { n: N_UP, g: 30 });
    gc.circle(11, 12, 2.5, '#e85824', { n: N_UP, e: 165, g: 40 });
    // 右侧传统铝制双耳大锅
    gc.cyl(20, 7, 10, 8, ['#7e868e', '#c0c8d0', '#9ea6ae', '#5c626a'], { g: 175 });
    gc.circle(25, 7, 5, '#b2bac2', { n: N_UP, g: 185 });
    gc.ra(24, 6, 2, 2, '#3a3e44');
    // 灶膛灰门
    gc.rr(8, 22, 6, 7, '#282624', { n: N_SOUTH, g: 35 });
    gc.rr(22, 22, 6, 7, '#282624', { n: N_SOUTH, g: 35 });
  }],

  // 水泥水池 + 铜水龙头 + 红边白搪瓷脸盆
  o_sink: [36, 34, gc => {
    gc.shadow(18, 31, 15, 3.5, 0.40);
    gc.box34(3, 6, 30, 24, 12, {
      top: '#868b86', topHi: '#9ea39e', front: '#6c706c', sideL: '#545854', sideR: '#4c504c',
    }, { g: 42 });
    // 水槽凹坑（反光积水）
    gc.rr(6, 8, 24, 8, '#36444a', { n: N_UP, g: 210 });
    // 搪瓷脸盆（白底红花）
    gc.circle(22, 12, 4.5, '#ebe6da', { n: N_UP, g: 145 });
    gc.circle(22, 12, 3, '#c84238', { n: N_UP, g: 130 });
    // 黄铜水龙头
    gc.rr(11, 5, 2, 5, PAL.gold, { n: N_SOUTH, g: 190 });
    gc.ra(10, 4, 4, 1, PAL.goldHi);
  }],

  // 蝴蝶牌脚踏缝纫机
  o_sewing: [32, 34, gc => {
    gc.shadow(16, 31, 13, 3, 0.38);
    // 铸铁花纹脚架
    gc.rr(5, 19, 3, 12, '#23262c', { n: N_SOUTH, g: 95 });
    gc.rr(24, 19, 3, 12, '#23262c', { n: N_SOUTH, g: 95 });
    gc.rr(8, 26, 16, 2, '#343840', { n: N_SOUTH, g: 95 });
    // 漆木台面
    gc.box34(3, 13, 26, 7, 4, { top: '#8c6240', topHi: '#a67852', front: '#63432b' }, { g: 55 });
    // 黑金机头
    gc.rr(10, 6, 14, 3, '#1a1c22', { n: N_SOUTH, g: 155 });
    gc.rr(20, 8, 4, 6, '#1a1c22', { n: N_SOUTH, g: 155 });
    gc.rr(10, 8, 3, 5, '#2b2f38', { n: N_SOUTH, g: 145 });
    gc.ra(14, 7, 5, 1, PAL.gold); // 金色蝴蝶标
  }],

  // 老木书柜 + 收音机
  o_bookshelf: [36, 46, gc => {
    gc.shadow(18, 43, 15, 3.5, 0.44);
    gc.box34(3, 4, 30, 39, 5, {
      top: '#785136', topHi: '#906344', front: '#5a3b26', sideL: '#422a1b', sideR: '#3b2517',
    }, { g: 42 });
    // 3 层书架与五彩老书脊
    const bookCols = ['#a8342a', '#2c5478', '#3c6b4c', '#c8a44a', '#dfd6be', '#7a3c4c'];
    for (const sy of [11, 21, 31]) {
      gc.rr(5, sy, 26, 8, '#301f14', { n: N_SOUTH, g: 20 });
      for (let bx = 6; bx < 29; bx += 3) {
        const bh = 6 + ((bx * 7 + sy) % 2);
        gc.rr(bx, sy + (8 - bh), 2, bh, bookCols[(bx + sy) % bookCols.length], { n: N_SOUTH, g: 32 });
      }
    }
    // 柜顶摆一台80年代双卡录音机
    gc.rr(10, 1, 14, 5, '#3a3f48', { n: N_SOUTH, g: 95 });
    gc.ra(11, 2, 3, 3, '#1e2228'); gc.ra(20, 2, 3, 3, '#1e2228');
  }],

  // 80年代红布木扶手长沙发（带白蕾丝靠背巾）
  o_sofa: [44, 32, gc => {
    gc.shadow(22, 29, 19, 3.5, 0.42);
    gc.box34(4, 4, 36, 24, 14, {
      top: '#8c322c', topHi: '#a63f38', topEdge: '#68221e',
      front: '#762823', sideL: '#5a3c26', sideR: '#5a3c26',
    }, { g: 18 });
    // 靠背 + 3 块白蕾丝靠背巾
    gc.rr(5, 4, 34, 8, '#762621', { n: N_SOUTH, g: 18 });
    for (const lx of [8, 19, 30]) gc.rr(lx, 5, 6, 5, '#e6dfd0', { n: N_SOUTH, g: 16 });
    // 木扶手
    gc.rr(3, 8, 3, 19, '#6e492e', { n: N_UP, g: 52 });
    gc.rr(38, 8, 3, 19, '#6e492e', { n: N_UP, g: 52 });
  }],

  // B栋凶宅：血迹斑斑的重型屠宰案板（环境叙事！）
  o_butcher_table: [48, 36, gc => {
    gc.shadow(24, 33, 20, 4, 0.48);
    gc.box34(4, 6, 40, 26, 15, {
      top: '#967c5e', topHi: '#ac9272', topEdge: '#6e5840',
      front: '#6e523a', sideL: '#4d3826', sideR: '#4d3826',
    }, { g: 36 });
    // 暗红凝血与闪亮剁骨刀
    gc.circle(18, 13, 6, 'rgba(130,18,18,0.88)', { n: N_UP, g: 205 });
    gc.ra(15, 21, 3, 8, '#7a1212'); // 顺桌沿滴落的血痕
    gc.rr(28, 10, 9, 5, '#ced8e2', { n: N_UP, g: 245 }); // 反光钢刀面
    gc.rr(37, 11, 5, 3, '#4a2e1e', { n: N_UP, g: 40 });
    gc.ra(29, 13, 4, 2, '#9c1a1a');
  }],

  // 小卖部玻璃柜台（陈列糖果罐与饼干盒）
  o_counter: [36, 32, gc => {
    gc.shadow(18, 29, 15, 3.5, 0.40);
    gc.box34(2, 4, 32, 24, 12, {
      top: '#6e8c96', topHi: '#96b8c4', topEdge: '#486068',
      front: '#7a5438', sideL: '#563a26', sideR: '#563a26',
    }, { g: 165 });
    // 柜台玻璃内多彩糖果零食
    gc.rr(5, 7, 5, 6, '#d84a3e', { n: N_UP, g: 150 });
    gc.rr(12, 7, 6, 6, '#e8c456', { n: N_UP, g: 150 });
    gc.rr(20, 7, 5, 6, '#48a468', { n: N_UP, g: 150 });
    gc.rr(27, 7, 4, 6, '#e4ddd0', { n: N_UP, g: 150 });
    gc.line(5, 14, 29, 6, 'rgba(235,248,255,0.45)', { n: N_UP, g: 230 });
  }],

  // 汽水木箱（健力宝/北冰洋）
  o_crates: [32, 32, gc => {
    gc.shadow(16, 28, 12, 3.5, 0.4);
    gc.box34(4, 6, 24, 21, 9, {
      top: '#9e382e', topHi: '#ba483c', front: '#7c2822', sideL: '#5c1c18', sideR: '#5c1c18',
    }, { g: 45 });
    for (let bx = 7; bx < 24; bx += 5) for (let by = 8; by < 14; by += 4) {
      gc.rr(bx, by, 3, 3, '#4aa86c', { n: N_UP, g: 185 }); // 绿玻璃汽水瓶盖
      gc.px(bx + 1, by, '#f0d46a', { n: N_UP, g: 195 });
    }
  }],

  // 副食货架
  o_shelf: [40, 44, gc => {
    gc.shadow(20, 41, 17, 3.5, 0.42);
    gc.box34(2, 4, 36, 37, 4, { top: '#6e523a', front: '#4a3524' }, { g: 38 });
    const cols = ['#d84234', '#e8be48', '#3c8e58', '#3870a8', '#e6ded0'];
    for (const sy of [10, 20, 30]) {
      gc.rr(4, sy, 32, 7, '#2a1d14', { n: N_SOUTH, g: 20 });
      for (let x = 6; x < 33; x += 5) {
        gc.rr(x, sy + 1, 3, 6, cols[(x + sy) % cols.length], { n: N_SOUTH, g: 110 });
      }
    }
  }],

  // 老式红皮镀铬理发椅
  o_barber_chair: [28, 36, gc => {
    gc.shadow(14, 32, 9, 3, 0.40);
    gc.circle(14, 30, 6, '#7a828c', { n: N_UP, g: 180 });
    gc.cyl(12, 23, 4, 7, ['#7a828c', '#c8d0d8', '#525860'], { g: 195 });
    gc.box34(6, 12, 16, 12, 7, { top: '#b0342e', topHi: '#cc4840', front: '#842420' }, { g: 75 });
    gc.rr(7, 4, 14, 9, '#9a2c26', { n: N_SOUTH, g: 75 });
    gc.rr(5, 13, 2, 10, '#bcc4cc', { n: N_SOUTH, g: 190 });
    gc.rr(21, 13, 2, 10, '#bcc4cc', { n: N_SOUTH, g: 190 });
  }],

  // 录像厅长条木凳
  o_bench: [36, 24, gc => {
    gc.shadow(18, 21, 15, 2.8, 0.36);
    gc.box34(3, 8, 30, 10, 5, { top: '#805a3c', topHi: '#986e4c', front: '#5c3f29' }, { g: 36 });
    gc.rr(6, 18, 3, 4, '#4a311f', { n: N_SOUTH, g: 30 });
    gc.rr(27, 18, 3, 4, '#4a311f', { n: N_SOUTH, g: 30 });
  }],

  // 楼道吸顶暗钨丝灯泡
  o_hall_light: [16, 16, gc => {
    gc.circle(8, 8, 3, '#f7e094', { n: N_UP, e: 210, g: 160 });
    gc.circle(8, 8, 1.5, '#fff8dc', { n: N_UP, e: 255, g: 200 });
  }],

  /* ================= 80年代写实烟火气街景杂物与生活道具 ================= */
  // 1) 锈蚀老式货运三轮板车（木板车斗 + 编织袋与废纸箱 + 铁车把 + 三车轮）
  o_tricycle: [56, 36, gc => {
    gc.shadow(28, 32, 23, 4.5, 0.44);
    // 左后轮与右后轮（粗橡胶胎 + 钢圈辐条）
    for (const [wx, wy] of [[10, 26], [30, 26], [47, 25]]) {
      gc.circle(wx, wy, 6.2, '#24282e', { n: N_SOUTH, g: 38 });
      gc.circle(wx, wy, 4.2, '#626a74', { n: N_SOUTH, g: 115 });
      gc.circle(wx, wy, 3.0, '#181b20', { n: N_SOUTH, g: 24 });
      gc.ra(wx, wy - 3, 1, 6, '#7a828c'); gc.ra(wx - 3, wy, 6, 1, '#7a828c');
      gc.px(wx, wy, '#a8b0ba', { n: N_SOUTH, g: 165 });
    }
    // 车斗木板箱（铁包角与斑驳掉漆蓝绿木板）
    gc.box34(5, 11, 29, 14, 6, {
      top: '#785a3c', topHi: '#8e6d4b', topEdge: '#543d27',
      front: '#3c5458', sideL: '#2c3e42', sideR: '#26363a',
    }, { g: 30 });
    for (let sx = 9; sx < 32; sx += 5) gc.ra(sx, 11, 1, 13, '#4c3824');
    gc.ra(7, 21, 7, 3, PAL.rust); gc.ra(25, 19, 6, 4, PAL.rustD);
    // 车斗里歪斜堆着的旧蛇皮编织袋与压扁纸箱
    gc.dome(14, 11, 6, 4.5, '#c6baa0', { g: 18 });
    gc.ra(11, 10, 6, 1, '#3b5c8c'); gc.ra(12, 12, 5, 1, '#b2382e'); // 红蓝条蛇皮袋
    gc.box34(20, 8, 11, 7, 3, { top: '#9c7f56', topHi: '#b29368', front: '#7c6240' }, { g: 16 });
    // 前车架 + 棕色破旧车座 + 镀铬弯曲车把
    gc.line(33, 21, 42, 14, '#2a343a', { n: N_SOUTH, g: 90 });
    gc.line(36, 14, 47, 25, '#3b444c', { n: N_SOUTH, g: 105 });
    gc.line(47, 25, 44, 7, '#68727c', { n: N_SOUTH, g: 150 });
    gc.rr(41, 6, 7, 2, '#9ca6b0', { n: N_SOUTH, g: 175 }); // 车把
    gc.rr(34, 12, 6, 2, '#4a3220', { n: N_UP, g: 40 }); // 车座
  }],

  // 2) 小卖部外摆纳凉木折桌 + 两个偏移塑料凳 + 珠江啤酒瓶与花生碟
  o_stall_table: [48, 36, gc => {
    gc.shadow(24, 32, 20, 4.5, 0.40);
    // 左侧红塑料方凳（略偏前）
    gc.box34(2, 20, 9, 11, 5, { top: '#c23a30', topHi: '#de5246', front: '#942820', sideL: '#721e18', sideR: '#721e18' }, { g: 75 });
    gc.ra(5, 22, 3, 1, '#581612'); // 凳面提孔
    // 右侧略错开的蓝塑料方凳
    gc.box34(37, 17, 9, 11, 5, { top: '#2f689c', topHi: '#4280b8', front: '#214b72', sideL: '#183856', sideR: '#183856' }, { g: 75 });
    gc.ra(40, 19, 3, 1, '#12283e');
    // 中间老旧油漆木折叠圆/方桌
    gc.box34(11, 10, 26, 20, 13, {
      top: '#8c6642', topHi: '#a47c54', topEdge: '#66482c',
      front: '#6c4d30', sideL: '#4e3620', sideR: '#4e3620',
    }, { g: 46 });
    gc.clusters(12, 11, 24, 10, ['#7a5838', '#98724c'], 6, 3, 2);
    // 桌上的两只绿玻璃啤酒瓶（一立一斜放！）+ 白色花生米小碟
    gc.rr(16, 6, 3, 8, '#2d7a48', { n: N_SOUTH, g: 210 });
    gc.ra(17, 5, 1, 2, '#d8c068');
    gc.rr(20, 8, 3, 6, '#368e54', { n: N_SOUTH, g: 210 });
    gc.circle(28, 15, 3.5, '#e2dcd0', { n: N_UP, g: 120 }); // 瓷碟
    gc.ra(27, 14, 2, 2, '#b8844c'); // 花生米
    gc.ra(32, 18, 3, 2, '#d8d2c4'); // 揉皱的纸巾
  }],

  // 3) 80年代大院公共水泥水龙头池（青苔水泥池 + 铁立管铜龙头 + 溢出水洼 + 红塑料桶）
  o_water_tap: [38, 36, gc => {
    gc.shadow(19, 32, 16, 4.5, 0.44);
    // 水池边溢出的潮湿反光水迹
    gc.circle(16, 31, 9, 'rgba(20,30,44,0.68)', { n: N_UP, g: 245 });
    // 水泥砌公共水池（带深绿青苔与斑驳水渍）
    gc.box34(3, 13, 24, 18, 9, {
      top: '#7c827c', topHi: '#929892', topEdge: '#5a605a',
      front: '#636964', sideL: '#4b504c', sideR: '#444844',
    }, { g: 45 });
    gc.clusters(4, 22, 22, 8, [PAL.moss, PAL.mossD, '#444b45'], 9, 3, 2);
    // 池内反光积水（高光泽！）
    gc.rr(6, 15, 18, 6, '#2a3d4c', { n: N_UP, g: 248 });
    gc.ra(8, 16, 9, 1, '#587890');
    // 锈蚀自来水铁立管 + 黄铜水龙头 + 垂落水珠
    gc.cyl(13, 3, 3, 12, ['#4a4e54', '#6c727a', '#34383e'], { g: 85 });
    gc.ra(13, 9, 3, 4, PAL.rust);
    gc.rr(14, 4, 6, 2, PAL.gold, { n: N_SOUTH, g: 195 });
    gc.rr(18, 6, 2, 2, PAL.gold, { n: N_SOUTH, g: 195 });
    gc.px(19, 10, '#88c4e8', { n: N_SOUTH, e: 40, g: 230 }); // 滴水珠
    // 水池右侧放着一只半满的红塑料水桶
    gc.cyl(26, 20, 10, 12, ['#94241e', '#cc3e34', '#ad2c24', '#6c1814'], { g: 95 });
    gc.circle(31, 20, 4.5, '#3b586c', { n: N_UP, g: 230 }); // 桶里装水
    gc.ra(26, 20, 10, 1, '#e66458');
  }],

  // 4) 80年代楼门口蜂窝煤垛（多孔圆煤饼错落码放 + 煤灰黑印 + 一块碎煤）
  o_coal_pile: [32, 26, gc => {
    gc.shadow(16, 22, 13, 3.5, 0.45);
    // 地上黑灰煤粉印
    gc.circle(15, 21, 11, 'rgba(18,20,24,0.48)', { n: N_UP, g: 12 });
    const drawBriquette = (bx, by) => {
      gc.cyl(bx, by + 2, 8, 5, ['#2a2c30', '#3d4046', '#33363c', '#1e2024'], { g: 16 });
      gc.circle(bx + 4, by + 2, 4, '#464950', { n: N_UP, g: 18 });
      // 蜂窝煤标志性多孔黑点！
      gc.ra(bx + 2, by + 1, 1, 1, '#141518'); gc.ra(bx + 5, by + 1, 1, 1, '#141518');
      gc.ra(bx + 3, by + 3, 1, 1, '#141518'); gc.ra(bx + 5, by + 3, 1, 1, '#141518');
    };
    drawBriquette(4, 13); drawBriquette(12, 14); drawBriquette(20, 13);
    drawBriquette(8, 8);  drawBriquette(16, 9);
    drawBriquette(11, 3);
    // 右侧散落半块碎煤
    gc.rr(24, 18, 5, 4, '#2d2f34', { n: N_SOUTH, g: 16 });
  }],

  // 5) 垃圾桶旁凌乱堆放的黑红塑料垃圾袋 + 压扁易拉罐
  o_trash_bags: [30, 22, gc => {
    gc.shadow(15, 19, 12, 3.2, 0.40);
    // 大号鼓胀黑塑料袋（带塑料高光褶皱）
    gc.dome(11, 14, 7, 5.5, '#1e222a', { g: 130 });
    gc.ra(8, 10, 4, 2, '#3d4452'); // 塑料褶皱反光
    gc.rr(10, 7, 3, 3, '#282d36', { n: N_SOUTH, g: 110 }); // 提手结
    // 旁边歪斜褪色红塑料袋
    gc.dome(20, 15, 5.5, 4.5, '#8c2a2a', { g: 118 });
    gc.ra(18, 12, 3, 2, '#b44848');
    gc.rr(19, 9, 2, 2, '#782222', { n: N_SOUTH, g: 100 });
    // 散落泛黄废纸与压扁蓝罐
    gc.rr(3, 16, 5, 3, '#cfc6ae', { n: N_UP, g: 20 });
    gc.rr(25, 17, 3, 2, '#3c78a8', { n: N_UP, g: 145 });
  }],

  // 6) 门口瓦盆/搪瓷破盆绿植群（高矮错落、充满岭南老小区生活气）
  o_clutter_pots: [32, 24, gc => {
    gc.shadow(16, 21, 13, 3.2, 0.38);
    // 左后较大陶瓦盆 + 芦荟/剑麻叶
    gc.cyl(4, 11, 9, 9, ['#78422c', '#9c5a3e', '#844a32', '#582f1e'], { g: 26 });
    gc.ra(3, 10, 11, 2, '#a46042');
    gc.line(8, 11, 4, 3, '#3b7444', { n: N_SOUTH, g: 30 });
    gc.line(9, 11, 9, 2, '#4c8e54', { n: N_SOUTH, g: 32 });
    gc.line(10, 11, 14, 4, '#366a3e', { n: N_SOUTH, g: 30 });
    // 中前破白搪瓷盆 + 吊兰垂叶
    gc.cyl(13, 14, 8, 7, ['#b8b4a8', '#dcd8cc', '#c8c4b8', '#8c887e'], { g: 115 });
    gc.ra(13, 14, 8, 1, '#2c5892');
    gc.dome(17, 13, 5, 3.5, '#2f6438', { g: 24 });
    gc.ra(15, 11, 3, 2, '#529456'); gc.ra(19, 14, 2, 4, '#3c7a44');
    // 右侧小黑塑料育苗盆 + 绿芽
    gc.cyl(23, 15, 6, 6, ['#2a2c32', '#3d4048', '#1e2024'], { g: 45 });
    gc.dome(26, 13, 3.5, 3, '#44824a', { g: 26 });
  }],

  // 7) 斜靠墙根的手工竹扫帚 + 镀锌铁皮簸箕
  o_bamboo_broom: [22, 34, gc => {
    gc.shadow(11, 31, 9, 2.5, 0.36);
    // 铁皮簸箕（偏右放置）
    gc.box34(10, 24, 10, 7, 3, { top: '#7c848c', topHi: '#98a0a8', front: '#5a6068' }, { g: 115 });
    gc.line(16, 24, 19, 11, '#6c5a3e', { n: N_SOUTH, g: 30 });
    // 斜靠的细长竹竿 + 捆扎散开的枯黄竹丝扫把头
    gc.line(13, 2, 7, 22, '#9c8248', { n: N_SOUTH, g: 40 });
    gc.line(14, 2, 8, 22, '#7a6334', { n: N_SOUTH, g: 35 });
    gc.rr(5, 20, 5, 3, '#3c362c', { n: N_SOUTH, g: 25 }); // 铁丝扎箍
    for (let i = -3; i <= 3; i++) {
      gc.line(7, 23, 6 + i * 1.6, 31 + Math.abs(i % 2), i % 2 ? '#8c723e' : '#a88c52', { n: N_SOUTH, g: 22 });
    }
  }],

  // 8) 路边铸铁排水雨水篦子（地面贴花，带铁锈缝与卡住的落叶）
  o_drain: [28, 16, gc => {
    gc.rr(1, 2, 26, 12, '#2a2e34', { n: N_UP, g: 45 });
    gc.rr(2, 3, 24, 10, '#12151a', { n: N_UP, g: 20 });
    // 铸铁网格条
    for (let x = 4; x < 25; x += 3) {
      gc.rr(x, 3, 1, 10, '#4e545e', { n: N_UP, g: 88 });
    }
    gc.rr(2, 7, 24, 2, '#464c56', { n: N_UP, g: 85 });
    // 铁锈边角 + 两片被雨水冲卡在缝里的枯叶
    gc.ra(2, 3, 4, 2, PAL.rustD); gc.ra(22, 11, 4, 2, PAL.rust);
    gc.ra(11, 5, 2, 2, '#6b5432'); gc.ra(18, 9, 2, 2, '#5c4c2c');
  }],

  // 9) 单元门口旧草编/塑料门垫 + 歪踢着的一双蓝绿塑料拖鞋
  o_slippers_mat: [26, 18, gc => {
    gc.rr(2, 3, 22, 12, '#6e583e', { n: N_UP, g: 16 });
    gc.ga.strokeStyle = '#4c3a26'; gc.ga.lineWidth = 1; gc.ga.strokeRect(3.5, 4.5, 19, 9);
    gc.clusters(4, 5, 18, 8, ['#7e6648', '#5c4832'], 8, 2, 2);
    // 左拖鞋（正）+ 右拖鞋（斜歪踢在垫子边）
    gc.rr(5, 6, 4, 7, '#346894', { n: N_UP, g: 55 });
    gc.ra(5, 8, 4, 2, '#4c88b8');
    gc.rr(15, 7, 5, 6, '#387a58', { n: N_UP, g: 55 });
    gc.ra(16, 9, 4, 2, '#529c74');
  }],
};

/* ============================================================================
   3. 32×48 写实比例人物精灵（圆润头颅轮廓、自然溜肩、衬衫褶皱与恐怖剥皮人解剖）
   ============================================================================ */
function drawPlayerSprite(dir, f) {
  const gc = new GCanvas(32, 48, 0, 24);
  const SH = '#d6d2c2', SHL = '#ece8d8', SHD = '#a8a496', SHF = '#8f8b7e';
  const PA = '#384c70', PAD = '#25344f', PALi = '#4a628d';
  const HAIR = '#171920', HAIRH = '#333b4e';
  const stride = [0, 1, 0, -1][f % 4];
  const bob = (f % 2 === 1) ? -1 : 0;

  gc.shadow(16, 44, 8.5, 2.8, 0.44);

  if (dir === 'down' || dir === 'up') {
    const ldy = stride > 0 ? 2 : stride < 0 ? -1 : 0;
    const rdy = stride < 0 ? 2 : stride > 0 ? -1 : 0;
    // 自然垂坠藏青长裤 + 80年代白回力球鞋红杠
    gc.rr(11, 31 + ldy, 4, 9, PA, { n: N_SOUTH, g: 20 });
    gc.ra(11, 31 + ldy, 1, 9, PALi); gc.ra(14, 32 + ldy, 1, 8, PAD);
    gc.rr(10, 40 + ldy, 5, 4, '#dedad0', { n: N_SOUTH, g: 32 });
    gc.ra(10, 43 + ldy, 5, 1, '#32363e'); gc.ra(11, 41 + ldy, 3, 1, '#b8322a');
    gc.rr(17, 31 + rdy, 4, 9, PA, { n: N_SOUTH, g: 20 });
    gc.ra(17, 31 + rdy, 1, 9, PALi); gc.ra(20, 32 + rdy, 1, 8, PAD);
    gc.rr(17, 40 + rdy, 5, 4, '#dedad0', { n: N_SOUTH, g: 32 });
    gc.ra(17, 43 + rdy, 5, 1, '#32363e'); gc.ra(18, 41 + rdy, 3, 1, '#b8322a');
    // 腰胯衔接
    gc.rr(10, 28 + bob, 12, 4, PA, { n: N_SOUTH, g: 20 });
    gc.ra(15, 29 + bob, 2, 3, PAD);

    // 手臂（挽起半袖衬衫，自然摆臂）
    const lArmY = 18 + bob + (stride < 0 ? 2 : stride > 0 ? -1 : 0);
    const rArmY = 18 + bob + (stride > 0 ? 2 : stride < 0 ? -1 : 0);
    gc.rr(7, lArmY, 3, 5, SHD, { n: N_WEST, g: 22 });
    gc.rr(7, lArmY + 5, 3, 6, PAL.skin0, { n: N_WEST, g: 26 });
    gc.ra(7, lArmY + 9, 2, 2, PAL.skinSh);
    gc.rr(22, rArmY, 3, 5, SHD, { n: N_EAST, g: 22 });
    gc.rr(22, rArmY + 5, 3, 6, PAL.skin0, { n: N_EAST, g: 26 });
    gc.ra(23, rArmY + 9, 2, 2, PAL.skinSh);

    // 躯干：自然微溜肩 + 白衬衫微褶皱 + 黑皮带铜扣
    gc.rr(10, 16 + bob, 12, 2, SHL, { n: N_UP, g: 24 }); // 溜肩上缘
    gc.cyl(9, 17 + bob, 14, 11, [SHL, SH, SH, SHD], { g: 24 });
    gc.ra(11, 22 + bob, 3, 1, SHF); gc.ra(18, 24 + bob, 3, 1, SHF); // 衬衫布料自然褶皱
    gc.rr(9, 27 + bob, 14, 2, '#282930', { n: N_SOUTH, g: 55 });
    gc.ra(15, 27 + bob, 2, 2, '#b8a258');

    if (dir === 'down') {
      // 翻领、门襟纽扣与左胸口袋
      gc.ra(13, 16 + bob, 6, 2, SHD);
      gc.ra(15, 18 + bob, 2, 8, '#bcb8aa');
      gc.px(16, 20 + bob, '#8a867a', {}); gc.px(16, 23 + bob, '#8a867a', {});
      gc.ra(18, 19 + bob, 3, 3, '#c4c0b0');
      // 脖颈
      gc.rr(14, 14 + bob, 4, 3, PAL.skinSh, { n: N_SOUTH, g: 24 });
      // 自然椭圆脸廓与尖下巴（不再是生硬方块头！）
      gc.dome(16, 9 + bob, 5.2, 5.5, PAL.skin0, { g: 28 });
      gc.ra(14, 13 + bob, 4, 2, PAL.skin0);
      gc.ra(10, 9 + bob, 1, 2, PAL.skinSh); gc.ra(21, 9 + bob, 1, 2, PAL.skinSh); // 双耳
      // 自然三七分微蓬黑发（圆弧发顶，不对称刘海！）
      gc.dome(16, 6 + bob, 5.8, 4.2, HAIR, { g: 45 });
      gc.ra(11, 6 + bob, 4, 2, HAIR); gc.ra(17, 5 + bob, 4, 2, HAIR); // 三七分刘海缺口
      gc.ra(12, 3 + bob, 6, 1, HAIRH); gc.ra(14, 4 + bob, 5, 1, HAIRH);
      gc.ra(10, 6 + bob, 2, 3, HAIR); gc.ra(20, 6 + bob, 2, 3, HAIR);
      // 传神五官
      gc.ra(13, 9 + bob, 2, 2, '#14161c'); gc.ra(17, 9 + bob, 2, 2, '#14161c');
      gc.px(13, 9 + bob, '#4e5466', {}); gc.px(17, 9 + bob, '#4e5466', {});
      gc.ra(15, 11 + bob, 2, 1, PAL.skinSh); // 鼻影
      gc.ra(14, 13 + bob, 3, 1, '#9e705c'); // 嘴唇
    } else {
      gc.ra(15, 18 + bob, 2, 8, '#bcb8aa');
      gc.rr(13, 14 + bob, 6, 3, PAL.skinSh, { n: N_SOUTH, g: 24 });
      gc.dome(16, 8.5 + bob, 5.6, 5.6, HAIR, { g: 45 });
      gc.ra(12, 4 + bob, 7, 2, HAIRH);
      gc.ra(12, 12 + bob, 8, 2, '#101218'); // 后发际线
    }
  } else {
    const fLeg = stride > 0 ? -3 : stride < 0 ? 3 : 0;
    const bLeg = -fLeg;
    gc.rr(14 + bLeg, 30 + bob, 4, 10, PAD, { n: N_SOUTH, g: 20 });
    gc.rr(13 + bLeg, 40 + bob, 6, 4, '#bab6ac', { n: N_SOUTH, g: 30 });
    gc.rr(13 + fLeg, 30 + bob, 4, 10, PA, { n: N_SOUTH, g: 20 });
    gc.rr(12 + fLeg, 40 + bob, 6, 4, '#dedad0', { n: N_SOUTH, g: 32 });
    gc.ra(12 + fLeg, 43 + bob, 6, 1, '#32363e'); gc.ra(14 + fLeg, 41 + bob, 3, 1, '#b8322a');
    gc.rr(12, 16 + bob, 8, 2, SHL, { n: N_UP, g: 24 });
    gc.cyl(11, 17 + bob, 10, 12, [SHL, SH, SHD], { g: 24 });
    gc.ra(13, 22 + bob, 4, 1, SHF);
    gc.rr(11, 27 + bob, 10, 2, '#282930', { n: N_SOUTH, g: 55 });
    const armX = 14 + (stride > 0 ? -3 : stride < 0 ? 3 : 0);
    gc.rr(armX, 18 + bob, 4, 5, SHD, { n: N_SOUTH, g: 22 });
    gc.rr(armX, 23 + bob, 3, 6, PAL.skin0, { n: N_SOUTH, g: 26 });
    gc.rr(14, 14 + bob, 4, 3, PAL.skinSh, { n: N_SOUTH, g: 24 });
    // 侧脸圆颅轮廓 + 鼻梁
    gc.dome(15, 9 + bob, 5, 5.2, PAL.skin0, { g: 28 });
    gc.dome(16, 6 + bob, 5.4, 4, HAIR, { g: 45 });
    gc.ra(13, 3 + bob, 6, 1, HAIRH);
    gc.rr(17, 6 + bob, 4, 7, HAIR, { n: N_EAST, g: 42 });
    gc.ra(11, 9 + bob, 2, 2, '#14161c');
    gc.ra(9, 10 + bob, 2, 2, PAL.skin0); // 挺立鼻尖
    gc.ra(11, 13 + bob, 2, 1, PAL.skinSh);
  }
  return gc;
}

// 剥皮人 刘铮铮（32×48 写实壮硕微驼背体态、疤痕秃颅、深陷眼窝、血染皮围裙、腰间破布、强反光斩骨刀！）
function drawEnemySprite(dir, f) {
  const gc = new GCanvas(32, 48, 0, 24);
  const AP = '#741d1d', APL = '#902a2a', APD = '#481010';
  const PA = '#24252d', BOOT = '#121318';
  const stride = [0, 1, 0, -1][f % 4];
  const bob = (f % 2 === 1) ? -1 : 0;
  const knifeUp = (f === 1 || f === 3);

  gc.shadow(16, 45, 11.5, 3.6, 0.50);

  if (dir === 'down' || dir === 'up') {
    const ldy = stride > 0 ? 2 : stride < 0 ? -1 : 0;
    const rdy = stride < 0 ? 2 : stride > 0 ? -1 : 0;
    gc.rr(9, 32 + ldy, 6, 9, PA, { n: N_SOUTH, g: 24 });
    gc.rr(8, 40 + ldy, 7, 5, BOOT, { n: N_SOUTH, g: 72 });
    gc.rr(17, 32 + rdy, 6, 9, PA, { n: N_SOUTH, g: 24 });
    gc.rr(17, 40 + rdy, 7, 5, BOOT, { n: N_SOUTH, g: 72 });
    gc.rr(9, 29 + bob, 14, 4, PA, { n: N_SOUTH, g: 24 });

    // 粗壮双臂（肩峰圆厚、带血渍）
    gc.dome(7, 17 + bob, 3.2, 3.2, PAL.skin0, { g: 30 });
    gc.rr(4, 17 + bob, 4, 12, PAL.skin0, { n: N_WEST, g: 30 });
    gc.ra(5, 22 + bob, 2, 4, PAL.blood0);

    // 右持重型中式斩骨大菜刀（G=255 强冷钢镜面反光 + 滴血刃角！）
    gc.dome(25, 17 + bob, 3.2, 3.2, PAL.skin0, { g: 30 });
    if (!knifeUp) {
      gc.rr(24, 17 + bob, 4, 11, PAL.skin0, { n: N_EAST, g: 30 });
      gc.rr(25, 27 + bob, 4, 4, '#36241c', { n: N_SOUTH, g: 40 });
      gc.rr(25, 31 + bob, 6, 12, '#ccd6e0', { n: [0.55, 0.4, 0.73], g: 255 });
      gc.ra(25, 31 + bob, 2, 11, '#f4f8fc');
      gc.ra(27, 37 + bob, 3, 5, PAL.blood0);
      gc.px(29, 43 + bob, PAL.bloodHi, {});
    } else {
      gc.rr(24, 14 + bob, 4, 9, PAL.skin0, { n: N_EAST, g: 30 });
      gc.rr(25, 16 + bob, 4, 4, '#36241c', { n: N_SOUTH, g: 40 });
      gc.rr(25, 4 + bob, 6, 12, '#ccd6e0', { n: [0.55, 0.4, 0.73], g: 255 });
      gc.ra(25, 4 + bob, 2, 11, '#f4f8fc');
      gc.ra(27, 6 + bob, 3, 5, PAL.blood0);
    }

    if (dir === 'down') {
      // 厚实微耸斜方肌与裸胸
      gc.rr(10, 12 + bob, 12, 3, PAL.skinSh, { n: N_UP, g: 28 });
      gc.cyl(8, 14 + bob, 16, 7, [PAL.skinHi, PAL.skin0, PAL.skin0, PAL.skinSh], { g: 30 });
      gc.rr(10, 13 + bob, 2, 6, '#581616', { n: N_SOUTH, g: 30 });
      gc.rr(20, 13 + bob, 2, 6, '#581616', { n: N_SOUTH, g: 30 });
      // 湿润反光屠夫血围裙 + 左侧腰间耷拉的一条肮脏灰布
      gc.cyl(8, 19 + bob, 16, 15, [APL, AP, AP, APD], { g: 52 });
      gc.rr(9, 28 + bob, 3, 7, '#8a8274', { n: N_WEST, g: 22 });
      gc.ra(10, 32 + bob, 2, 3, PAL.blood0);
      gc.rr(11, 22 + bob, 4, 5, PAL.blood0, { n: N_SOUTH, g: 135 });
      gc.rr(17, 25 + bob, 5, 6, PAL.blood1, { n: N_SOUTH, g: 140 });
      gc.ra(13, 29 + bob, 3, 3, PAL.bloodHi);
      // 略向前压低的疤痕光头（驼背压迫感！）
      gc.dome(16, 8 + bob, 6, 5.2, PAL.skin0, { g: 48 });
      gc.ra(10, 6 + bob, 2, 4, '#362a20'); gc.ra(20, 6 + bob, 2, 4, '#362a20'); // 稀疏鬓发
      gc.line(18, 4 + bob, 20, 7 + bob, '#6e2824', { n: N_SOUTH, g: 35 }); // 额角刀疤
      gc.ra(11, 7 + bob, 10, 2, '#684c3c'); // 深陷眉骨阴影
      gc.ra(12, 9 + bob, 2, 2, '#0a0a0c'); gc.ra(18, 9 + bob, 2, 2, '#0a0a0c');
      gc.px(13, 9 + bob, '#c84038', { e: 88, g: 120 }); gc.px(19, 9 + bob, '#c84038', { e: 88, g: 120 });
      gc.ra(14, 12 + bob, 4, 1, '#543226');
      gc.ra(19, 11 + bob, 2, 2, PAL.blood0);
    } else {
      gc.rr(10, 12 + bob, 12, 3, PAL.skinSh, { n: N_UP, g: 28 });
      gc.cyl(8, 14 + bob, 16, 17, [PAL.skinHi, PAL.skin0, PAL.skin0, PAL.skinSh], { g: 30 });
      gc.line(10, 14 + bob, 21, 27 + bob, '#581616', { n: N_SOUTH, g: 28 });
      gc.line(21, 14 + bob, 10, 27 + bob, '#581616', { n: N_SOUTH, g: 28 });
      gc.rr(8, 27 + bob, 16, 2, '#581616', { n: N_SOUTH, g: 28 });
      gc.ra(15, 16 + bob, 2, 9, PAL.skinSh);
      gc.dome(16, 8 + bob, 6, 5.2, PAL.skin0, { g: 42 });
      gc.ra(10, 6 + bob, 2, 4, '#362a20'); gc.ra(20, 6 + bob, 2, 4, '#362a20');
    }
  } else {
    // 侧身（微驼背前倾压迫感！）
    const fLeg = stride > 0 ? -3 : stride < 0 ? 3 : 0;
    const bLeg = -fLeg;
    gc.rr(14 + bLeg, 31 + bob, 6, 10, '#1c1d24', { n: N_SOUTH, g: 24 });
    gc.rr(12 + bLeg, 40 + bob, 7, 5, BOOT, { n: N_SOUTH, g: 72 });
    gc.rr(12 + fLeg, 31 + bob, 6, 10, PA, { n: N_SOUTH, g: 24 });
    gc.rr(10 + fLeg, 40 + bob, 7, 5, BOOT, { n: N_SOUTH, g: 72 });
    gc.cyl(10, 13 + bob, 12, 17, [PAL.skinHi, PAL.skin0, PAL.skinSh], { g: 30 });
    gc.rr(9, 20 + bob, 7, 13, AP, { n: N_WEST, g: 52 });
    gc.ra(10, 24 + bob, 4, 4, PAL.blood0);
    const ky = knifeUp ? 16 + bob : 23 + bob;
    gc.rr(9, 16 + bob, 5, 7, PAL.skin0, { n: N_SOUTH, g: 30 });
    gc.rr(7, ky, 4, 3, '#2a201c', { n: N_SOUTH, g: 40 });
    gc.rr(0, ky - 1, 7, 3, '#d2dce6', { n: [-0.5, 0.4, 0.76], g: 252 });
    gc.ra(0, ky - 1, 7, 1, '#f4f8fc');
    gc.ra(1, ky + 1, 3, 1, PAL.blood0);
    // 前探侧秃头
    gc.dome(14, 8 + bob, 5.8, 5.2, PAL.skin0, { g: 42 });
    gc.ra(17, 6 + bob, 3, 5, '#362a20');
    gc.ra(9, 9 + bob, 2, 2, '#0a0a0c');
    gc.px(10, 9 + bob, '#c84038', { e: 85, g: 120 });
  }
  return gc;
}

/* ============================================================================
   4. HUD 道具图标（14×14）与警觉眼睛（16×16）
   ============================================================================ */
function makeIcon(w, h, fn) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  fn(g);
  return c;
}
function rr2(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }

const ICONS = {
  i_key: g => {
    g.fillStyle = '#e4bc48'; g.beginPath(); g.arc(4, 7, 3, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(4, 7, 1.3, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'source-over';
    rr2(g, 3, 4, 2, 1, '#fff098');
    rr2(g, 7, 6, 6, 2, '#e4bc48'); rr2(g, 7, 6, 6, 1, '#fff098');
    rr2(g, 11, 8, 1, 3, '#b88e28'); rr2(g, 9, 8, 1, 2, '#b88e28');
  },
  i_roomkey: g => {
    rr2(g, 1, 4, 5, 6, '#b8bec6'); g.clearRect(2, 5, 3, 4);
    rr2(g, 1, 4, 5, 1, '#e0e6ee');
    rr2(g, 6, 6, 7, 2, '#b8bec6'); rr2(g, 6, 6, 7, 1, '#e0e6ee');
    rr2(g, 11, 8, 1, 3, '#7e848c'); rr2(g, 9, 8, 1, 2, '#7e848c');
  },
  i_food: g => {
    g.fillStyle = '#e6dec8'; g.beginPath(); g.arc(7, 8, 5, 0, Math.PI * 2); g.fill();
    rr2(g, 4, 4, 4, 2, '#f8f4e8');
    rr2(g, 6, 6, 2, 1, '#b8ae96'); rr2(g, 5, 5, 1, 1, '#c4baa2'); rr2(g, 8, 5, 1, 1, '#c4baa2');
  },
  i_drink: g => {
    rr2(g, 4, 2, 6, 11, '#c43e2c'); rr2(g, 4, 2, 6, 2, '#d8dde2');
    rr2(g, 4, 6, 6, 3, '#f0ead8'); rr2(g, 5, 7, 4, 1, '#c43e2c');
    rr2(g, 5, 4, 1, 8, '#e0644e');
  },
  i_plank: g => {
    for (let i = 0; i < 9; i++) {
      rr2(g, 2 + i, 10 - i, 2, 3, '#7a5434');
      rr2(g, 2 + i, 10 - i, 1, 1, '#a0724c');
    }
    rr2(g, 4, 9, 1, 1, '#1e2228'); rr2(g, 9, 4, 1, 1, '#1e2228');
  },
  i_cracker: g => {
    rr2(g, 4, 4, 6, 9, '#c42420'); rr2(g, 5, 4, 1, 9, '#e85838');
    rr2(g, 4, 4, 6, 1, '#e0c468'); rr2(g, 4, 8, 6, 1, '#8c1614');
    rr2(g, 7, 2, 1, 2, '#d8c070'); rr2(g, 8, 1, 2, 2, '#ffe06a');
  },
};

const OTHER_UI = {
  ui_eye: g => {
    rr2(g, 4, 5, 8, 6, '#d8d0b8');
    rr2(g, 3, 6, 10, 4, '#d8d0b8');
    rr2(g, 2, 7, 12, 2, '#d8d0b8');
    // 眼眶描边
    rr2(g, 4, 4, 8, 1, '#f0e8d0'); rr2(g, 4, 11, 8, 1, '#f0e8d0');
    rr2(g, 2, 5, 2, 1, '#f0e8d0'); rr2(g, 12, 5, 2, 1, '#f0e8d0');
    rr2(g, 2, 10, 2, 1, '#f0e8d0'); rr2(g, 12, 10, 2, 1, '#f0e8d0');
    g.fillStyle = '#a01e1c'; g.beginPath(); g.arc(8, 8, 2.8, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#0c0c10'; g.beginPath(); g.arc(8, 8, 1.3, 0, Math.PI * 2); g.fill();
    rr2(g, 6, 6, 1, 1, '#ffffff');
  },
};

export function buildSprites() {
  if (_built) return SPR;
  _built = true;
  resetSeed(19881107);

  for (const name in TILE_BUILDERS) {
    const gc = new GCanvas(32, 32);
    TILE_BUILDERS[name](gc);
    store(name, gc);
  }
  // 兼容旧别名
  SPR.t_door = SPR.t_door_0; SPR_N.t_door = SPR_N.t_door_0; SPR_M.t_door = SPR_M.t_door_0;
  SPR.t_doorClosed = SPR.t_doorClosed_0; SPR_N.t_doorClosed = SPR_N.t_doorClosed_0; SPR_M.t_doorClosed = SPR_M.t_doorClosed_0;

  for (const name in OBJECT_SPECS) {
    const [w, h, fn] = OBJECT_SPECS[name];
    const gc = new GCanvas(w, h);
    fn(gc);
    store(name, gc);
  }

  for (const dir of ['down', 'up', 'left']) {
    for (let f = 0; f < 4; f++) {
      const pg = drawPlayerSprite(dir, f);
      store('p_' + dir + f, pg);
      if (dir === 'left') store('p_right' + f, pg.flipH());

      const eg = drawEnemySprite(dir, f);
      store('e_' + dir + f, eg);
      if (dir === 'left') store('e_right' + f, eg.flipH());
    }
  }

  for (const name in ICONS) SPR[name] = makeIcon(14, 14, ICONS[name]);
  for (const name in OTHER_UI) SPR[name] = makeIcon(16, 16, OTHER_UI[name]);
  return SPR;
}
