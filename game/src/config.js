// Mistvale — tuning constants. One place for every number the game balances on.
export const WORLD = { width: 2400, height: 1600 };
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const DAY_LENGTH = 120; // seconds per full day
export const DAY_FRACTION = 0.6; // share of the day that is daylight
export const DUSK_FRACTION = 0.1; // dusk after day
export const NIGHT_FRACTION = 0.25; // night after dusk (rest is dawn)
export const PLAYER = {
  speed: 215,
  radius: 16,
  maxHealth: 100,
  maxHunger: 100,
  reach: 78,
  gatherDamage: 1,
  attackDamage: 6,
  attackRange: 70,
  attackCooldown: 0.45,
};
export const HUNGER = { drainDay: 0.5, drainNight: 0.85, starveDamage: 2.5, berryRestore: 22, meatRestore: 30 };
export const WOLF = {
  speed: 158,
  radius: 14,
  bite: 12,
  biteCooldown: 1.2,
  hp: 30,
  sight: 400,
  campfireAvoid: 215,
  meatDrop: 2,
};
export const CAMPFIRE = { lightRadius: 235, healPerSecond: 2.5, healRange: 160, maxCount: 3 };
export const TORCH_LIGHT = 140;
export const WIN_NIGHTS = 3; // survive this many nights to win
export const GATHER = {
  tree: { hp: 3, yield: { wood: 3 }, name: 'pine' },
  rock: { hp: 3, yield: { stone: 3 }, name: 'boulder' },
  bush: { hp: 2, yield: { berry: 2 }, name: 'berry bush' },
  grass: { hp: 1, yield: { fiber: 2 }, name: 'dry grass' },
};
export const RECIPES = {
  campfire: { name: 'Campfire', key: '1', cost: { wood: 5, stone: 3 }, blurb: 'Light and warmth; wolves keep away' },
  torch: { name: 'Torch', key: '2', cost: { wood: 2, fiber: 1 }, blurb: 'Carried light for the night' },
  shelter: { name: 'Shelter', key: '3', cost: { wood: 8, fiber: 4 }, blurb: 'Sleep through the night, wake restored' },
  axe: { name: 'Axe', key: '4', cost: { wood: 3, stone: 2 }, blurb: 'Gather twice as fast, hit twice as hard' },
  bandage: { name: 'Bandage', key: '5', cost: { fiber: 2, berry: 1 }, blurb: 'Restore 25 health' },
};
export const CRAFT_KEYS = ['campfire', 'torch', 'shelter', 'axe', 'bandage'];
export const RESOURCE_NAMES = { wood: 'Wood', stone: 'Stone', berry: 'Berries', fiber: 'Fiber', meat: 'Meat' };
