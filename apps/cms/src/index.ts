import { ensureSearchSchema } from "./utils/search-schema";
import { registerBrandConditions } from "./utils/tenancy";
import { stopBoss } from "./utils/queue";
import { ensureDemoAdmin, runSeed } from "./seed";
import { configureAdminLabels } from "./utils/admin-config";

export default {
  register() {},

  async bootstrap({ strapi }: { strapi: any }) {
    await ensureSearchSchema(strapi);        // lib_page_text, lib_sku (worker output, read by the public API)
    await registerBrandConditions(strapi);   // vertical / brand silos for admin users (see docs/tenancy.md)
    await configureAdminLabels(strapi);      // brand pickers show "<vertical> / <business unit>"

    // The demo admin (reviews only): created when SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD are set, so you can log in
    // to an empty library straight after `docker compose up`. The production overlay leaves them unset.
    await ensureDemoAdmin(strapi).catch((err: Error) => strapi.log.warn(`demo admin not created: ${err.message}`));

    // Content is NOT loaded on start: seeding is a separate step (./seed.sh, or docker compose run --rm seed), so
    // building and running the stack never touches content. SEED_DEMO=true still works for a one-container setup.
    if (String(process.env.SEED_DEMO || "").toLowerCase() === "true") {
      // run after the server is up so uploads and lifecycles behave exactly as for real users
      setTimeout(() => { runSeed(strapi).catch((err: Error) => strapi.log.error(`seed failed: ${err.message}`)); }, 2000);
    }
  },

  async destroy() {
    await stopBoss();
  },
};
