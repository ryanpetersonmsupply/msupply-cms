// Tags are one shared list, so a name exists once. Checked here: two tags that differ only in capitals are the same tag.
import { refuse } from "../../../../utils/relations";

const TAG = "api::tag.tag";

export default {
  async beforeCreate(event: any) {
    const name = String(event.params?.data?.name ?? "").trim();
    const found = name && await (globalThis as any).strapi.db.query(TAG).findOne({ where: { name: { $eqi: name } }, select: ["id"] });
    if (found) refuse(`The tag "${name}" already exists. Use that one.`);
  },
};
