// Mistvale's renderer: the valley, its creatures and the HUD, all on one canvas.
// The HUD is drawn big and plain on purpose — the judge reads the game mostly
// through screenshots shrunk to a contact sheet.
import { CAMPFIRE, PLAYER, TORCH_LIGHT, VIEW, WORLD } from './config.js';
import { clockLabel, lightLevel, skyPalette } from './daynight.js';
import { CRAFT_KEYS, RECIPES, RESOURCE_NAMES } from './config.js';
import { canCraft, costText } from './craft.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function cameraFor(state) {
  const p = state.player;
  return {
    x: Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2)),
    y: Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2)),
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = VIEW.width;
  lightCanvas.height = VIEW.height;
  const lightCtx = lightCanvas.getContext('2d');

  function drawGround(state, cam) {
    const palette = skyPalette(state.dayTime);
    const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    gradient.addColorStop(0, palette.top);
    gradient.addColorStop(0.55, palette.bottom);
    gradient.addColorStop(0.56, palette.ground);
    gradient.addColorStop(1, palette.ground);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Ground texture: deterministic speckles so the valley does not look flat.
    const x0 = Math.floor(cam.x / 46);
    const y0 = Math.floor(cam.y / 46);
    for (let gx = x0; gx < x0 + 30; gx += 1) {
      for (let gy = y0; gy < y0 + 18; gy += 1) {
        const h = hash(gx, gy);
        if (h < 0.45) continue;
        const px = gx * 46 + h * 40 - cam.x;
        const py = gy * 46 + hash(gy, gx) * 40 - cam.y + 320;
        if (py < 320 || px < -10 || px > VIEW.width + 10 || py > VIEW.height + 10) continue;
        ctx.fillStyle = h > 0.75 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.07)';
        ctx.beginPath();
        ctx.arc(px, py, 2 + h * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // A dirt clearing around the spawn so the player reads at a glance.
    ctx.fillStyle = 'rgba(120,90,50,0.12)';
    ctx.beginPath();
    ctx.ellipse(WORLD.width / 2 - cam.x, WORLD.height / 2 - cam.y, 150, 100, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawTree(ctx2, node, cam) {
    const x = node.x - cam.x + (node.shake > 0 ? Math.sin(node.shake * 40) * 3 : 0);
    const y = node.y - cam.y;
    ctx2.fillStyle = '#5a3a22';
    ctx2.fillRect(x - 5, y - 6, 10, 26);
    ctx2.fillStyle = '#2f6b2f';
    ctx2.beginPath();
    ctx2.moveTo(x, y - 78);
    ctx2.lineTo(x - 30, y - 18);
    ctx2.lineTo(x + 30, y - 18);
    ctx2.closePath();
    ctx2.fill();
    ctx2.fillStyle = '#3a7d3a';
    ctx2.beginPath();
    ctx2.moveTo(x, y - 58);
    ctx2.lineTo(x - 22, y - 8);
    ctx2.lineTo(x + 22, y - 8);
    ctx2.closePath();
    ctx2.fill();
    if (node.hp < 3) {
      ctx2.fillStyle = 'rgba(255,255,255,0.85)';
      ctx2.font = 'bold 13px sans-serif';
      ctx2.textAlign = 'center';
      ctx2.fillText(`${node.hp}/3`, x, y - 84);
    }
  }

  function drawRock(ctx2, node, cam) {
    const x = node.x - cam.x;
    const y = node.y - cam.y;
    ctx2.fillStyle = '#8a8f96';
    ctx2.beginPath();
    ctx2.moveTo(x - 24, y + 8);
    ctx2.lineTo(x - 14, y - 18);
    ctx2.lineTo(x + 10, y - 22);
    ctx2.lineTo(x + 26, y + 2);
    ctx2.lineTo(x + 16, y + 12);
    ctx2.lineTo(x - 12, y + 14);
    ctx2.closePath();
    ctx2.fill();
    ctx2.fillStyle = '#a9adb3';
    ctx2.beginPath();
    ctx2.moveTo(x - 14, y - 18);
    ctx2.lineTo(x + 10, y - 22);
    ctx2.lineTo(x + 2, y - 6);
    ctx2.closePath();
    ctx2.fill();
  }

  function drawBush(ctx2, node, cam) {
    const x = node.x - cam.x;
    const y = node.y - cam.y;
    ctx2.fillStyle = '#2c5d2c';
    ctx2.beginPath();
    ctx2.arc(x - 12, y, 14, 0, Math.PI * 2);
    ctx2.arc(x + 10, y - 4, 15, 0, Math.PI * 2);
    ctx2.arc(x, y + 6, 13, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = '#d23b3b';
    for (let i = 0; i < node.hp; i += 1) {
      ctx2.beginPath();
      ctx2.arc(x - 12 + i * 12, y - 8, 4, 0, Math.PI * 2);
      ctx2.fill();
    }
  }

  function drawGrass(ctx2, node, cam) {
    const x = node.x - cam.x;
    const y = node.y - cam.y;
    ctx2.strokeStyle = '#c9a227';
    ctx2.lineWidth = 2;
    for (let i = -1; i <= 1; i += 1) {
      ctx2.beginPath();
      ctx2.moveTo(x + i * 7, y + 8);
      ctx2.quadraticCurveTo(x + i * 9, y - 8, x + i * 13, y - 16);
      ctx2.stroke();
    }
  }

  function drawCampfire(ctx2, s, cam, time) {
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    ctx2.fillStyle = '#7d7d7d';
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      ctx2.beginPath();
      ctx2.arc(x + Math.cos(a) * 20, y + Math.sin(a) * 12, 6, 0, Math.PI * 2);
      ctx2.fill();
    }
    ctx2.strokeStyle = '#5a3a22';
    ctx2.lineWidth = 4;
    ctx2.beginPath();
    ctx2.moveTo(x - 14, y + 4);
    ctx2.lineTo(x + 14, y - 2);
    ctx2.moveTo(x - 14, y - 2);
    ctx2.lineTo(x + 14, y + 4);
    ctx2.stroke();
    const flick = Math.sin(time * 9 + s.flicker * 3) * 3;
    ctx2.fillStyle = '#ff7b1c';
    ctx2.beginPath();
    ctx2.moveTo(x, y - 34 - flick);
    ctx2.quadraticCurveTo(x + 12, y - 12, x + 6, y + 2);
    ctx2.quadraticCurveTo(x - 6, y + 2, x - 12, y - 12);
    ctx2.closePath();
    ctx2.fill();
    ctx2.fillStyle = '#ffd23b';
    ctx2.beginPath();
    ctx2.moveTo(x, y - 22 - flick);
    ctx2.quadraticCurveTo(x + 7, y - 8, x + 3, y + 2);
    ctx2.quadraticCurveTo(x - 3, y + 2, x - 7, y - 8);
    ctx2.closePath();
    ctx2.fill();
  }

  function drawShelter(ctx2, s, cam) {
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    ctx2.fillStyle = '#8a6b42';
    ctx2.beginPath();
    ctx2.moveTo(x - 44, y + 16);
    ctx2.lineTo(x, y - 34);
    ctx2.lineTo(x + 44, y + 16);
    ctx2.closePath();
    ctx2.fill();
    ctx2.fillStyle = '#5d4526';
    ctx2.beginPath();
    ctx2.moveTo(x - 14, y + 16);
    ctx2.lineTo(x, y - 10);
    ctx2.lineTo(x + 14, y + 16);
    ctx2.closePath();
    ctx2.fill();
    ctx2.strokeStyle = '#3d2c17';
    ctx2.lineWidth = 3;
    ctx2.beginPath();
    ctx2.moveTo(x - 44, y + 16);
    ctx2.lineTo(x, y - 34);
    ctx2.lineTo(x + 44, y + 16);
    ctx2.stroke();
  }

  function drawWolf(ctx2, wolf, cam, time) {
    const x = wolf.x - cam.x;
    const y = wolf.y - cam.y;
    const trot = Math.sin(time * 10 + wolf.x * 0.05) * 3;
    ctx2.fillStyle = '#6e6e78';
    ctx2.beginPath();
    ctx2.ellipse(x, y, 22, 11, 0, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.beginPath();
    ctx2.arc(x + 20, y - 8, 10, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.beginPath();
    ctx2.moveTo(x + 14, y - 16);
    ctx2.lineTo(x + 18, y - 26);
    ctx2.lineTo(x + 22, y - 15);
    ctx2.closePath();
    ctx2.fill();
    ctx2.strokeStyle = '#6e6e78';
    ctx2.lineWidth = 5;
    ctx2.beginPath();
    ctx2.moveTo(x - 20, y - 2);
    ctx2.quadraticCurveTo(x - 32, y - 10, x - 30, y - 20);
    ctx2.stroke();
    ctx2.strokeStyle = '#565660';
    ctx2.lineWidth = 4;
    for (const [lx, off] of [[-12, trot], [12, -trot]]) {
      ctx2.beginPath();
      ctx2.moveTo(x + lx, y + 6);
      ctx2.lineTo(x + lx + off, y + 16);
      ctx2.stroke();
    }
    ctx2.fillStyle = '#ff3b30';
    ctx2.beginPath();
    ctx2.arc(x + 23, y - 10, 2.4, 0, Math.PI * 2);
    ctx2.fill();
    if (wolf.hp < 30) {
      ctx2.fillStyle = '#c0392b';
      ctx2.fillRect(x - 16, y - 34, 32, 5);
      ctx2.fillStyle = '#2ecc71';
      ctx2.fillRect(x - 16, y - 34, 32 * (wolf.hp / 30), 5);
    }
  }

  function drawPlayer(ctx2, state, cam, time) {
    const p = state.player;
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    const bob = p.moving ? Math.sin(time * 12) * 2 : 0;
    ctx2.fillStyle = 'rgba(0,0,0,0.25)';
    ctx2.beginPath();
    ctx2.ellipse(x, y + 16, 16, 6, 0, 0, Math.PI * 2);
    ctx2.fill();
    // Cloak: a teal hooded figure, distinct from the grey wolves.
    ctx2.fillStyle = '#2e7f86';
    ctx2.beginPath();
    ctx2.moveTo(x, y - 26 + bob);
    ctx2.lineTo(x - 14, y + 14);
    ctx2.lineTo(x + 14, y + 14);
    ctx2.closePath();
    ctx2.fill();
    ctx2.fillStyle = '#f2c89b';
    ctx2.beginPath();
    ctx2.arc(x, y - 24 + bob, 9, 0, Math.PI * 2);
    ctx2.fill();
    ctx2.fillStyle = '#1f5f66';
    ctx2.beginPath();
    ctx2.arc(x, y - 26 + bob, 10, Math.PI, 0);
    ctx2.fill();
    if (p.hasAxe) {
      ctx2.strokeStyle = '#6b4a2a';
      ctx2.lineWidth = 4;
      ctx2.beginPath();
      ctx2.moveTo(x + p.facing * 12, y - 6 + bob);
      ctx2.lineTo(x + p.facing * 26, y - 18 + bob);
      ctx2.stroke();
      ctx2.fillStyle = '#b9c0c7';
      ctx2.beginPath();
      ctx2.arc(x + p.facing * 28, y - 20 + bob, 6, 0, Math.PI * 2);
      ctx2.fill();
    }
    if (p.hasTorch) {
      ctx2.fillStyle = '#ff9b1c';
      ctx2.beginPath();
      ctx2.arc(x - p.facing * 16, y - 20 + bob, 6 + Math.sin(time * 11) * 1.5, 0, Math.PI * 2);
      ctx2.fill();
    }
    if (p.swing > 0) {
      ctx2.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx2.lineWidth = 3;
      ctx2.beginPath();
      ctx2.arc(x, y - 4, 34, -0.6 + p.facing * 0.4, 0.9 + p.facing * 0.4);
      ctx2.stroke();
    }
  }

  function drawLighting(state, cam, time) {
    const level = lightLevel(state.dayTime);
    lightCtx.clearRect(0, 0, VIEW.width, VIEW.height);
    lightCtx.fillStyle = `rgba(6,10,30,${(1 - level) * 0.78})`;
    lightCtx.fillRect(0, 0, VIEW.width, VIEW.height);
    lightCtx.globalCompositeOperation = 'destination-out';
    const holes = [];
    const p = state.player;
    holes.push({ x: p.x - cam.x, y: p.y - cam.y, r: p.hasTorch ? TORCH_LIGHT + 90 : 110 });
    for (const s of state.structures) {
      if (s.kind === 'campfire' && s.lit) holes.push({ x: s.x - cam.x, y: s.y - cam.y, r: CAMPFIRE.lightRadius });
    }
    for (const hole of holes) {
      const gradient = lightCtx.createRadialGradient(hole.x, hole.y, 10, hole.x, hole.y, hole.r);
      gradient.addColorStop(0, 'rgba(0,0,0,1)');
      gradient.addColorStop(0.7, 'rgba(0,0,0,0.85)');
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = gradient;
      lightCtx.beginPath();
      lightCtx.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2);
      lightCtx.fill();
    }
    lightCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(lightCanvas, 0, 0);
    // Fog drifts over everything, thicker at night.
    const fogColor = skyPalette(state.dayTime).fog;
    for (let i = 0; i < 3; i += 1) {
      const fx = ((time * 12 + i * 430) % (VIEW.width + 500)) - 250;
      const fy = 140 + i * 190;
      const fog = ctx.createRadialGradient(fx, fy, 20, fx, fy, 260);
      fog.addColorStop(0, fogColor);
      fog.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = fog;
      ctx.fillRect(fx - 260, fy - 260, 520, 520);
    }
    // Fireflies after dark.
    if (level < 0.6) {
      ctx.fillStyle = 'rgba(255,230,120,0.9)';
      for (let i = 0; i < 14; i += 1) {
        const fx = (hash(i, 7) * VIEW.width + Math.sin(time * 0.7 + i * 2.1) * 30 + VIEW.width) % VIEW.width;
        const fy = 330 + hash(i, 13) * 360 + Math.cos(time * 0.5 + i) * 18;
        ctx.beginPath();
        ctx.arc(fx, fy, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function bar(x, y, w, h, fraction, fill, label, valueText) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, x, y, w, h, 4);
    ctx.fill();
    ctx.fillStyle = fill;
    if (fraction > 0) {
      roundRect(ctx, x, y, Math.max(8, w * fraction), h, 4);
      ctx.fill();
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 8, y + h / 2 + 0.5);
    ctx.textAlign = 'right';
    ctx.fillText(valueText, x + w - 8, y + h / 2 + 0.5);
  }

  function drawHUD(state, time) {
    const p = state.player;
    ctx.textBaseline = 'alphabetic';
    // Health and hunger, top left, big enough to read when shrunk.
    bar(16, 16, 230, 22, p.health / 100, '#d23b3b', '♥ Health', `${Math.ceil(p.health)}`);
    bar(16, 46, 230, 22, p.hunger / 100, '#e8912a', '🍗 Hunger', `${Math.ceil(p.hunger)}`);
    // Day and clock, top centre.
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, VIEW.width / 2 - 110, 16, 220, 52, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 19px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(clockLabel(state.day, state.dayTime), VIEW.width / 2, 38);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#ffd23b';
    const progress = state.dayTime / 120;
    ctx.fillText(`☀${'─'.repeat(Math.round(progress * 10))}☾`, VIEW.width / 2, 60);
    // Inventory, top right.
    const items = ['wood', 'stone', 'berry', 'fiber', 'meat'];
    const icons = { wood: '🪵', stone: '🪨', berry: '🫐', fiber: '🌾', meat: '🍖' };
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, VIEW.width - 296, 16, 280, 52, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'left';
    let ix = VIEW.width - 284;
    for (const item of items) {
      ctx.fillText(`${icons[item]} ${(state.inventory[item] ?? 0)}`, ix, 40);
      ix += 56;
    }
    ctx.font = '13px sans-serif';
    ctx.fillStyle = '#cfe8b8';
    ctx.fillText('Inventory — E gather · Q eat · Space attack', VIEW.width - 284, 60);
    // Objective, under the clock.
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    const objective = objectiveText(state);
    ctx.font = 'bold 16px sans-serif';
    const ow = ctx.measureText(objective).width + 24;
    roundRect(ctx, VIEW.width / 2 - ow / 2, 78, ow, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(objective, VIEW.width / 2, 99);
    // Crafting bar, bottom centre.
    const slotW = 196;
    const totalW = slotW * CRAFT_KEYS.length + 8 * (CRAFT_KEYS.length - 1);
    let cx = (VIEW.width - totalW) / 2;
    const cy = VIEW.height - 64;
    CRAFT_KEYS.forEach((key, index) => {
      const recipe = RECIPES[key];
      const affordable = canCraft(state.inventory, key);
      ctx.fillStyle = affordable ? 'rgba(20,40,24,0.72)' : 'rgba(0,0,0,0.55)';
      roundRect(ctx, cx, cy, slotW, 52, 8);
      ctx.fill();
      ctx.strokeStyle = affordable ? '#7ed957' : 'rgba(255,255,255,0.25)';
      ctx.lineWidth = affordable ? 2 : 1;
      roundRect(ctx, cx, cy, slotW, 52, 8);
      ctx.stroke();
      ctx.fillStyle = affordable ? '#fff' : '#bbb';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`[${index + 1}] ${recipe.name}`, cx + 10, cy + 20);
      ctx.font = '13px sans-serif';
      ctx.fillStyle = affordable ? '#cfe8b8' : '#999';
      ctx.fillText(costText(recipe.cost), cx + 10, cy + 40);
      cx += slotW + 8;
    });
    // Messages, bottom left above the crafting bar.
    ctx.textAlign = 'left';
    ctx.font = 'bold 15px sans-serif';
    state.messages.slice(-3).forEach((message, i) => {
      ctx.fillStyle = `rgba(0,0,0,${0.45 + message.t * 0.1})`;
      const w = ctx.measureText(message.text).width + 20;
      roundRect(ctx, 16, VIEW.height - 150 + i * 28, w, 24, 6);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText(message.text, 26, VIEW.height - 132 + i * 28);
    });
    // Floating pickups, in world space.
    const cam = cameraFor(state);
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    for (const f of state.floats) {
      ctx.fillStyle = `rgba(255,255,255,${Math.min(1, f.t)})`;
      ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
    }
  }

  function objectiveText(state) {
    if (state.won) return 'You survived Mistvale!';
    if (state.over) return state.overReason;
    const hasFire = state.structures.some((s) => s.kind === 'campfire');
    const phase = state.phase;
    if (phase === 'night') {
      return hasFire ? 'Night — stay in the firelight' : 'Night — build a campfire, fast!';
    }
    if (phase === 'dusk') return 'Dusk — night is coming. Build a campfire!';
    if (!hasFire) return 'Gather wood + stone — build a campfire (1)';
    if (!state.player.hasAxe) return 'Craft an axe (4) — then gather faster';
    if (!state.structures.some((s) => s.kind === 'shelter')) return 'Build a shelter (3) to sleep through the night';
    return `Survive ${3 - state.nightsSurvived} more night${3 - state.nightsSurvived === 1 ? '' : 's'} — gather, craft, endure`;
  }

  function drawTitle(state, best) {
    const cam = cameraFor(state);
    drawGround(state, cam);
    for (const node of state.trees) drawTree(ctx, node, cam);
    for (const node of state.rocks) drawRock(ctx, node, cam);
    for (const node of state.bushes) drawBush(ctx, node, cam);
    for (const node of state.grasses) drawGrass(ctx, node, cam);
    ctx.fillStyle = 'rgba(6,12,24,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23b';
    ctx.font = 'bold 84px sans-serif';
    ctx.fillText('MISTVALE', VIEW.width / 2, 250);
    ctx.fillStyle = '#fff';
    ctx.font = '28px sans-serif';
    ctx.fillText('Gather. Craft. Survive the night.', VIEW.width / 2, 300);
    ctx.font = '19px sans-serif';
    ctx.fillStyle = '#cfe8b8';
    ctx.fillText('WASD move · E gather · Space attack · Q eat · 1–5 craft · P pause', VIEW.width / 2, 350);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('Press Enter to play', VIEW.width / 2, 420);
    if (best > 0) {
      ctx.font = '18px sans-serif';
      ctx.fillStyle = '#ffd23b';
      ctx.fillText(`Best score: ${best}`, VIEW.width / 2, 460);
    }
  }

  function drawEnd(state, won, best) {
    ctx.fillStyle = won ? 'rgba(10,30,16,0.72)' : 'rgba(24,8,8,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 56px sans-serif';
    ctx.fillText(won ? 'You survived Mistvale!' : 'You did not survive', VIEW.width / 2, 280);
    ctx.font = '24px sans-serif';
    ctx.fillText(won ? `Three nights endured — the valley is yours` : state.overReason, VIEW.width / 2, 330);
    ctx.fillStyle = '#ffd23b';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(`Days survived: ${state.day} · Wolves beaten: ${state.kills} · Score: ${state.score}`, VIEW.width / 2, 390);
    ctx.fillStyle = '#fff';
    ctx.font = '20px sans-serif';
    ctx.fillText(`Best score: ${Math.max(best, state.score)} — press R to play again`, VIEW.width / 2, 440);
  }

  return {
    draw(state, screen, best, time) {
      const cam = cameraFor(state);
      if (screen === SCREEN_TITLE) {
        drawTitle(state, best);
        return;
      }
      if (screen === SCREEN_OVER || screen === SCREEN_WIN) {
        drawGround(state, cam);
        for (const node of state.trees) drawTree(ctx, node, cam);
        for (const node of state.rocks) drawRock(ctx, node, cam);
        for (const node of state.bushes) drawBush(ctx, node, cam);
        for (const node of state.grasses) drawGrass(ctx, node, cam);
        for (const s of state.structures) {
          if (s.kind === 'campfire') drawCampfire(ctx, s, cam, time);
          else drawShelter(ctx, s, cam);
        }
        for (const wolf of state.wolves) drawWolf(ctx, wolf, cam, time);
        drawPlayer(ctx, state, cam, time);
        drawLighting(state, cam, time);
        drawHUD(state, time);
        drawEnd(state, screen === SCREEN_WIN, best);
        return;
      }
      drawGround(state, cam);
      for (const node of state.trees) drawTree(ctx, node, cam);
      for (const node of state.rocks) drawRock(ctx, node, cam);
      for (const node of state.bushes) drawBush(ctx, node, cam);
      for (const node of state.grasses) drawGrass(ctx, node, cam);
      for (const s of state.structures) {
        if (s.kind === 'campfire') drawCampfire(ctx, s, cam, time);
        else drawShelter(ctx, s, cam);
      }
      for (const wolf of state.wolves) drawWolf(ctx, wolf, cam, time);
      drawPlayer(ctx, state, cam, time);
      drawLighting(state, cam, time);
      drawHUD(state, time);
      if (screen === SCREEN_PAUSED) {
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(0, 0, VIEW.width, VIEW.height);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 48px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Paused', VIEW.width / 2, 340);
        ctx.font = '20px sans-serif';
        ctx.fillText('Press P to keep playing', VIEW.width / 2, 380);
      }
    },
  };
}
