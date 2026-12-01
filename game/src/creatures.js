// Wolves: what they want at night, and how the campfire turns them away.
import { WOLF } from './config.js';

export function createWolf(x, y) {
  return { x, y, hp: WOLF.hp, attackTimer: 0, wanderAngle: Math.random() * Math.PI * 2, wanderTimer: 0, state: 'hunt' };
}

export function spawnNightWolves(state, random) {
  const count = 2 + Math.min(2, state.day - 1);
  const p = state.player;
  for (let i = 0; i < count; i += 1) {
    let x;
    let y;
    let tries = 0;
    do {
      const edge = random.int(0, 3);
      if (edge === 0) {
        x = random.range(60, 2340);
        y = random.range(60, 220);
      } else if (edge === 1) {
        x = random.range(60, 2340);
        y = random.range(1380, 1540);
      } else if (edge === 2) {
        x = random.range(60, 220);
        y = random.range(60, 1540);
      } else {
        x = random.range(2180, 2340);
        y = random.range(60, 1540);
      }
      tries += 1;
    } while (Math.hypot(x - p.x, y - p.y) < 520 && tries < 12);
    state.wolves.push(createWolf(x, y));
  }
}

function nearLitCampfire(state, x, y) {
  for (const s of state.structures) {
    if (s.kind === 'campfire' && s.lit && Math.hypot(x - s.x, y - s.y) < WOLF.campfireAvoid) return s;
  }
  return null;
}

/** Move every wolf one step. Returns true when a bite landed this step. */
export function updateWolves(state, dt) {
  const p = state.player;
  let bit = false;
  for (const wolf of state.wolves) {
    wolf.attackTimer = Math.max(0, wolf.attackTimer - dt);
    wolf.wanderTimer -= dt;
    const fire = nearLitCampfire(state, wolf.x, wolf.y);
    const distToPlayer = Math.hypot(p.x - wolf.x, p.y - wolf.y);
    let vx = 0;
    let vy = 0;
    if (fire) {
      // The firelight turns them: run away from the campfire.
      const away = Math.atan2(wolf.y - fire.y, wolf.x - fire.x);
      vx = Math.cos(away);
      vy = Math.sin(away);
      wolf.state = 'flee';
    } else if (distToPlayer < WOLF.sight) {
      vx = (p.x - wolf.x) / distToPlayer;
      vy = (p.y - wolf.y) / distToPlayer;
      wolf.state = 'hunt';
      if (distToPlayer < 16 + WOLF.radius + 6) {
        if (wolf.attackTimer <= 0) {
          p.health -= WOLF.bite;
          wolf.attackTimer = WOLF.biteCooldown;
          bit = true;
          // Knock the player a step back so the bite reads.
          p.x += vx * 14;
          p.y += vy * 14;
        }
      }
    } else {
      if (wolf.wanderTimer <= 0) {
        wolf.wanderAngle = Math.random() * Math.PI * 2;
        wolf.wanderTimer = 1.5 + Math.random() * 2;
      }
      vx = Math.cos(wolf.wanderAngle);
      vy = Math.sin(wolf.wanderAngle);
      wolf.state = 'wander';
    }
    const speed = wolf.state === 'hunt' ? WOLF.speed : WOLF.speed * 0.7;
    wolf.x = Math.max(30, Math.min(2370, wolf.x + vx * speed * dt));
    wolf.y = Math.max(30, Math.min(1570, wolf.y + vy * speed * dt));
  }
  return bit;
}
