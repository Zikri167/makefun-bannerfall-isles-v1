// Combat maths, shared by the forecast panel, real attacks and the AI,
// so the numbers a player reads are exactly the numbers that resolve.
import { terrainAt, charAt, dist } from "./grid.js";

export const STATUS_INFO = {
  burn: { icon: "🔥", label: "Burning: −3 HP each activation" },
  root: { icon: "⛓", label: "Rooted: cannot move" },
  shield: { icon: "🛡", label: "Shielded: absorbs damage" },
  haste: { icon: "»", label: "Hasted: +3 speed, +1 move" },
  mark: { icon: "◎", label: "Marked: +4 damage taken" },
};

// Banner Aura: a unit is inspired by its own side's banners and drained
// by enemy banners. The knight's and queen's auras reach one tile farther.
export function auraState(units, unit) {
  let inspired = false, drained = false;
  for (const other of units) {
    if (other.hp <= 0 || !other.aura || other.id === unit.id) continue;
    if (dist(other, unit) <= other.aura) {
      if (other.side === unit.side) inspired = true;
      else drained = true;
    }
  }
  return { inspired, drained };
}

export function flankCount(units, attacker, defender) {
  return units.filter((u) =>
    u.hp > 0 && u.side === attacker.side && u.id !== attacker.id &&
    Math.abs(u.x - defender.x) + Math.abs(u.y - defender.y) === 1).length;
}

export function forecast(map, units, attacker, defender) {
  const aAura = auraState(units, attacker);
  const dAura = auraState(units, defender);
  const flank = flankCount(units, attacker, defender);
  const high = charAt(map, attacker.x, attacker.y) === "^";
  const cover = terrainAt(map, defender.x, defender.y).def;
  const marked = defender.statuses.mark > 0;
  const dmg = Math.max(1,
    attacker.atk + (aAura.inspired ? 2 : 0) - (aAura.drained ? 1 : 0)
    + (high ? 2 : 0) + flank * 2 + (marked ? 4 : 0)
    - defender.def - cover - (dAura.inspired ? 1 : 0));
  const hit = Math.max(35, Math.min(100,
    88 + (attacker.spd - defender.spd) * 2 + (high ? 10 : 0)
    + (aAura.inspired ? 10 : 0) - (aAura.drained ? 5 : 0)
    - cover * 6 + flank * 5));
  const crit = Math.max(0, Math.min(40, 5 + (attacker.spd - defender.spd) * 2 + flank * 4));
  const lethal = dmg >= defender.hp + (defender.shieldHp || 0);
  return { dmg, hit, crit, flank, high, cover, inspired: aAura.inspired, drained: aAura.drained, lethal };
}

export function canCounter(map, units, defender, attacker) {
  const d = dist(defender, attacker);
  return defender.hp > 0 && d >= defender.range[0] && d <= defender.range[1];
}

// Applies one strike. Returns events the controller turns into floaters/log.
export function strike(map, units, attacker, defender, rng) {
  const f = forecast(map, units, attacker, defender);
  if (!rng.chance(f.hit)) return { hit: false, dmg: 0, crit: false, forecast: f };
  const crit = rng.chance(f.crit);
  let dmg = crit ? Math.round(f.dmg * 1.6) : f.dmg;
  let absorbed = 0;
  if (defender.shieldHp > 0) {
    absorbed = Math.min(defender.shieldHp, dmg);
    defender.shieldHp -= absorbed;
    dmg -= absorbed;
  }
  defender.hp = Math.max(0, defender.hp - dmg);
  return { hit: true, dmg, absorbed, crit, forecast: f, killed: defender.hp <= 0 };
}

export function skillDamage(caster, target) {
  return Math.max(1, caster.atk - 4 + caster.skill.power - Math.floor(target.def / 2)
    + (target.statuses.mark > 0 ? 4 : 0));
}
