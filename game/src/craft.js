// Crafting: the recipes, whether the player can afford one, and what it does.
import { CAMPFIRE, RECIPES } from './config.js';

export function canCraft(inventory, recipeKey) {
  const recipe = RECIPES[recipeKey];
  if (!recipe) return false;
  return Object.entries(recipe.cost).every(([item, count]) => (inventory[item] ?? 0) >= count);
}

export function payCost(inventory, cost) {
  for (const [item, count] of Object.entries(cost)) inventory[item] = (inventory[item] ?? 0) - count;
}

export function countCampfires(state) {
  return state.structures.filter((s) => s.kind === 'campfire').length;
}

/** Nearest shelter within range of the player, for sleeping through the night. */
export function nearestShelter(state, range) {
  const p = state.player;
  for (const s of state.structures) {
    if (s.kind === 'shelter' && Math.hypot(p.x - s.x, p.y - s.y) < range) return s;
  }
  return null;
}

/**
 * Apply a recipe to the world. Returns a message for the HUD, or null when it
 * cannot be done right now (too expensive, or nowhere to put it).
 */
export function craftRecipe(state, recipeKey) {
  const recipe = RECIPES[recipeKey];
  if (!recipe) return null;
  if (!canCraft(state.inventory, recipeKey)) return `Need ${costText(recipe.cost)} for ${recipe.name}`;
  const p = state.player;
  if (recipeKey === 'campfire') {
    if (countCampfires(state) >= CAMPFIRE.maxCount) return 'No room for another campfire';
    payCost(state.inventory, recipe.cost);
    state.structures.push({ kind: 'campfire', x: p.x + 46, y: p.y + 30, lit: true, flicker: 0 });
    state.crafted += 1;
    return 'Campfire built — its light keeps the wolves away';
  }
  if (recipeKey === 'torch') {
    if (p.hasTorch) return 'Already carrying a torch';
    payCost(state.inventory, recipe.cost);
    p.hasTorch = true;
    state.crafted += 1;
    return 'Torch lit — the dark is not so dark now';
  }
  if (recipeKey === 'shelter') {
    if (state.structures.some((s) => s.kind === 'shelter')) return 'Shelter already built';
    payCost(state.inventory, recipe.cost);
    state.structures.push({ kind: 'shelter', x: p.x - 70, y: p.y + 44, lit: false, flicker: 0 });
    state.crafted += 1;
    return 'Shelter built — press E beside it at night to sleep';
  }
  if (recipeKey === 'axe') {
    if (p.hasAxe) return 'Already carrying an axe';
    payCost(state.inventory, recipe.cost);
    p.hasAxe = true;
    state.crafted += 1;
    return 'Axe crafted — gathering is twice as fast';
  }
  if (recipeKey === 'bandage') {
    if (p.health >= 100) return 'Already at full health';
    payCost(state.inventory, recipe.cost);
    p.health = Math.min(100, p.health + 25);
    state.crafted += 1;
    return 'Bandage used — health +25';
  }
  return null;
}

export function costText(cost) {
  return Object.entries(cost)
    .map(([item, count]) => `${count} ${item}`)
    .join(' + ');
}
