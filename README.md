# makefun-bannerfall-isles-v1

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Zikri167/makefun-bannerfall-isles-v1/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Zikri167/makefun-bannerfall-isles-v1/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Bannerfall Isles** — a turn-based tactics campaign about banner-knights holding five floating shrine-isles against the Ashen Court. Every hero projects a visible **Banner Aura**: allies inside the golden ring gain +2 ATK and +10 HIT, enemies inside it are drained, so where you plant a hero is a real tactical choice. Speed-based **initiative** order is shown as a portrait strip and reshuffles every round, so haste and root genuinely change who acts next.

Six hero classes (knight, archer, mage, cleric, lancer, rogue) with cooldown skills in diamond, cross and line shapes; eight enemy kinds plus Vexalia, the Ashen Queen, who ignites at half health; status effects (burn, root, shield, haste, mark), counterattacks, flanking bonuses, terrain (forest cover, cliffs, ruins, sky-bridges, healing shrine light, impassable open sky), a combat forecast that shows hit %, damage, crit and counter before you commit, and an enemy AI that scores every reachable tile for kills, cover, aura drain and counter-damage. Five maps that end — landing, bridge, forest ambush, shrine defense, boss throne — with levelling and a recruit-or-boon choice between isles, three difficulties, optional permadeath, seeded campaigns and local save. Mouse and full keyboard control, synthesised WebAudio sound, zero network requests, zero external assets.

## Run it

```sh
node serve.ts
# then open http://localhost:8123/
```

Or build the judge bundle with `node main.ts` (copies `game/` and `screenshots/` to `/output` and writes `dossier.json`). Screenshot staging modes: `/?shot=1` cover ambush, `/?shot=2` campaign map, `/?shot=3` boss nova, `/?shot=4` shrine defense.

**How to play:** blue tiles are movement, red tiles are weapon range, the gold ring is the active hero's banner aura. Hover an enemy to read the forecast, click to strike. Skills are on the purple button (or key `1`); Space ends the turn, Tab inspects heroes, H opens help, M mutes.

---

<sub>Entered on [make.fun](https://make.fun/?ref=63s6rw9w&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
