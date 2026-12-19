// greybox/zhuhai-72x50/src/dump_map.mjs — 从最新 72×50 js/world.js 实时导出 3D 灰模唯一事实源 map.json 与 reference.png
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAP, MAPW, MAPH, TILE, BUILDINGS, buildWorld } from '../../../js/world.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const w = buildWorld({ keysNeeded: 3 });

// 计算每个瓦片的阻挡标记与小广告哈希（与游戏 100% 一致）
const blocked = [];
const wallArt = [];
for (let y = 0; y < MAPH; y++) {
  let bRow = '', aRow = '';
  for (let x = 0; x < MAPW; x++) {
    const t = w.tileAt(x, y);
    const isSolid = w.solidTile(x, y);
    bRow += isSolid ? '1' : '0';
    const v = (t === TILE.WALL && w.wallKindAt(x, y) === 1) ? w.wallVariantAt(x, y) : 0;
    aRow += String(v >= 1 && v <= 3 ? v : 0);
  }
  blocked.push(bRow);
  wallArt.push(aRow);
}

// 序列化对象列表（保留坐标、类型、朝向/标签、是否实体阻挡）
const objects = w.objects.map(o => ({
  id: o.id,
  type: o.type,
  tx: o.tx,
  ty: o.ty,
  solid: o.solid !== false,
  decor: !!o.decor,
  ground: !!o.ground,
  label: o.label || '',
}));

const out = {
  source: 'obtusecat12/zhuhaiskingame2/js/world.js',
  version: '72x50-v3-master',
  MAPW,
  MAPH,
  MAP,
  TILE,
  tiles: Array.from(w.tiles),
  blocked,
  wallArt,
  buildings: BUILDINGS,
  rooms: w.rooms,
  objects,
  player: w.playerSpawn,
  enemy: w.enemySpawn,
  gate: w.gate,
};

fs.writeFileSync(path.join(__dirname, 'map.json'), JSON.stringify(out));
console.log(`Exported map.json: ${MAPW}x${MAPH}, ${out.buildings.length} buildings, ${out.rooms.length} rooms, ${out.objects.length} objects`);
