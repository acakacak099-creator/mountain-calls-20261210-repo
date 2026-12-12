// main.js — boot and wiring. One job: read the seed (and shot staging)
// from the URL, build the game, and connect keyboard to rules to render.

import { makeRng } from './rng.js';
import { newGame, act, log } from './game.js';
import { render } from './render.js';
import { keyToAction } from './input.js';
import { stageShot } from './shots.js';

const els = Object.fromEntries(
  ['map', 'seed', 'turn', 'region', 'minimap', 'quest', 'clue', 'vitals',
   'gear', 'log', 'keys', 'end', 'endbox'].map((id) => [id, document.getElementById(id)]));

const params = new URLSearchParams(location.search);
let seed = params.get('seed') || String(Math.floor(Math.random() * 900000) + 100000);
let state;
const pending = { throwing: false };

function start(newSeed) {
  seed = newSeed;
  state = newGame(makeRng(seed), seed);
  const shot = params.get('shot');
  if (shot) stageShot(state, shot);
  render(state, els);
}

addEventListener('keydown', (ev) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(ev.key))
    ev.preventDefault();
  const action = keyToAction(ev.key, pending);
  if (!action) return;
  if (action.type === 'restart') { start(seed); return; }
  if (action.type === 'newseed') {
    start(String(Math.floor(Math.random() * 900000) + 100000));
    return;
  }
  if (action.type === 'aim') {
    log(state, 'Throw a stone o — which way? (direction key, t to cancel)');
    render(state, els);
    return;
  }
  if (action.type === 'help') {
    log(state, 'Enemies wind up (!) on your tile before striking: sidestep, brace, throw, or use gear.');
    log(state, 'Ice ~ needs crampons, scree % a rope, dark a lantern. Death ends the run.');
    render(state, els);
    return;
  }
  act(state, action);
  render(state, els);
});

start(seed);
