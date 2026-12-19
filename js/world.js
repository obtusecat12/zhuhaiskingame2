// js/world.js — 《珠海剥皮人》深度重置：1980年代老式单位小区（72×50, 32px 瓦片）
// 建筑结构：一梯两户居民楼(A/B/C/D) + 筒子楼(E) + 沿街底商(小卖部/理发店/录像厅/烟酒)
//          + 中心院落(水泥乒乓球台/榕树石桌/晾衣架/车棚) + 门卫传达室 + 东侧小区大门
import { G, say, saveGame } from './state.js';
import { Audio } from './audio.js';
import { giveItem, inventory, ITEMS } from './items.js';

export const TS = 32;
export const MAPW = 72;
export const MAPH = 50;

// ---------------------------------------------------------------------------
// 瓦片枚举（含室内多种老式地坪：木地板/水磨石楼道/花砖/白瓷砖厨卫/院落青砖）
// ---------------------------------------------------------------------------
export const TILE = {
  VOID: 0,
  WALL: 1,
  WIN_LIT: 2,
  WIN_DARK: 3,
  SHUTTER: 4,
  ROAD: 5,
  SIDEWALK: 6,
  GRASS: 7,
  BUSH: 8,
  FLOOR: 9,        // 老式木地板（卧室/老屋）
  DOOR: 10,
  DOOR_LOCKED: 11,
  TRASH: 12,
  BOX: 13,
  CABINET: 14,
  MANHOLE: 15,
  PHONE: 16,
  GATE: 17,
  TERRAZZO: 18,    // 80年代水磨石（楼道/客厅/商店）
  KTILE: 19,       // 复古花砖/白瓷砖（厨卫/理发店/凶宅屠宰间）
  COURTYARD: 20,   // 水泥方砖/院落广场地坪
  LOW_WALL: 21,    // 矮红砖围墙/花坛边墙（挡人，不完全挡视线）
};

export const TILE_CHARS = {
  ' ': TILE.VOID,
  '#': TILE.WALL,
  'w': TILE.WIN_LIT,
  'u': TILE.WIN_DARK,
  'S': TILE.SHUTTER,
  '.': TILE.ROAD,
  ',': TILE.SIDEWALK,
  'g': TILE.GRASS,
  'B': TILE.BUSH,
  'f': TILE.FLOOR,
  'h': TILE.TERRAZZO,
  'k': TILE.KTILE,
  'c': TILE.COURTYARD,
  'r': TILE.LOW_WALL,
  'D': TILE.DOOR,
  'L': TILE.DOOR_LOCKED,
  'T': TILE.TRASH,
  'X': TILE.BOX,
  'C': TILE.CABINET,
  'M': TILE.MANHOLE,
  'P': TILE.PHONE,
  'G': TILE.GATE,
  'E': TILE.ROAD,
  '@': TILE.GRASS,
};

