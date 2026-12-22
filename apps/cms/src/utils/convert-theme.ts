// Second half of the move from Brand.themeTokens (JSON) to the Brand.theme group: fills the group from the values that
// database/migrations/...keep-theme-tokens.js set aside, then drops that table. Does nothing once it is gone.
import { validateThemeTokens } from "@msupply/shared";

const BRAND = "api::brand.brand";
const OLD = "lib_old_theme_tokens";
const COLOR_FIELDS = new Set(["primary", "primaryHover", "primaryText", "link", "accent", "text", "headerBg", "headerText", "surface", "surfaceDim"]);
const HEX = /^#([A-Fa-f0-9]{3}|[A-Fa-f0-9]{6})$/;

export async function convertThemeTokens(strapi: any): Promise<void> {
  const knex = strapi.db.connection;
  if (!(await knex.schema.hasTable(OLD))) return;
  for (const row of await knex(OLD).select("brand_id", "tokens")) {
    const brand = await strapi.db.query(BRAND).findOne({ where: { id: row.brand_id }, populate: { theme: true } });
    if (!brand || brand.theme) continue;
    const { tokens } = validateThemeTokens(JSON.parse(row.tokens || "{}"));
    // the picker holds hex values only; the JSON field also took rgb() and hsl()
    const kept = Object.entries(tokens).filter(([k, v]) => !COLOR_FIELDS.has(k) || HEX.test(String(v)));
    if (kept.length < Object.keys(tokens).length) strapi.log.warn(`theme: ${brand.slug} had colors that are not hex, set them again: ${JSON.stringify(tokens)}`);
    if (kept.length) await strapi.documents(BRAND).update({ documentId: brand.documentId, data: { theme: Object.fromEntries(kept) } });
    strapi.log.info(`theme: ${brand.slug} moved to color fields`);
  }
  await knex.schema.dropTable(OLD);
}
