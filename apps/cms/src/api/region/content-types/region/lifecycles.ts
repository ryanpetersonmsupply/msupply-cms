// 1. A region always belongs to a country. Strapi cannot mark a relation required, so it is checked here.
// 2. Region.adminLabel = "<country> / <region>" ("Canada / Ontario"), which the admin shows and sorts by in the pickers.
import { refuse, relationCount } from "../../../../utils/relations";

const REGION = "api::region.region";
const S = (): any => (globalThis as any).strapi;
const NO_COUNTRY = "Pick the country this region is in (United States or Canada).";

async function setLabel(id: number) {
  const r = await S().db.query(REGION).findOne({ where: { id }, populate: { country: { select: ["name"] } } });
  if (!r) return;
  const label = r.country?.name ? `${r.country.name} / ${r.name}` : r.name;
  if (label !== r.adminLabel) await S().db.query(REGION).update({ where: { id }, data: { adminLabel: label } });
}

export default {
  async beforeCreate(event: any) {
    if (relationCount(event.params?.data?.country, 0) < 1) refuse(NO_COUNTRY);
  },
  async beforeUpdate(event: any) {
    const data = event.params?.data ?? {};
    if (!("country" in data)) return;
    const row = await S().db.query(REGION).findOne({ where: event.params?.where ?? {}, populate: { country: { select: ["id"] } } });
    if (relationCount(data.country, row?.country ? 1 : 0) < 1) refuse(NO_COUNTRY);
  },
  async afterCreate(event: any) { if (event.result?.id) await setLabel(event.result.id); },
  async afterUpdate(event: any) { if (event.result?.id) await setLabel(event.result.id); },
};
