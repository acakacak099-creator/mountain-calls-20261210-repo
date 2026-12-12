// config.js — sizes, region names, quest text and gear definitions.
// One job: the game's fixed data, so generation and rules read the same table.

export const REGION_W = 24;          // tiles per region, wide
export const REGION_H = 15;          // tiles per region, tall
export const GRID = 3;               // 3 x 3 = nine regions
export const WORLD_W = REGION_W * GRID;
export const WORLD_H = REGION_H * GRID;

// Regions are numbered 1..9 left-to-right, top-to-bottom as drawn on the
// minimap. The trailhead is region 7 (bottom-left, the valley); the pass
// climbs to region 3 (top-right). Themes drive terrain and hazards.
export const REGIONS = [
  { name: 'Goat Crags',     theme: 'crags' },
  { name: 'Wind Gap',       theme: 'wind' },
  { name: 'Summit Shrine',  theme: 'shrine' },
  { name: 'Lantern Hollow', theme: 'dark' },
  { name: 'Scree Steps',    theme: 'scree' },
  { name: 'Icefall',        theme: 'ice' },
  { name: 'Trailhead Pines', theme: 'pines' },
  { name: 'Old Toll Road',  theme: 'road' },
  { name: 'Beast\u2019s Den', theme: 'den' },
];

// The seed picks exactly one quest. Each names its target region and the
// gear that gates it, so the clue can be generated from the truth.
export const QUESTS = {
  relic: {
    title: 'Recover the Sun Relic',
    targetRegion: 2,                 // Summit Shrine (index 2)
    gear: 'crampons',
    verb: 'take the Sun Relic from its plinth',
  },
  curse: {
    title: 'Break the Hollow Curse',
    targetRegion: 3,                 // Lantern Hollow (index 3)
    gear: 'bell',
    verb: 'ring the ward bell at the curse stone',
  },
  beast: {
    title: 'Drive Out the Pass Beast',
    targetRegion: 8,                 // Beast's Den (index 8)
    gear: 'spear',
    verb: 'wound the beast until it flees the pass',
  },
};

// Gear found in the pass. `gates` is the danger it answers; the panel lists
// what you carry and what it opens, so decisions read at a glance.
export const GEAR = {
  crampons: { glyph: 'c', name: 'iron crampons', gates: 'ice ~ no longer slips' },
  lantern:  { glyph: 'L', name: 'ember lantern', gates: 'dark regions stay lit' },
  rope:     { glyph: 'r', name: 'climbing rope', gates: 'scree % no longer slides' },
  bell:     { glyph: 'b', name: 'ward bell',     gates: 'wraiths keep their distance' },
  spear:    { glyph: 's', name: 'silver spear',  gates: 'bites the beast deep [f]' },
};

// Where each piece of gear is cached (region index). Always reachable before
// the danger it gates: crampons before the Icefall, lantern before the
// Hollow's heart, rope before the worst scree, quest gear mid-pass.
export const GEAR_HOME = { crampons: 7, lantern: 6, rope: 4, bell: 1, spear: 0 };

export const PLAYER = { hp: 14, stamina: 6, stones: 3 };
export const KEYS_HELP =
  'Move/attack: arrows, WASD or HJKL · wait . · brace b · throw stone t + dir\n' +
  'Use gear f (flare / bell / spear thrust) · eat ration e · new seed n · help ?';
