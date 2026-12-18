// Lantern Duel — make.fun hand-in program.
//
// Copies the playable game and its screenshots into the output
// directory, then asks the vendored kit to build the dossier that
// describes the submission. The dossier is written next to the
// copied folders as dossier.json.

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { buildDossier, DossierError } from "./vendor/makefun-game.ts";

// Size ceilings for the dossier: text payload plus up to four
// screenshots, each screenshot capped on its own.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
} as const;

// Folders that ship with the submission, relative to the repo root
// (the directory this file lives in).
const SHIPPED_FOLDERS = ["game", "screenshots"] as const;

function repoRoot(): string {
  return dirname(fileURLToPath(import.meta.url));
}

function outputDir(): string {
  return resolve(process.env.MAKEFUN_OUTPUT_DIR ?? "/output");
}

// Mirror one shipped folder into the output directory. A missing
// folder is a packaging mistake, so fail loudly instead of handing
// in a partial submission.
function copyFolder(root: string, out: string, name: string): void {
  const from = join(root, name);
  if (!existsSync(from)) {
    throw new Error(`missing required folder: ${name}`);
  }
  cpSync(from, join(out, name), { recursive: true });
}

// The kit may hand back the dossier as a JSON string, raw bytes, or
// a plain object; normalise all three to the exact bytes we write.
function dossierBytes(dossier: unknown): Buffer {
  if (typeof dossier === "string") {
    return Buffer.from(dossier, "utf8");
  }
  if (dossier instanceof Uint8Array) {
    return Buffer.from(dossier);
  }
  return Buffer.from(JSON.stringify(dossier, null, 2) + "\n", "utf8");
}

async function main(): Promise<void> {
  const root = repoRoot();
  const out = outputDir();

  mkdirSync(out, { recursive: true });
  for (const folder of SHIPPED_FOLDERS) {
    copyFolder(root, out, folder);
  }

  const dossier = await buildDossier(out, CAPS);
  const bytes = dossierBytes(dossier);
  writeFileSync(join(out, "dossier.json"), bytes);

  console.log(`dossier.json written: ${bytes.length} bytes`);
}

main().catch((error: unknown) => {
  if (error instanceof DossierError) {
    console.error(`dossier limit exceeded (${error.limit}): ${error.message}`);
    process.exit(1);
  }
  throw error;
});
