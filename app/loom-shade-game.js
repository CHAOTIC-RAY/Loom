// An untimed, local-only gradient puzzle. Four corner tiles always stay in place.
export const shadePalettes = Object.freeze([
  { id: 'peony', name: 'Peony Mist', description: 'Blush petals, violet shadows, and a little morning light.', side: 3, corners: ['#f9d8c7', '#c9b5ea', '#e3a395', '#76508a'] },
  { id: 'lagoon', name: 'Quiet Lagoon', description: 'Cool water and the blue of a faraway shoreline.', side: 4, corners: ['#d6ebd5', '#86cbd6', '#84b0a2', '#3f6fa0'] },
  { id: 'sunrise', name: 'Late Sunrise', description: 'A slow sweep from peach light to evening rose.', side: 4, corners: ['#fff1bd', '#ef9a80', '#d6b397', '#9f5274'] },
  { id: 'lilac', name: 'Lilac Hour', description: 'Lavender and berry tones in a longer weave.', side: 5, corners: ['#f5dfec', '#adaddf', '#d891aa', '#605382'] }
]);

const hex = value => value.toString(16).padStart(2, '0');
const rgb = color => color.slice(1).match(/../g).map(pair => Number.parseInt(pair, 16));
const mix = (a, b, t) => a.map((value, i) => value * (1 - t) + b[i] * t);