// ---------------------------------------------------------------------------
// 72×50 1980年代老式小区完整平面图（每行严格 72 字符）
// ---------------------------------------------------------------------------
function makeMap() {
  const g = Array.from({ length: MAPH }, () => Array(MAPW).fill('g'));
  const put = (x, y, ch) => { if (x >= 0 && y >= 0 && x < MAPW && y < MAPH) g[y][x] = ch; };
  const fill = (x0, y0, x1, y1, ch) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, ch);
  };
  const box = (x0, y0, x1, y1, wallCh, floorCh) => {
    fill(x0, y0, x1, y1, floorCh);
    for (let x = x0; x <= x1; x++) { put(x, y0, wallCh); put(x, y1, wallCh); }
    for (let y = y0; y <= y1; y++) { put(x0, y, wallCh); put(x1, y, wallCh); }
  };

  // 1) 外围院墙
  box(0, 0, MAPW - 1, MAPH - 1, '#', 'g');

  // 2) 北侧背巷服务通道 (y=1..2)、西巷(x=1)、东巷(x=70)
  fill(1, 1, 70, 2, 'c');
  fill(1, 3, 1, 48, 'g');
  fill(70, 3, 70, 48, 'c');
  fill(1, 47, 70, 48, 'g');

  // 3) 两条横向主干道（北主路 y=14..18，南主路 y=30..34）
  fill(1, 14, 70, 14, ',');
  fill(1, 15, 70, 17, '.');
  fill(1, 18, 70, 18, ',');

  fill(1, 30, 70, 30, ',');
  fill(1, 31, 70, 33, '.');
  fill(1, 34, 70, 34, ',');

  // 4) 纵向穿堂巷弄（连通北/中/南）
  fill(21, 1, 23, 48, 'c');
  fill(44, 1, 46, 14, 'c');
  fill(41, 18, 43, 30, 'c');
  fill(62, 18, 69, 24, 'c');
  fill(50, 34, 52, 48, 'c');
  fill(67, 34, 70, 48, 'c');
  // 保持两条主路连贯柏油
  fill(1, 15, 70, 17, '.');
  fill(1, 31, 70, 33, '.');

  // =========================================================================
  // A栋：1栋老式居民楼（非对称布局：西户宽、楼道偏东 x=12..13、西南角突出违建灶间！）
  // =========================================================================
  box(2, 3, 20, 13, '#', 'h');
  fill(3, 4, 10, 7, 'f');   // 西户北卧（较宽）
  fill(3, 8, 10, 12, 'h');  // 西户客厅
  fill(3, 9, 5, 12, 'k');   // 突出厨房瓷砖角
  fill(3, 7, 10, 7, '#'); put(8, 7, 'D');
  // 偏东楼道 (x=12..13)
  fill(11, 4, 11, 12, '#'); put(11, 9, 'D');
  fill(14, 4, 14, 12, '#'); put(14, 11, 'D');
  fill(12, 4, 13, 12, 'h');
  // 东户 102（紧凑单间+套间）
  fill(15, 4, 19, 6, 'f');
  fill(15, 7, 19, 12, 'h');
  fill(15, 6, 19, 6, '#'); put(17, 6, 'D');
  put(12, 13, 'D');
  put(12, 3, 'D');
  put(20, 10, 'D');
  for (const wx of [4, 7, 16, 19]) put(wx, 13, wx === 4 || wx === 16 ? 'w' : 'u');
  put(2, 6, 'w');
  put(3, 4, 'C'); put(9, 4, 'X'); put(19, 4, 'C'); put(18, 12, 'X'); put(15, 9, 'C');

  // =========================================================================
  // B栋：2栋封锁凶宅（退缩1格带阴森矮墙前院！y=2..12, 前院 y=13）
  // =========================================================================
  box(24, 2, 43, 12, '#', 'h');
  fill(24, 13, 43, 13, 'g'); // 荒草前院
  for (let x = 24; x <= 31; x++) put(x, 13, 'r');
  for (let x = 36; x <= 43; x++) put(x, 13, 'r');
  put(25, 13, 'B'); put(41, 13, 'B');
  fill(32, 3, 32, 11, '#'); put(32, 8, 'D');
  fill(35, 3, 35, 11, '#'); put(35, 10, 'D');
  fill(25, 3, 31, 11, 'k'); // 屠宰冲洗间
  fill(36, 3, 42, 6, 'f');
  fill(36, 7, 42, 11, 'h');
  fill(36, 6, 42, 6, '#'); put(39, 6, 'D');
  put(33, 12, 'L'); // 退缩凶宅铁锁门
  for (const wx of [26, 29, 37, 41]) put(wx, 12, wx === 29 ? 'w' : 'u');
  put(25, 3, 'C'); put(30, 10, 'X'); put(42, 3, 'C'); put(41, 10, 'X');

  // =========================================================================
  // 东北沿街底商群 (x=47..69, y=3..13)：错落门面（小卖部 + 理发店 + 录像厅）
  // =========================================================================
  box(47, 3, 69, 13, '#', 'h');
  fill(55, 4, 55, 12, '#');
  fill(62, 4, 62, 12, '#');
  // 1) 康宁副食小卖部 (x=48..54)
  fill(48, 4, 54, 12, 'h');
  put(49, 13, 'S'); put(50, 13, 'S'); put(51, 13, 'D'); put(53, 13, 'w');
  put(48, 5, 'X'); put(54, 5, 'X'); put(53, 4, 'C');
  put(51, 3, 'D');
  // 2) 红星理发店 (x=56..61)
  fill(56, 4, 61, 12, 'k');
  put(57, 13, 'w'); put(58, 13, 'D'); put(60, 13, 'w');
  put(61, 4, 'C'); put(56, 5, 'X');
  // 3) 百乐录像厅 (x=63..68)
  fill(63, 4, 68, 12, 'f');
  put(64, 13, 'S'); put(65, 13, 'D'); put(67, 13, 'w');
  put(68, 4, 'C'); put(63, 5, 'X'); put(66, 3, 'D');

  // =========================================================================
  // C栋：3栋老居民楼 + 西南角烟酒士多（楼道偏西 x=9..10，非对称格局）
  // =========================================================================
  box(2, 19, 20, 29, '#', 'h');
  fill(8, 20, 8, 28, '#'); put(8, 25, 'D');
  fill(11, 20, 11, 28, '#'); put(11, 26, 'D');
  fill(3, 20, 7, 23, 'f');
  fill(3, 24, 7, 28, 'h');
  fill(3, 23, 7, 23, '#'); put(5, 23, 'D');
  fill(12, 20, 19, 23, 'k');
  fill(12, 24, 19, 28, 'f');
  fill(12, 23, 19, 23, '#'); put(16, 23, 'D');
  put(9, 19, 'D'); put(10, 29, 'D'); // 南北门错开一格，更像真实穿楼过道！
  put(4, 29, 'S'); put(5, 29, 'S'); put(7, 29, 'w'); put(14, 29, 'w'); put(18, 29, 'u');
  put(5, 19, 'u'); put(15, 19, 'w');
  put(3, 20, 'C'); put(7, 21, 'X'); put(19, 27, 'C'); put(14, 21, 'X');

  // =========================================================================
  // 中心小区院落（彻底打破四角对称：西侧榕树石桌水池，东侧错落乒乓球台与不规则砖坪！）
  // =========================================================================
  fill(24, 19, 40, 29, 'g');
  // 不规则有机砖坪（西窄东宽、带拐角小径）
  fill(27, 21, 39, 28, 'c');
  fill(29, 19, 32, 21, 'c'); // 北出口偏西
  fill(34, 28, 36, 29, 'c'); // 南出口偏东（曲折穿院！）
  fill(24, 23, 27, 25, 'c'); // 西小巷口
  fill(39, 25, 40, 26, 'c'); // 东小巷口
  // 仅保留两处不对称破损老砖花坛边
  for (const [bx, by] of [[25,20],[26,20],[25,21],[38,20],[39,20],[25,28],[26,28]]) put(bx, by, 'r');
  // 自然错落的灌木丛
  for (const [bx, by] of [[24,20],[24,27],[40,21],[39,28],[28,20],[35,20],[27,28]]) put(bx, by, 'B');
  put(26, 27, 'T'); put(38, 21, 'X');

  // =========================================================================
  // D栋：4栋居民楼（东偏楼道 x=54..55，带东侧杂物外门）
  // =========================================================================
  box(44, 19, 61, 29, '#', 'h');
  fill(53, 20, 53, 28, '#'); put(53, 25, 'D');
  fill(56, 20, 56, 28, '#'); put(56, 22, 'D');
  fill(45, 20, 52, 23, 'f');
  fill(45, 24, 52, 28, 'h');
  fill(45, 23, 52, 23, '#'); put(49, 23, 'D');
  fill(57, 20, 60, 23, 'k');
  fill(57, 24, 60, 28, 'f');
  fill(57, 23, 60, 23, '#'); put(58, 23, 'D');
  put(54, 19, 'D'); put(55, 29, 'D');
  put(61, 26, 'D');
  put(46, 29, 'w'); put(50, 29, 'u'); put(59, 29, 'w');
  put(48, 19, 'w'); put(58, 19, 'u');
  put(45, 20, 'C'); put(51, 27, 'X'); put(60, 27, 'C'); put(57, 20, 'X');

  // =========================================================================
  // 门卫传达室 (x=64..69, y=25..29) — 紧邻东侧小区大门
  // =========================================================================
  box(64, 25, 69, 29, '#', 'h');
  put(64, 27, 'D');
  put(66, 29, 'w');
  put(68, 29, 'w');
  put(68, 26, 'X');

  // =========================================================================
  // 西南老树小公园（自然折线石径、残缺红砖矮墙、错落老树灌木）
  // =========================================================================
  fill(2, 35, 20, 47, 'g');
  // 有机折线小径（非死板十字）
  fill(6, 35, 7, 40, 'c');
  fill(7, 39, 10, 44, 'c');
  fill(10, 40, 20, 41, 'c');
  fill(15, 35, 16, 40, 'c');
  // 残缺不对称的公园矮砖墙
  for (let x = 2; x <= 4; x++) put(x, 35, 'r');
  for (let x = 9; x <= 13; x++) put(x, 35, 'r');
  for (let x = 18; x <= 20; x++) put(x, 35, 'r');
  for (const [bx, by] of [[3,38],[4,43],[12,37],[13,44],[18,37],[17,45],[9,46],[5,46]]) put(bx, by, 'B');
  put(10, 36, 'T'); put(16, 43, 'X'); put(4, 45, 'X');
  put(8, 43, '@');

  // =========================================================================
  // E栋：5栋80年代经典筒子楼 (x=24..49, y=35..45)
  // =========================================================================
  box(24, 35, 49, 45, '#', 'h');
  // 东西贯通长走廊 y=40（筒子楼标志结构！）
  fill(25, 40, 48, 40, 'h');
  put(24, 40, 'D'); // 西走廊门
  put(49, 40, 'D'); // 东走廊门
  put(36, 35, 'D'); // 北主入口
  // 北排 3 间房 (y=36..38，隔墙 y=39)
  fill(25, 39, 48, 39, '#');
  fill(32, 36, 32, 39, '#');
  fill(41, 36, 41, 39, '#');
  fill(25, 36, 31, 38, 'f'); put(28, 39, 'D'); // 501
  fill(33, 36, 40, 38, 'h'); put(36, 39, 'D'); // 中厅（连北门）
  fill(42, 36, 48, 38, 'f'); put(45, 39, 'D'); // 502
  // 南排 3 间房 (y=42..44，隔墙 y=41)
  fill(25, 41, 48, 41, '#');
  fill(32, 41, 32, 44, '#');
  fill(41, 41, 41, 44, '#');
  fill(25, 42, 31, 44, 'k'); put(28, 41, 'D'); // 公共灶间/杂物
  fill(33, 42, 40, 44, 'f'); put(36, 41, 'D'); // 503 牌室/客厅
  fill(42, 42, 48, 44, 'f'); put(45, 41, 'D'); // 504 卧室
  // 筒子楼南墙后门 + 窗户
  put(37, 45, 'D');
  for (const wx of [27, 30, 44, 47]) {
    put(wx, 35, wx === 27 || wx === 44 ? 'w' : 'u');
    put(wx, 45, wx === 30 || wx === 47 ? 'w' : 'u');
  }
  put(25, 36, 'C'); put(48, 36, 'X'); put(26, 44, 'X'); put(48, 44, 'C'); put(34, 44, 'C');

  // =========================================================================
  // 东南院坝广场 (x=53..66, y=35..46)
  // =========================================================================
  fill(53, 35, 66, 46, 'c');
  fill(53, 46, 66, 48, 'g');
  // 矮砖花坛与灌木
  for (const [bx, by] of [[54,46],[58,47],[63,46],[65,36]]) put(bx, by, 'B');
  put(58, 38, 'P'); // 东南公用电话亭（存档点 2）
  put(63, 41, 'X');
  put(55, 43, 'T');

  // =========================================================================
  // 街道互动点：电话亭 / 垃圾桶 / 井盖 / 东侧小区大门 / 敌人出生点
  // =========================================================================
  put(3, 18, 'P');    // 西北公用电话亭（存档点 1）
  // 垃圾桶（沿街人行道，绝不挡门）
  for (const [tx, ty] of [[6,14],[20,18],[46,14],[61,14],[8,30],[34,30],[48,34],[63,34]]) put(tx, ty, 'T');
  // 巷弄灌木（安全藏身）
  for (const [bx, by] of [[22,6],[22,11],[45,7],[42,22],[42,27],[51,38],[51,44],[68,42]]) put(bx, by, 'B');
  // 井盖（随机传送点，5 个覆盖全图）
  for (const [mx, my] of [[15,16],[54,16],[22,25],[38,32],[61,39]]) put(mx, my, 'M');
  // 剥皮人出生点（北主路东段，离西南出生点远）
  put(60, 16, 'E');
  // 东侧小区大铁门（通关出口，x=68 居中立门楼，门外 x=69..71 延伸至夜雾街道）
  put(68, 31, '#');
  put(68, 32, 'G');
  put(68, 33, '#');
  fill(69, 31, 71, 33, '.');
  put(69, 30, '#'); put(70, 30, '#'); put(71, 30, '#');
  put(69, 34, '#'); put(70, 34, '#'); put(71, 34, '#');

  return g.map(r => r.join(''));
}

