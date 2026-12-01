// Mistvale's world: the valley, its resources, the day, and everything that
// happens in it — gathering, crafting, hunger, wolves, and surviving the night.
import {
  CAMPFIRE,
  DAY_LENGTH,
  GATHER,
  HUNGER,
  PLAYER,
  STEP,
  WIN_NIGHTS,
  WOLF,
  WORLD,
} from './config.js';
import { createRandom } from './random.js';
import { isNight, phaseOf } from './daynight.js';
import { craftRecipe, nearestShelter } from './craft.js';
import { createPlayer, nearestCampfire, nearestNode, nearestWolf, updatePlayer } from './player.js';
import { spawnNightWolves, updateWolves } from './creatures.js';

export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_CRAFT = 4;
export const EVENT_HURT = 8;
export const EVENT_OVER = 16;
export const EVENT_WIN = 32;

function scatter(random, count, margin, avoid) {
  const points = [];
  let guard = 0;
  while (points.length < count && guard < count * 40) {
    guard += 1;
    const x = random.range(margin, WORLD.width - margin);
    const y = random.range(margin, WORLD.height - margin);
    if (avoid && Math.hypot(x - avoid.x, y - avoid.y) < 260) continue;
    if (points.some((p) => Math.hypot(p.x - x, p.y - y) < 90)) continue;
    points.push({ x, y });
  }
  return points;
}

