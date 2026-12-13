// Board geometry: terrain, movement ranges, paths and skill shapes.
export const W = 12;
export const H = 8;

export const TERRAIN = {
  ".": { name: "Meadow", cost: 1, def: 0, icon: "", note: "Open ground." },
  F: { name: "Whisperwood", cost: 2, def: 2, icon: "♣", note: "+2 DEF cover, slow to cross." },
  "^": { name: "Cliff", cost: 2, def: 2, icon: "▲", note: "High ground: +2 damage, +10 hit, +2 DEF." },
  R: { name: "Ruins", cost: 2, def: 3, icon: "▦", note: "+3 DEF cover among broken stone." },
  "=": { name: "Sky-bridge", cost: 1, def: 0, icon: "═", note: "A narrow bridge over open sky." },
  S: { name: "Shrine light", cost: 1, def: 1, icon: "✚", note: "Heals 6 HP and recharges skills each round." },
  X: { name: "Open sky", cost: 99, def: 0, icon: "☁", note: "Nothing to stand on. Impassable." },
};

export const key = (x, y) => x + "," + y;
export const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const terrainAt = (map, x, y) => TERRAIN[map.rows[y][x]] || TERRAIN["."];
export const charAt = (map, x, y) => map.rows[y][x];

export function unitAt(units, x, y) {
  return units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

// Dijkstra over terrain costs. Allies can be passed through, enemies block,
// and nobody may stop on an occupied tile. Returns Map key -> {x,y,cost,prev}.
export function reachable(map, units, unit, budget) {
  const start = key(unit.x, unit.y);
  const best = new Map([[start, { x: unit.x, y: unit.y, cost: 0, prev: null }]]);
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (cur.cost > best.get(key(cur.x, cur.y)).cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inside(nx, ny)) continue;
      const t = terrainAt(map, nx, ny);
      if (t.cost >= 99) continue;
      const occ = unitAt(units, nx, ny);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + t.cost;
      if (cost > budget) continue;
      const k = key(nx, ny);
      if (!best.has(k) || cost < best.get(k).cost) {
        best.set(k, { x: nx, y: ny, cost, prev: key(cur.x, cur.y) });
        queue.push({ x: nx, y: ny, cost });
      }
    }
  }
  // Strip tiles occupied by anyone else: you may pass, never stack.
  for (const [k, node] of [...best]) {
    const occ = unitAt(units, node.x, node.y);
    if (occ && occ.id !== unit.id) best.delete(k);
  }
  return best;
}

export function pathTo(reach, x, y) {
  const path = [];
  let k = key(x, y);
  while (k && reach.has(k)) {
    const node = reach.get(k);
    path.unshift({ x: node.x, y: node.y });
    k = node.prev;
  }
  return path;
}

// Tiles a weapon can strike from a position, honouring minimum range
// (archers cannot shoot the tile beside them).
export function attackTiles(unit, from = unit) {
  const tiles = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.abs(x - from.x) + Math.abs(y - from.y);
    if (d >= unit.range[0] && d <= unit.range[1]) tiles.push({ x, y });
  }
  return tiles;
}

export function inWeaponRange(unit, target, from = unit) {
  const d = Math.abs(target.x - from.x) + Math.abs(target.y - from.y);
  return d >= unit.range[0] && d <= unit.range[1];
}

// Skill footprints: diamond (Manhattan radius), cross, straight line, single.
export function shapeTiles(skill, caster, cx, cy) {
  const tiles = [];
  if (skill.shape === "single") return inside(cx, cy) ? [{ x: cx, y: cy }] : [];
  if (skill.shape === "line") {
    const dx = Math.sign(cx - caster.x), dy = Math.sign(cy - caster.y);
    if (!dx && !dy) return [];
    for (let i = 1; i <= skill.radius; i++) {
      const x = caster.x + dx * i, y = caster.y + dy * i;
      if (inside(x, y)) tiles.push({ x, y });
    }
    return tiles;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.abs(x - cx) + Math.abs(y - cy);
    if (skill.shape === "diamond" && d <= skill.radius) tiles.push({ x, y });
    if (skill.shape === "cross" && (x === cx || y === cy) && d <= skill.radius) tiles.push({ x, y });
  }
  return tiles;
}

export function auraTiles(unit) {
  const tiles = [];
  if (!unit.aura) return tiles;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (Math.abs(x - unit.x) + Math.abs(y - unit.y) <= unit.aura) tiles.push({ x, y });
  }
  return tiles;
}