export function shadeBoard(palette, random = Math.random) {
  const { side, corners } = palette, n = side * side;
  const anchors = new Set([0, side - 1, n - side, n - 1]);
  const keys = Array.from({ length: n }, (_, i) => i);
  const movable = keys.filter(i => !anchors.has(i));
  const shuffled = movable.slice();
  for (let end = shuffled.length - 1; end > 0; end--) {
    const next = Math.floor(random() * (end + 1));
    [shuffled[end], shuffled[next]] = [shuffled[next], shuffled[end]];
  }
  if (shuffled.every((tile, i) => tile === movable[i])) {
    [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
  }
  const order = keys.slice();
  movable.forEach((slot, i) => { order[slot] = shuffled[i]; });
  const [a, b, c, d] = corners.map(rgb);
  const colors = keys.map(i => {
    const x = (i % side) / (side - 1), y = Math.floor(i / side) / (side - 1);
    return '#' + mix(mix(a, b, x), mix(c, d, x), y).map(value => hex(Math.round(value))).join('');
  });
  return { order, colors, anchors };
}

export function shadeHint(order) {
  const slot = order.findIndex((tile, i) => tile !== i);
  return slot < 0 ? null : [order.indexOf(slot), slot];
}

const SHADE_SAVE = 'loom-shade-garden-v1';
const nextLevelIndex = index => Number.isSafeInteger(index) && index >= 0 ? index : 0;

export function createShadeLevel(palette, index = 0, shuffle = 0) {
  const level = nextLevelIndex(index);
  const attempt = nextLevelIndex(shuffle);
  let seed = 2166136261;
  for (const char of palette.id + ':' + level + ':' + attempt) {
    seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  }
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // Build up to a 5×5 board without letting later levels overflow a phone screen.
  const side = level < 2 ? palette.side : level < 5 ? Math.min(5, palette.side + 1) : 5;
  const theme = level === 0 ? palette : {
    ...palette, side,
    corners: palette.corners.map(color => {
      const warm = level % 2 === 0;
      const shift = 3 + (level % 11);
      return '#' + rgb(color).map((channel, i) =>
        hex(Math.max(0, Math.min(255, channel + (i === 0 ? (warm ? shift : -shift) : i === 2 ? (warm ? -shift : shift) : 0))))
      ).join('');
    })
  };
  const board = shadeBoard(theme, random);
  if (new Set(board.colors).size !== board.colors.length) board.colors = shadeBoard({...palette,side}, random).colors;
  return { ...board, side, level, attempt, undo: [] };
}

export function restoreShadeLevel(palette, saved) {
  const state = createShadeLevel(palette, saved?.level, saved?.attempt);
  const valid = order => Array.isArray(order) && order.length === state.order.length &&
    new Set(order).size === order.length &&
    order.every((value, i) => Number.isInteger(value) && value >= 0 &&
      value < order.length && (!state.anchors.has(i) || value === i));
  if (valid(saved?.order)) {
    state.order = saved.order.slice();
    if (Array.isArray(saved.undo)) state.undo = saved.undo.slice(-100).filter(valid).map(order => order.slice());
  }
  return state;
}

export function mountShadeGame({ node, add, button, onPlay, storage }) {
  const view = node('section', null, 'loom-shade-game');
  const levelLabel = node('p', null, 'loom-shade-level');
  const title = node('h3', null, 'loom-shade-palette-title');
  const description = node('p', null, 'loom-shade-description muted');
  const board = node('div', null, 'loom-shade-board');
  board.dir = 'ltr';
  board.setAttribute('role', 'group');
  board.setAttribute('aria-label', 'Shade puzzle tiles');
  const status = node('p', '', 'loom-shade-status');
  status.setAttribute('role', 'status');
  const picker = node('select', null, 'loom-shade-picker');
  picker.setAttribute('aria-label', 'Choose a shade palette');
  for (const { id, name } of shadePalettes) {
    const option = node('option', name);
    option.value = id;
    picker.append(option);
  }

  let saved = {};
  try {
    storage ??= globalThis.localStorage;
    saved = JSON.parse(storage?.getItem(SHADE_SAVE) || '{}') || {};
  } catch {}
  const memory = new Map(shadePalettes.map(palette => [palette.id, restoreShadeLevel(palette, saved.palettes?.[palette.id])]));
  let palette = shadePalettes.find(item => item.id === saved.active) || shadePalettes[0];
  let state, selected = -1, focusTile = 1, hinted = null, cues = Boolean(saved.cues), tiles = [], ink = [];
  const position = i => 'row ' + (Math.floor(i / state.side) + 1) + ', column ' + (i % state.side + 1);
  const save = () => {
    const palettes = Object.fromEntries([...memory].map(([id, {level,attempt,order,undo}]) => [id,{level,attempt,order,undo}]));
    try { storage?.setItem(SHADE_SAVE, JSON.stringify({ active: palette.id, cues, palettes })); } catch {}
  };
  const say = message => { status.textContent = message; };
  const solved = () => shadeHint(state.order) === null;

  const hint = button('Hint', () => {
    hinted = shadeHint(state.order);
    selected = -1;
    paint();
    if (hinted) say('Try swapping ' + position(hinted[0]) + ' with ' + position(hinted[1]) + '.');
  }, 'quiet');
  const undo = button('Undo', () => {
    const previous = state.undo.pop();
    if (!previous) return;
    state.order = previous;
    selected = -1;
    hinted = null;
    paint();
    save();
    say('Last swap undone.');
  }, 'quiet');
  const assist = button('Number guide', () => {
    cues = !cues;
    assist.setAttribute('aria-pressed', String(cues));
    paint();
    save();
    say(cues ? 'Number guide on. Match each tile to its position, counting left to right from the top.' : 'Number guide off.');
  }, 'quiet');
  assist.setAttribute('aria-pressed', String(cues));
  const reshuffle = button('Shuffle', () => {
    reset(palette, createShadeLevel(palette, state.level, state.attempt + 1));
    save();
    say('Shuffled. The corner tiles are still fixed.');
  }, 'quiet');
  const advance = button('Next level', () => {
    reset(palette, createShadeLevel(palette, state.level + 1));
    save();
    say('Level ' + (state.level + 1) + '. The corner tiles stay put.');
    tiles[focusTile].focus({ preventScroll: true });
  }, 'primary');

  const selectTile = i => {
    if (state.anchors.has(i) || solved()) return;
    const changed = new Set([focusTile, selected, i, ...(hinted ?? [])]);
    focusTile = i;
    if (selected === i) selected = -1;
    else if (selected < 0) {
      selected = i;
      say('Selected ' + position(i) + '. Choose another tile to swap.');
    } else {
      if (state.undo.length === 100) state.undo.shift();
      state.undo.push(state.order.slice());
      [state.order[i], state.order[selected]] = [state.order[selected], state.order[i]];
      onPlay?.();
      selected = -1;
      hinted = null;
      save();
      say(solved() ? 'Gradient complete. Your next level is ready.' : 'Tiles swapped.');
    }
    paint(changed);
  };
  const key = (event, i) => {
    if (event.key === 'Escape' && selected >= 0) {
      event.preventDefault();
      event.stopPropagation();
      selected = -1;
      paint();
      say('Selection cleared.');
      return;
    }
    const direction = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -state.side, ArrowDown: state.side }[event.key];
    if (!direction) return;
    event.preventDefault();
    let next = i;
    do {
      const old = next;
      next += direction;
      if (next < 0 || next >= tiles.length || Math.abs(direction) === 1 && Math.floor(old / state.side) !== Math.floor(next / state.side)) return;
    } while (state.anchors.has(next));
    focusTile = next;
    paint();
    tiles[next].focus();
  };
  function paint(changed = tiles.keys()) {
    const n = state.order.length;
    const finished = solved();
    view.dataset.complete = String(finished);
    hint.disabled = finished;
    advance.hidden = !finished;
    reshuffle.hidden = finished;
    undo.disabled = !state.undo.length;
    for (const slot of changed) {
      const tile = tiles[slot];
      if (!tile) continue;
      const swatch = state.order[slot], color = state.colors[swatch];
      const anchor = state.anchors.has(slot);
      const active = selected === slot;
      tile.style.setProperty('--shade-color', color);
      tile.style.setProperty('--shade-tile-ink', ink[swatch]);
      tile.classList.toggle('is-hinted', Boolean(hinted?.includes(slot)));
      tile.firstElementChild.textContent = cues ? String(state.order[slot] + 1) : anchor ? '\u2022' : '';
      if (!anchor) {
        tile.tabIndex = slot === focusTile ? 0 : -1;
        tile.setAttribute('aria-pressed', String(active));
      }
      const tileLabel = (anchor ? 'Fixed corner, ' : 'Tile, ') + position(slot)
        + (cues ? ', swatch ' + (state.order[slot] + 1) + ' of ' + n : '')
        + (hinted?.includes(slot) ? ', suggested swap' : '');
      tile.setAttribute('aria-label', tileLabel);
    }
  }
  function reset(nextPalette, nextState) {
    palette = nextPalette;
    if (nextState) memory.set(palette.id, nextState);
    state = memory.get(palette.id);
    ink = state.colors.map(color => rgb(color).reduce((s, c, i) => s + c * [0.299, 0.587, 0.114][i], 0) > 141 ? '#261b35' : '#fff8ff');
    selected = -1;
    hinted = null;
    focusTile = 1;
    picker.value = palette.id;
    levelLabel.textContent = 'Level ' + (state.level + 1) + ' · ' + state.side + ' × ' + state.side;
    title.textContent = palette.name;
    description.textContent = palette.description;
    board.style.setProperty('--shade-columns', String(state.side));
    tiles = state.order.map((_, slot) => {
      const anchor = state.anchors.has(slot);
      const tile = anchor ? node('span', null, 'loom-shade-tile is-anchor') : button('', () => selectTile(slot), 'loom-shade-tile');
      if (anchor) tile.setAttribute('role', 'img');
      else {
        tile.dataset.shadeSlot = String(slot);
        tile.addEventListener('keydown', event => key(event, slot));
      }
      const mark = node('span', '', 'loom-shade-mark');
      mark.setAttribute('aria-hidden', 'true');
      tile.append(mark);
      return tile;
    });
    board.replaceChildren(...tiles);
    paint();
  }
  // Touch activates on a deliberate release, not on the compatibility click.
  // Mouse and virtual/keyboard clicks keep the native button path.
  const hit = target => target?.closest?.('button[data-shade-slot]');
  const ended = new WeakMap();
  let touch = null;
  board.addEventListener('pointerdown', event => {
    const tile = hit(event.target);
    if (event.pointerType !== 'touch') { if (tile) ended.delete(tile); return; }
    if (event.isPrimary === false || !tile) { touch = null; return; }
    touch = { tile, id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  const far = (event, p) => Math.hypot(event.clientX - p.x, event.clientY - p.y) > 12;
  board.addEventListener('pointermove', event => {
    if (touch?.id === event.pointerId && far(event, touch)) touch.dragged = true;
  });
  board.addEventListener('pointercancel', event => {
    if (touch?.id === event.pointerId) touch = null;
  });
  board.addEventListener('pointerup', event => {
    if (touch?.id !== event.pointerId) return;
    const p = touch; touch = null;
    ended.set(p.tile, performance.now());
    // Implicit touch capture can still target the starting tile after a drag.
    const under = hit(board.ownerDocument.elementFromPoint(event.clientX, event.clientY));
    if (p.dragged || far(event, p) || under !== p.tile) return;
    selectTile(Number(p.tile.dataset.shadeSlot));
  });
  board.addEventListener('click', event => {
    if (!event.detail) return; // Enter, Space, assistive technology, and programmatic buttons.
    const tile = hit(event.target);
    if (!tile) return;
    const compatibilityClick = event.pointerType === 'touch' || event.sourceCapabilities?.firesTouchEvents ||
      (!event.pointerType && performance.now() - (ended.get(tile) ?? -Infinity) < 700);
    if (compatibilityClick) { event.preventDefault(); event.stopImmediatePropagation(); }
  }, true);
  picker.addEventListener('change', () => {
    const chosen = shadePalettes.find(item => item.id === picker.value);
    if (!chosen) return;
    reset(chosen);
    save();
    say(palette.name + ', level ' + (state.level + 1) + '.');
  });

  add(view,
    add(node('div', null, 'loom-shade-heading'), add(node('div'), levelLabel, title, description), picker),
    node('p', 'Swap any two tiles to weave a smooth gradient. The dotted corners stay put.', 'loom-shade-instructions'),
    board, status,
    add(node('div', null, 'loom-shade-actions'), hint, undo, assist, reshuffle, advance)
  );
  reset(palette);
  say(solved() ? 'Gradient complete. Your next level is ready.' : '');
  return view;
}
