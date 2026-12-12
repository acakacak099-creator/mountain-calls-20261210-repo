// input.js — keyboard turns. One job: translate keys into game actions,
// including the two-step throw (t, then a direction) and seed restarts.

const DIRS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: null, n: null, // b/n are commands, not diagonals
};

// Returns an action for game.act(), or {type:'restart'|'newseed'|'help'},
// or null for an unbound key. `pending` carries the throw-aiming state.
export function keyToAction(key, pending) {
  if (pending.throwing) {
    pending.throwing = false;
    const dir = DIRS[key];
    if (dir) return { type: 'throw', dx: dir[0], dy: dir[1] };
    return null;
  }
  if (key === 't') { pending.throwing = true; return { type: 'aim' }; }
  if (key === 'b') return { type: 'brace' };
  if (key === 'f') return { type: 'gear' };
  if (key === 'e') return { type: 'eat' };
  if (key === '.' || key === ' ') return { type: 'wait' };
  if (key === 'r') return { type: 'restart' };
  if (key === 'n') return { type: 'newseed' };
  if (key === '?') return { type: 'help' };
  const dir = DIRS[key];
  if (dir) return { type: 'move', dx: dir[0], dy: dir[1] };
  return null;
}