export const MAP = makeMap();

// ---------------------------------------------------------------------------
// 路灯点位（高压钠灯：南北主路两侧 + 中心院落 + 西南公园 + 东南广场）
// 绝不放在任何门(D/L)的正门前格！
// ---------------------------------------------------------------------------
const LAMP_TILES = [
  [8, 14], [26, 14], [43, 14], [59, 18], [68, 14],
  [16, 18], [37, 18],
  [6, 30], [24, 30], [43, 30], [60, 30], [66, 30],
  [18, 34], [38, 34], [56, 34],
  [31, 22], [37, 23], [11, 41], [60, 42],
];

// ---------------------------------------------------------------------------
// 丰富的 1980 年代街景、招牌与室内家具布置（含发光属性与材质）
// ---------------------------------------------------------------------------
const DECOR_OBJECTS = [
  // === 沿街招牌（悬于商铺门面上方，自带氛围荧光/霓虹光！） ===
  { type: 'sign_shop',   tx: 50, ty: 13, solid: false, decor: true, light: { color: [1.0, 0.72, 0.32], r: 112, i: 0.80 } }, // 康宁小卖部
  { type: 'sign_barber', tx: 58, ty: 13, solid: false, decor: true, light: { color: [0.95, 0.88, 0.78], r: 100, i: 0.68 } }, // 红星理发
  { type: 'sign_video',  tx: 65, ty: 13, solid: false, decor: true, light: { color: [0.28, 0.72, 1.0], r: 125, i: 0.92 } }, // 百乐录像厅（蓝霓虹）
  { type: 'sign_tobacco',tx: 5,  ty: 29, solid: false, decor: true, light: { color: [0.42, 0.92, 0.56], r: 96, i: 0.65 } }, // 烟酒副食（绿灯箱）
  // 旋转理发灯柱（动画红白蓝灯柱！）
  { type: 'barber_pole', tx: 56, ty: 14, solid: true, light: { color: [1.0, 0.42, 0.58], r: 84, i: 0.72 } },

  // === 楼栋单元牌（1栋~5栋，贴合非对称门洞） ===
  { type: 'unit_sign', tx: 11, ty: 13, solid: false, decor: true, label: '1栋' },
  { type: 'unit_sign', tx: 32, ty: 12, solid: false, decor: true, label: '2栋' },
  { type: 'unit_sign', tx: 9,  ty: 29, solid: false, decor: true, label: '3栋' },
  { type: 'unit_sign', tx: 54, ty: 29, solid: false, decor: true, label: '4栋' },
  { type: 'unit_sign', tx: 35, ty: 35, solid: false, decor: true, label: '5栋' },

  // === 80年代红底白字文明标语铁牌 + 空调外机 ===
  { type: 'slogan', tx: 13, ty: 29, solid: false, decor: true },
  { type: 'slogan', tx: 27, ty: 12, solid: false, decor: true },
  { type: 'ac_unit', tx: 6,  ty: 13, solid: false, decor: true },
  { type: 'ac_unit', tx: 19, ty: 13, solid: false, decor: true },
  { type: 'ac_unit', tx: 11, ty: 29, solid: false, decor: true },
  { type: 'ac_unit', tx: 57, ty: 29, solid: false, decor: true },

  // === 蓝白遮雨棚 / 喷绘广告牌 ===
  { type: 'awning', tx: 4,  ty: 13, solid: false, decor: true },
  { type: 'awning', tx: 16, ty: 13, solid: false, decor: true },
  { type: 'awning', tx: 7,  ty: 29, solid: false, decor: true },
  { type: 'awning', tx: 14, ty: 29, solid: false, decor: true },
  { type: 'awning', tx: 46, ty: 29, solid: false, decor: true },
  { type: 'awning', tx: 59, ty: 29, solid: false, decor: true },
  { type: 'awning', tx: 27, ty: 35, solid: false, decor: true },
  { type: 'awning', tx: 44, ty: 35, solid: false, decor: true },

  { type: 'billboard', tx: 18, ty: 13, solid: false, decor: true },
  { type: 'billboard', tx: 39, ty: 12, solid: false, decor: true },
  { type: 'billboard', tx: 17, ty: 29, solid: false, decor: true },
  { type: 'billboard', tx: 49, ty: 29, solid: false, decor: true },
  { type: 'billboard', tx: 32, ty: 35, solid: false, decor: true },

  // 绿铁皮信报箱
  { type: 'mailbox', tx: 65, ty: 29, solid: false, decor: true },
  { type: 'mailbox', tx: 14, ty: 13, solid: false, decor: true },
  { type: 'mailbox', tx: 12, ty: 29, solid: false, decor: true },

  // === 小区宣传玻璃公告栏（带灯管照明） ===
  { type: 'board', tx: 48, ty: 18, solid: true, light: { color: [1.0, 0.88, 0.58], r: 90, i: 0.65 } },
  { type: 'board', tx: 29, ty: 30, solid: true, light: { color: [1.0, 0.88, 0.58], r: 90, i: 0.65 } },
  { type: 'board', tx: 12, ty: 36, solid: true, light: { color: [1.0, 0.86, 0.54], r: 88, i: 0.62 } },

  // === 电线杆（含架空电线连接） ===
  { type: 'pole', tx: 19, ty: 14, solid: true },
  { type: 'pole', tx: 47, ty: 14, solid: true },
  { type: 'pole', tx: 20, ty: 30, solid: true },
  { type: 'pole', tx: 50, ty: 30, solid: true },
  { type: 'pole', tx: 66, ty: 18, solid: true },

  // === 半掩铁栅栏门 ===
  { type: 'fencegate', tx: 21, ty: 9,  solid: true },
  { type: 'fencegate', tx: 44, ty: 8,  solid: true },
  { type: 'fencegate', tx: 41, ty: 23, solid: true },

  // === 写实烟火气街景道具（三轮板车 / 夜宵纳凉桌 / 蜂窝煤堆 / 垃圾袋 / 花盆 / 扫帚 / 排水篦） ===
  { type: 'tricycle',    tx: 48, ty: 15, solid: true },  // 锈蚀老式货运三轮板车停在路边！
  { type: 'tricycle',    tx: 14, ty: 33, solid: true },
  { type: 'stall_table', tx: 53, ty: 14, solid: true },  // 小卖部外摆木折桌+红塑料凳+啤酒瓶
  { type: 'water_tap',   tx: 28, ty: 22, solid: true },  // 大院公共水龙头与青苔水泥水池！
  { type: 'coal_pile',   tx: 10, ty: 14, solid: false }, // 楼门口蜂窝煤垛
  { type: 'coal_pile',   tx: 13, ty: 30, solid: false },
  { type: 'coal_pile',   tx: 34, ty: 36, solid: false },
  { type: 'trash_bags',  tx: 7,  ty: 14, solid: false }, // 垃圾桶旁凌乱黑红垃圾袋
  { type: 'trash_bags',  tx: 62, ty: 14, solid: false },
  { type: 'trash_bags',  tx: 34, ty: 13, solid: false }, // 凶宅前院发臭垃圾袋
  { type: 'trash_bags',  tx: 9,  ty: 30, solid: false },
  { type: 'clutter_pots',tx: 55, ty: 14, solid: false }, // 理发店门口瓦盆绿植
  { type: 'clutter_pots',tx: 15, ty: 14, solid: false },
  { type: 'clutter_pots',tx: 27, ty: 27, solid: false },
  { type: 'clutter_pots',tx: 63, ty: 30, solid: false },
  { type: 'clutter_pots',tx: 6,  ty: 36, solid: false },
  { type: 'bamboo_broom',tx: 59, ty: 14, solid: false }, // 斜靠墙边的竹扫帚与簸箕
  { type: 'bamboo_broom',tx: 64, ty: 30, solid: false },
  { type: 'bamboo_broom',tx: 13, ty: 12, solid: false },
  // 路边铸铁排水雨水篦子
  { type: 'drain', tx: 12, ty: 15, solid: false, ground: true },
  { type: 'drain', tx: 46, ty: 15, solid: false, ground: true },
  { type: 'drain', tx: 61, ty: 15, solid: false, ground: true },
  { type: 'drain', tx: 23, ty: 31, solid: false, ground: true },
  { type: 'drain', tx: 54, ty: 31, solid: false, ground: true },

  // === 中心院落 & 公园非对称错落地标 ===
  { type: 'pingpong',    tx: 35, ty: 25, solid: true },  // 水泥乒乓球台偏东南错落摆放！
  { type: 'stone_table', tx: 29, ty: 25, solid: true },  // 大榕树下的石桌石凳
  { type: 'stone_table', tx: 10, ty: 42, solid: true },  // 公园石桌
  { type: 'clothesline', tx: 33, ty: 21, solid: false }, // 斜错位晾衣竹竿与床单
  { type: 'clothesline', tx: 57, ty: 43, solid: false },
  // 热带大榕树（不规则偏置）
  { type: 'tree', tx: 26, ty: 23, solid: true },
  { type: 'tree', tx: 39, ty: 22, solid: true },
  { type: 'tree', tx: 4,  ty: 39, solid: true },
  { type: 'tree', tx: 17, ty: 42, solid: true },
  { type: 'tree', tx: 11, ty: 46, solid: true },
  { type: 'tree', tx: 63, ty: 45, solid: true },
  // 有顶自行车棚 + 散停的凤凰二八大杠
  { type: 'bike_shed', tx: 65, ty: 20, solid: false, decor: true },
  { type: 'bike', tx: 64, ty: 21, solid: false },
  { type: 'bike', tx: 66, ty: 21, solid: false },
  { type: 'bike', tx: 68, ty: 21, solid: false },
  { type: 'bike', tx: 37, ty: 27, solid: false },
  { type: 'bike', tx: 12, ty: 6,  solid: false },
  { type: 'bike', tx: 6,  ty: 42, solid: false }, // 公园树旁停放的旧单车

  // === 室外雨水洼（高光泽映射路灯与霓虹倒影） ===
  { type: 'puddle', tx: 10, ty: 16, solid: false, ground: true },
  { type: 'puddle', tx: 28, ty: 16, solid: false, ground: true },
  { type: 'puddle', tx: 50, ty: 15, solid: false, ground: true },
  { type: 'puddle', tx: 56, ty: 15, solid: false, ground: true },
  { type: 'puddle', tx: 59, ty: 16, solid: false, ground: true },
  { type: 'puddle', tx: 64, ty: 15, solid: false, ground: true },
  { type: 'puddle', tx: 8,  ty: 32, solid: false, ground: true },
  { type: 'puddle', tx: 27, ty: 32, solid: false, ground: true },
  { type: 'puddle', tx: 45, ty: 32, solid: false, ground: true },
  { type: 'puddle', tx: 64, ty: 32, solid: false, ground: true },
  { type: 'puddle', tx: 66, ty: 31, solid: false, ground: true },
  { type: 'puddle', tx: 29, ty: 23, solid: false, ground: true }, // 公共水龙头下积水洼！
  { type: 'puddle', tx: 8,  ty: 40, solid: false, ground: true },
  { type: 'puddle', tx: 59, ty: 40, solid: false, ground: true },

  // === 室内完整非对称 1980 年代家具 + 居家烟火杂物 ===
  // --- A栋 101 ---
  { type: 'bed',      tx: 5,  ty: 4, solid: true },
  { type: 'slippers_mat', tx: 6, ty: 6, solid: false, ground: true }, // 床边草席与蓝拖鞋
  { type: 'desk_lamp',tx: 9,  ty: 4, solid: true, light: { color: [1.0, 0.80, 0.42], r: 78, i: 0.72 } },
  { type: 'stove',    tx: 4,  ty: 9, solid: true },
  { type: 'coal_pile',tx: 3,  ty: 12, solid: false },
  { type: 'sink',     tx: 3,  ty: 10, solid: true },
  { type: 'table',    tx: 8,  ty: 10, solid: true },
  { type: 'tv',       tx: 6,  ty: 12, solid: true, light: { color: [0.42, 0.78, 1.0], r: 74, i: 0.62, tv: true } },
  { type: 'fan',      tx: 10, ty: 11, solid: false },
  // --- A栋 102 ---
  { type: 'bed',      tx: 16, ty: 4, solid: true },
  { type: 'sewing',   tx: 18, ty: 4, solid: true },
  { type: 'mahjong',  tx: 17, ty: 9, solid: true },
  { type: 'bookshelf',tx: 19, ty: 7, solid: true },
  { type: 'hall_light', tx: 12, ty: 6, solid: false, decor: true, light: { color: [0.95, 0.84, 0.52], r: 76, i: 0.48 } },

  // --- B栋（刘铮铮退缩老巢：惊悚环境叙事！） ---
  { type: 'butcher_table', tx: 28, ty: 6, solid: true },
  { type: 'sink',     tx: 26, ty: 3, solid: true },
  { type: 'blood_stain', tx: 28, ty: 8, solid: false, ground: true },
  { type: 'blood_stain', tx: 30, ty: 5, solid: false, ground: true },
  { type: 'blood_stain', tx: 33, ty: 9, solid: false, ground: true },
  { type: 'bed',      tx: 37, ty: 3, solid: true },
  { type: 'desk_lamp',tx: 40, ty: 3, solid: true, light: { color: [1.0, 0.34, 0.28], r: 84, i: 0.70 } },
  { type: 'table',    tx: 38, ty: 9, solid: true },
  { type: 'hall_light', tx: 33, ty: 5, solid: false, decor: true, light: { color: [0.95, 0.38, 0.32], r: 74, i: 0.46 } },

  // --- 沿街底商内部 ---
  { type: 'counter',  tx: 50, ty: 8, solid: true },
  { type: 'counter',  tx: 52, ty: 8, solid: true },
  { type: 'crates',   tx: 49, ty: 5, solid: true },
  { type: 'shelf',    tx: 51, ty: 4, solid: true },
  { type: 'hall_light', tx: 51, ty: 9, solid: false, decor: true, light: { color: [0.92, 0.96, 1.0], r: 95, i: 0.65 } },
  { type: 'barber_chair', tx: 57, ty: 7, solid: true },
  { type: 'barber_chair', tx: 60, ty: 8, solid: true }, // 微微错开不死板对齐
  { type: 'sink',     tx: 58, ty: 4, solid: true },
  { type: 'hall_light', tx: 58, ty: 8, solid: false, decor: true, light: { color: [1.0, 0.92, 0.76], r: 88, i: 0.60 } },
  { type: 'tv',       tx: 65, ty: 5, solid: true, light: { color: [0.36, 0.72, 1.0], r: 98, i: 0.82, tv: true } },
  { type: 'bench',    tx: 64, ty: 8, solid: true },
  { type: 'bench',    tx: 66, ty: 8, solid: true },
  { type: 'bench',    tx: 64, ty: 10, solid: true },
  { type: 'bench',    tx: 66, ty: 10, solid: true },

  // --- C栋 ---
  { type: 'bed',      tx: 5,  ty: 20, solid: true },
  { type: 'slippers_mat', tx: 5, ty: 22, solid: false, ground: true },
  { type: 'sofa',     tx: 4,  ty: 25, solid: true },
  { type: 'table',    tx: 6,  ty: 26, solid: true },
  { type: 'tv',       tx: 7,  ty: 28, solid: true, light: { color: [0.42, 0.78, 1.0], r: 70, i: 0.56, tv: true } },
  { type: 'stove',    tx: 16, ty: 20, solid: true },
  { type: 'sink',     tx: 18, ty: 20, solid: true },
  { type: 'mahjong',  tx: 15, ty: 26, solid: true },
  { type: 'fan',      tx: 18, ty: 25, solid: false },
  { type: 'hall_light', tx: 9,  ty: 23, solid: false, decor: true, light: { color: [0.95, 0.84, 0.52], r: 72, i: 0.45 } },

  // --- D栋 ---
  { type: 'bed',      tx: 47, ty: 20, solid: true },
  { type: 'bookshelf',tx: 51, ty: 20, solid: true },
  { type: 'desk_lamp',tx: 46, ty: 25, solid: true, light: { color: [1.0, 0.82, 0.46], r: 78, i: 0.68 } },
  { type: 'sewing',   tx: 49, ty: 27, solid: true },
  { type: 'stove',    tx: 58, ty: 20, solid: true },
  { type: 'sink',     tx: 60, ty: 20, solid: true },
  { type: 'table',    tx: 58, ty: 26, solid: true },
  { type: 'tv',       tx: 59, ty: 24, solid: true, light: { color: [0.42, 0.78, 1.0], r: 68, i: 0.55, tv: true } },
  { type: 'hall_light', tx: 54, ty: 23, solid: false, decor: true, light: { color: [0.95, 0.84, 0.52], r: 72, i: 0.45 } },

  // --- 门卫传达室 ---
  { type: 'desk_lamp',tx: 66, ty: 26, solid: true, light: { color: [1.0, 0.84, 0.48], r: 85, i: 0.78 } },
  { type: 'table',    tx: 67, ty: 28, solid: true },

  // --- E栋 筒子楼 ---
  { type: 'bed',      tx: 27, ty: 36, solid: true },
  { type: 'slippers_mat', tx: 27, ty: 38, solid: false, ground: true },
  { type: 'desk_lamp',tx: 30, ty: 36, solid: true, light: { color: [1.0, 0.80, 0.44], r: 72, i: 0.65 } },
  { type: 'table',    tx: 44, ty: 36, solid: true },
  { type: 'tv',       tx: 46, ty: 36, solid: true, light: { color: [0.42, 0.78, 1.0], r: 70, i: 0.54, tv: true } },
  { type: 'stove',    tx: 27, ty: 43, solid: true },
  { type: 'sink',     tx: 30, ty: 43, solid: true },
  { type: 'mahjong',  tx: 37, ty: 43, solid: true },
  { type: 'fan',      tx: 39, ty: 42, solid: false },
  { type: 'bed',      tx: 44, ty: 43, solid: true },
  { type: 'bookshelf',tx: 46, ty: 43, solid: true },
  { type: 'hall_light', tx: 31, ty: 40, solid: false, decor: true, light: { color: [0.92, 0.85, 0.56], r: 76, i: 0.44 } },
  { type: 'hall_light', tx: 42, ty: 40, solid: false, decor: true, light: { color: [0.92, 0.85, 0.56], r: 76, i: 0.44 } },
];

