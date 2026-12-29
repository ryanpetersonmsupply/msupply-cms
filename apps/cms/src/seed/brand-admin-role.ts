// The Brand Admin role: everyone who manages part of the library and not all of it. What they see comes from their Brand
// access row, which only a super admin can edit (docs/tenancy.md). Made once; after that the role belongs to the super
// admins, so what they change under Settings > Roles stays.
export const BRAND_ADMIN_CODE = "msupply-brand-admin";

const rule = (name: string) => [`plugin::msupply.${name}`];

/** subject, what is allowed, the rule that limits it, and the fields left out because they list files of every vertical */
const CONTENT: [string, string[], string[], string[]?][] = [
  ["api::asset.asset", ["create", "read", "update", "delete"], rule("asset-in-my-brands")],
  ["api::brand.brand", ["read", "update"], rule("brand-is-mine")],
  ["api::category.category", ["read"], rule("category-is-mine")],
  ["api::vendor.vendor", ["create", "read", "update"], rule("vendor-is-mine"), ["assets"]],
  ["api::user-request.user-request", ["read", "update"], rule("request-is-mine")],
  ["api::tag.tag", ["create", "read"], [], ["assets"]],
  ["api::country.country", ["read"], []],
  ["api::region.region", ["read"], []],
];

// Files in the Media Library belong to no brand, so people see only the ones they uploaded.
const OWN = ["admin::is-creator"];
const MEDIA = [
  { action: "plugin::upload.read", conditions: OWN },
  { action: "plugin::upload.assets.create", conditions: [] },
  { action: "plugin::upload.assets.update", conditions: OWN },
];

export async function ensureBrandAdminRole(strapi: any): Promise<any> {
  const roles = strapi.service("admin::role");
  // by name too: docs/tenancy.md used to ask for this role to be made by hand
  const found = (await roles.findOne({ code: BRAND_ADMIN_CODE })) ?? (await roles.findOne({ name: "Brand Admin" }));
  if (found) return found;

  const all = strapi.service("admin::permission").actionProvider.values();
  const permissions = CONTENT.flatMap(([subject, verbs, conditions, hidden = []]) => {
    const actions = all.filter((a: any) => verbs.some((v) => a.actionId === `plugin::content-manager.explorer.${v}`));
    return strapi.service("admin::content-type").getPermissionsWithNestedFields(actions)
      .filter((p: any) => p.subject === subject)
      .map((p: any) => ({
        action: p.action, subject, conditions,
        properties: p.properties?.fields ? { ...p.properties, fields: p.properties.fields.filter((f: string) => !hidden.includes(f)) } : {},
      }));
  });
  const role = await roles.create({ name: "Brand Admin", code: BRAND_ADMIN_CODE, description: "Manages only the verticals and brands in their Brand access row." });
  try { await roles.assignPermissions(role.id, [...permissions, ...MEDIA.map((m) => ({ ...m, subject: null, properties: {} }))]); }
  catch (err) { await strapi.db.query("admin::role").delete({ where: { id: role.id } }); throw err; } // never leave it half made
  strapi.log.info(`seed: role Brand Admin created (${permissions.length + MEDIA.length} permissions)`);
  return role;
}
