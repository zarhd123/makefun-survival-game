// The survivor: movement, and the targeting for gathering and attacking.
import { PLAYER, WORLD } from './config.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    facing: 1,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    hasTorch: false,
    hasAxe: false,
    attackTimer: 0,
    swing: 0,
    moving: false,
  };
}

export function updatePlayer(player, input, dt) {
  const mx = input.moveX();
  const my = input.moveY();
  const len = Math.hypot(mx, my) || 1;
  player.moving = mx !== 0 || my !== 0;
  if (player.moving) {
    player.x += (mx / len) * PLAYER.speed * dt;
    player.y += (my / len) * PLAYER.speed * dt;
    if (mx !== 0) player.facing = mx > 0 ? 1 : -1;
  }
  player.x = Math.max(40, Math.min(WORLD.width - 40, player.x));
  player.y = Math.max(40, Math.min(WORLD.height - 40, player.y));
  player.attackTimer = Math.max(0, player.attackTimer - dt);
  player.swing = Math.max(0, player.swing - dt);
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Nearest gatherable node (tree, rock, bush, grass) within the player's reach. */
export function nearestNode(state) {
  const p = state.player;
  let best = null;
  let bestDist = PLAYER.reach;
  const pools = [
    ['tree', state.trees],
    ['rock', state.rocks],
    ['bush', state.bushes],
    ['grass', state.grasses],
  ];
  for (const [kind, list] of pools) {
    for (const node of list) {
      const d = distance(p.x, p.y, node.x, node.y);
      if (d < bestDist) {
        bestDist = d;
        best = { kind, node };
      }
    }
  }
  return best;
}

/** Nearest wolf within the player's attack range. */
export function nearestWolf(state) {
  const p = state.player;
  let best = null;
  let bestDist = PLAYER.attackRange;
  for (const wolf of state.wolves) {
    const d = distance(p.x, p.y, wolf.x, wolf.y);
    if (d < bestDist) {
      bestDist = d;
      best = wolf;
    }
  }
  return best;
}

/** Nearest lit campfire within range, for healing and wolf repulsion. */
export function nearestCampfire(state, range) {
  const p = state.player;
  let best = null;
  let bestDist = range;
  for (const s of state.structures) {
    if (s.kind !== 'campfire' || !s.lit) continue;
    const d = distance(p.x, p.y, s.x, s.y);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return best;
}

export function nearestShelter(state, range) {
  const p = state.player;
  for (const s of state.structures) {
    if (s.kind === 'shelter' && distance(p.x, p.y, s.x, s.y) < range) return s;
  }
  return null;
}
