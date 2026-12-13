// Controller: input, activations, enemy turns, campaign flow.
// State lives in G; render.js draws it; the pure modules do the maths.
import { makeRng } from "./rng.js";
import { reachable, pathTo, shapeTiles, unitAt, inWeaponRange, charAt, key, dist } from "./grid.js";
import { strike, canCounter, skillDamage } from "./combat.js";
import { buildQueue, activeUnit } from "./turns.js";
import { planActivation } from "./ai.js";
import { freshCampaign, loadCampaign, saveCampaign, startBattle, levelUpRoster, recruitChoices, applyChoice } from "./state.js";
import { renderApp } from "./render.js";
import { applyShot } from "./staging.js";
import { sfx, setMuted } from "./audio.js";

const app = document.getElementById("app");
const params = new URLSearchParams(location.search);
const shot = Number(params.get("shot") || 0);

const G = {
  screen: "campaign",
  campaign: loadCampaign() || freshCampaign(),
  battle: null, selectedId: null, forecastId: null, undo: null,
  help: false, paused: false, muted: false, choices: [], shot: 0, busy: false,
};
let rng = makeRng(G.campaign.seed);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function render() { app.innerHTML = renderApp(G); }
function log(message) {
  if (!G.battle) return;
  G.battle.log.push(message);
  if (G.battle.log.length > 30) G.battle.log.shift();
}
function floater(x, y, text, kind = "hit") {
  if (!G.battle || G.shot) return;
  const f = { x, y, text, kind };
  G.battle.floaters.push(f);
  setTimeout(() => {
    G.battle.floaters = G.battle.floaters.filter((o) => o !== f);
    render();
  }, 1300);
}

function beginBattle(mapIndex) {
  rng = makeRng(`${G.campaign.seed}-isle-${mapIndex + 1}`);
  G.battle = startBattle(G.campaign, mapIndex);
  G.screen = "battle";
  G.paused = false; G.undo = null; G.forecastId = null;
  const active = activeUnit(G.battle);
  G.selectedId = active ? active.id : null;
  log(G.battle.map.intro);
  render();
  activationStart();
}

function checkBossIgnite(unit) {
  if (unit.boss && !unit.ignited && unit.hp > 0 && unit.hp <= unit.maxHp / 2) {
    unit.ignited = true;
    unit.atk += 3; unit.cooldown = 0;
    log("🔥 Vexalia IGNITES — faster, stronger, her nova is ready!");
    floater(unit.x, unit.y, "🔥 IGNITED!", "crit");
    G.battle.shake = true;
    sfx.crit();
  }
}

function checkEnd() {
  const b = G.battle;
  if (!b || b.over) return true;
  const heroes = b.units.filter((u) => u.side === "hero" && u.hp > 0);
  const enemies = b.units.filter((u) => u.side === "enemy" && u.hp > 0);
  const boss = b.units.find((u) => u.boss);
  if (!heroes.length) {
    b.over = "defeat";
    G.campaign.losses++;
    if (G.campaign.permadeath) {
      for (const u of b.units) if (u.side === "hero" && u.rosterRef) u.rosterRef.alive = false;
    }
    saveCampaign(G.campaign);
    sfx.defeat();
    render();
    return true;
  }
  const won = !enemies.length
    || (b.map.kind === "boss" && boss && boss.hp <= 0)
    || (b.map.kind === "defend" && b.round > b.map.holdRounds);
  if (won) {
    b.over = "victory";
    const firstClear = b.mapIndex === G.campaign.cleared;
    if (firstClear) {
      G.campaign.cleared = Math.min(5, G.campaign.cleared + 1);
      levelUpRoster(G.campaign);
    }
    G.campaign.wins++;
    G.choices = b.mapIndex < 4 ? recruitChoices(G.campaign, rng) : [];
    saveCampaign(G.campaign);
    sfx.victory();
    render();
    return true;
  }
  return false;
}

function activationStart() {
  const b = G.battle;
  if (!b || checkEnd()) return;
  const unit = activeUnit(b);
  if (!unit) { advanceQueue(); return; }
  unit.moved = false; unit.acted = false;
  G.undo = null; b.mode = "idle"; G.forecastId = null;
  G.selectedId = unit.id;
  b.cursor = { x: unit.x, y: unit.y };
  if (unit.cooldown > 0) unit.cooldown--;
  if (unit.statuses.burn > 0) {
    unit.hp = Math.max(0, unit.hp - 3);
    floater(unit.x, unit.y, "🔥 −3");
    log(`${unit.name} burns for 3.`);
    checkBossIgnite(unit);
    if (unit.hp <= 0) { log(`${unit.name} burns down!`); render(); setTimeout(advanceQueue, 450); return; }
  }
  if (charAt(b.map, unit.x, unit.y) === "S" && unit.hp > 0) {
    const healed = Math.min(6, unit.maxHp - unit.hp);
    if (healed > 0) { unit.hp += healed; floater(unit.x, unit.y, `✚ +${healed}`, "heal"); }
    unit.cooldown = 0;
  }
  render();
  if (unit.side === "enemy" && !G.shot) runEnemy(unit);
}

