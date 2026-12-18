// Seeds the demo content. Run automatically by the `seed` service in compose.yaml after the cms is healthy, or by hand:
//   docker compose exec cms node scripts/seed.js
// Loads Strapi, runs the seed (brands, the Appliance Parts assets, the demo admin) and exits. Safe to repeat: it creates
// nothing twice and fills in anything an earlier run missed.
const path = require("node:path");

// `node scripts/seed.js --reset` (or SEED_RESET=true) first deletes all library content, then seeds from scratch.
// For development only: it is how you start over after changing the shape of the content.
if (process.argv.includes("--reset")) process.env.SEED_RESET = "true";

async function main() {
  // The compose `seed` service sets SEED_REQUIRE_ENABLED so SEED_DEMO=false (production) turns it into a no-op.
  const wanted = String(process.env.SEED_DEMO || "").toLowerCase() === "true";
  if (process.env.SEED_REQUIRE_ENABLED === "true" && !wanted) {
    console.log("seed: disabled (SEED_DEMO is not true), nothing to do");
    process.exit(0);
  }
  process.env.SEED_DEMO = "false"; // stops this Strapi instance from also starting its own background seed
  process.env.SEED_DIR = process.env.SEED_DIR || "/seed";

  const { createStrapi, compileStrapi } = require("@strapi/strapi");
  const context = await compileStrapi(); // makes sure dist/ is built; returns { appDir, distDir }
  const distDir = context.distDir || path.join(process.cwd(), "dist");
  const app = await createStrapi(context).load();
  const { runSeed } = require(path.join(distDir, "src", "seed", "index.js"));
  console.log(process.env.SEED_RESET === "true" ? "seed: resetting all content, then seeding..." : "seed: running...");
  await runSeed(app);
  await app.destroy();
  console.log("seed: finished");
  process.exit(0);
}

main().catch((err) => {
  console.error("seed: FAILED", err && err.stack ? err.stack : err);
  process.exit(1);
});