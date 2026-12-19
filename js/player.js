// js/player.js — 开发者C：玩家控制（移动/体力/手电/交互/道具/噪音/碰撞/4向动画）
// 严格遵循 DESIGN.md §6.2。只允许 import state/sprites/audio/world/items。
import { Audio } from './audio.js';
import { say } from './state.js';
import { tryInteract, noiseAt, MAP, TILE } from './world.js';
import { useItem } from './items.js';

const WALK = 116;   // px/s（32px 瓦片约 3.6 格/秒）
const RUN = 202;    // px/s（约 6.3 格/秒）
const HW = 10, HH = 10; // AABB 20×20（中心锚点，顺滑穿 32px 门洞）

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
function sfx(n) { try { Audio.sfx(n); } catch (_) { /* 音频未初始化时静默 */ } }
function noise(G, x, y, r) { try { noiseAt(G, x, y, r); } catch (_) { /* world 未就绪 */ } }
function msg(G, t, s) { try { if (say) say(G, t, s); } catch (_) { /* 忽略 */ } }

export function createPlayer(G) {
  const s = (G.world && G.world.playerSpawn) || { x: 240, y: 1392 };
  G.player = {
    x: s.x, y: s.y,
    hw: HW, hh: HH,
    dir: 'down', frame: 0, animT: 0,
    stamina: 100, exhausted: 0,
    hidden: false, moving: false, running: false,
    stepT: 0,
  };
  return G.player;
}

// ---------- AABB 滑动碰撞（查询 G.world.solid，像素坐标） ----------
function boxSolid(w, x, y) {
  return w.solid(x - HW, y - HH) || w.solid(x + HW, y - HH) ||
         w.solid(x - HW, y + HH) || w.solid(x + HW, y + HH);
}
function slideMove(w, p, dx, dy) {
  if (dx && !boxSolid(w, p.x + dx, p.y)) p.x += dx;
  if (dy && !boxSolid(w, p.x, p.y + dy)) p.y += dy;
}

// ---------- 门洞自动吸附 ----------
function doorSnap(G, w, p, ix, iy) {
  if (!w || typeof w.tileAt !== 'function') return;
  const T = G.TILE || 32;
  const half = T / 2;
  const ptx = (p.x / T) | 0, pty = (p.y / T) | 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const tx = ptx + dx, ty = pty + dy;
    if (w.tileAt(tx, ty) !== TILE.DOOR) continue;
    const door = typeof w.doorAt === 'function' ? w.doorAt(tx, ty) : null;
    if (door && door.open === false) continue;
    const cx = tx * T + half, cy = ty * T + half;
    const vertical = w.solidTile(tx - 1, ty) && w.solidTile(tx + 1, ty);
    const horizontal = w.solidTile(tx, ty - 1) && w.solidTile(tx, ty + 1);
    if (vertical && iy !== 0) {
      if (Math.abs(p.y - cy) > T * 1.3) continue;
      if ((cy - p.y) * iy < -8) continue;
      const off = cx - p.x;
      if (Math.abs(off) > T * 0.56) continue;
      const step = off * 0.22;
      if (step && !boxSolid(w, p.x + step, p.y)) p.x += step;
    } else if (horizontal && ix !== 0) {
      if (Math.abs(p.x - cx) > T * 1.3) continue;
      if ((cx - p.x) * ix < -8) continue;
      const off = cy - p.y;
      if (Math.abs(off) > T * 0.56) continue;
      const step = off * 0.22;
      if (step && !boxSolid(w, p.x, p.y + step)) p.y += step;
    }
  }
}

// 灌木减速
function inBush(G, x, y) {
  const tx = (x / G.TILE) | 0, ty = (y / G.TILE) | 0;
  try {
    const row = MAP && MAP[ty];
    return !!(row && row[tx] === 'B');
  } catch (_) { return false; }
}

function shiftDown(k) { return !!(k.ShiftLeft || k.ShiftRight || k.Shift); }

export function updatePlayer(G, dt) {
  const p = G.player;
  if (!p || G.state !== 'playing') return;
  const k = G.keys, pr = G.pressed;
  const w = G.world;

  if (p.exhausted > 0) p.exhausted -= dt;

  for (let i = 0; i < 4; i++) {
    const code = 'Digit' + (i + 1);
    if (pr[code]) { delete pr[code]; G.selectedSlot = i; sfx('click'); }
  }
  if (pr.KeyF) {
    delete pr.KeyF;
    G.flashlightOn = !G.flashlightOn;
    sfx('flashlight');
  }
  if (pr.KeyE) {
    delete pr.KeyE;
    try { tryInteract(G); } catch (err) { if (typeof console !== 'undefined') console.error(err); }
    noise(G, p.x, p.y, 100);
  }
  if (pr.KeyQ) {
    delete pr.KeyQ;
    try { useItem(G); } catch (err) { if (typeof console !== 'undefined') console.error(err); }
  }

  if (p.hidden) {
    p.moving = false; p.running = false; p.frame = 0;
    return;
  }

  let ix = 0, iy = 0;
  if (k.KeyA || k.ArrowLeft) ix -= 1;
  if (k.KeyD || k.ArrowRight) ix += 1;
  if (k.KeyW || k.ArrowUp) iy -= 1;
  if (k.KeyS || k.ArrowDown) iy += 1;

  const mag = Math.hypot(ix, iy);
  p.moving = mag > 0;
  p.running = p.moving && shiftDown(k) && p.exhausted <= 0 && p.stamina > 0;

  if (p.moving) {
    const nx = ix / mag, ny = iy / mag;
    let sp = p.running ? RUN : WALK;
    if (inBush(G, p.x, p.y)) sp *= 0.6;
    if (Math.abs(ix) >= Math.abs(iy)) p.dir = ix > 0 ? 'right' : 'left';
    else p.dir = iy > 0 ? 'down' : 'up';

    if (w && typeof w.solid === 'function') {
      slideMove(w, p, nx * sp * dt, ny * sp * dt);
      doorSnap(G, w, p, ix, iy);
    } else { p.x += nx * sp * dt; p.y += ny * sp * dt; }

    // 4 帧流畅步态动画
    p.animT += dt * (p.running ? 11.5 : 7.5);
    p.frame = Math.floor(p.animT) % 4;

    p.stepT -= dt;
    if (p.stepT <= 0) {
      if (p.running) { noise(G, p.x, p.y, 180); sfx('run'); p.stepT = 0.38; }
      else { noise(G, p.x, p.y, 70); sfx('step'); p.stepT = 0.48; }
    }

    if (p.running) {
      p.stamina -= 22 * dt;
      if (p.stamina <= 0) {
        p.stamina = 0;
        p.exhausted = 1.5;
        p.running = false;
        msg(G, '太累了，跑不动了……', 1.5);
      }
    } else {
      p.stamina = Math.min(100, p.stamina + 10 * dt);
    }
  } else {
    p.frame = 0; p.animT = 0; p.stepT = 0;
    p.stamina = Math.min(100, p.stamina + 16 * dt);
  }

  p.x = clamp(p.x, HW, G.MAPW * G.TILE - HW);
  p.y = clamp(p.y, HH, G.MAPH * G.TILE - HH);
}
