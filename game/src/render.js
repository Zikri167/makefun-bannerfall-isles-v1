// All DOM rendering: board, turn-order strip, forecast panel, campaign map
// and overlays. The controller owns state; this file only draws it.
import { W, H, TERRAIN, key, reachable, pathTo, attackTiles, shapeTiles, auraTiles, terrainAt, unitAt } from "./grid.js";
import { forecast, canCounter, skillDamage, STATUS_INFO } from "./combat.js";
import { upcoming, activeUnit } from "./turns.js";
import { MAPS } from "./maps.js";
import { HERO_CLASSES } from "./heroes.js";

export const TILE = 66;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const hpPct = (u) => Math.max(0, Math.round((u.hp / u.maxHp) * 100));
const hpClass = (u) => (u.hp / u.maxHp > 0.5 ? "hp-good" : u.hp / u.maxHp > 0.25 ? "hp-mid" : "hp-low");

export function statusIcons(u) {
  const icons = [];
  for (const [name, turns] of Object.entries(u.statuses)) {
    if (turns > 0) icons.push(`<span class="status" title="${STATUS_INFO[name].label}">${STATUS_INFO[name].icon}</span>`);
  }
  if (u.shieldHp > 0) icons.push(`<span class="status" title="Shield ${u.shieldHp}">🛡${u.shieldHp}</span>`);
  return icons.join("");
}

function turnStrip(battle) {
  const active = activeUnit(battle);
  const chips = upcoming(battle, 12).map((u, i) => `
    <div class="turn-chip ${u.side} ${active && u.id === active.id && i === 0 ? "is-active" : ""} ${u.boss ? "is-boss" : ""}"
         title="${esc(u.name)} · SPD ${u.spd} · HP ${u.hp}/${u.maxHp}">
      <span class="chip-glyph" style="background:${u.color};border-color:${u.trim}">${u.glyph}</span>
      <span class="chip-hp"><i class="${hpClass(u)}" style="width:${hpPct(u)}%"></i></span>
      <span class="chip-name">${esc(u.name.split(" ").pop())}</span>
    </div>`).join("");
  return `<div class="turn-strip" aria-label="Turn order">${chips}</div>`;
}

function highlights(G) {
  const battle = G.battle;
  const sets = { move: new Set(), attack: new Set(), aura: new Set(), skill: new Set(), path: new Set() };
  const active = activeUnit(battle);
  if (!active || battle.over) return sets;
  for (const t of auraTiles(active)) sets.aura.add(key(t.x, t.y));
  if (active.side !== "hero" || active.acted) return sets;
  if (!active.moved && active.statuses.root <= 0) {
    const reach = reachable(battle.map, battle.units, active,
      active.move + (active.statuses.haste > 0 ? 1 : 0));
    for (const k of reach.keys()) sets.move.add(k);
    const hover = battle.hover || battle.cursor;
    if (hover && reach.has(key(hover.x, hover.y))) {
      for (const step of pathTo(reach, hover.x, hover.y)) sets.path.add(key(step.x, step.y));
    }
  }
  for (const t of attackTiles(active)) sets.attack.add(key(t.x, t.y));
  if (battle.mode === "skill") {
    const aim = battle.hover || battle.cursor;
    for (const t of shapeTiles(active.skill, active, aim.x, aim.y)) sets.skill.add(key(t.x, t.y));
  }
  return sets;
}

