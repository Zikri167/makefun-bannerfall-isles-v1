// Initiative scheduler: speed decides the order every round, so haste,
// roots and the queen's ignited phase genuinely reshuffle who acts next.
export function effectiveSpeed(unit) {
  return unit.spd + (unit.statuses.haste > 0 ? 3 : 0) + (unit.ignited ? 3 : 0);
}

export function buildQueue(units) {
  return units
    .filter((u) => u.hp > 0)
    .sort((a, b) =>
      effectiveSpeed(b) - effectiveSpeed(a)
      || (a.side === b.side ? a.name.localeCompare(b.name) : a.side === "hero" ? -1 : 1))
    .map((u) => u.id);
}

// The strip shows the rest of this round, then next round's projected order.
export function upcoming(battle, count = 12) {
  const byId = new Map(battle.units.map((u) => [u.id, u]));
  const rest = battle.queue.slice(battle.qIndex)
    .map((id) => byId.get(id)).filter((u) => u && u.hp > 0);
  if (rest.length >= count) return rest.slice(0, count);
  const next = buildQueue(battle.units).map((id) => byId.get(id));
  return [...rest, ...next].slice(0, count);
}

export function activeUnit(battle) {
  const id = battle.queue[battle.qIndex];
  return battle.units.find((u) => u.id === id && u.hp > 0) || null;
}