function advanceQueue() {
  const b = G.battle;
  if (!b || checkEnd()) return;
  const leaving = activeUnit(b);
  if (leaving) {
    for (const name of Object.keys(leaving.statuses)) {
      if (leaving.statuses[name] > 0) leaving.statuses[name]--;
    }
    if (leaving.statuses.shield <= 0 && leaving.shieldHp > 0 && leaving.side === "hero") {
      // Shields linger until spent; only the icon timer fades.
    }
  }
  b.qIndex++;
  while (b.qIndex < b.queue.length) {
    const next = b.units.find((u) => u.id === b.queue[b.qIndex]);
    if (next && next.hp > 0) break;
    b.qIndex++;
  }
  if (b.qIndex >= b.queue.length) {
    b.round++;
    b.stats.rounds = b.round;
    b.queue = buildQueue(b.units);
    b.qIndex = 0;
    log(`— Round ${b.round} —`);
    if (checkEnd()) return;
  }
  activationStart();
}

async function animatePath(unit, path) {
  for (const step of path.slice(1)) {
    unit.x = step.x; unit.y = step.y;
    sfx.step();
    render();
    await sleep(G.shot ? 0 : 150);
  }
}

function dealDamage(attacker, defender, result) {
  const b = G.battle;
  if (!result.hit) {
    floater(defender.x, defender.y, "MISS", "miss");
    log(`${attacker.name} misses ${defender.name} (${result.forecast.hit}%).`);
    sfx.miss();
    return;
  }
  if (attacker.side === "hero") b.stats.dealt += result.dmg;
  else b.stats.taken += result.dmg;
  floater(defender.x, defender.y,
    result.crit ? `CRIT −${result.dmg}!` : `−${result.dmg}`,
    result.crit ? "crit" : "hit");
  if (result.absorbed) floater(defender.x, defender.y, `🛡 −${result.absorbed}`, "miss");
  log(`${attacker.name} hits ${defender.name} for ${result.dmg}${result.crit ? " (CRIT!)" : ""}.`);
  if (result.crit) { b.shake = true; sfx.crit(); } else sfx.hit();
  checkBossIgnite(defender);
  if (result.killed) {
    log(`☠ ${defender.name} falls!`);
    if (attacker.side === "hero") b.stats.kills++;
    sfx.death();
  }
  setTimeout(() => { b.shake = false; }, 350);
}

async function doAttack(attacker, defender) {
  const b = G.battle;
  attacker.acted = true;
  b.mode = "idle";
  dealDamage(attacker, defender, strike(b.map, b.units, attacker, defender, rng));
  render();
  await sleep(480);
  if (defender.hp > 0 && attacker.hp > 0 && canCounter(b.map, b.units, defender, attacker)) {
    log(`${defender.name} counterattacks!`);
    dealDamage(defender, attacker, strike(b.map, b.units, defender, attacker, rng));
    render();
    await sleep(480);
  }
  if (!checkEnd() && attacker.side === "hero" && attacker.moved) advanceQueue();
  else render();
}

