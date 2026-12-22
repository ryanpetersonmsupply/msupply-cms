// Makes the admin show "Appliance / Marcone Appliance Parts" (Brand.adminLabel) and "Canada / Ontario" (Region.adminLabel)
// instead of just the name in every picker, and sorts regions by it, so they are grouped by country.
// Best effort: if Strapi's content-manager service changes shape, this logs a warning and the picker simply shows the name.
export async function configureAdminLabels(strapi: any): Promise<void> {
  await showLabel(strapi, "api::brand.brand");
  await showLabel(strapi, "api::region.region", { defaultSortBy: "adminLabel", defaultSortOrder: "ASC" });
}

async function showLabel(strapi: any, uid: string, more: Record<string, unknown> = {}): Promise<void> {
  try {
    const cm = strapi.plugin("content-manager")?.service("content-types");
    if (!cm) return;
    const contentType = strapi.contentType(uid);
    const conf = await cm.findConfiguration(contentType);
    if (conf?.settings?.mainField === "adminLabel") return;
    await cm.updateConfiguration(contentType, { settings: { ...conf.settings, mainField: "adminLabel", ...more }, metadatas: conf.metadatas, layouts: conf.layouts });
    strapi.log.info(`admin: pickers now show the full label of ${uid}`);
  } catch (err) {
    strapi.log.warn(`admin: could not set the picker label of ${uid} (${(err as Error).message}); pickers show the name`);
  }
}
