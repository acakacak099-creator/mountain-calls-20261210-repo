// shots.js — deterministic staging for screenshots (?shot=cover|encounter|
// return|end). One job: put the real game into the four moments the brief
// asks to see — the seeded pass and quest, an ordinary encounter's choice,
// the changed pass on the way back, and the run's end. No fake rendering:
// every pixel is the game's own draw of a real state.

import { changeThePass } from './world.js';
import { makeEnemy } from './actors.js';
import { log } from './game.js';

export function stageShot(state, shot) {
  const p = state.player;
  // Gear the staging grants is taken off the map, as if already picked up.
  const grant = (...kinds) => {
    for (const k of kinds) state.gear.add(k);
    state.world.items = state.world.items.filter((i) => !kinds.includes(i.kind));
  };
  if (shot === 'cover') {
    state.clueRead = true;
    grant('crampons','lantern');
    state.visited.add(7);
    log(state, state.world.clue);
    log(state, 'Gear: iron crampons c and ember lantern L cached by the road.');
    log(state, 'Nine regions climb to the shrine. The way back will not be the way up.');
  } else if (shot === 'encounter') {
    state.clueRead = true;
    grant('crampons','lantern'); state.gear.add('rope');
    p.x = 36; p.y = 22; p.hp = 11; p.stamina = 4; p.stones = 2;
    state.visited = new Set([6, 7, 4]);
    state.turn = 87;
    const wolf = makeEnemy('wolf', p.x + 1, p.y);
    wolf.state = 'windup'; wolf.tx = p.x; wolf.ty = p.y;
    const goat = makeEnemy('goat', p.x - 3, p.y);
    goat.state = 'windup'; goat.tx = p.x; goat.ty = p.y;
    state.enemies = state.enemies.filter(
      (e) => Math.abs(e.x - p.x) + Math.abs(e.y - p.y) > 6);
    state.enemies.push(wolf, goat);
    log(state, 'Scree Steps: a wolf at your elbow, a goat lining up its charge.');
    log(state, '! Both wind up on your tile. Sidestep, brace [b], throw a stone [t], or flare the lantern [f]?');
  } else if (shot === 'return') {
    state.clueRead = true;
    state.questDone = true; state.returning = true;
    state.world.items = state.world.items.filter((i) => i.kind !== 'quest');
    grant('crampons','lantern','rope','spear');
    p.x = 58; p.y = 22; p.hp = 8; p.stamina = 3; p.stones = 1;
    state.visited = new Set([6, 7, 4, 5, 2, 1]);
    state.turn = 214;
    for (const line of changeThePass(state.world, state.rng)) log(state, line);
    const wolf = makeEnemy('wolf', p.x - 2, p.y + 1);
    state.enemies = state.enemies.filter(
      (e) => Math.abs(e.x - p.x) + Math.abs(e.y - p.y) > 7);
    state.enemies.push(wolf);
    log(state, 'Relic in your pack, storm at your back, wolves on the road home.');
  } else if (shot === 'end') {
    state.clueRead = true;
    state.questDone = true; state.returning = true;
    grant('crampons','lantern','rope');
    p.hp = 6; state.turn = 263; state.kills = 5;
    state.visited = new Set([6, 7, 4, 5, 2, 1, 3]);
    state.over = true; state.won = true;
    state.outcome = 'You come down alive, quest done, as the storm seals the pass behind you.';
    log(state, state.outcome);
  }
}
