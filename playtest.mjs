// Logic checks for Mistvale, run in node: `node playtest.mjs`.
// No browser needed — the world, crafting, wolves and the day cycle are pure JS.
// Each check prints PASS or FAIL and the process exits non-zero on any failure.
import { createRandom } from './game/src/random.js';
import { createWorld, EVENT_CRAFT, EVENT_HIT, EVENT_OVER, EVENT_PICKUP, EVENT_WIN } from './game/src/world.js';
import { lightLevel, phaseOf } from './game/src/daynight.js';

let passed = 0;
let failed = 0;
function check(name, condition) {
  if (condition) {
    passed += 1;
    console.log(`PASS ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL ${name}`);
  }
}

function fakeInput(codes = [], keys = []) {
  const pressed = new Set(codes);
  const held = new Set(keys);
  return {
    pressed,
    moveX() {
      return ((held.has('KeyD') || held.has('ArrowRight')) ? 1 : 0) - ((held.has('KeyA') || held.has('ArrowLeft')) ? 1 : 0);
    },
    moveY() {
      return ((held.has('KeyS') || held.has('ArrowDown')) ? 1 : 0) - ((held.has('KeyW') || held.has('ArrowUp')) ? 1 : 0);
    },
    consume(code) {
      if (pressed.has(code)) {
        pressed.delete(code);
        return true;
      }
      return false;
    },
    endFrame() {},
  };
}

function stepMany(world, seconds, input) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i += 1) world.step(1 / 60, input ?? fakeInput());
}

function freshWorld(seed = 7) {
  return createWorld(createRandom(seed));
}

// 1. A fixed seed grows the same valley twice.
{
  const a = freshWorld();
  const b = freshWorld();
  check('seed 7 is deterministic', a.state.trees[0].x === b.state.trees[0].x && a.state.trees[0].y === b.state.trees[0].y && a.state.trees.length === b.state.trees.length);
}

// 2. Movement: holding D for one second walks right about one speed-length.
{
  const world = freshWorld();
  const x0 = world.state.player.x;
  stepMany(world, 1, fakeInput([], ['KeyD']));
  check('player moves right with D', world.state.player.x - x0 > 180 && world.state.player.x - x0 < 240);
}

// 3. Gathering: three chops on a pine give 3 wood and the tree is gone.
{
  const world = freshWorld();
  const state = world.state;
  const tree = state.trees[0];
  state.player.x = tree.x - 40;
  state.player.y = tree.y;
  for (const list of [state.rocks, state.bushes, state.grasses]) {
    for (let i = list.length - 1; i >= 0; i -= 1) {
      if (Math.hypot(list[i].x - state.player.x, list[i].y - state.player.y) < 100) list.splice(i, 1);
    }
  }
  const treeCount = state.trees.length;
  world.step(1 / 60, fakeInput(['gather']));
  world.step(1 / 60, fakeInput(['gather']));
  const events = world.step(1 / 60, fakeInput(['gather']));
  check('three gathers yield 3 wood', state.inventory.wood === 3 && state.trees.length === treeCount - 1 && (events & EVENT_PICKUP) !== 0);
}

// 4. Gathering out of reach does nothing.
{
  const world = freshWorld();
  world.step(1 / 60, fakeInput(['gather']));
  check('gather with nothing in reach gives nothing', world.state.inventory.wood === 0 && world.state.gathered === 0);
}

// 5. Crafting a campfire spends the cost and places it.
{
  const world = freshWorld();
  const state = world.state;
  state.inventory.wood = 5;
  state.inventory.stone = 3;
  const events = world.step(1 / 60, fakeInput(['Digit1']));
  check('campfire crafts and spends 5 wood + 3 stone', state.structures.length === 1 && state.structures[0].kind === 'campfire' && state.inventory.wood === 0 && state.inventory.stone === 0 && (events & EVENT_CRAFT) !== 0);
}

// 6. Crafting without the materials is refused.
{
  const world = freshWorld();
  world.step(1 / 60, fakeInput(['Digit1']));
  check('campfire without materials is refused', world.state.structures.length === 0);
}

// 7. An axe gathers twice as fast.
{
  const world = freshWorld();
  const state = world.state;
  const tree = state.trees[0];
  state.player.x = tree.x - 40;
  state.player.y = tree.y;
  state.player.hasAxe = true;
  world.step(1 / 60, fakeInput(['gather']));
  check('axe takes 2 hp off a tree in one chop', tree.hp === 1);
}

// 8. Nightfall spawns wolves.
{
  const world = freshWorld();
  world.state.dayTime = 83;
  stepMany(world, 1.5);
  check('wolves spawn at nightfall', world.state.phase === 'night' && world.state.wolves.length >= 2);
}

// 9. A wolf beside the player bites.
{
  const world = freshWorld();
  const state = world.state;
  state.wolves.push({ x: state.player.x + 20, y: state.player.y, hp: 30, attackTimer: 0, wanderAngle: 0, wanderTimer: 0, state: 'hunt' });
  stepMany(world, 0.1);
  check('wolf bite costs 12 health', state.player.health === 88);
}

