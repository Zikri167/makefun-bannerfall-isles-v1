// Campaign + battle construction, levelling, recruit choices and the
// local save. Pure data in, pure data out — rendering lives elsewhere.
import { HERO_CLASSES, STARTER_ROSTER, RECRUIT_POOL } from "./heroes.js";
import { ENEMY_TYPES } from "./enemies.js";
import { MAPS } from "./maps.js";
import { buildQueue } from "./turns.js";

const SAVE_KEY = "bannerfall-isles-save-v1";
let nextId = 1;

export function freshCampaign(seed = "bannerfall-7", difficulty = "standard") {
  return {
    seed, difficulty, permadeath: false,
    mapIndex: 0, cleared: 0, wins: 0, losses: 0,
    roster: STARTER_ROSTER.map((h) => ({
      cls: h.cls, name: h.name, lvl: 1, xp: 0, bonusHp: 0, bonusAtk: 0, alive: true,
    })),
    recruited: [],
  };
}

export function saveCampaign(campaign) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(campaign)); } catch { /* private mode */ }
}

export function loadCampaign() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return data && Array.isArray(data.roster) ? data : null;
  } catch { return null; }
}

function makeUnit(side, cls, def, name, x, y, lvl, scale = 1) {
  // Heroes grow faster than the Court: levelling should feel like winning.
  const hpGrowth = side === "hero" ? 4 : 2;
  const atkGrowth = side === "hero" ? lvl - 1 : Math.ceil((lvl - 1) / 2);
  return {
    id: nextId++, side, cls, name, title: def.title, glyph: def.glyph,
    color: def.color, trim: def.trim, blurb: def.blurb, skill: def.skill,
    x, y, lvl,
    maxHp: Math.round((def.hp + (lvl - 1) * hpGrowth) * scale),
    hp: Math.round((def.hp + (lvl - 1) * hpGrowth) * scale),
    atk: def.atk + atkGrowth, def: def.def + Math.floor((lvl - 1) / 2),
    move: def.move, range: def.range, spd: def.spd, aura: def.aura || 0,
    boss: !!def.boss, ignited: false,
    cooldown: 0, shieldHp: 0, moved: false, acted: false,
    statuses: { burn: 0, root: 0, shield: 0, haste: 0, mark: 0 },
  };
}

export function startBattle(campaign, mapIndex) {
  const map = MAPS[mapIndex];
  const diff = { gentle: 0.85, standard: 1, brutal: 1.18 }[campaign.difficulty] || 1;
  const units = [];
  const living = campaign.roster.filter((h) => h.alive);
  living.slice(0, map.heroes.length).forEach((hero, i) => {
    const [x, y] = map.heroes[i];
    const unit = makeUnit("hero", hero.cls, HERO_CLASSES[hero.cls], hero.name, x, y, hero.lvl);
    unit.maxHp += hero.bonusHp; unit.hp = unit.maxHp; unit.atk += hero.bonusAtk;
    unit.rosterRef = hero;
    units.push(unit);
  });
  map.enemies.forEach(([type, x, y], i) => {
    const lvl = 1 + mapIndex + (type === "queen" ? 1 : 0);
    const unit = makeUnit("enemy", type, ENEMY_TYPES[type],
      ENEMY_TYPES[type].title, x, y, lvl, diff);
    unit.atk = Math.round(unit.atk * (campaign.difficulty === "brutal" ? 1.12 : 1));
    units.push(unit);
  });
  const battle = {
    map, mapIndex, units, round: 1, qIndex: 0,
    queue: [], log: [`${map.name} — ${map.objective}.`],
    floaters: [], cursor: { x: units[0].x, y: units[0].y },
    hover: null, mode: "idle", over: null, shake: false,
    stats: { dealt: 0, taken: 0, kills: 0, rounds: 1 },
  };
  battle.queue = buildQueue(units);
  return battle;
}

// Between isles: everyone levels, then the player picks one boon —
// a recruit while a slot is open, otherwise raw power for the roster.
export function levelUpRoster(campaign) {
  for (const hero of campaign.roster) {
    if (!hero.alive) continue;
    hero.xp += 100;
    hero.lvl += 1;
  }
}

export function recruitChoices(campaign, rng) {
  const choices = [];
  const available = RECRUIT_POOL.filter((r) =>
    !campaign.recruited.includes(r.name)
    && !campaign.roster.some((h) => h.name === r.name));
  if (campaign.roster.filter((h) => h.alive).length < 6 && available.length) {
    const recruit = available[0];
    choices.push({
      kind: "recruit", recruit,
      title: `Recruit ${recruit.name}`,
      desc: `${HERO_CLASSES[recruit.cls].title} joins the banner at the party's level. ${HERO_CLASSES[recruit.cls].blurb}`,
    });
  }
  choices.push({
    kind: "vigor", title: "Banner of Vigor",
    desc: "Every hero gains +6 max HP for the rest of the campaign.",
  });
  choices.push({
    kind: "edge", title: "Sharpened Sky-steel",
    desc: "Every hero gains +2 ATK for the rest of the campaign.",
  });
  return rng.shuffle(choices).slice(0, 2).length === 2
    ? choices.slice(0, 2) : choices;
}

export function applyChoice(campaign, choice) {
  if (choice.kind === "recruit") {
    const lvl = Math.max(1, ...campaign.roster.map((h) => h.lvl));
    campaign.roster.push({
      cls: choice.recruit.cls, name: choice.recruit.name,
      lvl, xp: 0, bonusHp: 0, bonusAtk: 0, alive: true,
    });
    campaign.recruited.push(choice.recruit.name);
  } else if (choice.kind === "vigor") {
    campaign.roster.forEach((h) => { h.bonusHp += 6; });
  } else {
    campaign.roster.forEach((h) => { h.bonusAtk += 2; });
  }
}
