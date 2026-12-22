"use strict";
// Brand.themeTokens (JSON) became the Brand.theme group. Strapi drops the old column right after the migrations run and
// only then creates the new tables, so the values are set aside here; src/utils/convert-theme.ts moves them over on start.
module.exports = {
  async up(knex) {
    if (!(await knex.schema.hasTable("brands")) || !(await knex.schema.hasColumn("brands", "theme_tokens"))) return;
    if (await knex.schema.hasTable("lib_old_theme_tokens")) return;
    await knex.schema.createTable("lib_old_theme_tokens", (t) => { t.integer("brand_id").primary(); t.text("tokens"); });
    const rows = await knex("brands").select("id", "theme_tokens").whereNotNull("theme_tokens");
    for (const r of rows) {
      const tokens = typeof r.theme_tokens === "string" ? r.theme_tokens : JSON.stringify(r.theme_tokens);
      await knex("lib_old_theme_tokens").insert({ brand_id: r.id, tokens });
    }
  },
};
