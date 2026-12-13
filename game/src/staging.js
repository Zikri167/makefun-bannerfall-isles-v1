// Deterministic screenshot staging (?shot=1..4). Each mode builds a REAL
// battle through the normal state code, then poses units, HP, statuses,
// the turn queue and the forecast exactly as mid-game play would leave them.
import { freshCampaign, startBattle } from "./state.js";

function byCls(battle, cls, side = "hero") {
  return battle.units.find((u) => u.cls === cls && u.side === side);
}
function enemiesOf(battle, cls) {
  return battle.units.filter((u) => u.cls === cls && u.side === "enemy");
}
function pose(unit, x, y, hpFrac = 1) {
  if (!unit) return;
  unit.x = x; unit.y = y;
  unit.hp = Math.max(1, Math.round(unit.maxHp * hpFrac));
}
function queueFrom(battle, first, rest) {
  const ids = [first, ...rest].filter(Boolean).map((u) => u.id);
  const others = battle.units.filter((u) => !ids.includes(u.id)).map((u) => u.id);
  battle.queue = [...ids, ...others];
  battle.qIndex = 0;
}
function campaignAt(cleared, lvl, withRogue = true) {
  const campaign = freshCampaign("bannerfall-7", "standard");
  campaign.cleared = cleared;
  campaign.mapIndex = cleared;
  campaign.wins = cleared;
  campaign.roster.forEach((h) => { h.lvl = lvl; });
  if (withRogue) {
    campaign.roster.push({ cls: "rogue", name: "Vesper", lvl, xp: 0, bonusHp: 0, bonusAtk: 0, alive: true });
    campaign.recruited.push("Vesper");
  }
  return campaign;
}

function shotCover(G) {
  G.campaign = campaignAt(2, 3);
  G.battle = startBattle(G.campaign, 2);
  G.screen = "battle";
  const b = G.battle;
  const knight = byCls(b, "knight"), archer = byCls(b, "archer"), mage = byCls(b, "mage");
  const cleric = byCls(b, "cleric"), lancer = byCls(b, "lancer"), rogue = byCls(b, "rogue");
  pose(knight, 5, 4, 0.72); pose(archer, 4, 5, 1); pose(mage, 3, 6, 0.82);
  pose(cleric, 2, 5, 0.9); pose(lancer, 6, 5, 0.58); pose(rogue, 5, 6, 0.86);
  lancer.shieldHp = 6; lancer.statuses.mark = 2; rogue.statuses.haste = 2;
  const cinderbow = enemiesOf(b, "cinderbow")[0];
  const [wraithA, wraithB] = enemiesOf(b, "wraith");
  const [ashA, ashB] = enemiesOf(b, "ashling");
  pose(cinderbow, 7, 5, 0.62); pose(wraithA, 8, 3, 0.7); pose(ashA, 7, 2, 0.85);
  pose(wraithB, 9, 6, 1); pose(enemiesOf(b, "gargoyle")[0], 8, 4, 0.78);
  pose(enemiesOf(b, "acolyte")[0], 10, 3, 0.9); pose(ashB, 6, 1, 0.66);
  wraithA.statuses.burn = 2;
  b.round = 3; b.stats.rounds = 3;
  queueFrom(b, archer, [knight, wraithA, mage, cinderbow, lancer, cleric, rogue]);
  G.selectedId = archer.id;
  G.forecastId = cinderbow.id;
  b.cursor = { x: cinderbow.x, y: cinderbow.y };
  b.hover = { x: 3, y: 3 };
  b.floaters = [
    { x: 7, y: 4, text: "−9", kind: "hit" },
    { x: 8, y: 2, text: "🔥−3", kind: "hit" },
    { x: 2, y: 4, text: "+8", kind: "heal" },
  ];
  b.log = [
    "Ser Brisa plants the banner — aura covers the line.",
    "Odile's Ember Nova sets the Mist Wraith burning.",
    "Wren draws on the Cinderbow: 100% to hit for 13 — it can counter for 4.",
  ];
}

function shotCampaign(G) {
  G.campaign = campaignAt(2, 3);
  G.screen = "campaign";
  G.battle = null;
}

