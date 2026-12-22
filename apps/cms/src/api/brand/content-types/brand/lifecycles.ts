// Three jobs:
//  1. Brand.adminLabel = "<vertical> / <business unit>" (for example "Appliance / Marcone Appliance Parts"), which the
//     admin shows in every brand picker, so you always see which vertical a business unit sits under.
//  2. Every brand must operate in at least one country. Strapi cannot mark a relation required, so it is checked here.
//  3. A brand cannot take a web address the site uses itself (/brand/standards, the earlier address of /ui).
import { refuse, relationCount } from "../../../../utils/relations";

const BRAND = "api::brand.brand";
const S = (): any => (globalThis as any).strapi;

async function setLabel(id: number) {
  const b = await S().db.query(BRAND).findOne({ where: { id }, populate: { category: { select: ["name"] } } });
  if (!b) return;
  const label = b.category?.name ? `${b.category.name} / ${b.displayName || b.name}` : (b.displayName || b.name);
  if (label !== b.adminLabel) await S().db.connection("brands").where({ id }).update({ admin_label: label });
}

const TOO_FEW = "Pick at least one country for this brand (United States, Canada).";

const RESERVED = ["standards"];
function assertSlug(data: any) {
  if (RESERVED.includes(String(data?.slug ?? "").toLowerCase())) refuse(`"${data.slug}" is used by the site itself. Pick another slug for this brand.`);
}

export default {
  async beforeCreate(event: any) {
    assertSlug(event.params?.data);
    if (relationCount(event.params?.data?.countries, 0) < 1) refuse(TOO_FEW);
  },
  async beforeUpdate(event: any) {
    const data = event.params?.data ?? {};
    assertSlug(data);
    if (!("countries" in data)) return;
    const where = event.params?.where ?? {};
    const row = await S().db.query(BRAND).findOne({ where, populate: { countries: { select: ["id"] } } });
    if (relationCount(data.countries, row?.countries?.length ?? 0) < 1) refuse(TOO_FEW);
  },
  async afterCreate(event: any) { if (event.result?.id) await setLabel(event.result.id); },
  async afterUpdate(event: any) { if (event.result?.id) await setLabel(event.result.id); },
};
