// Keeps Brand.adminLabel = "<vertical> / <business unit>" (for example "Appliance / Marcone Appliance Parts"), which the
// admin shows in every brand picker, so you always see which vertical a business unit sits under.
const BRAND = "api::brand.brand";
const S = (): any => (globalThis as any).strapi;

async function setLabel(id: number) {
  const b = await S().db.query(BRAND).findOne({ where: { id }, populate: { category: { select: ["name"] } } });
  if (!b) return;
  const label = b.category?.name ? `${b.category.name} / ${b.displayName || b.name}` : (b.displayName || b.name);
  if (label !== b.adminLabel) await S().db.connection("brands").where({ id }).update({ admin_label: label });
}

export default {
  async afterCreate(event: any) { if (event.result?.id) await setLabel(event.result.id); },
  async afterUpdate(event: any) { if (event.result?.id) await setLabel(event.result.id); },
};