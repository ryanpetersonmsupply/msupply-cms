// The regions of each country: seed/regions.json -> the Region collection. Runs on every start (production included) and
// in the seed, but only does anything while the collection is empty, so regions an admin removes stay removed.
//
// Regions used to be tags. The same first run moves those over: every file tagged "Ontario" gets the Ontario region, and
// the tag is deleted. Country names left as tags become the file's country the same way.
// "National" tags go too: a file with a country and no region already covers the whole country. It is one transaction, so a
// failure leaves the tags as they were and the next start tries again.
import fs from "node:fs";
import { COUNTRIES, countryCode, slugify } from "@msupply/shared";
import { seedFile } from "./files";

const REGION = "api::region.region";
const COUNTRY = "api::country.country";
const TAG = "api::tag.tag";
const ASSET = "api::asset.asset";

export async function ensureRegions(strapi: any): Promise<void> {
  if (await strapi.db.query(REGION).count()) return;
  const file = seedFile("regions.json");
  if (!file) { strapi.log.warn("regions: regions.json not found, no regions loaded"); return; }
  const defs: { country: string; regions: string[] }[] = JSON.parse(fs.readFileSync(file, "utf8")).countries;

  await strapi.db.transaction(async () => {
    const regionIds = new Map<string, number>(); // lower-case name -> id
    for (const def of defs) {
      const known = COUNTRIES.find((c) => c.code === def.country);
      if (!known) { strapi.log.warn(`regions: unknown country "${def.country}"`); continue; }
      const country = (await strapi.db.query(COUNTRY).findOne({ where: { code: known.code } }))
        ?? (await strapi.db.query(COUNTRY).create({ data: { code: known.code, name: known.name, sortOrder: COUNTRIES.indexOf(known) } }));
      for (const [sortOrder, name] of def.regions.entries()) {
        const row = await strapi.db.query(REGION).create({ data: { name, slug: slugify(name), sortOrder, country: country.id } });
        regionIds.set(name.toLowerCase(), row.id);
      }
    }
    strapi.log.info(`regions: ${regionIds.size} added`);

    const tags = (await strapi.db.query(TAG).findMany({ populate: { assets: { select: ["id"] } } }))
      .filter((t: any) => regionIds.has(String(t.name).trim().toLowerCase()));
    const perAsset = new Map<number, Set<number>>();
    for (const t of tags) {
      const region = regionIds.get(String(t.name).trim().toLowerCase())!;
      for (const a of t.assets ?? []) perAsset.set(a.id, (perAsset.get(a.id) ?? new Set()).add(region));
    }
    for (const [id, regions] of perAsset) await strapi.db.query(ASSET).update({ where: { id }, data: { regions: [...regions] } });
    const countryTags = (await strapi.db.query(TAG).findMany({ populate: { assets: { select: ["id"], populate: { countries: { select: ["id"] } } } } })).filter((t: any) => countryCode(t.name));
    const newCountries = new Map<number, Set<number>>(); // only files that name no country themselves
    for (const t of countryTags) {
      const country = await strapi.db.query(COUNTRY).findOne({ where: { code: countryCode(t.name) } });
      if (!country) continue;
      for (const a of t.assets ?? []) if (!(a.countries ?? []).length) newCountries.set(a.id, (newCountries.get(a.id) ?? new Set()).add(country.id));
    }
    for (const [id, countries] of newCountries) await strapi.db.query(ASSET).update({ where: { id }, data: { countries: [...countries] } });
    const national = (await strapi.db.query(TAG).findMany({ select: ["id", "name"] })).filter((t: any) => String(t.name).trim().toLowerCase() === "national");
    for (const t of [...tags, ...countryTags, ...national]) await strapi.db.query(TAG).delete({ where: { id: t.id } });
    if (tags.length || countryTags.length || national.length) strapi.log.info(`regions: ${tags.length} region tags moved over (${perAsset.size} files), ${countryTags.length + national.length} country and "National" tags removed`);
  });
}
