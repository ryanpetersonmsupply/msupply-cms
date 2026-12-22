// Tags used to belong to a brand, so the same word could exist once per brand. Now there is one shared list: tags with the
// same name become one, and every file keeps its tags. Runs on each start and does nothing when no name is there twice.
const TAG = "api::tag.tag";

export async function mergeDuplicateTags(strapi: any): Promise<void> {
  const byName = new Map<string, any[]>();
  for (const t of await strapi.db.query(TAG).findMany({ orderBy: { id: "asc" }, populate: { assets: { select: ["id"] } } })) {
    const key = String(t.name).trim().toLowerCase();
    byName.set(key, [...(byName.get(key) ?? []), t]);
  }
  for (const [keep, ...rest] of byName.values()) {
    if (!rest.length) continue;
    await strapi.db.transaction(async () => {
      const assets = new Set([keep, ...rest].flatMap((t) => (t.assets ?? []).map((a: any) => a.id)));
      await strapi.db.query(TAG).update({ where: { id: keep.id }, data: { assets: [...assets] } });
      for (const t of rest) await strapi.db.query(TAG).delete({ where: { id: t.id } });
    });
    strapi.log.info(`tags: ${rest.length + 1} copies of "${keep.name}" merged`);
  }
}

/**
 * A role could be allowed to handle the tags "owned by one of my brands". Tags have no brand now, so that rule can never
 * match: people keep reading and adding tags, while renaming and deleting, which would reach files of other brands, is
 * left to roles that have it without the rule (super admins). See docs/tenancy.md.
 */
export async function openTagPermissions(strapi: any): Promise<void> {
  const PERMISSION = "admin::permission", RULE = "plugin::msupply.owned-by-my-brands";
  const rows = await strapi.db.query(PERMISSION).findMany({ where: { subject: TAG } });
  for (const p of rows.filter((r: any) => (r.conditions ?? []).includes(RULE))) {
    if (/\.(create|read)$/.test(p.action)) await strapi.db.query(PERMISSION).update({ where: { id: p.id }, data: { conditions: p.conditions.filter((c: string) => c !== RULE) } });
    else await strapi.db.query(PERMISSION).delete({ where: { id: p.id } });
  }
}