// 房间矩形列表
const ROOMS = [
  { x: 2,  y: 3,  w: 19, h: 11 }, // A栋
  { x: 24, y: 2,  w: 20, h: 11 }, // B栋（退缩上锁）
  { x: 47, y: 3,  w: 23, h: 11 }, // 沿街商铺
  { x: 2,  y: 19, w: 19, h: 11 }, // C栋
  { x: 44, y: 19, w: 18, h: 11 }, // D栋
  { x: 64, y: 25, w: 6,  h: 5  }, // 传达室
  { x: 24, y: 35, w: 26, h: 11 }, // E栋筒子楼
];

// B栋为上锁楼：3 把大门钥匙绝不投进此区域，保证 100% 可通关
const LOCKED_RECTS = [{ x: 24, y: 2, w: 20, h: 11 }];

function coordHash(tx, ty) {
  let h = (Math.imul(tx, 374761393) + Math.imul(ty, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

const OBJ_CHARS = { T: 'trash', X: 'box', C: 'cabinet', M: 'manhole', P: 'phone', G: 'gate' };
const SOLID_TILES = new Set([
  TILE.VOID, TILE.WALL, TILE.WIN_LIT, TILE.WIN_DARK,
  TILE.SHUTTER, TILE.DOOR_LOCKED, TILE.LOW_WALL,
]);
const SIGHT_BLOCK_TILES = new Set([
  TILE.VOID, TILE.WALL, TILE.WIN_LIT, TILE.WIN_DARK,
  TILE.SHUTTER, TILE.DOOR_LOCKED,
]);
const SIGHT_OBJ_TYPES = new Set(['cabinet', 'phone', 'gate', 'bookshelf', 'tree']);
const INTERACT_TYPES = new Set(['trash', 'box', 'cabinet', 'manhole', 'phone', 'gate', 'doorL', 'door']);
const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

const OUTDOOR_SET = new Set([TILE.ROAD, TILE.SIDEWALK, TILE.GRASS, TILE.BUSH, TILE.COURTYARD]);
const INDOOR_SET = new Set([TILE.FLOOR, TILE.TERRAZZO, TILE.KTILE]);

function groundUnder(getCh, tx, ty) {
  let best = TILE.SIDEWALK, score = -1;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const ch = getCh(tx + dx, ty + dy);
    let id = 0, s = 0;
    if (ch === 'k') { id = TILE.KTILE; s = 7; }
    else if (ch === 'h') { id = TILE.TERRAZZO; s = 6; }
    else if (ch === 'f') { id = TILE.FLOOR; s = 5; }
    else if (ch === ',') { id = TILE.SIDEWALK; s = 4; }
    else if (ch === 'c') { id = TILE.COURTYARD; s = 4; }
    else if (ch === '.' || ch === 'M' || ch === 'E') { id = TILE.ROAD; s = 3; }
    else if (ch === 'g' || ch === 'B' || ch === '@') { id = TILE.GRASS; s = 2; }
    if (s > score) { score = s; best = id; }
  }
  return best;
}

// ---------------------------------------------------------------------------
// 7 栋建筑的多层立面与三态遮挡切层定义：
//   - full     : 户外正常态，显示完整 2F~5F 竖条黑缝马赛克立面 + 屋顶女儿墙/水箱 + 封闭1层顶盖
//   - behind   : 玩家走到该栋楼北侧马路/巷弄，隐去该栋 2F+ 高层避免挡路，但保持1层顶盖封闭不露内部！
//   - interior : 玩家进入该栋建筑内部，整栋隐去 2F+ 与 1层顶盖，完整露出1层室内房间与正透视家具！
// ---------------------------------------------------------------------------
export const BUILDINGS = [
  { id: 'A', label: '1栋居民楼',   x0: 2,  y0: 3,  x1: 20, y1: 13, stories: 4, facadeH: 96,  hasRoofTank: true,  facadeOff: 0 },
  { id: 'B', label: '2栋封锁凶宅', x0: 24, y0: 2,  x1: 43, y1: 12, stories: 4, facadeH: 96,  hasRoofTank: true,  facadeOff: 128 },
  { id: 'S', label: '沿街二层底商', x0: 47, y0: 3,  x1: 69, y1: 13, stories: 2, facadeH: 48,  hasRoofTank: false, facadeOff: 224 },
  { id: 'C', label: '3栋居民楼',   x0: 2,  y0: 19, x1: 20, y1: 29, stories: 5, facadeH: 128, hasRoofTank: true,  facadeOff: 64 },
  { id: 'D', label: '4栋居民楼',   x0: 44, y0: 19, x1: 61, y1: 29, stories: 5, facadeH: 128, hasRoofTank: true,  facadeOff: 192 },
  { id: 'G', label: '门卫传达室',  x0: 64, y0: 25, x1: 69, y1: 29, stories: 1, facadeH: 0,   hasRoofTank: false, facadeOff: 0 },
  { id: 'E', label: '5栋筒子楼',   x0: 24, y0: 35, x1: 49, y1: 45, stories: 4, facadeH: 96,  hasRoofTank: true,  facadeOff: 256 },
];

// ---------------------------------------------------------------------------
// buildWorld：解析 72×50 地图，生成所有建筑上下文、物件与光源
// ---------------------------------------------------------------------------
export function buildWorld(G) {
  const tiles = new Uint8Array(MAPW * MAPH);
  const grid = new Array(MAPW * MAPH).fill(null);
  const objects = [], lamps = [], windows = [], manholes = [], bushes = [], decorLights = [];
  let playerSpawn = null, enemySpawn = null, gateObj = null;

  const getCh = (tx, ty) => (tx < 0 || ty < 0 || tx >= MAPW || ty >= MAPH) ? ' ' : MAP[ty][tx];

  for (let ty = 0; ty < MAPH; ty++) {
    for (let tx = 0; tx < MAPW; tx++) {
      const ch = MAP[ty][tx], idx = ty * MAPW + tx;
      const px = tx * TS + TS / 2, py = ty * TS + TS / 2;
      if (ch === '@') { tiles[idx] = TILE.GRASS; playerSpawn = { x: px, y: py, tx, ty }; continue; }
      if (ch === 'E') { tiles[idx] = TILE.ROAD;  enemySpawn  = { x: px, y: py, tx, ty }; continue; }
      if (OBJ_CHARS[ch]) {
        tiles[idx] = groundUnder(getCh, tx, ty);
        const o = {
          id: OBJ_CHARS[ch] + '_' + tx + '_' + ty,
          type: OBJ_CHARS[ch],
          tx, ty, x: px, y: py,
          solid: ch !== 'M',
        };
        objects.push(o); grid[idx] = o;
        if (o.type === 'manhole') manholes.push(o);
        if (o.type === 'gate') gateObj = o;
        if (o.type === 'phone') {
          decorLights.push({
            x: px, y: py - 10, tx, ty,
            color: [0.88, 1.0, 0.78], r: 78, i: 0.68, kind: 'phone',
          });
        }
        continue;
      }
      tiles[idx] = TILE_CHARS[ch] !== undefined ? TILE_CHARS[ch] : TILE.VOID;
      if (ch === 'w') {
        windows.push({ x: px, y: py, tx, ty });
      } else if (ch === 'B') {
        bushes.push({ x: px, y: py, tx, ty });
      } else if (ch === 'D') {
        let entrance = false;
        for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nc = getCh(tx + d[0], ty + d[1]);
          if (nc === ',' || nc === '.' || nc === 'g' || nc === 'B' || nc === 'c') { entrance = true; break; }
        }
        const o = {
          id: 'door_' + tx + '_' + ty, type: 'door', tx, ty, x: px, y: py,
          open: !entrance, solid: entrance,
          variant: coordHash(tx, ty) % 3,
        };
        objects.push(o); grid[idx] = o;
      } else if (ch === 'L') {
        const o = {
          id: 'doorL_' + tx + '_' + ty, type: 'doorL', tx, ty, x: px, y: py, solid: true,
          variant: coordHash(tx, ty) % 3,
        };
        objects.push(o); grid[idx] = o;
      }
    }
  }

  // 上下文墙面分类（让 3/4 透视外墙、屋顶女儿墙、室内绿墙裙自动区分！）
  // wallKind: 0=屋顶女儿墙顶面, 1=临街小白砖外墙, 2=室内80年代绿墙裙墙面, 3=小广告外墙(1..3 via wallVar)
  const wallKind = new Uint8Array(MAPW * MAPH);
  const wallVar = new Uint8Array(MAPW * MAPH);
  for (let ty = 0; ty < MAPH; ty++) {
    for (let tx = 0; tx < MAPW; tx++) {
      const idx = ty * MAPW + tx;
      const t = tiles[idx];
      if (t !== TILE.WALL) continue;
      const south = (ty + 1 < MAPH) ? tiles[(ty + 1) * MAPW + tx] : TILE.VOID;
      const north = (ty - 1 >= 0) ? tiles[(ty - 1) * MAPW + tx] : TILE.VOID;
      if (INDOOR_SET.has(south)) {
        wallKind[idx] = 2; // 室内南向墙面（绿墙裙 + 奖状/挂历变体）
        const h = coordHash(tx, ty);
        wallVar[idx] = (h % 100 < 22) ? (1 + ((h >>> 8) % 3)) : 0;
      } else if (OUTDOOR_SET.has(south) || south === TILE.DOOR || south === TILE.DOOR_LOCKED) {
        wallKind[idx] = 1; // 室外南向白瓷砖立面
        const h = coordHash(tx, ty);
        wallVar[idx] = (h % 100 < 28) ? (1 + ((h >>> 8) % 3)) : 0;
      } else if (OUTDOOR_SET.has(north) && ty > 0) {
        wallKind[idx] = 0; // 北墙顶压顶
      } else {
        wallKind[idx] = 0; // 侧墙/屋顶女儿墙压顶
      }
    }
  }

  // 路灯对象
  for (const [tx, ty] of LAMP_TILES) {
    if (grid[ty * MAPW + tx]) continue; // 避免覆盖已有互动点
    const h = coordHash(tx, ty);
    const o = {
      id: 'lamp_' + tx + '_' + ty, type: 'lamp', tx, ty,
      x: tx * TS + TS / 2, y: ty * TS + TS / 2, solid: true,
      phase: (h % 628) / 100, flicker: 0,
    };
    objects.push(o); grid[ty * MAPW + tx] = o;
    lamps.push({ x: o.x, y: o.y - 10, tx, ty, phase: o.phase });
  }

  // 街景、招牌与室内家具
  for (const d of DECOR_OBJECTS) {
    const idx = d.ty * MAPW + d.tx;
    if (!d.decor && !d.ground && grid[idx]) continue; // 绝不覆盖已有门/柜/容器
    const o = {
      id: d.type + '_' + d.tx + '_' + d.ty,
      x: d.tx * TS + TS / 2,
      y: d.ty * TS + TS / 2,
      ...d,
    };
    objects.push(o);
    if (!d.decor && !d.ground && d.solid) grid[idx] = o;
    if (d.light) {
      decorLights.push({
        x: o.x,
        y: d.type.startsWith('sign_') ? o.y + 8 : o.y - 4,
        tx: d.tx, ty: d.ty,
        color: d.light.color,
        r: d.light.r,
        i: d.light.i,
        tv: !!d.light.tv,
        kind: d.type,
        phase: (coordHash(d.tx, d.ty) % 628) / 100,
      });
    }
  }

  // 东侧大门招牌顶灯（温暖微弱照明指引逃生方向）
  if (gateObj) {
    decorLights.push({
      x: gateObj.x - 16, y: gateObj.y, tx: gateObj.tx, ty: gateObj.ty,
      color: [1.0, 0.78, 0.42], r: 105, i: 0.65, kind: 'gate', phase: 0.7,
    });
  }

  const world = {
    w: MAPW, h: MAPH, tiles,
    objects, lamps, windows, manholes, bushes, decorLights,
    rooms: ROOMS.map(r => ({ ...r })),
    buildings: BUILDINGS.map(b => ({ ...b, upperAlpha: 1, roofCapAlpha: 1, mode: 'full' })),
    playerSpawn, enemySpawn,
    gate: gateObj ? { x: gateObj.x, y: gateObj.y, tx: gateObj.tx, ty: gateObj.ty } : null,
    searched: new Set(),
    barricades: [],
    noises: [],
    crackers: [],
    flash: 0,
    flashLight: null, // 鞭炮爆炸瞬时光源 { x, y, t }
    animTime: 0,
    roomkeysSpawned: 0,
    wallVar,
    wallKind,

    buildingAt(tx, ty) {
      for (let i = 0; i < world.buildings.length; i++) {
        const b = world.buildings[i];
        if (tx >= b.x0 && tx <= b.x1 && ty >= b.y0 && ty <= b.y1) return b;
      }
      return null;
    },
    tileAt(tx, ty) {
      return (tx < 0 || ty < 0 || tx >= MAPW || ty >= MAPH) ? TILE.VOID : tiles[ty * MAPW + tx];
    },
    wallVariantAt(tx, ty) {
      return (tx < 0 || ty < 0 || tx >= MAPW || ty >= MAPH) ? 0 : wallVar[ty * MAPW + tx];
    },
    wallKindAt(tx, ty) {
      return (tx < 0 || ty < 0 || tx >= MAPW || ty >= MAPH) ? 0 : wallKind[ty * MAPW + tx];
    },
    setTile(tx, ty, id) {
      if (tx >= 0 && ty >= 0 && tx < MAPW && ty < MAPH) tiles[ty * MAPW + tx] = id;
    },
    objectAt(tx, ty) {
      return (tx < 0 || ty < 0 || tx >= MAPW || ty >= MAPH) ? null : grid[ty * MAPW + tx];
    },
    doorAt(tx, ty) {
      const o = world.objectAt(tx, ty);
      return (o && o.type === 'door') ? o : null;
    },
    removeObject(o) {
      const i = world.objects.indexOf(o);
      if (i >= 0) world.objects.splice(i, 1);
      if (grid[o.ty * MAPW + o.tx] === o) grid[o.ty * MAPW + o.tx] = null;
    },
    barricadeAt(tx, ty) {
      for (const b of world.barricades) if (b.tx === tx && b.ty === ty) return b;
      return null;
    },
    solidTile(tx, ty) {
      if (tx < 0 || ty < 0 || tx >= MAPW || ty >= MAPH) return true;
      const idx = ty * MAPW + tx;
      if (SOLID_TILES.has(tiles[idx])) return true;
      const o = grid[idx];
      if (o && o.solid !== false) return true;
      return !!world.barricadeAt(tx, ty);
    },
    solid(x, y) {
      return world.solidTile(Math.floor(x / TS), Math.floor(y / TS));
    },
    // 视线遮挡：墙体/卷闸/上锁门/关着的门/高大物件挡视线；矮砖墙不完全挡视线
    losBlocked(x0, y0, x1, y1) {
      const dx = x1 - x0, dy = y1 - y0;
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 6));
      const p = G && G.player;
      for (let i = 1; i < steps; i++) {
        const tx = Math.floor((x0 + dx * i / steps) / TS);
        const ty = Math.floor((y0 + dy * i / steps) / TS);
        if (tx < 0 || ty < 0 || tx >= MAPW || ty >= MAPH) return true;
        const idx = ty * MAPW + tx;
        const t = tiles[idx];
        if (SIGHT_BLOCK_TILES.has(t)) return true;
        const o = grid[idx];
        if (o && o.type === 'door' && !o.open) return true;
        if (o && SIGHT_OBJ_TYPES.has(o.type)) return true;
        if (t === TILE.BUSH && p && p.hidden && p.hiding &&
            p.hiding.type === 'bush' && p.hiding.tx === tx && p.hiding.ty === ty) return true;
      }
      return false;
    },
    // 查询玩家附近最近的可交互物（供 HUD 显示 [E] 提示）
    nearestInteractable(p) {
      if (!p) return null;
      if (p.hidden) return { type: 'unhide', label: '出来' };
      const ptx = Math.floor(p.x / TS), pty = Math.floor(p.y / TS);
      const d = DIRV[p.dir] || DIRV.down;
      const bar = world.barricadeAt(ptx + d[0], pty + d[1]);
      if (bar) return { type: 'barricade', label: '拆下木板', x: bar.x, y: bar.y };
      let best = null, bd = 46;
      for (const o of world.objects) {
        if (!INTERACT_TYPES.has(o.type)) continue;
        const dist = Math.hypot(o.x - p.x, o.y - p.y);
        if (dist < bd) { bd = dist; best = o; }
      }
      if (best && bd <= 30) return best;
      if (world.tileAt(ptx, pty) === TILE.BUSH) return { type: 'bush', label: '躲进灌木', x: ptx * TS + 16, y: pty * TS + 16 };
      return best;
    },
  };

  // 战利品：3 把大门钥匙投放在非上锁区的随机垃圾桶/纸箱
  const containers = world.objects.filter(o =>
    (o.type === 'trash' || o.type === 'box') &&
    !LOCKED_RECTS.some(r => o.tx >= r.x && o.tx < r.x + r.w && o.ty >= r.y && o.ty < r.y + r.h));
  for (let i = containers.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [containers[i], containers[j]] = [containers[j], containers[i]];
  }
  for (let i = 0; i < Math.min(G.keysNeeded || 3, containers.length); i++) containers[i].preLoot = 'key';

  // B栋凶宅内必有一批高价值道具（至少一个纸箱含鞭炮或包子）
  const bContainers = world.objects.filter(o =>
    (o.type === 'trash' || o.type === 'box') &&
    LOCKED_RECTS.some(r => o.tx >= r.x && o.tx < r.x + r.w && o.ty >= r.y && o.ty < r.y + r.h));
  if (bContainers[0]) bContainers[0].preLoot = 'cracker';
  if (bContainers[1]) bContainers[1].preLoot = 'food';

  return world;
}

