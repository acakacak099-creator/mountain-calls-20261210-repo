// actors.js — the creatures of the pass and their telegraphed intents.
// One job: an ordinary encounter must offer a real choice, so every enemy
// winds up visibly (!) on a marked tile before it strikes. Sidestep the
// marked tile, brace through it, throw a stone, or spend gear — each
// answer costs something different.

export const KINDS = {
  wolf:   { glyph: 'w', name: 'pass wolf',   hp: 3,  dmg: 2, color: '#c8b28a' },
  goat:   { glyph: 'g', name: 'crag goat',   hp: 4,  dmg: 3, color: '#e8e3d5' },
  bat:    { glyph: 'b', name: 'hollow bat',  hp: 2,  dmg: 1, color: '#b39ddb' },
  wraith: { glyph: 'W', name: 'curse wraith', hp: 4, dmg: 2, color: '#8fd8ff' },
  beast:  { glyph: 'Y', name: 'the Pass Beast', hp: 13, dmg: 3, color: '#ff8a7a' },
};

export function makeEnemy(kind, x, y) {
  const def = KINDS[kind];
  return { kind, x, y, hp: def.hp, maxHp: def.hp, state: 'stalk', tx: -1, ty: -1, stun: 0 };
}

const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// One enemy turn. `api` is the game's small surface: passable(x,y),
// occupied(x,y), hurtPlayer(dmg, sourceName), log(msg), rng, player, gear.
// Returns nothing; mutates the enemy and calls api for effects.
export function enemyTurn(e, api) {
  const p = api.player;
  if (e.stun > 0) { e.stun--; e.state = 'stalk'; return; }

  // A wound-up enemy strikes its marked tile, whatever stands there now.
  if (e.state === 'windup') {
    e.state = 'stalk';
    if (p.x === e.tx && p.y === e.ty) {
      api.hurtPlayer(KINDS[e.kind].dmg, KINDS[e.kind].name);
    } else if (e.kind === 'goat') {
      api.log('The crag goat charges past you and crashes into the rock — stunned!');
      e.x = e.tx; e.y = e.ty; e.stun = 1; e.hp -= 1;
    } else {
      api.log(`The ${KINDS[e.kind].name} lunges at empty stone.`);
    }
    return;
  }

  const d = dist(e, p);
  // The ward bell holds wraiths off: they circle at range instead of closing.
  if (e.kind === 'wraith' && api.gear.has('bell') && d <= 3) {
    stepAway(e, api);
    return;
  }
  // Adjacent (or a goat aligned for a charge): wind up on the player's tile.
  const aligned = (e.x === p.x || e.y === p.y) && d <= 4 && clearLine(e, p, api);
  if (d === 1 || (e.kind === 'goat' && aligned)) {
    e.state = 'windup'; e.tx = p.x; e.ty = p.y;
    api.log(`! The ${KINDS[e.kind].name} winds up — it will strike your tile. ` +
      'Sidestep, brace [b], throw a stone [t], or use gear [f].');
    return;
  }
  // Otherwise stalk closer; bats flutter erratically.
  if (d <= 9) {
    if (e.kind === 'bat' && api.rng.chance(0.45)) stepRandom(e, api);
    else stepToward(e, api);
  }
}

function clearLine(e, p, api) {
  const dx = Math.sign(p.x - e.x), dy = Math.sign(p.y - e.y);
  let x = e.x + dx, y = e.y + dy;
  while (x !== p.x || y !== p.y) {
    if (!api.passable(x, y)) return false;
    x += dx; y += dy;
  }
  return true;
}

function tryStep(e, api, dx, dy) {
  const nx = e.x + dx, ny = e.y + dy;
  if (!api.passable(nx, ny) || api.occupied(nx, ny)) return false;
  if (nx === api.player.x && ny === api.player.y) return false;
  e.x = nx; e.y = ny;
  return true;
}

function stepToward(e, api) {
  const dx = Math.sign(api.player.x - e.x);
  const dy = Math.sign(api.player.y - e.y);
  const order = Math.abs(api.player.x - e.x) >= Math.abs(api.player.y - e.y)
    ? [[dx, 0], [0, dy], [0, -dy], [-dx, 0]]
    : [[0, dy], [dx, 0], [-dx, 0], [0, -dy]];
  for (const [sx, sy] of order) if ((sx || sy) && tryStep(e, api, sx, sy)) return;
}

function stepAway(e, api) {
  const dx = Math.sign(e.x - api.player.x);
  const dy = Math.sign(e.y - api.player.y);
  for (const [sx, sy] of [[dx, 0], [0, dy], [0, -dy], [-dx, 0]])
    if ((sx || sy) && tryStep(e, api, sx, sy)) return;
}

function stepRandom(e, api) {
  const dirs = api.rng.shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]]);
  for (const [dx, dy] of dirs) if (tryStep(e, api, dx, dy)) return;
}