function boardHtml(G) {
  const battle = G.battle;
  const hl = highlights(G);
  const active = activeUnit(battle);
  let tiles = "";
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ch = battle.map.rows[y][x];
    const k = key(x, y);
    const cls = ["tile", "terrain-" + (ch === "." ? "plain" : ch === "^" ? "cliff" : ch === "=" ? "bridge" : ch.toLowerCase())];
    if (hl.aura.has(k)) cls.push("hl-aura");
    if (hl.move.has(k)) cls.push("hl-move");
    if (hl.attack.has(k)) cls.push("hl-attack");
    if (hl.skill.has(k)) cls.push("hl-skill");
    if (hl.path.has(k)) cls.push("hl-path");
    if (battle.cursor.x === x && battle.cursor.y === y) cls.push("is-cursor");
    tiles += `<div class="${cls.join(" ")}" data-x="${x}" data-y="${y}" title="${TERRAIN[ch].name}: ${TERRAIN[ch].note}">
      <span class="terrain-icon">${TERRAIN[ch].icon}</span>
      ${hl.path.has(k) ? '<span class="path-dot">●</span>' : ""}
    </div>`;
  }
  const units = battle.units.filter((u) => u.hp > 0).map((u) => `
    <div class="unit ${u.side} ${active && u.id === active.id ? "is-active" : ""} ${u.boss ? "is-boss" : ""} ${u.acted && u.side === "hero" ? "has-acted" : ""} ${G.selectedId === u.id ? "is-selected" : ""}"
         data-unit="${u.id}" style="left:${u.x * TILE}px;top:${u.y * TILE}px" title="${esc(u.name)} — ${esc(u.title)}">
      <span class="token" style="background:${u.color};border-color:${u.trim}">${u.glyph}</span>
      <span class="lvl-badge">${u.lvl}</span>
      <span class="hp-num">${u.hp}</span>
      <span class="unit-hp"><i class="${hpClass(u)}" style="width:${hpPct(u)}%"></i></span>
      <span class="unit-status">${statusIcons(u)}</span>
    </div>`).join("");
  const floaters = battle.floaters.map((f) => `
    <div class="floater ${f.kind}" style="left:${f.x * TILE + 8}px;top:${f.y * TILE - 6}px">${esc(f.text)}</div>`).join("");
  return `<div class="board ${battle.shake ? "shake" : ""}" id="board">${tiles}${units}${floaters}</div>`;
}

function forecastHtml(G) {
  const battle = G.battle;
  const active = activeUnit(battle);
  const target = battle.units.find((u) => u.id === G.forecastId && u.hp > 0);
  if (active && active.side === "hero" && battle.mode === "skill") {
    const aim = battle.hover || battle.cursor;
    const tiles = new Set(shapeTiles(active.skill, active, aim.x, aim.y).map((t) => key(t.x, t.y)));
    const caught = battle.units.filter((u) => u.hp > 0 && tiles.has(key(u.x, u.y))
      && (active.skill.heal ? u.side === "hero" : u.side === "enemy"));
    const total = caught.reduce((sum, u) => sum + (active.skill.heal
      ? Math.min(active.skill.power, u.maxHp - u.hp) : skillDamage(active, u)), 0);
    const kills = active.skill.heal ? 0
      : caught.filter((u) => skillDamage(active, u) >= u.hp).length;
    return `<section class="forecast">
      <h3>✦ ${esc(active.skill.name)} — targeting</h3>
      <div class="fc-numbers">
        <div><b>${caught.length}</b><span>${active.skill.heal ? "ALLIES IN DIAMOND" : "FOES IN BLAST"}</span></div>
        <div class="fc-dmg"><b>${total}</b><span>${active.skill.heal ? "TOTAL HEAL" : "TOTAL DAMAGE"}</span></div>
        <div><b>${active.skill.shape === "diamond" ? "◆" : active.skill.shape === "cross" ? "✚" : active.skill.shape === "line" ? "➤" : "◎"}</b><span>${active.skill.shape.toUpperCase()} SHAPE</span></div>
        <div class="fc-counter"><b>${kills || "—"}</b><span>LETHAL</span></div>
      </div>
      <div class="fc-notes">${esc(active.skill.desc)} Click the purple tiles to unleash it.</div>
    </section>`;
  }
  if (!active || active.side !== "hero" || !target || target.side !== "enemy") {
    return `<section class="forecast forecast-empty">
      <h3>⚔ Combat forecast</h3>
      <p>Hover an enemy in red range to read hit, damage and counter before you commit.</p>
    </section>`;
  }
  const f = forecast(battle.map, battle.units, active, target);
  const counter = canCounter(battle.map, battle.units, target, active)
    ? forecast(battle.map, battle.units, target, active) : null;
  const notes = [
    f.inspired ? "✦ banner aura +2" : "", f.drained ? "☁ drained by ash aura" : "",
    f.flank ? `⚔ flanking ×${f.flank}` : "", f.high ? "▲ high ground" : "",
    f.cover ? `▦ cover −${f.cover}` : "",
  ].filter(Boolean).join(" · ");
  return `<section class="forecast">
    <h3>⚔ Combat forecast</h3>
    <div class="fc-versus">
      <span class="fc-unit" style="background:${active.color}">${active.glyph}</span>
      <span class="fc-name">${esc(active.name)}<small>HP ${active.hp}/${active.maxHp}</small></span>
      <span class="fc-vs">VS</span>
      <span class="fc-name right">${esc(target.name)}<small>HP ${target.hp}/${target.maxHp}</small></span>
      <span class="fc-unit" style="background:${target.color}">${target.glyph}</span>
    </div>
    <div class="fc-numbers">
      <div><b>${f.hit}%</b><span>HIT</span></div>
      <div class="fc-dmg"><b>${f.dmg}</b><span>DAMAGE</span></div>
      <div><b>${f.crit}%</b><span>CRIT</span></div>
      <div class="fc-counter"><b>${counter ? counter.dmg : "—"}</b><span>${counter ? `COUNTER ${counter.hit}%` : "NO COUNTER"}</span></div>
    </div>
    ${f.lethal ? '<div class="fc-lethal">☠ LETHAL — this strike can finish it</div>' : ""}
    ${notes ? `<div class="fc-notes">${notes}</div>` : ""}
  </section>`;
}

