import { liveStatus } from "@msupply/shared";

// Every minute: refresh Asset.liveStatus so promos appear and disappear on their own and the admin list shows the right
// badge (Draft / Scheduled / Live / Expired / Archived). The public API recomputes the rule per request as well, so this
// is for the admin view and reporting, not a correctness dependency.
export default {
  refreshLiveStatus: {
    task: async ({ strapi }) => {
      try {
        const rows = await strapi.db.query("api::asset.asset").findMany({ select: ["id", "publishStatus", "startDate", "endDate", "archived", "liveStatus"] });
        const now = new Date();
        for (const r of rows) {
          const next = liveStatus({ status: r.publishStatus, startDate: r.startDate, endDate: r.endDate, archived: r.archived }, now);
          if (next !== r.liveStatus) await strapi.db.query("api::asset.asset").update({ where: { id: r.id }, data: { liveStatus: next } });
        }
      } catch (err) {
        strapi.log.warn(`liveStatus refresh failed: ${(err as Error).message}`);
      }
    },
    options: { rule: "* * * * *" },
  },
};