export function createWorld(random) {
  const world = {
    random,
    state: null,
    reset() {
      const cx = WORLD.width / 2;
      const cy = WORLD.height / 2;
      const state = {
        day: 1,
        dayTime: 8,
        elapsed: 0,
        player: createPlayer(cx, cy),
        inventory: { wood: 0, stone: 0, berry: 0, fiber: 0, meat: 0 },
        trees: scatter(random, 26, 90, { x: cx, y: cy }).map((p) => ({ ...p, hp: GATHER.tree.hp, shake: 0 })),
        rocks: scatter(random, 14, 90, { x: cx, y: cy }).map((p) => ({ ...p, hp: GATHER.rock.hp, shake: 0 })),
        bushes: scatter(random, 12, 90, { x: cx, y: cy }).map((p) => ({ ...p, hp: GATHER.bush.hp, shake: 0 })),
        grasses: scatter(random, 18, 90, { x: cx, y: cy }).map((p) => ({ ...p, hp: GATHER.grass.hp, shake: 0 })),
        wolves: [],
        structures: [],
        messages: [],
        floats: [],
        score: 0,
        kills: 0,
        gathered: 0,
        crafted: 0,
        nightsSurvived: 0,
        nightSpawned: false,
        over: false,
        won: false,
        overReason: '',
        phase: 'day',
      };
      world.state = state;
      return state;
    },
    step(dt, input) {
      const state = world.state;
      if (state.over || state.won) return 0;
      let events = 0;
      state.elapsed += dt;
      const prevPhase = state.phase;
      state.dayTime += dt;
      if (state.dayTime >= DAY_LENGTH) {
        state.dayTime -= DAY_LENGTH;
        state.day += 1;
        state.nightSpawned = false;
      }
      state.phase = phaseOf(state.dayTime);
      if (prevPhase === 'night' && state.phase === 'dawn') {
        state.nightsSurvived += 1;
        state.wolves = [];
        world.say('Dawn breaks — you survived the night');
        if (state.nightsSurvived >= WIN_NIGHTS) {
          state.won = true;
          state.score = world.computeScore();
          return EVENT_WIN;
        }
      }
      if (state.phase === 'night' && !state.nightSpawned) {
        state.nightSpawned = true;
        spawnNightWolves(state, world.random);
        world.say('Night falls — the wolves are out');
      }
      updatePlayer(state.player, input, dt);
      if (input.consume('gather')) {
        // E beside the shelter at night sleeps; otherwise it gathers.
        if (!world.trySleep()) {
          events |= world.gather();
        } else if (state.won) {
          return events | EVENT_WIN;
        }
      }
      if (input.consume('attack')) events |= world.attack();
      if (input.consume('eat')) events |= world.eat();
      // Craft keys 1-5 arrive as Digit1..Digit5 presses on the input's pressed set.
      for (const [key, code] of [['campfire', 'Digit1'], ['torch', 'Digit2'], ['shelter', 'Digit3'], ['axe', 'Digit4'], ['bandage', 'Digit5']]) {
        if (input.consume(code)) {
          const message = craftRecipe(state, key);
          if (message) {
            world.say(message);
            if (!message.startsWith('Need') && !message.startsWith('Already') && !message.startsWith('No room')) events |= EVENT_CRAFT;
          }
        }
      }
      if (input.consumeClick && input.consumeClick()) events |= world.clickAttackOrGather(input);
      if (updateWolves(state, dt)) {
        events |= EVENT_HURT;
        world.say('A wolf bit you!');
      }
      // Hunger, starvation, and the campfire's slow heal.
      const drain = isNight(state.dayTime) ? HUNGER.drainNight : HUNGER.drainDay;
      state.player.hunger = Math.max(0, state.player.hunger - drain * dt);
      if (state.player.hunger <= 0) state.player.health -= HUNGER.starveDamage * dt;
      const fire = nearestCampfire(state, CAMPFIRE.healRange);
      if (fire && state.player.health > 0) {
        state.player.health = Math.min(PLAYER.maxHealth, state.player.health + CAMPFIRE.healPerSecond * dt);
      }
      for (const s of state.structures) s.flicker = (s.flicker ?? 0) + dt;
      for (const node of [...state.trees, ...state.rocks, ...state.bushes, ...state.grasses]) node.shake = Math.max(0, node.shake - dt);
      for (const message of state.messages) message.t -= dt;
      state.messages = state.messages.filter((m) => m.t > 0);
      for (const f of state.floats) {
        f.t -= dt;
        f.y -= 22 * dt;
      }
      state.floats = state.floats.filter((f) => f.t > 0);
      if (state.player.health <= 0) {
        state.player.health = 0;
        state.over = true;
        state.overReason = state.player.hunger <= 0 ? 'Starved in the valley' : 'Slain by the wolves';
        state.score = world.computeScore();
        return events | EVENT_OVER;
      }
      state.score = world.computeScore();
      return events;
    },
    gather() {
      const state = world.state;
      const target = nearestNode(state);
      if (!target) return 0;
      const damage = state.player.hasAxe ? 2 : 1;
      target.node.hp -= damage;
      target.node.shake = 0.25;
      state.player.swing = 0.3;
      if (target.node.hp > 0) return EVENT_HIT;
      const spec = GATHER[target.kind];
      for (const [item, count] of Object.entries(spec.yield)) {
        state.inventory[item] = (state.inventory[item] ?? 0) + count;
        state.gathered += count;
        world.float(`+${count} ${item}`, target.node.x, target.node.y - 20);
      }
      const list = { tree: state.trees, rock: state.rocks, bush: state.bushes, grass: state.grasses }[target.kind];
      list.splice(list.indexOf(target.node), 1);
      return EVENT_PICKUP;
    },
    attack() {
      const state = world.state;
      const p = state.player;
      if (p.attackTimer > 0) return 0;
      const wolf = nearestWolf(state);
      if (!wolf) return world.gather();
      p.attackTimer = PLAYER.attackCooldown;
      p.swing = 0.3;
      wolf.hp -= p.hasAxe ? 15 : PLAYER.attackDamage;
      if (wolf.hp > 0) return EVENT_HIT;
      state.wolves.splice(state.wolves.indexOf(wolf), 1);
      state.inventory.meat = (state.inventory.meat ?? 0) + WOLF.meatDrop;
      state.kills += 1;
      world.float(`+${WOLF.meatDrop} meat`, wolf.x, wolf.y - 20);
      world.say('Wolf down — it drops meat');
      return EVENT_PICKUP;
    },
    clickAttackOrGather(input) {
      const state = world.state;
      const p = state.player;
      const clickX = input.mouse.x;
      const clickY = input.mouse.y;
      // Clicks land in screen space; the camera centres on the player, so
      // translate them back to world space before choosing a target.
      const cam = world.camera();
      const wx = clickX + cam.x;
      const wy = clickY + cam.y;
      let wolf = null;
      let best = PLAYER.attackRange + 40;
      for (const w of state.wolves) {
        const d = Math.hypot(w.x - wx, w.y - wy);
        if (d < best) {
          best = d;
          wolf = w;
        }
      }
      if (wolf && Math.hypot(wolf.x - p.x, wolf.y - p.y) < PLAYER.attackRange + 40) return world.attack();
      return world.gather();
    },
    eat() {
      const state = world.state;
      const p = state.player;
      if ((state.inventory.berry ?? 0) > 0) {
        state.inventory.berry -= 1;
        p.hunger = Math.min(PLAYER.maxHunger, p.hunger + HUNGER.berryRestore);
        world.say('Ate berries — hunger +22');
        return EVENT_PICKUP;
      }
      if ((state.inventory.meat ?? 0) > 0) {
        state.inventory.meat -= 1;
        p.hunger = Math.min(PLAYER.maxHunger, p.hunger + HUNGER.meatRestore);
        world.say('Ate meat — hunger +30');
        return EVENT_PICKUP;
      }
      world.say('Nothing to eat — gather berries first');
      return 0;
    },
    /** E beside the shelter at night sleeps through it. False when it does not apply. */
    trySleep() {
      const state = world.state;
      const shelter = nearestShelter(state, 110);
      if (!shelter) return false;
      if (state.phase !== 'night' && state.phase !== 'dusk') return false;
      state.dayTime = 8;
      state.day += 1;
      state.nightSpawned = false;
      state.wolves = [];
      state.nightsSurvived += 1;
      state.player.health = Math.min(PLAYER.maxHealth, state.player.health + 40);
      state.player.hunger = Math.max(0, state.player.hunger - 15);
      world.say(`Slept through the night — Day ${state.day}`);
      if (state.nightsSurvived >= WIN_NIGHTS) {
        state.won = true;
        state.score = world.computeScore();
      }
      return true;
    },
    camera() {
      const state = world.state;
      const p = state.player;
      return {
        x: Math.max(0, Math.min(WORLD.width - 1280, p.x - 640)),
        y: Math.max(0, Math.min(WORLD.height - 720, p.y - 360)),
      };
    },
    say(text) {
      const state = world.state;
      state.messages.push({ text, t: 4 });
      if (state.messages.length > 4) state.messages.shift();
    },
    float(text, x, y) {
      world.state.floats.push({ text, x, y, t: 1.2 });
    },
    computeScore() {
      const state = world.state;
      return state.nightsSurvived * 150 + state.gathered * 2 + state.kills * 25 + state.crafted * 15 + state.day * 10;
    },
  };
  world.reset();
  return world;
}