function unitCard(G) {
  const battle = G.battle;
  const active = activeUnit(battle);
  const shown = battle.units.find((u) => u.id === G.selectedId && u.hp > 0) || active;
  if (!shown) return "";
  const isActiveHero = active && shown.id === active.id && shown.side === "hero" && !battle.over;
  return `<section class="unit-card ${shown.side}">
    <div class="uc-head">
      <span class="uc-glyph" style="background:${shown.color};border-color:${shown.trim}">${shown.glyph}</span>
      <div><h2>${esc(shown.name)}</h2><p>${esc(shown.title)} · Lv ${shown.lvl}${active && shown.id === active.id ? " · <b>ACTIVE</b>" : ""}</p></div>
      <div class="uc-hp"><b>${shown.hp}</b><span>/ ${shown.maxHp} HP</span></div>
    </div>
    <div class="big-hp"><i class="${hpClass(shown)}" style="width:${hpPct(shown)}%"></i></div>
    <div class="stat-row">
      <span>ATK <b>${shown.atk}</b></span><span>DEF <b>${shown.def}</b></span>
      <span>MOV <b>${shown.move}</b></span><span>RNG <b>${shown.range[0]}–${shown.range[1]}</b></span>
      <span>SPD <b>${shown.spd}</b></span><span>AURA <b>${shown.aura || "—"}</b></span>
      <span class="uc-status">${statusIcons(shown)}</span>
    </div>
    <p class="uc-blurb">${esc(shown.blurb)}</p>
    ${isActiveHero ? `<div class="action-row">
      <button class="btn skill-btn ${battle.mode === "skill" ? "armed" : ""}" data-action="skill" ${shown.cooldown > 0 || shown.acted ? "disabled" : ""}>
        ✦ ${esc(shown.skill.name)} ${shown.cooldown > 0 ? `<small>CD ${shown.cooldown}</small>` : "<small>ready · 1</small>"}
      </button>
      <button class="btn" data-action="wait" ${shown.acted ? "disabled" : ""}>Wait</button>
      ${G.undo ? '<button class="btn" data-action="undo">↩ Undo move</button>' : ""}
      <button class="btn end-turn" data-action="end">End Turn ⏭</button>
    </div>
    <p class="skill-desc">${esc(shown.skill.desc)}</p>` : ""}
  </section>`;
}

