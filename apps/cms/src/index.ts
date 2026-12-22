import { ensureSearchSchema } from "./utils/search-schema";
import { registerBrandConditions } from "./utils/tenancy";
import { stopBoss } from "./utils/queue";
import { ensureDemoAdmin, runSeed } from "./seed";
import { convertThemeTokens } from "./utils/convert-theme";
import { convertAssetTypes } from "./utils/convert-types";
import { ensureDepartments } from "./seed/departments";
import { mergeDuplicateTags, openTagPermissions } from "./utils/merge-tags";
import { ensureRegions } from "./seed/regions";
import { ensureSiteText } from "./seed/site-text";
import { configureAdminLabels } from "./utils/admin-config";

export default {
  register() {},

  async bootstrap({ strapi }: { strapi: any }) {
    await ensureSearchSchema(strapi);        // lib_page_text, lib_sku (worker output, read by the public API)
    await registerBrandConditions(strapi);   // vertical / brand silos for admin users (see docs/tenancy.md)
    await configureAdminLabels(strapi);      // pickers show "<vertical> / <business unit>" and "<country> / <region>"

    // The wording of the public site: adds whatever is missing, never changes what is there.
    await ensureSiteText(strapi).catch((err: Error) => strapi.log.error(`site text not loaded: ${err.message}`));

    // The regions of each country, and the move of the old region tags: only while there are no regions yet.
    await ensureRegions(strapi).catch((err: Error) => strapi.log.error(`regions not loaded: ${err.message}`));

    // Tags are one shared list now: the copies each brand had become one.
    await mergeDuplicateTags(strapi).catch((err: Error) => strapi.log.error(`tags not merged: ${err.message}`));
    await openTagPermissions(strapi).catch((err: Error) => strapi.log.error(`tag permissions not updated: ${err.message}`));

    // Asset types became tags, and some tags are departments. In this order: "Branch" was a type and is now a department.
    await convertAssetTypes(strapi)
      .then(() => ensureDepartments(strapi))
      .catch((err: Error) => strapi.log.error(`asset types or departments not converted: ${err.message}`));

    // Brand colors: from the old JSON field to the theme group. Only does something on the first start after that change.
    await convertThemeTokens(strapi).catch((err: Error) => strapi.log.error(`brand themes not converted: ${err.message}`));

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