// ---------------------------------------------------------------------------
// 战利品表
// ---------------------------------------------------------------------------
const LOOT_TABLE = [['plank', 0.28], ['food', 0.24], ['drink', 0.20], ['cracker', 0.16], ['roomkey', 0.12]];
function rollLoot(G, o) {
  if (o.preLoot) return o.preLoot;
  const r = Math.random();
  let acc = 0, id = 'plank';
  for (const [lid, p] of LOOT_TABLE) { acc += p; if (r < acc) { id = lid; break; } }
  if (id === 'roomkey') {
    if (G.world.roomkeysSpawned >= 2) id = 'plank';
    else G.world.roomkeysSpawned++;
  }
  return id;
}

// ---------------------------------------------------------------------------
// E 键交互
// ---------------------------------------------------------------------------
function interactWith(G, o) {
  const w = G.world, p = G.player;
  switch (o.type) {
    case 'trash':
    case 'box': {
      if (w.searched.has(o.id)) {
        say(G, o.type === 'trash' ? '这个垃圾桶已经翻过了。' : '纸箱里空空如也。');
        return;
      }
      Audio.sfx('search');
      noiseAt(G, p.x, p.y, 100);
      const id = rollLoot(G, o);
      if (id === 'key') {
        w.searched.add(o.id);
        G.keysCollected++;
        if (G.stats) G.stats.searches++;
        Audio.sfx('pickup');
        say(G, `找到了大门钥匙！（${G.keysCollected}/${G.keysNeeded}）`);
        if (o.type === 'box') w.removeObject(o);
      } else if (giveItem(G, id, 1)) {
        w.searched.add(o.id);
        if (G.stats) G.stats.searches++;
        say(G, `找到了${ITEMS[id].name}。`);
        if (o.type === 'box') w.removeObject(o);
      }
      return;
    }
    case 'cabinet': {
      p.hidden = true;
      p.hiding = { type: 'cabinet', tx: o.tx, ty: o.ty };
      Audio.sfx('hide');
      noiseAt(G, p.x, p.y, 100);
      say(G, '你躲进了老木衣柜。再按 E 出来。');
      return;
    }
    case 'manhole': {
      const others = w.manholes.filter(m => m !== o);
      if (!others.length) { say(G, '井盖锈死了，掀不开。'); return; }
      const dst = others[(Math.random() * others.length) | 0];
      Audio.sfx('teleport');
      w.flash = 1;
      p.x = dst.x; p.y = dst.y;
      noiseAt(G, dst.x, dst.y, 240);
      say(G, '你顺着下水道，从另一个井盖爬了出来……');
      return;
    }
    case 'phone': {
      Audio.sfx('save');
      saveGame(G);
      say(G, '话筒里只有忙音……但已保存当前进度。');
      return;
    }
    case 'gate': {
      if (G.keysCollected >= G.keysNeeded) {
        Audio.sfx('win');
        G.state = 'win';
      } else {
        say(G, `康宁小区铁门紧锁……还差 ${G.keysNeeded - G.keysCollected} 把大门钥匙。`);
      }
      return;
    }
    case 'doorL': {
      const inv = inventory();
      const i = inv.findIndex(s => s.id === 'roomkey' && s.n > 0);
      if (i < 0) { say(G, '2栋铁门上了挂锁，需要一把房间钥匙。'); return; }
      inv[i].n--;
      if (inv[i].n <= 0) inv.splice(i, 1);
      w.setTile(o.tx, o.ty, TILE.DOOR);
      o.type = 'door';
      o.open = false;
      o.solid = true;
      o.unlocked = true;
      Audio.sfx('door');
      say(G, '用房间钥匙开了挂锁。再按 E 推门。');
      return;
    }
    case 'door': {
      if (o.open) {
        const e = G.enemy;
        const onDoor = (ent) => ent && Math.floor(ent.x / TS) === o.tx && Math.floor(ent.y / TS) === o.ty;
        if (onDoor(p) || onDoor(e)) { say(G, '门口有人，关不上门。'); return; }
      }
      o.open = !o.open;
      o.solid = !o.open;
      Audio.sfx('door');
      if (!o.open) noiseAt(G, o.x, o.y, 120);
      say(G, o.open ? '你推开了门。' : '你关上了门。');
      return;
    }
  }
}

