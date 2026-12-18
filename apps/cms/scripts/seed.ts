// One-off seeding without starting the web server:   pnpm --filter @msupply/cms seed
// Loads Strapi, runs the same seed as SEED_DEMO=true (Appliance Parts content, brands, optional demo admin), then exits.
// Needs the same environment as `pnpm --filter @msupply/cms dev` (apps/cms/.env) and Postgres + MinIO running.
import { compileStrapi, createStrapi } from "@strapi/strapi";
import { runSeed } from "../src/seed";

async function main() {
  process.env.SEED_DIR = process.env.SEED_DIR || "../../seed";
  const app = await createStrapi(await compileStrapi()).load();
  app.log.level = "info";
  await runSeed(app);
  await app.destroy();
  process.exit(0);
}

main().catch((err) => { console.error(err); process.exit(1); });