// 10. A wolf inside campfire light runs away from the fire.
{
  const world = freshWorld();
  const state = world.state;
  state.structures.push({ kind: 'campfire', x: state.player.x + 300, y: state.player.y, lit: true, flicker: 0 });
  state.wolves.push({ x: state.player.x + 400, y: state.player.y, hp: 30, attackTimer: 0, wanderAngle: 0, wanderTimer: 0, state: 'hunt' });
  const before = Math.hypot(state.wolves[0].x - (state.player.x + 300), state.wolves[0].y - state.player.y);
  stepMany(world, 1);
  const after = Math.hypot(state.wolves[0].x - (state.player.x + 300), state.wolves[0].y - state.player.y);
  check('wolf flees campfire light', after > before + 40 && state.wolves[0].state === 'flee');
}

// 11. Hunger at zero starves the player.
{
  const world = freshWorld();
  const state = world.state;
  state.player.hunger = 0;
  state.player.health = 100;
  stepMany(world, 2);
  check('starving drains health', state.player.health < 96);
}

// 12. Eating berries restores hunger.
{
  const world = freshWorld();
  const state = world.state;
  state.player.hunger = 50;
  state.inventory.berry = 1;
  world.step(1 / 60, fakeInput(['eat']));
  check('eating a berry restores 22 hunger', state.player.hunger >= 71 && state.inventory.berry === 0);
}

// 13. Sleeping beside the shelter at night skips to morning.
{
  const world = freshWorld();
  const state = world.state;
  state.dayTime = 100;
  state.structures.push({ kind: 'shelter', x: state.player.x + 50, y: state.player.y, lit: false, flicker: 0 });
  world.step(1 / 60, fakeInput(['gather']));
  check('sleeping skips the night', state.day === 2 && state.dayTime === 8 && state.nightsSurvived === 1 && state.wolves.length === 0);
}

// 14. Sleeping through the third night wins the game.
{
  const world = freshWorld();
  const state = world.state;
  state.nightsSurvived = 2;
  state.dayTime = 100;
  state.structures.push({ kind: 'shelter', x: state.player.x + 50, y: state.player.y, lit: false, flicker: 0 });
  const events = world.step(1 / 60, fakeInput(['gather']));
  check('third night survived wins', state.won === true && (events & EVENT_WIN) !== 0);
}

// 15. Surviving dawn after the third night also wins.
{
  const world = freshWorld();
  const state = world.state;
  state.nightsSurvived = 2;
  state.dayTime = 113.9;
  let events = 0;
  for (let i = 0; i < 12; i += 1) events |= world.step(1 / 60, fakeInput());
  check('dawn after third night wins', state.won === true && (events & EVENT_WIN) !== 0);
}

// 16. A campfire heals the player standing in its warmth.
{
  const world = freshWorld();
  const state = world.state;
  state.player.health = 50;
  state.structures.push({ kind: 'campfire', x: state.player.x + 50, y: state.player.y, lit: true, flicker: 0 });
  stepMany(world, 2);
  check('campfire heals 2.5 health per second', state.player.health > 54);
}

// 17. The day cycle reads right: day, dusk, night, dawn, in order.
{
  check('day cycle phases', phaseOf(10) === 'day' && phaseOf(78) === 'dusk' && phaseOf(100) === 'night' && phaseOf(117) === 'dawn');
  check('night is darker than day', lightLevel(100) < lightLevel(10) && lightLevel(10) === 1);
}

// 18. Attacking with an axe kills a wolf and drops meat.
{
  const world = freshWorld();
  const state = world.state;
  state.player.hasAxe = true;
  state.wolves.push({ x: state.player.x + 30, y: state.player.y, hp: 30, attackTimer: 0, wanderAngle: 0, wanderTimer: 0, state: 'hunt' });
  const first = world.step(1 / 60, fakeInput(['attack']));
  stepMany(world, 0.5);
  const second = world.step(1 / 60, fakeInput(['attack']));
  check('axe kills a wolf in two hits and drops 2 meat', (first & EVENT_HIT) !== 0 && state.wolves.length === 0 && state.inventory.meat === 2 && state.kills === 1 && (second & EVENT_PICKUP) !== 0);
}

// 19. Starving to death ends the game.
{
  const world = freshWorld();
  const state = world.state;
  state.player.hunger = 0;
  state.player.health = 1;
  let events = 0;
  for (let i = 0; i < 60; i += 1) events |= world.step(1 / 60, fakeInput());
  check('death ends the game with a reason', state.over === true && state.overReason === 'Starved in the valley' && (events & EVENT_OVER) !== 0);
}

// 20. The score grows with what the player does.
{
  const world = freshWorld();
  const state = world.state;
  state.gathered = 10;
  state.kills = 2;
  state.crafted = 1;
  state.nightsSurvived = 1;
  check('score rewards gathering, kills, crafting and nights', world.computeScore() === 150 + 20 + 50 + 15 + 10);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
