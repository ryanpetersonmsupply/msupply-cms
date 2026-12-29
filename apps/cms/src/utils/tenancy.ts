// Who can see what in the Strapi admin.
//
//   * A VERTICAL is a master category (Appliance, Plumbing). A BUSINESS UNIT is a Brand (Marcone Appliance Parts) under one
//     vertical. An admin user is assigned to verticals and/or to individual brands through a "Brand access" row (matched by
//     the admin user's email). A user assigned to a vertical gets every brand under it.
//   * Super admins see everything. Everyone else only sees: the verticals and brands assigned to them, the Assets that
//     belong to one of their brands, the User requests of their brands, and the Vendors of
//     their verticals. Tags, Countries and Regions are shared lists.
//   * This is done with RBAC *conditions* registered here and attached to a "Brand Admin" role in
//     Settings > Administration panel > Roles (see docs/tenancy.md). The same restriction applies to the pickers shown when
//     creating an asset (Vertical, Brands, Vendor, Tags).
//   * A write guard (assertBrandWrite) stops a user from saving an asset with none of their brands, and from adding
//     or removing brands they do not manage.
//
// The smoke test checks this with the two seeded admins.

const BRAND = "api::brand.brand";
const ACCESS = "api::brand-access.brand-access";

export const SUPER_ADMIN_CODE = "strapi-super-admin";

const isSuperAdmin = (user: any): boolean => !!user?.roles?.some((r: any) => r.code === SUPER_ADMIN_CODE);

/** brandIds: brands I manage. categoryIds: their verticals (assigned directly or through a brand). ownCategoryIds: verticals assigned to me directly (they also cover vendor-owned files that have no brand). */
export interface Access { brandIds: number[]; categoryIds: number[]; ownCategoryIds: number[] }

/** The brands and verticals an admin user may see, or "all" for a super admin. */
export async function accessForUser(strapi: any, user: any): Promise<Access | "all"> {
  if (!user) return { brandIds: [], categoryIds: [], ownCategoryIds: [] };
  if (isSuperAdmin(user)) return "all";
  const row = await strapi.db.query(ACCESS).findOne({
    where: { adminEmail: String(user.email || "").toLowerCase() },
    populate: { brands: { select: ["id"], populate: { category: { select: ["id"] } } }, categories: { select: ["id"] } },
  });
  const catIds = new Set<number>((row?.categories ?? []).map((c: any) => c.id));
  const ownCategoryIds = [...catIds];
  const brandIds = new Set<number>((row?.brands ?? []).map((b: any) => b.id));
  // a vertical brings every brand under it
  if (catIds.size) {
    const under = await strapi.db.query(BRAND).findMany({ where: { category: { id: { $in: [...catIds] } } }, select: ["id"] });
    under.forEach((b: any) => brandIds.add(b.id));
  }
  // a brand brings its vertical (so its assets can show the vertical and the vertical's vendors)
  (row?.brands ?? []).forEach((b: any) => { if (b.category?.id) catIds.add(b.category.id); });
  return { brandIds: [...brandIds], categoryIds: [...catIds], ownCategoryIds };
}

/** Brand ids this admin user manages, or "all" for a super admin. */
export async function brandIdsForUser(strapi: any, user: any): Promise<number[] | "all"> {
  const a = await accessForUser(strapi, user);
  return a === "all" ? "all" : a.brandIds;
}

const none = (ids: number[]) => (ids.length ? ids : [-1]); // an empty list must match nothing, not everything

export async function registerBrandConditions(strapi: any): Promise<void> {
  const provider = strapi.service("admin::permission")?.conditionProvider;
  if (!provider) { strapi.log.warn("admin permission condition provider not found; brand scoping is NOT active"); return; }
  const make = (displayName: string, name: string, build: (a: Access) => unknown) => ({
    displayName, name, plugin: "msupply",
    handler: async (user: any) => { const a = await accessForUser(strapi, user); return a === "all" ? true : build(a); },
  });
  await provider.registerMany([
    // an asset is mine when it is in one of my brands, or a vendor of mine owns it (a vendor tied to my brand, or to a vertical assigned to me)
    make("Asset belongs to one of my brands", "asset-in-my-brands", (a) => allBut(strapi, "api::asset.asset", [
      { brands: { id: { $in: none(a.brandIds) } } },
      { vendors: { brand: { id: { $in: none(a.brandIds) } } } },
      { vendors: { category: { id: { $in: none(a.ownCategoryIds) } } } },
    ])),
    make("Vendor is one of mine", "vendor-is-mine", (a) => allBut(strapi, "api::vendor.vendor", [
      { brand: { id: { $in: none(a.brandIds) } } }, { category: { id: { $in: none(a.categoryIds) } } },
    ])),
    make("User request for one of my brands", "request-is-mine", (a) => allBut(strapi, "api::user-request.user-request", [{ brand: { id: { $in: none(a.brandIds) } } }])),
    make("Brand is one of mine", "brand-is-mine", (a) => ({ id: { $in: none(a.brandIds) } })),
    make("Vertical (category) is one of mine", "category-is-mine", (a) => ({ id: { $in: none(a.categoryIds) } })),
    // nothing uses these two by default any more; they stay because Strapi would drop an unknown rule and open up the role that has it
    make("Owned by one of my brands", "owned-by-my-brands", (a) => ({ brand: { id: { $in: none(a.brandIds) } } })),
    make("Belongs to one of my verticals", "owned-by-my-category", (a) => ({ category: { id: { $in: none(a.categoryIds) } } })),
  ]);
  strapi.log.info("admin scoping conditions registered (asset-in-my-brands, vendor-is-mine, request-is-mine, brand-is-mine, category-is-mine, owned-by-my-brands, owned-by-my-category)");
}

