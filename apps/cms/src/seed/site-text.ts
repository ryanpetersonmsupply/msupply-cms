// The standard wording of the public site: seed/site-text.json -> the Site text collection.
// This is not demo content. The site has no wording of its own, so missing rows are added on every start (production
// included) as well as by the seed. A row that exists is never overwritten: what an admin wrote stays.
import fs from "node:fs";
import { seedFile } from "./files";

const TEXT = "api::site-text.site-text";
interface SiteTextFile { sections: { section: string; texts: { key: string; text: string; note?: string }[] }[] }

export async function ensureSiteText(strapi: any): Promise<void> {
  const file = seedFile("site-text.json");
  if (!file) { strapi.log.warn("site text: site-text.json not found, the site will show keys instead of wording"); return; }

  const { sections }: SiteTextFile = JSON.parse(fs.readFileSync(file, "utf8"));
  const have = new Set((await strapi.db.query(TEXT).findMany({ select: ["key"] })).map((r: any) => r.key));
  let added = 0;
  for (const { section, texts } of sections) {
    for (const { key, text, note } of texts) {
      if (have.has(key)) continue;
      await strapi.db.query(TEXT).create({ data: { key, text, section, note: note ?? null } });
      added++;
    }
  }
  if (added) strapi.log.info(`site text: ${added} added`);
}
