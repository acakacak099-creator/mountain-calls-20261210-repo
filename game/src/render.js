// render.js — draws the ASCII pass and the side panel. One job: make the
// map, quest, clue, gear and enemy intents legible at a glance, shrunk.

import { WORLD_W, WORLD_H, REGIONS, GEAR, KEYS_HELP } from './config.js';
import { regionIndex, regionName } from './world.js';
import { KINDS } from './actors.js';

const TILE_COLORS = {
  '#': '#5b6b80', '^': '#9fb4cc', 'T': '#3f7d4e', '.': '#7c8a99', ',': '#5f7052',
  '~': '#a8dcff', '%': '#c9a86a', '=': '#ffd479', '+': '#ffb86b', 'X': '#8a6d4f',
  '<': '#9be15d', '*': '#c9b8ff',
};
const esc = (ch) => (ch === '<' ? '&lt;' : ch === '>' ? '&gt;' : ch === '&' ? '&amp;' : ch);
const span = (ch, color, bg) =>
  `<span style="color:${color}${bg ? `;background:${bg}` : ''}">${esc(ch)}</span>`;

export function render(state, els) {
  const { world, player: p } = state;
  const itemAt = new Map(world.items.map((i) => [i.x + ',' + i.y, i]));
  const enemyAt = new Map(state.enemies.map((e) => [e.x + ',' + e.y, e]));
  const marked = new Set(state.enemies
    .filter((e) => e.state === 'windup').map((e) => e.tx + ',' + e.ty));
  const darkHere = REGIONS[regionIndex(p.x, p.y)].theme === 'dark';
  const sight = darkHere && !state.gear.has('lantern') ? 3 : 99;

  let html = '';
  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      const key = x + ',' + y;
      const far = Math.abs(x - p.x) + Math.abs(y - p.y) > sight;
      if (far) { html += span(' ', '#000'); continue; }
      if (x === p.x && y === p.y) { html += span('@', '#ffffff', '#8a5a00'); continue; }
      const e = enemyAt.get(key);
      if (e) {
        html += e.state === 'windup'
          ? span('!', '#ffffff', '#b03030')
          : span(KINDS[e.kind].glyph, KINDS[e.kind].color);
        continue;
      }
      const item = itemAt.get(key);
      if (item) {
        const questItem = item.kind === 'quest';
        html += span(item.glyph, questItem ? '#ffd479' : '#7fd4c1', questItem ? '#4a3600' : '');
        continue;
      }
      const ch = world.tiles[y][x];
      html += span(ch, TILE_COLORS[ch] ?? '#7c8a99', marked.has(key) ? '#5a1f1f' : '');
    }
    html += '\n';
  }
  els.map.innerHTML = html;

  els.seed.textContent = state.seed;
  els.turn.textContent = state.turn;
  const region = regionIndex(p.x, p.y);
  els.region.textContent = `${regionName(region)} of 9`;
  els.minimap.textContent = [0, 1, 2].map((ry) =>
    [0, 1, 2].map((rx) => {
      const i = ry * 3 + rx;
      if (i === region) return '@';
      if (state.clueRead && i === world.quest.targetRegion && !state.questDone) return '?';
      return state.visited.has(i) ? String(i + 1) : '·';
    }).join(' ')).join('\n');

  els.quest.innerHTML = state.questDone
    ? '<span class="good">Quest done — return to the trailhead &lt; alive.</span>'
    : `<b>${world.quest.title}</b> — ${world.quest.verb}.`;
  els.clue.textContent = state.clueRead
    ? world.clue
    : 'Clue: unread. The cairn * by the trailhead knows the truth.';

  const hearts = '♥'.repeat(Math.max(0, p.hp)) + '·'.repeat(Math.max(0, p.maxHp - p.hp));
  els.vitals.innerHTML =
    `HP <span class="${p.hp <= 4 ? 'bad' : 'good'}">${hearts}</span> ${p.hp}/${p.maxHp}<br>` +
    `Stamina ${'▮'.repeat(p.stamina)}${'▯'.repeat(p.maxStamina - p.stamina)} · ` +
    `Stones o ${p.stones} · Rations ! ${p.rations}`;
  const carried = [...state.gear];
  els.gear.innerHTML = carried.length
    ? carried.map((g) => `<div><span class="gold">${GEAR[g].glyph}</span> ${GEAR[g].name} — <span class="dim">${GEAR[g].gates}</span></div>`).join('')
    : '<div class="dim">No gear yet. Caches in the pass gate its dangers.</div>';

  els.log.innerHTML = '<h2>THE CLIMB</h2>' +
    state.log.slice(-4).map((m) => `<div>${m.replace(/</g, '&lt;')}</div>`).join('');
  els.keys.textContent = KEYS_HELP;

  if (state.over) {
    els.end.style.display = 'flex';
    els.endbox.innerHTML =
      `<h1>${state.won ? 'YOU CAME DOWN ALIVE' : 'THE MOUNTAIN KEEPS YOU'}</h1>` +
      `<p>${state.outcome}</p>` +
      `<p>Seed <b>${state.seed}</b> · Quest: ${world.quest.title} ` +
      `(${state.questDone ? 'done' : 'unfinished'})<br>` +
      `Turns ${state.turn} · Regions seen ${state.visited.size}/9 · Kills ${state.kills} · ` +
      `Gear carried ${carried.length ? carried.map((g) => GEAR[g].name).join(', ') : 'none'}</p>` +
      '<p>Press <b>r</b> to climb again on this seed, <b>n</b> for a new seed.</p>' +
      '<p class="dim">When the Mountain Calls — original ASCII art &amp; code, no external packs.</p>';
  } else {
    els.end.style.display = 'none';
  }
}
