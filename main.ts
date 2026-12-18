// Lantern Duel — hand-in program (v1, best-card-game-20261218-0000).
// Copies game/ and screenshots/ to the output directory and writes
// dossier.json with the kit's buildDossier, byte for byte as the gate rebuilds it.
// Outside the grader:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError } from "./vendor/makefun-game.ts";

const root = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
};

function handIn(): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(root, "game"), join(out, "game"), { recursive: true });
  cpSync(join(root, "screenshots"), join(out, "screenshots"), { recursive: true });
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, "dossier.json"), dossier);
  console.log("Lantern Duel handed in: dossier " + dossier.length + " bytes -> " + out);
}

try {
  handIn();
} catch (error) {
  if (error instanceof DossierError) {
    console.error("dossier error [" + error.limit + "]: " + error.message);
  } else {
    console.error(error);
  }
  process.exit(1);
}
