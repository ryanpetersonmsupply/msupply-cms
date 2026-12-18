// Two jobs:
//  1. Brand.adminLabel = "<vertical> / <business unit>" (for example "Appliance / Marcone Appliance Parts"), which the
//     admin shows in every brand picker, so you always see which vertical a business unit sits under.
//  2. Every brand must operate in at least one country. Strapi cannot mark a relation required, so it is checked here.
const BRAND = "api::brand.brand";
const S = (): any => (globalThis as any).strapi;

async function setLabel(id: number) {
  const b = await S().db.query(BRAND).findOne({ where: { id }, populate: { category: { select: ["name"] } } });
  if (!b) return;
  const label = b.category?.name ? `${b.category.name} / ${b.displayName || b.name}` : (b.displayName || b.name);
  if (label !== b.adminLabel) await S().db.connection("brands").where({ id }).update({ admin_label: label });
}

/** Strapi sends a relation as an array, or as { set: [...] } / { connect, disconnect }. Counts what would be left. */
function countryCount(value: any, current: number): number {
  if (value == null) return current;
  if (Array.isArray(value)) return value.length;
  if (Array.isArray(value.set)) return value.set.length;
  const add = Array.isArray(value.connect) ? value.connect.length : 0;
  const gone = Array.isArray(value.disconnect) ? value.disconnect.length : 0;
  return Math.max(0, current + add - gone);
}

const TOO_FEW = "Pick at least one country for this brand (United States, Canada).";

export default {
  async beforeCreate(event: any) {
    if (countryCount(event.params?.data?.countries, 0) < 1) throw new Error(TOO_FEW);
  },
  async beforeUpdate(event: any) {
    const data = event.params?.data ?? {};
    if (!("countries" in data)) return;
    const where = event.params?.where ?? {};
    const row = await S().db.query(BRAND).findOne({ where, populate: { countries: { select: ["id"] } } });
    if (countryCount(data.countries, row?.countries?.length ?? 0) < 1) throw new Error(TOO_FEW);
  },
  async afterCreate(event: any) { if (event.result?.id) await setLabel(event.result.id); },
  async afterUpdate(event: any) { if (event.result?.id) await setLabel(event.result.id); },
};
