// game.js — run state and rules. One job: own the adventurer, the quest,
// gear-gated hazards and the changed return journey; render/input only
// read this state and call act().

import { PLAYER, GEAR, REGIONS } from './config.js';
import { generateWorld, changeThePass, isPassable, regionIndex, regionName } from './world.js';
import { makeEnemy, enemyTurn, KINDS } from './actors.js';

export function newGame(rng, seed) {
  const world = generateWorld(rng);
  const state = {
    seed, rng, world, turn: 0, over: false, won: false, outcome: '',
    player: { x: world.start.x, y: world.start.y, hp: PLAYER.hp, maxHp: PLAYER.hp,
              stamina: PLAYER.stamina, maxStamina: PLAYER.stamina,
              stones: PLAYER.stones, rations: 1, braced: false },
    gear: new Set(), clueRead: false, questDone: false, returning: false,
    visited: new Set([regionIndex(world.start.x, world.start.y)]),
    kills: 0, log: [],
    enemies: world.spawns.map((s) => makeEnemy(s.kind, s.x, s.y)),
  };
  if (world.questKey === 'beast') {
    // The beast itself is the quest target, denning at the target tile.
    state.enemies.push(makeEnemy('beast', world.target.x, world.target.y));
    world.items = world.items.filter((i) => i.kind !== 'quest');
  }
  log(state, 'The mountain calls. Read the clue cairn * beside you, then climb.');
  log(state, `Quest: ${world.quest.title}. Gear in the pass gates its dangers.`);
  return state;
}

export function log(state, msg) {
  state.log.push(msg);
  if (state.log.length > 60) state.log.shift();
}

const tileAt = (s, x, y) => s.world.tiles[y]?.[x] ?? '#';
const enemyAt = (s, x, y) => s.enemies.find((e) => e.x === x && e.y === y);

function hurtPlayer(state, dmg, source) {
  const p = state.player;
  if (p.braced) { dmg = Math.ceil(dmg / 2); log(state, `Braced! The ${source} hits for ${dmg}.`); }
  else log(state, `The ${source} hits you for ${dmg}.`);
  p.hp -= dmg;
  if (p.hp <= 0) endRun(state, false, `Slain by the ${source} in ${regionName(regionIndex(p.x, p.y))}.`);
}

function endRun(state, won, outcome) {
  state.over = true; state.won = won; state.outcome = outcome;
  log(state, outcome);
}

function completeQuest(state, how) {
  state.questDone = true;
  state.returning = true;
  log(state, how);
  for (const line of changeThePass(state.world, state.rng)) log(state, line);
  // Wolves come down onto the road home (region 8, the Old Toll Road).
  for (let i = 0; i < 3; i++) {
    const x = 26 + state.rng.int(18), y = 32 + state.rng.int(10);
    if (isPassable(tileAt(state, x, y)) && !enemyAt(state, x, y))
      state.enemies.push(makeEnemy('wolf', x, y));
  }
  log(state, 'New objective: return to the trailhead < and live.');
}

function pickup(state) {
  const p = state.player;
  const i = state.world.items.findIndex((it) => it.x === p.x && it.y === p.y);
  if (i < 0) return;
  const item = state.world.items[i];
  if (item.kind === 'quest') {
    if (state.world.questKey === 'relic') {
      state.world.items.splice(i, 1);
      completeQuest(state, 'You lift the Sun Relic O from its plinth. It is warm as noon.');
    } else if (state.world.questKey === 'curse') {
      if (state.gear.has('bell')) {
        state.world.items.splice(i, 1);
        completeQuest(state, 'You ring the ward bell at the curse stone &. The hollow exhales; the curse breaks.');
      } else log(state, 'The curse stone & hums. Bare hands cannot break it — find the ward bell b.');
    }
    return;
  }
  state.world.items.splice(i, 1);
  if (item.kind === 'stones') { p.stones += 3; log(state, 'Picked up 3 throwing stones o.'); }
  else if (item.kind === 'ration') { p.rations += 1; log(state, 'Picked up a trail ration ! [e to eat].'); }
  else {
    state.gear.add(item.kind);
    log(state, `Gear: ${GEAR[item.kind].name} ${GEAR[item.kind].glyph} — ${GEAR[item.kind].gates}.`);
  }
}

function damageEnemy(state, e, dmg, how) {
  e.hp -= dmg;
  log(state, `${how} the ${KINDS[e.kind].name} for ${dmg}.`);
  if (e.kind === 'beast' && e.hp <= 4 && !state.questDone) {
    state.enemies = state.enemies.filter((x) => x !== e);
    completeQuest(state, 'Wounded past bearing, the Pass Beast flees over the ridge. The pass is yours — briefly.');
    return;
  }
  if (e.hp <= 0) {
    state.enemies = state.enemies.filter((x) => x !== e);
    state.kills++;
    log(state, `The ${KINDS[e.kind].name} dies.`);
  }
}

// Terrain that gear gates: ice slips, scree slides, unless equipped.
function hazardStep(state, dx, dy) {
  const p = state.player;
  const ch = tileAt(state, p.x, p.y);
  if (ch === '~' && !state.gear.has('crampons')) {
    log(state, 'Ice ~! Without crampons you skid and bark your shins (-1 HP).');
    hurtPlayer(state, 1, 'icefall');
    const nx = p.x + dx, ny = p.y + dy;
    if (isPassable(tileAt(state, nx, ny)) && !enemyAt(state, nx, ny)) { p.x = nx; p.y = ny; }
  } else if (ch === '%' && !state.gear.has('rope') && state.rng.chance(0.6)) {
    p.stamina = Math.max(0, p.stamina - 2);
    log(state, 'Scree % slides under you — no rope, no purchase (-2 stamina).');
  }
}

