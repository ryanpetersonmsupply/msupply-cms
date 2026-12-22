// Second half of the move from asset types to tags: every file gets a tag named after its old type, and the tag takes over
// the type's icon. Reads what database/migrations/...keep-asset-types.js set aside, then drops it. Does nothing once it is gone.
import { slugify } from "@msupply/shared";

const TAG = "api::tag.tag";
const TYPES = "lib_old_asset_types", FILES = "lib_old_asset_type_files";

export async function convertAssetTypes(strapi: any): Promise<void> {
  const knex = strapi.db.connection;
  if (!(await knex.schema.hasTable(TYPES))) return;
  const types = await knex(TYPES).select("id", "name", "icon_id"), files = await knex(FILES).select("type_id", "asset_id");
  await strapi.db.transaction(async () => {
    for (const type of types) {
      const name = String(type.name ?? "").trim();
      if (!name) continue;
      const populate = { assets: { select: ["id"] }, icon: { select: ["id"] } };
      const tag = (await strapi.db.query(TAG).findOne({ where: { name: { $eqi: name } }, populate }))
        ?? (await strapi.db.query(TAG).create({ data: { name, slug: slugify(name) } }));
      const assets = new Set([...(tag.assets ?? []).map((a: any) => a.id), ...files.filter((f: any) => f.type_id === type.id).map((f: any) => f.asset_id)]);
      await strapi.db.query(TAG).update({ where: { id: tag.id }, data: { assets: [...assets], ...(type.icon_id && !tag.icon ? { icon: type.icon_id } : {}) } });
    }
  });
  await knex.schema.dropTable(FILES);
  await knex.schema.dropTable(TYPES);
  strapi.log.info(`tags: ${types.length} asset types became tags`);
}
