// The screenshot scenes behind ?shot=cover|gather|night|dawn. Each one stages the
// real game — the same state, the same renderer — so the frame is what the game
// really looks like, and the same seed always gives the same frame.
import { SCREEN_PLAY } from './render.js';

function moveNode(list, dx, dy, player, hp = null) {
  const node = list[0];
  if (!node) return null;
  node.x = player.x + dx;
  node.y = player.y + dy;
  if (hp !== null) node.hp = hp;
  return node;
}

function setInventory(state, inventory) {
  state.inventory = { wood: 0, stone: 0, berry: 0, fiber: 0, meat: 0, ...inventory };
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Any other name is the cover.
 */
export function stageShot(name, world) {
  const state = world.reset();
  const p = state.player;
  if (name === 'gather') {
    state.dayTime = 30;
    setInventory(state, { wood: 6, stone: 4, berry: 3, fiber: 2 });
    p.hasAxe = true;
    p.swing = 0.25;
    moveNode(state.bushes, 62, 12, p, 1);
    moveNode(state.trees, -95, -62, p, 2);
    moveNode(state.grasses, 150, -44, p);
    moveNode(state.rocks, -210, 110, p);
    world.say('Gathered 3 wood — keep going');
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'night') {
    state.dayTime = 100;
    setInventory(state, { wood: 4, stone: 2, berry: 2, fiber: 1, meat: 2 });
    p.hasTorch = true;
    p.hasAxe = true;
    p.health = 78;
    p.hunger = 55;
    state.structures.push({ kind: 'campfire', x: p.x + 70, y: p.y + 40, lit: true, flicker: 0 });
    state.wolves.push({ x: p.x + 265, y: p.y - 125, hp: 30, attackTimer: 0, wanderAngle: 0, wanderTimer: 0, state: 'hunt' });
    state.wolves.push({ x: p.x - 285, y: p.y + 105, hp: 30, attackTimer: 0, wanderAngle: 0, wanderTimer: 0, state: 'hunt' });
    world.say('Night falls — the wolves are out');
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'dawn') {
    state.day = 2;
    state.dayTime = 117;
    state.nightsSurvived = 1;
    setInventory(state, { wood: 9, stone: 5, berry: 4, fiber: 3, meat: 1 });
    p.hasAxe = true;
    p.hasTorch = true;
    state.structures.push({ kind: 'campfire', x: p.x + 70, y: p.y + 40, lit: true, flicker: 0 });
    state.structures.push({ kind: 'shelter', x: p.x - 150, y: p.y + 70, lit: false, flicker: 0 });
    state.wolves.push({ x: p.x + 430, y: p.y + 190, hp: 30, attackTimer: 0, wanderAngle: 0, wanderTimer: 0, state: 'flee' });
    world.say('Dawn breaks — you survived the night');
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // Cover: high day, the most complete frame — campfire and shelter built,
  // inventory full, a wolf lurking at the treeline.
  state.dayTime = 18;
  setInventory(state, { wood: 12, stone: 8, berry: 6, fiber: 5, meat: 1 });
  p.hasAxe = true;
  p.swing = 0.2;
  state.structures.push({ kind: 'campfire', x: p.x + 95, y: p.y + 52, lit: true, flicker: 0 });
  state.structures.push({ kind: 'shelter', x: p.x - 150, y: p.y + 72, lit: false, flicker: 0 });
  moveNode(state.trees, -125, -95, p, 2);
  moveNode(state.bushes, 185, 125, p);
  moveNode(state.rocks, -225, 95, p);
  moveNode(state.grasses, 230, -70, p);
  state.wolves.push({ x: p.x + 335, y: p.y - 145, hp: 30, attackTimer: 0, wanderAngle: 0, wanderTimer: 0, state: 'hunt' });
  world.say('Campfire built — its light keeps the wolves away');
  return { screen: SCREEN_PLAY, best: 0 };
}