function moveOrAttack(state, dx, dy) {
  const p = state.player;
  const nx = p.x + dx, ny = p.y + dy;
  const e = enemyAt(state, nx, ny);
  if (e) {
    const spear = state.gear.has('spear');
    const dmg = p.stamina > 0 ? (spear && e.kind === 'beast' ? 3 : 2) : 1;
    p.stamina = Math.max(0, p.stamina - 1);
    damageEnemy(state, e, dmg, spear ? 'You spear' : 'You strike');
    return;
  }
  const ch = tileAt(state, nx, ny);
  if (ch === 'X') { log(state, 'Rubble X seals this pass. The avalanche chose for you.'); return; }
  if (!isPassable(ch)) { log(state, 'Rock. The mountain says no.'); return; }
  p.x = nx; p.y = ny;
  hazardStep(state, dx, dy);
  const region = regionIndex(p.x, p.y);
  if (!state.visited.has(region)) {
    state.visited.add(region);
    log(state, `Region ${regionName(region)} — ${REGIONS[region].theme === 'dark' && !state.gear.has('lantern')
      ? 'dark! An ember lantern would help.' : 'the pass continues.'}`);
  }
  if (ch === '*') {
    if (!state.clueRead) { state.clueRead = true; log(state, state.world.clue); }
    else log(state, 'The cairn repeats its true note.');
  }
  if (ch === '<') {
    if (state.questDone) endRun(state, true, 'You come down alive, quest done, as the storm seals the pass behind you.');
    else log(state, 'The trailhead <. Not yet — the quest is unfinished.');
  }
  pickup(state);
}

function throwStone(state, dx, dy) {
  const p = state.player;
  if (p.stones <= 0) { log(state, 'No stones left.'); return; }
  p.stones--; p.stamina = Math.max(0, p.stamina - 1);
  for (let step = 1; step <= 5; step++) {
    const x = p.x + dx * step, y = p.y + dy * step;
    if (!isPassable(tileAt(state, x, y))) { log(state, 'The stone clatters off rock.'); return; }
    const e = enemyAt(state, x, y);
    if (e) { damageEnemy(state, e, 2, 'Your stone cracks'); return; }
  }
  log(state, 'The stone sails into the thin air.');
}

// [f] use gear: the best answer you carry, chosen by what threatens you.
function useGear(state) {
  const p = state.player;
  const near = state.enemies.filter((e) => Math.abs(e.x - p.x) + Math.abs(e.y - p.y) <= 4);
  if (state.gear.has('lantern') && near.length && p.stamina >= 2) {
    p.stamina -= 2;
    for (const e of near) { e.stun = Math.max(e.stun, 2); e.state = 'stalk'; }
    log(state, 'Lantern flare! Ember-light blinds everything near for 2 turns.');
    return;
  }
  if (state.gear.has('bell') && near.some((e) => e.kind === 'wraith')) {
    for (const e of near.filter((x) => x.kind === 'wraith')) e.stun = Math.max(e.stun, 2);
    log(state, 'You ring the ward bell — wraiths recoil, stunned.');
    return;
  }
  const adjacent = state.enemies.find((e) => Math.abs(e.x - p.x) + Math.abs(e.y - p.y) === 1);
  if (state.gear.has('spear') && adjacent) {
    p.stamina = Math.max(0, p.stamina - 1);
    damageEnemy(state, adjacent, adjacent.kind === 'beast' ? 4 : 3, 'Silver spear thrust into');
    return;
  }
  log(state, 'No gear answers this moment. (Flare, bell and spear need a threat near.)');
}

// One player action, then the mountain answers: enemies, storm, stamina.
export function act(state, action) {
  if (state.over) return;
  const p = state.player;
  p.braced = false;
  if (action.type === 'move') moveOrAttack(state, action.dx, action.dy);
  else if (action.type === 'throw') throwStone(state, action.dx, action.dy);
  else if (action.type === 'brace') {
    p.braced = true;
    p.stamina = Math.min(p.maxStamina, p.stamina + 3);
    log(state, 'You brace behind your pack, breathing hard (+3 stamina, hits halved).');
  } else if (action.type === 'wait') {
    p.stamina = Math.min(p.maxStamina, p.stamina + 1);
    log(state, 'You wait, watching the pass.');
  } else if (action.type === 'gear') useGear(state);
  else if (action.type === 'eat') {
    if (p.rations > 0 && p.hp < p.maxHp) {
      p.rations--; p.hp = Math.min(p.maxHp, p.hp + 5);
      log(state, 'You eat a trail ration (+5 HP).');
    } else log(state, p.rations ? 'Already full.' : 'No rations left.');
  }
  if (state.over) return;
  state.turn++;

  // Storm wind on the return, and in the Wind Gap: a shove every 5 turns.
  const region = regionIndex(p.x, p.y);
  if ((state.returning || REGIONS[region].theme === 'wind') && state.turn % 5 === 0) {
    const dx = state.rng.pick([-1, 1]);
    if (isPassable(tileAt(state, p.x + dx, p.y)) && !enemyAt(state, p.x + dx, p.y)) {
      p.x += dx;
      log(state, 'Storm wind shoves you sideways!');
      pickup(state);
    }
  }

  const api = {
    player: p, gear: state.gear, rng: state.rng,
    passable: (x, y) => isPassable(tileAt(state, x, y)),
    occupied: (x, y) => !!enemyAt(state, x, y),
    hurtPlayer: (dmg, src) => hurtPlayer(state, dmg, src),
    log: (m) => log(state, m),
  };
  for (const e of [...state.enemies]) {
    if (state.over) break;
    if (state.enemies.includes(e)) enemyTurn(e, api);
  }
  state.enemies = state.enemies.filter((e) => e.hp > 0);
}