function battleHtml(G) {
  const battle = G.battle;
  const map = battle.map;
  const boss = battle.units.find((u) => u.boss && u.hp > 0);
  const heroesAlive = battle.units.filter((u) => u.side === "hero" && u.hp > 0).length;
  const enemiesAlive = battle.units.filter((u) => u.side === "enemy" && u.hp > 0).length;
  const objective = map.kind === "defend"
    ? `${map.objective} · held ${Math.min(battle.round - 1, map.holdRounds)}/${map.holdRounds} rounds`
    : `${map.objective} · foes left ${enemiesAlive}`;
  const cursorTerrain = terrainAt(map, battle.cursor.x, battle.cursor.y);
  const cursorUnit = unitAt(battle.units, battle.cursor.x, battle.cursor.y);
  return `
  <header class="topbar">
    <div class="brand"><span class="brand-mark">⚑</span><div><h1>Bannerfall Isles</h1><p>${esc(map.name)}</p></div></div>
    ${turnStrip(battle)}
    <div class="top-actions">
      <span class="round-badge">ROUND ${battle.round}</span>
      <button class="icon-btn" data-action="help" title="Help (H)">?</button>
      <button class="icon-btn" data-action="mute" title="Mute (M)">${G.muted ? "🔇" : "🔊"}</button>
      <button class="icon-btn" data-action="pause" title="Pause (P)">⏸</button>
    </div>
  </header>
  <main class="battle-main">
    <section class="board-wrap">
      <div class="objective">🎯 ${esc(objective)} <span>· heroes ${heroesAlive}</span></div>
      ${boss ? `<div class="boss-bar"><span>♛ ${esc(boss.name)}${boss.ignited ? " · 🔥 IGNITED PHASE" : ""}</span>
        <div class="boss-track"><i style="width:${hpPct(boss)}%"></i><em class="phase-mark"></em></div>
        <b>${boss.hp}/${boss.maxHp}</b></div>` : ""}
      ${boardHtml(G)}
      <div class="terrain-tip">${cursorUnit ? `<b>${esc(cursorUnit.name)}</b> · ` : ""}<b>${cursorTerrain.name}</b> — ${cursorTerrain.note}
        <span class="legend"><i class="sw move"></i>move <i class="sw attack"></i>attack <i class="sw aura"></i>banner aura <i class="sw skill"></i>skill</span></div>
    </section>
    <aside class="side-panel">
      ${unitCard(G)}
      ${forecastHtml(G)}
      <section class="log"><h3>Battle log</h3>${battle.log.slice(-4).map((l) => `<p>${esc(l)}</p>`).join("")}</section>
    </aside>
  </main>
  <footer class="hintbar">
    <span>🖱 Click blue tile to move · click red-range enemy to strike · hover = forecast</span>
    <span>⌨ WASD/arrows cursor · Enter act · Tab inspect · 1 skill · Space end turn · Esc cancel</span>
    <span>Seed ${esc(G.campaign.seed)} · ${esc(G.campaign.difficulty)}</span>
  </footer>`;
}

function campaignHtml(G) {
  const c = G.campaign;
  const nodes = MAPS.map((map, i) => {
    const state = i < c.cleared ? "cleared" : i === c.cleared ? "current" : "locked";
    const pos = [[14, 56], [31, 27], [49, 48], [68, 24], [87, 46]][i];
    return `<button class="isle ${state}" data-action="isle" data-index="${i}" style="left:${pos[0]}%;top:${pos[1]}%"
      ${state === "locked" ? "disabled" : ""}>
      <span class="isle-rock">${state === "cleared" ? "✓" : i === 4 ? "♛" : "⚑"}</span>
      <span class="isle-name">${esc(map.name)}</span>
      <span class="isle-obj">${esc(map.objective)}</span>
    </button>`;
  }).join("");
  const roster = c.roster.map((h) => {
    const def = HERO_CLASSES[h.cls];
    return `<div class="roster-card ${h.alive ? "" : "fallen"}">
      <span class="uc-glyph" style="background:${def.color};border-color:${def.trim}">${def.glyph}</span>
      <div><b>${esc(h.name)}</b><p>${def.title} · Lv ${h.lvl}${h.alive ? "" : " · fallen"}</p>
      <p>HP ${def.hp + (h.lvl - 1) * 4 + h.bonusHp} · ATK ${def.atk + h.lvl - 1 + h.bonusAtk} · ${def.skill.name}</p></div>
    </div>`;
  }).join("");
  return `
  <header class="topbar">
    <div class="brand"><span class="brand-mark">⚑</span><div><h1>Bannerfall Isles</h1><p>Five isles. One banner. The Ashen Court is coming.</p></div></div>
    <div class="campaign-meta">Campaign progress <b>${c.cleared}/5 isles</b> · wins ${c.wins} · seed ${esc(c.seed)}</div>
    <div class="top-actions">
      <button class="icon-btn" data-action="help">?</button>
      <button class="icon-btn" data-action="mute">${G.muted ? "🔇" : "🔊"}</button>
    </div>
  </header>
  <main class="campaign-main">
    <section class="sky-map">
      <div class="sky-clouds"></div>
      <svg class="sky-path" viewBox="0 0 100 100" preserveAspectRatio="none">
        <path d="M10 66 L29 38 L48 62 L68 34 L88 56" fill="none" stroke="#ffd166" stroke-width="0.7" stroke-dasharray="2 1.6"/>
      </svg>
      ${nodes}
      <div class="campaign-cta">
        <div class="diff-row">
          ${["gentle", "standard", "brutal"].map((d) => `<button class="btn diff ${c.difficulty === d ? "armed" : ""}" data-action="difficulty" data-diff="${d}">${d}</button>`).join("")}
          <button class="btn diff ${c.permadeath ? "armed" : ""}" data-action="permadeath" title="Fallen heroes stay fallen">☠ permadeath</button>
          <button class="btn diff" data-action="new-campaign">↻ new seed</button>
        </div>
        <button class="btn start-battle" data-action="start">
          ${c.cleared >= 5 ? "↻ Replay the campaign" : `⚔ Fight ${esc(MAPS[Math.min(c.cleared, 4)].name)}`}
        </button>
        <p class="cta-note">${esc(MAPS[Math.min(c.cleared, 4)].intro)} Progress saves on this device.</p>
      </div>
    </section>
    <aside class="roster-strip"><h2>Your banner</h2>${roster}</aside>
  </main>
  <footer class="hintbar"><span>Banner Aura: allies inside a hero's golden ring gain +2 ATK / +10 HIT; enemies inside it are drained.</span>
  <span>Initiative order is speed — haste and root reshuffle who acts next.</span></footer>`;
}

