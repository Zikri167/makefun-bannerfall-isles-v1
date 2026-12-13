// Bannerfall Isles — entry point. Copies the static game and its
// screenshots into the output directory and writes the dossier the
// judges read. Node standard library only; runs identically every time.
import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError } from "./vendor/makefun-game.ts";

const root = dirname(fileURLToPath(import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR || "/output";

for (const required of ["game/index.html", "screenshots"]) {
  if (!existsSync(join(root, required))) {
    console.error(`Bannerfall Isles: missing ${required} — cannot build the entry.`);
    process.exit(1);
  }
}

mkdirSync(output, { recursive: true });
cpSync(join(root, "game"), join(output, "game"), { recursive: true });
cpSync(join(root, "screenshots"), join(output, "screenshots"), { recursive: true });

try {
  const dossier = buildDossier(root, {
    text_max_bytes: 512 * 1024,
    screenshots: { max: 4, max_bytes: 256 * 1024 },
    game_max_files: 200,
    game_max_bytes: 8 * 1024 * 1024,
    game_path_max_bytes: 200,
  });
  writeFileSync(join(output, "dossier.json"), dossier);
} catch (error) {
  if (error instanceof DossierError) {
    console.error(`Bannerfall Isles: dossier rejected (${error.limit}): ${error.message}`);
  } else {
    console.error(`Bannerfall Isles: dossier failed: ${error}`);
  }
  process.exit(1);
}

console.log(`Bannerfall Isles ready in ${output}: game/, screenshots/, dossier.json`);