export function tryInteract(G) {
  const w = G.world, p = G.player;
  if (!w || !p) return;

  if (p.hidden) {
    const was = p.hiding;
    p.hidden = false; p.hiding = null;
    Audio.sfx('hide');
    noiseAt(G, p.x, p.y, 70);
    say(G, was && was.type === 'cabinet' ? '你从木柜里钻了出来。' : '你从灌木丛里钻了出来。');
    return;
  }

  const d = DIRV[p.dir] || DIRV.down;
  const ptx = Math.floor(p.x / TS), pty = Math.floor(p.y / TS);

  const b = w.barricadeAt(ptx + d[0], pty + d[1]);
  if (b) {
    w.barricades.splice(w.barricades.indexOf(b), 1);
    giveItem(G, 'plank', 1);
    Audio.sfx('plank');
    say(G, '拆下了木板。');
    return;
  }

  let best = null, bd = 46;
  for (const o of w.objects) {
    if (!INTERACT_TYPES.has(o.type)) continue;
    const dist = Math.hypot(o.x - p.x, o.y - p.y);
    if (dist < bd) { bd = dist; best = o; }
  }

  const onBush = w.tileAt(ptx, pty) === TILE.BUSH;
  if (best && bd <= 30) { interactWith(G, best); return; }
  if (onBush) {
    p.hidden = true;
    p.hiding = { type: 'bush', tx: ptx, ty: pty };
    Audio.sfx('hide');
    say(G, '你蹲进了灌木丛。再按 E 出来。');
    return;
  }
  if (best) interactWith(G, best);
}