async function doSkill(caster, aim) {
  const b = G.battle;
  const skill = caster.skill;
  caster.acted = true;
  caster.cooldown = skill.cd;
  b.mode = "idle";
  sfx.skill();
  const tiles = new Set(shapeTiles(skill, caster, aim.x, aim.y).map((t) => key(t.x, t.y)));
  log(`${caster.name} unleashes ${skill.name}!`);
  if (skill.selfShield) {
    caster.shieldHp += skill.selfShield;
    caster.statuses.shield = 2;
    floater(caster.x, caster.y, `🛡 +${skill.selfShield}`, "heal");
  }
  for (const target of b.units) {
    if (target.hp <= 0 || !tiles.has(key(target.x, target.y))) continue;
    if (skill.heal) {
      if (target.side !== caster.side) continue;
      const healed = Math.min(skill.power, target.maxHp - target.hp);
      target.hp += healed;
      if (skill.status) target.statuses[skill.status] = 2;
      floater(target.x, target.y, `✚ +${healed}`, "heal");
      log(`${target.name} mended for ${healed}.`);
    } else {
      if (target.side === caster.side) continue;
      let dmg = skillDamage(caster, target);
      if (target.shieldHp > 0) {
        const absorbed = Math.min(target.shieldHp, dmg);
        target.shieldHp -= absorbed; dmg -= absorbed;
      }
      target.hp = Math.max(0, target.hp - dmg);
      if (skill.status && target.hp > 0) target.statuses[skill.status] = 2;
      if (caster.side === "hero") { b.stats.dealt += dmg; if (target.hp <= 0) b.stats.kills++; }
      else b.stats.taken += dmg;
      floater(target.x, target.y, `−${dmg}`);
      log(`${skill.name} blasts ${target.name} for ${dmg}.`);
      checkBossIgnite(target);
      if (target.hp <= 0) log(`☠ ${target.name} falls!`);
    }
  }
  if (skill.heal) sfx.heal();
  render();
  await sleep(560);
  if (!checkEnd() && caster.side === "hero" && caster.moved) advanceQueue();
  else render();
}

async function runEnemy(unit) {
  if (G.busy) return;
  G.busy = true;
  await sleep(420);
  const b = G.battle;
  if (!b || b.over || unit.hp <= 0) { G.busy = false; return; }
  const plan = planActivation(b.map, b.units, unit);
  if (plan.path && plan.path.length > 1) {
    unit.moved = true;
    await animatePath(unit, plan.path);
  }
  if (plan.action === "attack") {
    const target = b.units.find((u) => u.id === plan.targetId && u.hp > 0);
    if (target) await doAttack(unit, target);
  } else if (plan.action === "skill") {
    await doSkill(unit, plan.targetTile);
  } else {
    log(`${unit.name} advances under the ash.`);
    render();
    await sleep(300);
  }
  G.busy = false;
  if (G.battle && !G.battle.over) advanceQueue();
}

async function playerMove(unit, x, y) {
  const b = G.battle;
  const reach = reachable(b.map, b.units, unit, unit.move + (unit.statuses.haste > 0 ? 1 : 0));
  if (!reach.has(key(x, y))) return;
  G.undo = { x: unit.x, y: unit.y };
  unit.moved = true;
  G.busy = true;
  await animatePath(unit, pathTo(reach, x, y));
  G.busy = false;
  b.cursor = { x, y };
  // After moving, surface a forecast for the weakest enemy now in range.
  const inRange = b.units.filter((u) => u.side === "enemy" && u.hp > 0 && inWeaponRange(unit, u));
  G.forecastId = inRange.length ? inRange.sort((a, c) => a.hp - c.hp)[0].id : null;
  render();
}

function tileClicked(x, y) {
  const b = G.battle;
  if (!b || b.over || G.busy || G.paused || G.help) return;
  const active = activeUnit(b);
  b.cursor = { x, y };
  const clicked = unitAt(b.units, x, y);
  if (!active || active.side !== "hero") {
    if (clicked) G.selectedId = clicked.id;
    render();
    return;
  }
  if (b.mode === "skill") {
    if (dist(active, { x, y }) <= active.skill.range || active.skill.shape === "line") {
      doSkill(active, { x, y });
    } else { b.mode = "idle"; render(); }
    return;
  }
  if (clicked && clicked.side === "enemy" && !active.acted && inWeaponRange(active, clicked)) {
    G.forecastId = clicked.id;
    doAttack(active, clicked);
    return;
  }
  if (!active.moved && active.statuses.root <= 0 && !clicked) {
    const reach = reachable(b.map, b.units, active, active.move + (active.statuses.haste > 0 ? 1 : 0));
    if (reach.has(key(x, y)) && !(x === active.x && y === active.y)) {
      playerMove(active, x, y);
      return;
    }
  }
  if (clicked) {
    G.selectedId = clicked.id;
    G.forecastId = clicked.side === "enemy" && inWeaponRange(active, clicked) ? clicked.id : G.forecastId;
    sfx.select();
  }
  render();
}

