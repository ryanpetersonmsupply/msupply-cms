// The department tags: seed/tags.json -> the Tag collection. Runs on every start (production included) and in the seed, but
// only while no tag is marked as a department, so what an admin changes afterwards stays.
import fs from "node:fs";
import { slugify } from "@msupply/shared";
import { seedFile } from "./files";

const TAG = "api::tag.tag";

export async function ensureDepartments(strapi: any): Promise<void> {
  if (await strapi.db.query(TAG).count({ where: { department: true } })) return;
  const file = seedFile("tags.json");
  if (!file) { strapi.log.warn("tags: tags.json not found, no departments loaded"); return; }
  const names: string[] = JSON.parse(fs.readFileSync(file, "utf8")).departments ?? [];
  await strapi.db.transaction(async () => {
    for (const name of names) {
      const tag = await strapi.db.query(TAG).findOne({ where: { name: { $eqi: name } }, select: ["id"] });
      if (tag) await strapi.db.query(TAG).update({ where: { id: tag.id }, data: { department: true } });
      else await strapi.db.query(TAG).create({ data: { name, slug: slugify(name), department: true } });
    }
  });
  strapi.log.info(`tags: ${names.length} departments set`);
}