export function noiseAt(G, x, y, r) {
  const w = G.world;
  if (!w) return;
  w.noises.push({ x, y, r, t: 1 });
  if (w.noises.length > 32) w.noises.shift();
}

export function updateWorld(G, dt) {
  const w = G.world;
  if (!w) return;
  w.animTime += dt;
  if (w.flash > 0) w.flash = Math.max(0, w.flash - dt * 2.5);
  if (w.flashLight) {
    w.flashLight.t -= dt * 3.2;
    if (w.flashLight.t <= 0) w.flashLight = null;
  }

  for (let i = w.noises.length - 1; i >= 0; i--) {
    const n = w.noises[i];
    n.t -= dt * 1.5;
    if (n.t <= 0) w.noises.splice(i, 1);
  }

  for (let i = w.crackers.length - 1; i >= 0; i--) {
    const c = w.crackers[i];
    if (c.state === 'fly') {
      const dx = c.tx - c.x, dy = c.ty - c.y;
      const dist = Math.hypot(dx, dy), step = 300 * dt;
      if (dist <= step) { c.x = c.tx; c.y = c.ty; c.state = 'fuse'; c.t = 0.5; }
      else { c.x += dx / dist * step; c.y += dy / dist * step; }
    } else {
      c.t -= dt;
      if (c.t <= 0) {
        Audio.sfx('cracker');
        noiseAt(G, c.x, c.y, 320);
        w.flash = Math.max(w.flash, 0.35);
        w.flashLight = { x: c.x, y: c.y, t: 1.0 };
        w.crackers.splice(i, 1);
      }
    }
  }

  for (const o of w.objects) {
    if (o.type === 'lamp') o.flicker = Math.sin(w.animTime * 7 + o.phase) > 0.965 ? 0.45 : 0;
  }
}