function handleAction(action, el) {
  const b = G.battle;
  const active = b ? activeUnit(b) : null;
  switch (action) {
    case "help": G.help = !G.help; render(); break;
    case "mute": G.muted = !G.muted; setMuted(G.muted); render(); break;
    case "pause": G.paused = !G.paused; render(); break;
    case "start": beginBattle(Math.min(G.campaign.cleared, 4)); break;
    case "isle": beginBattle(Number(el.dataset.index)); break;
    case "difficulty":
      G.campaign.difficulty = el.dataset.diff; saveCampaign(G.campaign); render(); break;
    case "permadeath":
      G.campaign.permadeath = !G.campaign.permadeath; saveCampaign(G.campaign); render(); break;
    case "new-campaign": {
      const seed = `bannerfall-${Math.floor(Math.random() * 90000 + 10000)}`;
      G.campaign = freshCampaign(seed, G.campaign.difficulty);
      saveCampaign(G.campaign); render(); break;
    }
    case "restart": if (b) beginBattle(b.mapIndex); break;
    case "quit-map": G.screen = "campaign"; G.paused = false; render(); break;
    case "choice": {
      const choice = G.choices[Number(el.dataset.index)];
      if (choice) { applyChoice(G.campaign, choice); saveCampaign(G.campaign); }
      G.screen = "campaign"; render(); break;
    }
    case "skill":
      if (active && active.side === "hero" && !active.acted && active.cooldown <= 0 && !G.busy) {
        b.mode = b.mode === "skill" ? "idle" : "skill";
        sfx.select(); render();
      }
      break;
    case "wait":
      if (active && active.side === "hero" && !G.busy) {
        active.shieldHp += 4; active.statuses.shield = 2;
        floater(active.x, active.y, "🛡 guard +4", "heal");
        log(`${active.name} guards behind the banner.`);
        advanceQueue();
      }
      break;
    case "undo":
      if (active && G.undo && !active.acted) {
        active.x = G.undo.x; active.y = G.undo.y;
        active.moved = false; G.undo = null; render();
      }
      break;
    case "end":
      if (active && active.side === "hero" && !G.busy) { sfx.banner(); advanceQueue(); }
      break;
  }
}

app.addEventListener("click", (event) => {
  const actionEl = event.target.closest("[data-action]");
  if (actionEl) { handleAction(actionEl.dataset.action, actionEl); return; }
  const tile = event.target.closest(".tile");
  if (tile) tileClicked(Number(tile.dataset.x), Number(tile.dataset.y));
});

let lastHoverKey = "";
app.addEventListener("mouseover", (event) => {
  const tile = event.target.closest(".tile");
  if (!tile || !G.battle || G.shot) return;
  const x = Number(tile.dataset.x), y = Number(tile.dataset.y);
  const k = key(x, y);
  if (k === lastHoverKey) return;
  lastHoverKey = k;
  G.battle.hover = { x, y };
  const active = activeUnit(G.battle);
  const hovered = unitAt(G.battle.units, x, y);
  if (active && active.side === "hero" && hovered && hovered.side === "enemy"
      && inWeaponRange(active, hovered)) {
    G.forecastId = hovered.id;
    G.selectedId = active.id;
  }
  render();
});

document.addEventListener("keydown", (event) => {
  const k = event.key.toLowerCase();
  if (k === "h") { G.help = !G.help; render(); return; }
  if (k === "m") { handleAction("mute"); return; }
  if (G.screen !== "battle" || !G.battle) {
    if (event.key === "Enter") beginBattle(Math.min(G.campaign.cleared, 4));
    return;
  }
  const b = G.battle;
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    const [dx, dy] = moves[k];
    b.cursor.x = Math.max(0, Math.min(11, b.cursor.x + dx));
    b.cursor.y = Math.max(0, Math.min(7, b.cursor.y + dy));
    b.hover = { ...b.cursor };
    const active = activeUnit(b);
    const hovered = unitAt(b.units, b.cursor.x, b.cursor.y);
    if (active && hovered && hovered.side === "enemy" && inWeaponRange(active, hovered)) {
      G.forecastId = hovered.id;
    }
    event.preventDefault();
    render();
  } else if (event.key === "Enter") {
    tileClicked(b.cursor.x, b.cursor.y);
  } else if (event.key === "Tab") {
    event.preventDefault();
    const heroes = b.units.filter((u) => u.side === "hero" && u.hp > 0);
    const idx = heroes.findIndex((u) => u.id === G.selectedId);
    const next = heroes[(idx + 1) % heroes.length];
    if (next) { G.selectedId = next.id; b.cursor = { x: next.x, y: next.y }; render(); }
  } else if (event.key === " ") {
    event.preventDefault();
    handleAction("end");
  } else if (event.key === "Escape") {
    if (G.help) G.help = false;
    else if (b.mode === "skill") b.mode = "idle";
    else G.paused = !G.paused;
    render();
  } else if (k === "1") handleAction("skill");
  else if (k === "2") handleAction("wait");
  else if (k === "p") handleAction("pause");
});

if (shot >= 1 && shot <= 4) {
  applyShot(G, shot);
  render();
} else {
  render();
}
window.__bannerfall = G;