/**
 * Every row of a type except the ones that match none of `mine`. By id, because Strapi checks an opened or saved row
 * without its relations, so a rule that looks through a relation filters lists but refuses the row itself. And by what is
 * not mine, so that a row made in this same request can be shown to the person who just made it.
 */
async function allBut(strapi: any, uid: string, mine: object[]): Promise<unknown> {
  const [rows, own] = await Promise.all([
    strapi.db.query(uid).findMany({ select: ["id"] }),
    strapi.db.query(uid).findMany({ select: ["id"], where: { $or: mine } }),
  ]);
  const ids = new Set(own.map((r: any) => r.id));
  return { id: { $nin: [-1, ...rows.map((r: any) => r.id).filter((id: number) => !ids.has(id))] } };
}

// ---- write guard ----------------------------------------------------------------------------------------------

async function toBrandId(strapi: any, item: any): Promise<number | null> {
  if (item == null) return null;
  if (typeof item === "number") return item;
  if (typeof item === "object") {
    if (typeof item.id === "number") return item.id;
    if (typeof item.documentId === "string") item = item.documentId;
    else return null;
  }
  if (typeof item === "string") {
    const row = await strapi.db.query(BRAND).findOne({ where: { documentId: item }, select: ["id"] });
    return row?.id ?? null;
  }
  return null;
}

async function idsOf(strapi: any, list: any): Promise<number[]> {
  const out: number[] = [];
  for (const it of Array.isArray(list) ? list : []) { const id = await toBrandId(strapi, it); if (id != null) out.push(id); }
  return out;
}

/**
 * Called from the Asset lifecycle with the incoming `data.brands` and the asset's current brand ids.
 * Throws a ForbiddenError when a restricted admin would leave the asset with no brand of theirs, or drop a brand they
 * do not manage. A no-op for super admins, API/seed writes (no admin user in context) and updates that do not touch brands.
 */
export async function assertBrandWrite(strapi: any, incoming: any, currentIds: number[], hasVendors = false): Promise<void> {
  const user = strapi.requestContext?.get?.()?.state?.user;
  if (!user || incoming === undefined) return;
  const mine = await brandIdsForUser(strapi, user);
  if (mine === "all") return;

  let finalIds: number[] | null = null;
  const removed: number[] = [];
  if (Array.isArray(incoming)) finalIds = await idsOf(strapi, incoming);
  else if (incoming && typeof incoming === "object") {
    if (incoming.set) finalIds = await idsOf(strapi, incoming.set);
    else {
      const connect = await idsOf(strapi, incoming.connect);
      const disconnect = await idsOf(strapi, incoming.disconnect);
      removed.push(...disconnect);
      finalIds = [...currentIds.filter((id) => !disconnect.includes(id)), ...connect];
    }
  }
  if (!finalIds) return;
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const Forbidden = (require("@strapi/utils") as any).errors?.ForbiddenError ?? Error;
  // a vendor-owned file may have no brand at all; otherwise it must keep at least one of the user's brands
  if (!(hasVendors && finalIds.length === 0) && !finalIds.some((id) => mine.includes(id))) throw new Forbidden("An asset must belong to at least one of your brands (or be owned by a vendor).");
  const lost = [...removed, ...currentIds.filter((id) => !finalIds!.includes(id))].filter((id) => !mine.includes(id));
  if (lost.length) throw new Forbidden("You cannot remove brands you do not manage from this asset.");
  if (finalIds.some((id) => !mine.includes(id) && !currentIds.includes(id))) throw new Forbidden("You cannot add brands you do not manage to this asset.");
}
