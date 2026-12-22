import fs from "node:fs";
import path from "node:path";

/** A file of the seed bundle, or null. In Docker the bundle is at /seed; run straight from the repo it is two folders up. */
export function seedFile(name: string): string | null {
  return [process.env.SEED_DIR || "/seed", path.resolve(process.cwd(), "../../seed")].map((dir) => path.join(dir, name)).find((f) => fs.existsSync(f)) ?? null;
}
