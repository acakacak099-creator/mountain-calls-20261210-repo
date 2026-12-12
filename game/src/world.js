// world.js — seeded generation of the nine-region pass. One job: turn a
// seed into tiles, one quest, a true clue, gear caches and enemy dens,
// with every region connected by passes the return journey can change.

import { REGION_W, REGION_H, GRID, WORLD_W, WORLD_H, REGIONS, QUESTS, GEAR, GEAR_HOME } from './config.js';

export const regionIndex = (x, y) =>
  Math.floor(y / REGION_H) * GRID + Math.floor(x / REGION_W);
export const regionName = (i) => `${i + 1} · ${REGIONS[i].name}`;

const PASSABLE = new Set(['.', ',', '=', '~', '%', '<', '*', '+']);
export const isPassable = (ch) => PASSABLE.has(ch);

function blankTiles() {
  return Array.from({ length: WORLD_H }, () => Array(WORLD_W).fill('.'));
}

// Scatter one region's theme terrain. Borders are drawn later, so scatter
// stays one tile inside the region rectangle.
function scatterRegion(tiles, rng, index) {
  const rx = (index % GRID) * REGION_W;
  const ry = Math.floor(index / GRID) * REGION_H;
  const theme = REGIONS[index].theme;
  const put = (ch, n) => {
    for (let k = 0; k < n; k++) {
      const x = rx + rng.range(1, REGION_W - 2);
      const y = ry + rng.range(1, REGION_H - 2);
      if (tiles[y][x] === '.') tiles[y][x] = ch;
    }
  };
  put(',', 26);                       // wind-scoured grass / grit everywhere
  if (theme === 'pines') { put('T', 34); put('#', 8); }
  if (theme === 'road')  { put('T', 14); put('#', 16); put('%', 6); }
  if (theme === 'scree') { put('%', 52); put('#', 20); }
  if (theme === 'ice')   { put('~', 74); put('#', 14); }
  if (theme === 'dark')  { put('#', 44); put('T', 6); }
  if (theme === 'crags') { put('#', 38); put('%', 22); put('^', 8); }
  if (theme === 'wind')  { put('#', 24); put('%', 16); put('^', 6); }
  if (theme === 'shrine'){ put('#', 22); put('~', 20); }
  if (theme === 'den')   { put('#', 34); put('T', 10); }
}

// Rock walls on every region border, with two pass openings ('=') cut into
// each shared edge. Openings are remembered: the avalanche can seal some.
function drawBorders(tiles, rng) {
  const openings = [];
  for (let x = 0; x < WORLD_W; x++) { tiles[0][x] = '#'; tiles[WORLD_H - 1][x] = '#'; }
  for (let y = 0; y < WORLD_H; y++) { tiles[y][0] = '#'; tiles[y][WORLD_W - 1] = '#'; }
  for (let g = 1; g < GRID; g++) {
    const x = g * REGION_W;
    for (let y = 0; y < WORLD_H; y++) tiles[y][x] = '#';
    const y = g * REGION_H;
    for (let xx = 0; xx < WORLD_W; xx++) tiles[y][xx] = '#';
  }
  const cut = (x, y) => { tiles[y][x] = '='; openings.push({ x, y }); };
  for (let g = 1; g < GRID; g++) {
    for (let band = 0; band < GRID; band++) {
      // vertical border x, within horizontal band `band`: two openings
      for (let k = 0; k < 2; k++)
        cut(g * REGION_W, band * REGION_H + rng.range(3, REGION_H - 4));
      // horizontal border y, within vertical band `band`: two openings
      for (let k = 0; k < 2; k++)
        cut(band * REGION_W + rng.range(3, REGION_W - 4), g * REGION_H);
    }
  }
  return openings;
}

// BFS over passable tiles; returns a Set of "x,y" reachable from (sx,sy).
function reachable(tiles, sx, sy) {
  const seen = new Set([sx + ',' + sy]);
  const queue = [[sx, sy]];
  while (queue.length) {
    const [x, y] = queue.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, key = nx + ',' + ny;
      if (nx < 0 || ny < 0 || nx >= WORLD_W || ny >= WORLD_H || seen.has(key)) continue;
      if (!isPassable(tiles[ny][nx])) continue;
      seen.add(key); queue.push([nx, ny]);
    }
  }
  return seen;
}

// Carve an L-shaped path of floor from (x0,y0) to (x1,y1), never through
// the outer rim. Used to guarantee every point of interest is reachable.
function carve(tiles, x0, y0, x1, y1) {
  let x = x0, y = y0;
  const step = () => { if (tiles[y][x] === '#' || tiles[y][x] === 'T' || tiles[y][x] === '^') tiles[y][x] = '.'; };
  while (x !== x1) { step(); x += Math.sign(x1 - x); }
  while (y !== y1) { step(); y += Math.sign(y1 - y); }
  step();
}

function freeTileIn(tiles, rng, index, taken) {
  const rx = (index % GRID) * REGION_W;
  const ry = Math.floor(index / GRID) * REGION_H;
  for (let tries = 0; tries < 400; tries++) {
    const x = rx + rng.range(2, REGION_W - 3);
    const y = ry + rng.range(2, REGION_H - 3);
    const key = x + ',' + y;
    if (isPassable(tiles[y][x]) && tiles[y][x] !== '=' && !taken.has(key)) {
      taken.add(key);
      return { x, y };
    }
  }
  return { x: rx + 3, y: ry + 3 };
}

