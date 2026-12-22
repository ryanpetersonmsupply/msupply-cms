"use strict";
// The Asset type collection is gone: a type is now a tag like any other. Strapi drops the old tables right after the
// migrations run, so the types, their icons and their files are set aside here; src/utils/convert-types.ts makes the tags.
module.exports = {
  async up(knex) {
    if (!(await knex.schema.hasTable("asset_types")) || (await knex.schema.hasTable("lib_old_asset_types"))) return;
    await knex.schema.createTable("lib_old_asset_types", (t) => { t.integer("id").primary(); t.string("name"); t.integer("icon_id"); });
    await knex.schema.createTable("lib_old_asset_type_files", (t) => { t.integer("type_id"); t.integer("asset_id"); });
    const icons = new Map();
    if (await knex.schema.hasTable("files_related_mph")) {
      const rows = await knex("files_related_mph").select("file_id", "related_id").where({ related_type: "api::asset-type.asset-type", field: "icon" });
      for (const r of rows) icons.set(r.related_id, r.file_id);
    }
    for (const t of await knex("asset_types").select("id", "name")) {
      await knex("lib_old_asset_types").insert({ id: t.id, name: t.name, icon_id: icons.get(t.id) ?? null });
    }
    if (!(await knex.schema.hasTable("assets_asset_type_lnk"))) return;
    for (const l of await knex("assets_asset_type_lnk").select("asset_type_id", "asset_id")) {
      await knex("lib_old_asset_type_files").insert({ type_id: l.asset_type_id, asset_id: l.asset_id });
    }
  },
};
