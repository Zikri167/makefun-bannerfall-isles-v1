// The six banner-knight classes. Every hero projects a Banner Aura:
// allies standing inside it fight harder, enemies inside it fight worse.
export const HERO_CLASSES = {
  knight: {
    title: "Banner Knight", glyph: "♞", color: "#0e7c86", trim: "#ffd166",
    hp: 34, atk: 11, def: 7, move: 4, range: [1, 1], spd: 6, aura: 3,
    blurb: "Armoured anchor. Her wide aura holds the whole line together.",
    skill: { name: "Banner Slam", shape: "cross", radius: 1, range: 1, power: 7, cd: 3,
      desc: "Slam the banner down: cross-shaped damage and a shield for herself.", selfShield: 8 },
  },
  archer: {
    title: "Sky Archer", glyph: "➶", color: "#2a9d5c", trim: "#ffe8a3",
    hp: 24, atk: 10, def: 3, move: 5, range: [2, 3], spd: 9, aura: 2,
    blurb: "Longbow from the cliff edge. Deadly at range, fragile up close.",
    skill: { name: "Arrow Rain", shape: "diamond", radius: 1, range: 3, power: 6, cd: 3,
      desc: "A diamond of falling arrows anywhere within bowshot." },
  },
  mage: {
    title: "Ember Mage", glyph: "✦", color: "#7b4fd0", trim: "#ffb3d9",
    hp: 22, atk: 13, def: 2, move: 4, range: [1, 2], spd: 7, aura: 2,
    blurb: "Glass cannon. Her nova leaves enemies burning for rounds.",
    skill: { name: "Ember Nova", shape: "diamond", radius: 2, range: 3, power: 8, cd: 4,
      desc: "Big diamond blast that sets every survivor burning.", status: "burn" },
  },
  cleric: {
    title: "Shrine Cleric", glyph: "✚", color: "#e8a13a", trim: "#fff3d6",
    hp: 26, atk: 8, def: 4, move: 4, range: [1, 2], spd: 8, aura: 2,
    blurb: "Keeps the banner standing. Heals a whole diamond of allies.",
    skill: { name: "Dawn Mend", shape: "diamond", radius: 1, range: 3, power: 14, cd: 3,
      desc: "Restore HP to every ally in the diamond and grant haste.", heal: true, status: "haste" },
  },
  lancer: {
    title: "Gale Lancer", glyph: "⚑", color: "#2470c9", trim: "#bfe3ff",
    hp: 30, atk: 12, def: 5, move: 6, range: [1, 1], spd: 10, aura: 2,
    blurb: "Fastest lance in the isles. Charges in a straight sky-line.",
    skill: { name: "Sky Charge", shape: "line", radius: 3, range: 1, power: 9, cd: 3,
      desc: "Pierce every enemy in a line of three tiles ahead." },
  },
  rogue: {
    title: "Mist Rogue", glyph: "☾", color: "#37474f", trim: "#9be7c4",
    hp: 25, atk: 12, def: 3, move: 6, range: [1, 1], spd: 12, aura: 2,
    blurb: "Strikes first, marks the victim, vanishes into cloud.",
    skill: { name: "Shadow Mark", shape: "single", radius: 0, range: 2, power: 8, cd: 2,
      desc: "Mark one enemy: it takes +4 damage from every hit.", status: "mark" },
  },
};

export const STARTER_ROSTER = [
  { cls: "knight", name: "Ser Brisa" },
  { cls: "archer", name: "Wren" },
  { cls: "mage", name: "Odile" },
  { cls: "cleric", name: "Brother Tam" },
  { cls: "lancer", name: "Kite" },
];

export const RECRUIT_POOL = [
  { cls: "rogue", name: "Vesper" },
  { cls: "archer", name: "Pell" },
  { cls: "mage", name: "Sable" },
  { cls: "knight", name: "Ser Odo" },
];
