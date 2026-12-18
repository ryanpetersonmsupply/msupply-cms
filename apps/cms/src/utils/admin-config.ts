// Makes the admin show "Appliance / Marcone Appliance Parts" (Brand.adminLabel) instead of just the name in every brand picker.
// Best effort: if Strapi's content-manager service changes shape, this logs a warning and the picker simply shows the name.
const BRAND = "api::brand.brand";

export async function configureAdminLabels(strapi: any): Promise<void> {
  try {
    const cm = strapi.plugin("content-manager")?.service("content-types");
    if (!cm) return;
    const contentType = strapi.contentType(BRAND);
    const conf = await cm.findConfiguration(contentType);
    if (conf?.settings?.mainField === "adminLabel") return;
    await cm.updateConfiguration(contentType, { settings: { ...conf.settings, mainField: "adminLabel" }, metadatas: conf.metadatas, layouts: conf.layouts });
    strapi.log.info("admin: brand pickers now show the vertical and business unit");
  } catch (err) {
    strapi.log.warn(`admin: could not set the brand picker label (${(err as Error).message}); pickers show the brand name`);
  }
}