// js/main.js — 《珠海剥皮人》深度重置启动与主循环
// WebGL2 延迟光照画布 (#game) + 2D HUD 叠层画布 (#ui)，480×270 整数倍缩放
import { G, setFactories, resetRun } from './state.js';
import { buildSprites, SPR, SPR_N, SPR_M } from './sprites.js';
import { loadMasterAssets } from './assets_loader.js';
import { Audio } from './audio.js';
import { buildWorld, updateWorld } from './world.js';
import { resetInventory, inventory } from './items.js';
import { initInput, updateCamera, render } from './engine.js';
import { createPlayer, updatePlayer } from './player.js';
import { createEnemy, updateEnemy } from './enemy.js';
import {
  drawUI, drawMenu, drawHelp, drawPause, drawDeath, drawWin, handleMenuInput, drawJumpscare,
} from './ui.js';

setFactories({ buildWorld, createPlayer, createEnemy, resetInventory, inventory });

const stage = document.getElementById('stage');
const glCanvas = document.getElementById('game');
const uiCanvas = document.getElementById('ui');
glCanvas.width = G.W; glCanvas.height = G.H;
uiCanvas.width = G.W; uiCanvas.height = G.H;

const ctx = uiCanvas.getContext('2d');
ctx.imageSmoothingEnabled = false;
G.glCanvas = glCanvas;
G.canvas = uiCanvas;
G.ctx = ctx;

// 暴露调试钩子（用于视觉质检截图与 G-Buffer 通道检查）
if (typeof window !== 'undefined') {
  window.__game = G;
  window.__startGame = () => resetRun(G);
  window.__pxDebugView = 'final';
  window.__assetsReady = false;
}

function fitCanvas() {
  const ww = (typeof window !== 'undefined' && window.innerWidth) || G.W;
  const wh = (typeof window !== 'undefined' && window.innerHeight) || G.H;
  const s = Math.min(ww / G.W, wh / G.H);
  const scale = s >= 1 ? Math.max(1, Math.floor(s)) : s;
  const sw = Math.round(G.W * scale) + 'px';
  const sh = Math.round(G.H * scale) + 'px';
  if (stage) { stage.style.width = sw; stage.style.height = sh; }
  else {
    glCanvas.style.width = sw; glCanvas.style.height = sh;
    uiCanvas.style.width = sw; uiCanvas.style.height = sh;
  }
}
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('resize', fitCanvas);
}
fitCanvas();

buildSprites();
loadMasterAssets(SPR, SPR_N, SPR_M).then(() => {
  if (typeof window !== 'undefined') window.__assetsReady = true;
}).catch(() => {
  if (typeof window !== 'undefined') window.__assetsReady = true;
});
initInput(glCanvas, G);

function flashOverlay() {
  const w = G.world;
  const f = w ? w.flash : 0;
  if (f > 0) {
    ctx.fillStyle = 'rgba(255,244,218,' + Math.min(1, f).toFixed(3) + ')';
    ctx.fillRect(0, 0, G.W, G.H);
  }
}

let last = (typeof performance !== 'undefined' && performance.now) ? performance.now() : 0;

function frame(now) {
  requestAnimationFrame(frame);

  let dt = (now - last) / 1000;
  last = now;
  if (!(dt > 0)) dt = 0;
  if (dt > 0.05) dt = 0.05;
  G.dt = dt;
  G.time += dt;
  G.frame++;

  if (G.msg.timer > 0) {
    G.msg.timer -= dt;
    if (G.msg.timer <= 0) { G.msg.timer = 0; G.msg.text = ''; }
  }

  // 每帧清空 2D UI 叠层，确保下层 WebGL2 场景清晰透出
  ctx.clearRect(0, 0, G.W, G.H);

  switch (G.state) {
    case 'playing': {
      if (G.pressed.Escape) {
        delete G.pressed.Escape;
        G.state = 'paused';
        try { Audio.sfx('click'); } catch (_) { /* 静默 */ }
        break;
      }
      if (G.stats) G.stats.time += dt;
      updateWorld(G, dt);
      updatePlayer(G, dt);
      updateEnemy(G, dt);
      updateCamera(G);
      render(G);
      flashOverlay();
      drawUI(G);
      break;
    }
    case 'paused':
      handleMenuInput(G);
      render(G);
      flashOverlay();
      drawPause(G);
      break;
    case 'menu':
      handleMenuInput(G);
      drawMenu(G);
      break;
    case 'help':
      handleMenuInput(G);
      drawHelp(G);
      break;
    case 'jumpscare': {
      try { Audio.setTension(0); } catch (_) { /* 静默 */ }
      G.jumpscareT = (typeof G.jumpscareT === 'number' ? G.jumpscareT : 1.8) - dt;
      handleMenuInput(G);
      if (G.state === 'jumpscare' && G.jumpscareT <= 0) G.state = 'dead';
      if (G.state === 'jumpscare') drawJumpscare(G);
      else drawDeath(G);
      break;
    }
    case 'dead':
      try { Audio.setTension(0); } catch (_) { /* 静默 */ }
      handleMenuInput(G);
      drawDeath(G);
      break;
    case 'win':
      handleMenuInput(G);
      drawWin(G);
      break;
    default:
      G.state = 'menu';
      break;
  }

  G.pressed = {};
}

requestAnimationFrame(frame);