function overlaysHtml(G) {
  let html = "";
  if (G.help) {
    html += `<div class="overlay"><div class="sheet">
      <h2>⚑ How to hold the isles</h2>
      <div class="help-grid">
        <p><b>Turn order</b><br>The strip up top is initiative — fastest acts first, every round. Haste jumps the queue; root pins a unit in place.</p>
        <p><b>Move + strike</b><br>Blue tiles are movement, red tiles weapon range. Hover any enemy for the forecast: hit %, damage, crit and counter. Click to commit.</p>
        <p><b>Banner Aura</b><br>Every hero projects a golden aura. Allies inside: +2 ATK, +10 HIT. Enemies inside are drained. Where you plant a hero matters.</p>
        <p><b>Skills & status</b><br>Diamond, cross and line skills on cooldown. Burn ticks, mark amplifies, shield absorbs, shrine light heals and recharges.</p>
        <p><b>Terrain</b><br>Forest and ruins give cover, cliffs give high ground, bridges choke the map, open sky is impassable.</p>
        <p><b>Campaign</b><br>Five isles that end at the Ashen Queen. Level up between isles and choose a recruit or a boon. She ignites at half health.</p>
      </div>
      <button class="btn end-turn" data-action="help">Back to battle</button>
    </div></div>`;
  }
  if (G.paused && G.screen === "battle") {
    html += `<div class="overlay"><div class="sheet small">
      <h2>⏸ Paused</h2><p>The banners hold their breath.</p>
      <button class="btn end-turn" data-action="pause">Resume</button>
      <button class="btn" data-action="restart">Restart isle</button>
      <button class="btn" data-action="quit-map">Abandon to campaign map</button>
    </div></div>`;
  }
  if (G.screen === "battle" && G.battle && G.battle.over === "victory") {
    const b = G.battle;
    const final = b.mapIndex >= 4;
    html += `<div class="overlay"><div class="sheet">
      <h2>🏆 ${final ? "The banner flies over all five isles!" : "Isle reclaimed!"}</h2>
      <p class="sheet-stats">${b.stats.rounds} rounds · ${b.stats.kills} foes felled · ${b.stats.dealt} damage dealt · ${b.stats.taken} taken</p>
      ${final ? `<p>Vexalia's court is ash on the wind. Campaign complete — replay on brutal, or chase a cleaner seed.</p>
        <button class="btn end-turn" data-action="quit-map">Campaign map</button>`
      : `<h3>Choose one boon before the next isle</h3>
        <div class="choice-row">${(G.choices || []).map((choice, i) => `
          <button class="choice-card" data-action="choice" data-index="${i}">
            <b>${esc(choice.title)}</b><span>${esc(choice.desc)}</span>
          </button>`).join("")}</div>`}
    </div></div>`;
  }
  if (G.screen === "battle" && G.battle && G.battle.over === "defeat") {
    html += `<div class="overlay"><div class="sheet small">
      <h2>🌑 The banner falls…</h2>
      <p>Every hero is down. The isle keeps its ash — this time.</p>
      <button class="btn end-turn" data-action="restart">Retry this isle</button>
      <button class="btn" data-action="quit-map">Campaign map</button>
    </div></div>`;
  }
  return html;
}

export function renderApp(G) {
  const main = G.screen === "campaign" ? campaignHtml(G) : battleHtml(G);
  return `<div class="app ${G.shot ? "shot-mode" : ""}">${main}${overlaysHtml(G)}</div>`;
}
