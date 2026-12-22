// The standard wording of the public site: seed/site-text.json -> the Site text collection.
// This is not demo content. The site has no wording of its own, so missing rows are added on every start (production
// included) as well as by the seed. What an admin wrote is never overwritten: only a row that still holds an earlier
// standard text (listed under "was") moves to the new one. Rows of keys the site stopped using ("removed") are deleted.
import fs from "node:fs";
import { seedFile } from "./files";

const TEXT = "api::site-text.site-text";
interface SiteTextFile { removed?: string[]; sections: { section: string; texts: { key: string; text: string; note?: string; was?: string[] }[] }[] }

export async function ensureSiteText(strapi: any): Promise<void> {
  const file = seedFile("site-text.json");
  if (!file) { strapi.log.warn("site text: site-text.json not found, the site will show keys instead of wording"); return; }

  const { sections, removed = [] }: SiteTextFile = JSON.parse(fs.readFileSync(file, "utf8"));
  const have = new Map<string, any>((await strapi.db.query(TEXT).findMany({ select: ["id", "key", "text"] })).map((r: any) => [r.key, r]));
  let added = 0, updated = 0;
  for (const { section, texts } of sections) {
    for (const { key, text, note, was } of texts) {
      const row = have.get(key);
      if (row) {
        if (was?.includes(row.text)) { await strapi.db.query(TEXT).update({ where: { id: row.id }, data: { text } }); updated++; }
        continue;
      }
      await strapi.db.query(TEXT).create({ data: { key, text, section, note: note ?? null } });
      added++;
    }
  }
  const unused = removed.filter((key) => have.has(key));
  if (unused.length) await strapi.db.query(TEXT).deleteMany({ where: { key: { $in: unused } } });
  if (added || updated || unused.length) strapi.log.info(`site text: ${added} added, ${updated} updated, ${unused.length} removed`);
}
