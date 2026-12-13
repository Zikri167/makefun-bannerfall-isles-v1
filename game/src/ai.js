// Enemy brain: it scores every reachable tile against every target it
// could strike from there, weighing kills, weak heroes, cover, aura drain
// and how much counter-damage it would eat. Healers mend, casters cluster.
import { reachable, pathTo, shapeTiles, terrainAt, charAt, dist, key } from "./grid.js";
import { forecast, canCounter, skillDamage } from "./combat.js";

function dangerAt(map, units, unit, tile) {
  let danger = 0;
  for (const foe of units) {
    if (foe.hp <= 0 || foe.side === unit.side) continue;
    const reach = foe.move + foe.range[1];
    if (Math.abs(foe.x - tile.x) + Math.abs(foe.y - tile.y) <= reach) danger += foe.atk;
  }
  return danger;
}

export function planActivation(map, units, unit) {
  const budget = unit.statuses.root > 0 ? 0 : unit.move + (unit.statuses.haste > 0 ? 1 : 0);
  const reach = reachable(map, units, unit, budget);
  const foes = units.filter((u) => u.hp > 0 && u.side !== unit.side);
  const allies = units.filter((u) => u.hp > 0 && u.side === unit.side);
  let best = null;

  const consider = (score, plan) => {
    if (!best || score > best.score) best = { score, ...plan };
  };

  for (const tile of reach.values()) {
    const ghost = { ...unit, x: tile.x, y: tile.y };
    const cover = terrainAt(map, tile.x, tile.y).def;
    const high = charAt(map, tile.x, tile.y) === "^" ? 6 : 0;
    const shrine = charAt(map, tile.x, tile.y) === "S" ? 8 : 0;
    const safety = -dangerAt(map, units, unit, tile) * (unit.hp < unit.maxHp * 0.35 ? 0.9 : 0.35);
    const base = cover * 3 + high + shrine + safety;

    // Weapon attacks from this tile.
    for (const foe of foes) {
      const d = dist(ghost, foe);
      if (d < unit.range[0] || d > unit.range[1]) continue;
      const f = forecast(map, units, ghost, foe);
      let score = base + f.dmg * (f.hit / 100) * 3;
      if (f.lethal) score += 60;
      if (foe.hp <= foe.maxHp * 0.4) score += 18;
      if (foe.cls === "cleric" || foe.cls === "mage") score += 10;
      if (canCounter(map, units, foe, ghost)) {
        score -= forecast(map, units, foe, ghost).dmg * 1.4;
      }
      consider(score, { path: pathTo(reach, tile.x, tile.y), action: "attack", targetId: foe.id });
    }

    // Skills: AoE over clustered foes, heals over wounded allies.
    if (unit.cooldown <= 0) {
      const skill = unit.skill;
      const targets = skill.heal ? allies : foes;
      for (const anchor of targets) {
        if (dist(ghost, anchor) > skill.range) continue;
        const tiles = new Set(shapeTiles(skill, ghost, anchor.x, anchor.y).map((t) => key(t.x, t.y)));
        let score = base, hits = 0;
        for (const t of targets) {
          if (!tiles.has(key(t.x, t.y))) continue;
          hits++;
          if (skill.heal) score += Math.min(skill.power, t.maxHp - t.hp) * 2.2;
          else {
            score += skillDamage(unit, t) * 2.4;
            if (skillDamage(unit, t) >= t.hp) score += 55;
            if (skill.status && t.statuses[skill.status] <= 0) score += 12;
          }
        }
        if (hits && (skill.heal ? score > base + 14 : hits >= 2 || score > base + 30)) {
          consider(score, {
            path: pathTo(reach, tile.x, tile.y), action: "skill",
            targetTile: { x: anchor.x, y: anchor.y },
          });
        }
      }
    }
  }

  if (best) return best;

  // Nothing in range: advance on the nearest foe (or the shrine on defense),
  // preferring cover and stopping just outside the worst danger.
  let fallback = null;
  for (const tile of reach.values()) {
    const nearest = Math.min(...foes.map((f) => Math.abs(f.x - tile.x) + Math.abs(f.y - tile.y)));
    const score = -nearest * 10 + terrainAt(map, tile.x, tile.y).def * 3
      - dangerAt(map, units, unit, tile) * 0.3;
    if (!fallback || score > fallback.score) {
      fallback = { score, path: pathTo(reach, tile.x, tile.y), action: "wait" };
    }
  }
  return fallback || { path: [{ x: unit.x, y: unit.y }], action: "wait" };
}
