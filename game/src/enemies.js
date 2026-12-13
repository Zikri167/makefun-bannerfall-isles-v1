// The Ashen Court: eight enemy kinds plus their queen. They use the same
// skills, statuses and terrain rules as the heroes — no hidden cheats.
export const ENEMY_TYPES = {
  ashling: {
    title: "Ashling", glyph: "♟", color: "#8d3b34", trim: "#ffb59e",
    hp: 18, atk: 8, def: 2, move: 4, range: [1, 1], spd: 7, aura: 0,
    blurb: "Cinder imp. Weak alone, rude in a pack.",
    skill: { name: "Cinder Spit", shape: "single", radius: 0, range: 2, power: 5, cd: 3,
      desc: "Spits a burning cinder.", status: "burn" },
  },
  cinderbow: {
    title: "Cinderbow", glyph: "➹", color: "#a34a24", trim: "#ffd9a0",
    hp: 20, atk: 9, def: 2, move: 4, range: [2, 3], spd: 8, aura: 0,
    blurb: "Ashen archer who loves high ground.",
    skill: { name: "Ember Volley", shape: "diamond", radius: 1, range: 3, power: 5, cd: 4,
      desc: "A small rain of ember arrows." },
  },
  revenant: {
    title: "Iron Revenant", glyph: "♜", color: "#5d4a68", trim: "#d8c8ff",
    hp: 34, atk: 11, def: 8, move: 3, range: [1, 1], spd: 4, aura: 0,
    blurb: "Slow wall of haunted plate. Flank it or burn it.",
    skill: { name: "Grave Slam", shape: "cross", radius: 1, range: 1, power: 7, cd: 3,
      desc: "Cross-shaped slam that roots heroes in place.", status: "root" },
  },
  wraith: {
    title: "Mist Wraith", glyph: "☁", color: "#6a7f9e", trim: "#e6f2ff",
    hp: 22, atk: 11, def: 3, move: 6, range: [1, 1], spd: 11, aura: 0,
    blurb: "Drifts over the clouds and strikes your weakest hero.",
    skill: { name: "Chill Touch", shape: "single", radius: 0, range: 1, power: 7, cd: 2,
      desc: "Freezing touch that roots its victim.", status: "root" },
  },
  acolyte: {
    title: "Hex Acolyte", glyph: "✧", color: "#7a2e5e", trim: "#ffb3e2",
    hp: 21, atk: 10, def: 2, move: 4, range: [1, 2], spd: 7, aura: 0,
    blurb: "Marks heroes so the whole Court hits them harder.",
    skill: { name: "Hex Mark", shape: "single", radius: 0, range: 3, power: 4, cd: 2,
      desc: "Mark a hero: +4 damage taken from every hit.", status: "mark" },
  },
  gargoyle: {
    title: "Stone Gargoyle", glyph: "♝", color: "#6b6257", trim: "#ffe9b8",
    hp: 32, atk: 10, def: 6, move: 5, range: [1, 1], spd: 6, aura: 0,
    blurb: "Perches on cliffs and drops on your back line.",
    skill: { name: "Stone Drop", shape: "diamond", radius: 1, range: 2, power: 7, cd: 3,
      desc: "Diamond of falling stone." },
  },
  duskRider: {
    title: "Dusk Rider", glyph: "♞", color: "#4a2e6b", trim: "#cdb4ff",
    hp: 28, atk: 12, def: 4, move: 6, range: [1, 1], spd: 10, aura: 0,
    blurb: "Charges down bridges in a line of violet fire.",
    skill: { name: "Dusk Charge", shape: "line", radius: 3, range: 1, power: 8, cd: 3,
      desc: "Piercing line charge." },
  },
  oracle: {
    title: "Ember Oracle", glyph: "◎", color: "#b03a5b", trim: "#ffd6de",
    hp: 24, atk: 9, def: 3, move: 4, range: [1, 2], spd: 8, aura: 2,
    blurb: "Heals the Court and projects a draining ash aura.",
    skill: { name: "Ashen Mend", shape: "diamond", radius: 1, range: 3, power: 12, cd: 3,
      desc: "Heal every Court ally in the diamond.", heal: true },
  },
  queen: {
    title: "Vexalia, Ashen Queen", glyph: "♛", color: "#2b1230", trim: "#ffcf5c",
    hp: 72, atk: 13, def: 6, move: 4, range: [1, 2], spd: 9, aura: 3, boss: true,
    blurb: "She burned the first banner. At half health she ignites: faster, stronger, nova-happy.",
    skill: { name: "Court of Cinders", shape: "diamond", radius: 2, range: 3, power: 10, cd: 3,
      desc: "A royal diamond of fire that leaves heroes burning.", status: "burn" },
  },
};