function shotBoss(G) {
  G.campaign = campaignAt(4, 5);
  G.battle = startBattle(G.campaign, 4);
  G.screen = "battle";
  const b = G.battle;
  const knight = byCls(b, "knight"), archer = byCls(b, "archer"), mage = byCls(b, "mage");
  const cleric = byCls(b, "cleric"), lancer = byCls(b, "lancer"), rogue = byCls(b, "rogue");
  pose(knight, 4, 6, 0.64); pose(archer, 2, 5, 0.88); pose(mage, 4, 4, 0.92);
  pose(cleric, 3, 6, 0.76); pose(lancer, 6, 6, 0.7); pose(rogue, 7, 5, 0.83);
  knight.shieldHp = 8;
  const queen = enemiesOf(b, "queen")[0];
  pose(queen, 6, 1, 0.44); queen.ignited = true; queen.atk += 3;
  pose(enemiesOf(b, "oracle")[0], 5, 2, 0.8);
  pose(enemiesOf(b, "acolyte")[0], 7, 2, 0.9);
  pose(enemiesOf(b, "ashling")[0], 6, 3, 0.75);
  pose(enemiesOf(b, "revenant")[0], 7, 3, 0.86);
  pose(enemiesOf(b, "gargoyle")[0], 9, 4, 1);
  pose(enemiesOf(b, "cinderbow")[0], 10, 0, 0.95);
  pose(enemiesOf(b, "wraith")[0], 1, 1, 0.68);
  b.round = 6; b.stats.rounds = 6;
  b.mode = "skill";
  queueFrom(b, mage, [queen, lancer, knight, archer, cleric, rogue]);
  G.selectedId = mage.id;
  G.forecastId = null;
  b.cursor = { x: 6, y: 3 };
  b.hover = { x: 6, y: 3 };
  b.floaters = [
    { x: 5, y: 0, text: "🔥 IGNITED!", kind: "hit" },
    { x: 3, y: 5, text: "🛡 blocked", kind: "miss" },
  ];
  b.log = [
    "Vexalia drops below half — the Ashen Queen IGNITES.",
    "Her court clusters around the throne shrine…",
    "Odile raises Ember Nova over five of them.",
  ];
}

function shotShrine(G) {
  G.campaign = campaignAt(3, 4);
  G.battle = startBattle(G.campaign, 3);
  G.screen = "battle";
  const b = G.battle;
  const knight = byCls(b, "knight"), archer = byCls(b, "archer"), mage = byCls(b, "mage");
  const cleric = byCls(b, "cleric"), lancer = byCls(b, "lancer"), rogue = byCls(b, "rogue");
  pose(knight, 4, 3, 0.24); pose(lancer, 6, 3, 0.31); pose(cleric, 5, 4, 0.68);
  pose(mage, 5, 5, 0.55); pose(archer, 3, 5, 0.79); pose(rogue, 7, 4, 0.62);
  knight.statuses.burn = 2; knight.statuses.mark = 1;
  lancer.statuses.root = 1; rogue.statuses.haste = 2; mage.shieldHp = 5;
  pose(enemiesOf(b, "duskRider")[0], 2, 2, 0.85);
  pose(enemiesOf(b, "ashling")[0], 9, 2, 0.7);
  pose(enemiesOf(b, "cinderbow")[0], 10, 5, 0.9);
  pose(enemiesOf(b, "wraith")[0], 2, 6, 0.66);
  pose(enemiesOf(b, "gargoyle")[0], 9, 4, 0.92);
  pose(enemiesOf(b, "acolyte")[0], 1, 3, 0.8);
  pose(enemiesOf(b, "revenant")[0], 6, 0, 0.88);
  b.round = 4; b.stats.rounds = 4;
  b.mode = "skill";
  queueFrom(b, cleric, [knight, enemiesOf(b, "duskRider")[0], archer, lancer, mage, rogue]);
  G.selectedId = cleric.id;
  G.forecastId = null;
  b.cursor = { x: 5, y: 3 };
  b.hover = { x: 5, y: 3 };
  b.floaters = [
    { x: 4, y: 2, text: "🔥−3", kind: "hit" },
    { x: 6, y: 2, text: "⛓ root", kind: "miss" },
    { x: 5, y: 3, text: "✚+6", kind: "heal" },
  ];
  b.log = [
    "Round 4 — the shrine light still burns. Hold 2 more.",
    "Ser Brisa is burning and marked at 24% HP!",
    "Brother Tam aims Dawn Mend over the front line.",
  ];
}

export function applyShot(G, shot) {
  if (shot === 1) shotCover(G);
  else if (shot === 2) shotCampaign(G);
  else if (shot === 3) shotBoss(G);
  else if (shot === 4) shotShrine(G);
  G.shot = shot;
}