const ENEMIES_BY_THEME = {
  pines: ['wolf'], road: ['wolf', 'goat'], scree: ['goat'], ice: ['wolf'],
  dark: ['wraith', 'bat'], crags: ['goat', 'bat'], wind: ['goat', 'wolf'],
  shrine: ['wraith'], den: ['wolf'],
};

export function generateWorld(rng) {
  const tiles = blankTiles();
  for (let i = 0; i < 9; i++) scatterRegion(tiles, rng, i);
  const openings = drawBorders(tiles, rng);

  const questKey = rng.pick(Object.keys(QUESTS));
  const quest = QUESTS[questKey];
  const taken = new Set();

  // Trailhead: start and the way home, bottom-left region (index 6).
  const start = { x: 3, y: WORLD_H - 4 };
  const exit = { x: 2, y: WORLD_H - 3 };
  tiles[exit.y][exit.x] = '<';
  taken.add(start.x + ',' + start.y); taken.add(exit.x + ',' + exit.y);
  const cairn = { x: start.x + 3, y: start.y - 1 };
  tiles[cairn.y][cairn.x] = '*';
  taken.add(cairn.x + ',' + cairn.y);

  // Gear caches, then the quest target, then supplies.
  const items = [];
  for (const [kind, home] of Object.entries(GEAR_HOME)) {
    const p = freeTileIn(tiles, rng, home, taken);
    items.push({ ...p, kind, glyph: GEAR[kind].glyph });
  }
  const target = freeTileIn(tiles, rng, quest.targetRegion, taken);
  const targetGlyph = questKey === 'relic' ? 'O' : questKey === 'curse' ? '&' : 'Y';
  items.push({ ...target, kind: 'quest', glyph: targetGlyph });
  for (let i = 0; i < 9; i++) {
    const p = freeTileIn(tiles, rng, i, taken);
    items.push({ ...p, kind: i % 2 ? 'stones' : 'ration', glyph: i % 2 ? 'o' : '!' });
  }

  // Guarantee: every opening, cache and the target reachable from start.
  const pois = [...openings, ...items, cairn, exit];
  for (const poi of pois) {
    if (!reachable(tiles, start.x, start.y).has(poi.x + ',' + poi.y))
      carve(tiles, poi.x, poi.y, start.x, start.y);
  }
  // Carving may have overwritten special tiles; restore them.
  tiles[exit.y][exit.x] = '<';
  tiles[cairn.y][cairn.x] = '*';
  for (const o of openings) if (tiles[o.y][o.x] === '#') tiles[o.y][o.x] = '=';

  // Enemy dens: two per region outside the trailhead, denser near the quest.
  const spawns = [];
  for (let i = 0; i < 9; i++) {
    if (i === 6) continue;
    const kinds = ENEMIES_BY_THEME[REGIONS[i].theme];
    const n = i === quest.targetRegion ? 3 : 2;
    for (let k = 0; k < n; k++) {
      const p = freeTileIn(tiles, rng, i, taken);
      spawns.push({ ...p, kind: kinds[k % kinds.length] });
    }
  }

  // The clue is generated from the truth: quest, region and gating gear.
  const clue =
    `True clue: ${quest.verb} in ${regionName(quest.targetRegion)}. ` +
    `Take the ${GEAR[quest.gear].name} — then come back down; ` +
    `the mountain will not hold still behind you.`;

  return { tiles, openings, questKey, quest, clue, start, exit, cairn, target, items, spawns };
}

// The return journey: once the quest is done the pass changes. An avalanche
// seals two openings with rubble, a crack opens a shortcut through one
// border, and wolves come down onto the road home. Returns log lines.
export function changeThePass(world, rng) {
  const lines = ['THE PASS HAS CHANGED — an avalanche roars somewhere above you!'];
  const shuffled = rng.shuffle([...world.openings]);
  let sealed = 0;
  for (const o of shuffled) {
    if (sealed >= 2) break;
    // Never seal the only way home: keep the trailhead's edges open.
    if (regionIndex(o.x, o.y) === 6) continue;
    world.tiles[o.y][o.x] = 'X';
    sealed++;
  }
  if (sealed) lines.push(`${sealed} pass${sealed > 1 ? 'es are' : ' is'} buried under rubble X. Find another way down.`);
  // A crack splits one border wall: a new, rough shortcut.
  for (let tries = 0; tries < 200; tries++) {
    const x = rng.pick([REGION_W, REGION_W * 2]);
    const y = rng.range(2, WORLD_H - 3);
    if (world.tiles[y][x] === '#' && isPassable(world.tiles[y][x - 1]) && isPassable(world.tiles[y][x + 1])) {
      world.tiles[y][x] = '+';
      lines.push('A crack + has split a cliff wall — a shortcut, if you dare.');
      break;
    }
  }
  lines.push('Storm wind now shoves you on exposed ground. Get home to the trailhead <.');
  return lines;
}
