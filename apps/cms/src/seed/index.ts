// Demo seeding. Reads the bundle in SEED_DIR (default /seed, the repo's seed/ folder):
//   brands.json                      the Brand rows (theme, attributes)
//   <brand-slug>/manifest.json       assets for that brand (+ pdfs/ and covers/ next to it)
// Idempotent and self-healing: running it again creates nothing twice, and fills in anything an earlier run missed (tags,
// links, cover, PDF, extra brands). An item can list several brands. PDFs go through the normal upload path, so the worker extracts text, SKUs and page images as for real uploads.
//
// Built in small steps on purpose: each row is created with plain fields first, then tags / files / components are attached
// one at a time. A step that fails is logged with its name and the seed carries on, so one problem never leaves the
// library empty and the log says exactly which part failed.
import fs from "node:fs";
import path from "node:path";
import { COUNTRIES, countryCode, libraryDate } from "@msupply/shared";
import { ensureBrandAdminRole } from "./brand-admin-role";
import { ensureDepartments } from "./departments";
import { ensureRegions } from "./regions";
import { ensureSiteText } from "./site-text";

const A = "api::asset.asset";
const COUNTRY = "api::country.country";
const REGION = "api::region.region";
const B = "api::brand.brand";
const TAG = "api::tag.tag";
const CATEGORY = "api::category.category";
const VENDOR = "api::vendor.vendor";
const CONTACT = "api::contact.contact";
const ACCESS = "api::brand-access.brand-access";

const MIME: Record<string, string> = { ".pdf": "application/pdf", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".ico": "image/x-icon" };

const slugify = (s: string) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

async function upload(strapi: any, filepath: string) {
  const stat = fs.statSync(filepath);
  const ext = path.extname(filepath).toLowerCase();
  const name = path.basename(filepath);
  const files = { filepath, originalFilename: name, mimetype: MIME[ext] || "application/octet-stream", size: stat.size };
  const out = await strapi.plugin("upload").service("upload").upload({ data: { fileInfo: { name, alternativeText: name.replace(/[-_]+/g, " ").replace(ext, "") } }, files });
  return Array.isArray(out) ? out[0] : out;
}

/** A vendor (GE Plumbing, Whirlpool ...): found by name, optionally tied to a vertical and/or a brand. Vendors are not brands. */
async function findOrCreateVendor(strapi: any, name: string, categoryId?: number, brandId?: number) {
  if (!name) return null;
  const existing = await strapi.db.query(VENDOR).findOne({ where: { name }, populate: { category: { select: ["id"] }, brand: { select: ["id"] } } });
  if (existing) {
    const fix: Record<string, unknown> = {};
    if (categoryId && !existing.category) fix.category = categoryId;
    if (brandId && !existing.brand) fix.brand = brandId;
    if (Object.keys(fix).length) await strapi.db.query(VENDOR).update({ where: { id: existing.id }, data: fix });
    return existing;
  }
  return strapi.db.query(VENDOR).create({ data: { name, slug: slugify(name), ...(categoryId ? { category: categoryId } : {}), ...(brandId ? { brand: brandId } : {}) } });
}

/** Tags are one shared list: find one by name or create it. */
async function findOrCreateTag(strapi: any, name: string) {
  if (!name) return null;
  const existing = await strapi.db.query(TAG).findOne({ where: { name: { $eqi: name } } });
  return existing ?? strapi.db.query(TAG).create({ data: { name, slug: slugify(name) } });
}

/** Runs one named step; logs the real error and returns false instead of throwing. */
async function step(strapi: any, label: string, fn: () => Promise<unknown>): Promise<boolean> {
  try { await fn(); return true; }
  catch (err) { strapi.log.error(`seed: step "${label}" failed: ${(err as Error).stack || (err as Error).message}`); return false; }
}

/** Sets relation ids (tags, brands, vendor, files) on a row. Plain ids only: this is the path that is known to work. */
const setRelations = (strapi: any, uid: string, id: number, data: Record<string, unknown>) =>
  strapi.db.query(uid).update({ where: { id }, data });

/** Sets component rows (attribute items, links) through the Document Service, which creates the nested component entries. */
const setComponents = (strapi: any, uid: string, documentId: string, data: Record<string, unknown>) =>
  strapi.documents(uid).update({ documentId, data });

/**
 * Optional convenience for reviews: when SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD are set and no admin exists yet,
 * create the first super admin so you can log in without the registration screen. Never set these in production.
 */
export async function ensureDemoAdmin(strapi: any): Promise<void> {
  const email = String(process.env.SEED_ADMIN_EMAIL || "").trim().toLowerCase();
  const password = String(process.env.SEED_ADMIN_PASSWORD || "");
  if (!email || !password) return;
  const hash = await strapi.service("admin::auth").hashPassword(password); // hashed exactly once, then written directly
  const table = strapi.db.query("admin::user");

  // The demo login always works: if this admin already exists (for example from an earlier run), set its password again.
  const existing = await table.findOne({ where: { email } });
  if (existing) {
    await table.update({ where: { id: existing.id }, data: { password: hash, isActive: true, blocked: false } });
    strapi.log.info(`seed: demo admin ${email} password set`);
    return;
  }
  if (await strapi.service("admin::user").exists()) { strapi.log.info("seed: another admin already exists, not creating the demo admin"); return; }

  const superAdmin = await strapi.service("admin::role").getSuperAdmin();
  if (!superAdmin) { strapi.log.warn("seed: super admin role not found; skipping demo admin"); return; }
  await table.create({ data: { email, firstname: "Demo", lastname: "Admin", password: hash, isActive: true, blocked: false, roles: [superAdmin.id] } });
  strapi.log.info(`seed: demo admin created (${email})`);
}
/**
 * DEVELOPMENT RESET. Deletes all library content (assets, tags, vendors, verticals, brands, user requests,
 * brand access, site text) and the search rows the worker wrote, then the caller seeds again from scratch. Admin users, roles and
 * uploaded files in the Media Library are left alone.
 *
 * Use it while the shape of the content is still changing: `docker compose run --rm reset` wipes and reseeds in a few
 * seconds, which is much faster than `docker compose down -v` (that also throws away the database, the admin user and
 * every uploaded file). It refuses to run unless SEED_RESET=true, so it can never fire in production.
 */
export async function resetContent(strapi: any): Promise<void> {
  if (String(process.env.SEED_RESET || "").toLowerCase() !== "true") {
    strapi.log.warn("seed: reset asked for but SEED_RESET is not true; nothing deleted");
    return;
  }
  // assets first (their lifecycle clears the search rows), then everything they point at
  const order: [string, string][] = [
    [A, "assets"], ["api::user-request.user-request", "user requests"], [TAG, "tags"], [VENDOR, "vendors"],
    ["api::brand-access.brand-access", "brand access rows"], [B, "brands"], [CATEGORY, "verticals"],
    ["api::contact.contact", "contacts"], ["api::site-text.site-text", "site texts"], [REGION, "regions"], [COUNTRY, "countries"],
  ];
  for (const [uid, label] of order) {
    await step(strapi, `reset: ${label}`, async () => {
      const rows = await strapi.db.query(uid).findMany({ select: ["id"], limit: 100000 });
      for (const row of rows) await strapi.db.query(uid).delete({ where: { id: row.id } });
      strapi.log.info(`seed: reset removed ${rows.length} ${label}`);
    });
  }
  // belt and braces: the search tables are keyed by asset id, so clear anything the lifecycles missed
  await step(strapi, "reset: search rows", async () => {
    await strapi.db.connection.raw("DELETE FROM lib_page_text").catch(() => undefined);
    await strapi.db.connection.raw("DELETE FROM lib_sku").catch(() => undefined);
  });
  strapi.log.info("seed: reset done, reseeding from the bundle");
}
const resetting = () => String(process.env.SEED_RESET || "").toLowerCase() === "true";

/** What the seed wrote for everyone while all seeded admins saw everything. Rows that still say so get the access in admins.json. */
const OLD_FULL_ACCESS = "Seeded: every vertical and brand";

/**
 * The named admin users from seed/admins.json, and a **Contact** row for those with `contactFor`: who the "Can't find what
 * you need" form emails; a vertical points at one.
 *
 * `superAdmin` sees everything and gives others access. Everyone else gets the Brand Admin role and a Brand access row
 * from `access`. That is only their start: once the row is there, their role and access are the super admin's to change,
 * and seeding again leaves both alone (a reset deletes the rows, so it starts over).
 *
 * The password is the demo one (SEED_ADMIN_PASSWORD, default Password123). Change it in the admin after the first
 * login, and never set these variables in production.
 */
async function seedAdminsAndContacts(strapi: any, dir: string, categoryIds: Record<string, number>): Promise<void> {
  const file = path.join(dir, "admins.json");
  if (!fs.existsSync(file)) return;
  const admins: any[] = JSON.parse(fs.readFileSync(file, "utf8")).admins ?? [];
  if (!admins.length) return;
  const password = String(process.env.SEED_ADMIN_PASSWORD || "Password123");
  const users = strapi.db.query("admin::user");

  for (const a of admins) {
    const email = String(a.email || "").trim().toLowerCase();
    if (!email) continue;

    // the admin user itself
    await step(strapi, `admin user ${email}`, async () => {
      const existing = await users.findOne({ where: { email }, populate: { roles: true } });
      const superRole = await strapi.service("admin::role").getSuperAdmin();
      const row = a.superAdmin ? null : await strapi.db.query(ACCESS).findOne({ where: { adminEmail: email } });
      // new here, a reset, or still on the access everyone used to get: start from admins.json. Otherwise hands off.
      const start = !existing || resetting() || row?.note === OLD_FULL_ACCESS;
      if (!a.superAdmin && start) {
        // never take the last super admin away: then nobody could give access any more
        if (existing?.roles?.some((r: any) => r.id === superRole.id)) {
          const others = await users.count({ where: { id: { $ne: existing.id }, isActive: true, blocked: false, roles: { id: superRole.id } } });
          if (!others) throw new Error(`${email} is the only super admin, so their access is not limited`);
        }
        const idsOf = async (uid: string, slugs: string[] = []): Promise<number[]> => {
          const rows = slugs.length ? await strapi.db.query(uid).findMany({ where: { slug: { $in: slugs } }, select: ["id", "slug"] }) : [];
          for (const s of slugs) if (!rows.some((r: any) => r.slug === s)) strapi.log.warn(`seed: access of ${email}: "${s}" not found`);
          return rows.map((r: any) => r.id);
        };
        const data = { adminEmail: email, categories: await idsOf(CATEGORY, a.access?.verticals), brands: await idsOf(B, a.access?.brands), note: "Seeded. Change what this person can see here." };
        const role = await ensureBrandAdminRole(strapi);
        // the role before the row: if this stops halfway, the old note is still there and the next run finishes it
        if (existing) await users.update({ where: { id: existing.id }, data: { roles: [role.id] } });
        if (row) await strapi.db.query(ACCESS).update({ where: { id: row.id }, data });
        else await strapi.db.query(ACCESS).create({ data });
        if (!existing) await createUser(role.id);
        strapi.log.info(`seed: ${email} is a Brand Admin for ${[...(a.access?.verticals ?? []), ...(a.access?.brands ?? [])].join(", ") || "nothing yet"}`);
      } else if (a.superAdmin && !existing) await createUser(superRole.id);
      else if (a.superAdmin && !existing.roles?.some((r: any) => r.id === superRole.id)) await users.update({ where: { id: existing.id }, data: { roles: [superRole.id] } });
      if (existing) strapi.log.info(`seed: admin user ${email} kept (password unchanged)`);

      async function createUser(roleId: number) {
        const hash = await strapi.service("admin::auth").hashPassword(password); // hashed once, written directly
        await users.create({ data: { email, firstname: a.firstName, lastname: a.lastName ?? null, password: hash, isActive: true, blocked: false, roles: [roleId] } });
        strapi.log.info(`seed: admin user ${email} created`);
      }
    });

    if (!a.contactFor?.length) continue;

    // the contact row that mirrors it (title and photo are optional)
    let contactId: number | undefined;
    await step(strapi, `contact ${email}`, async () => {
      let row = await strapi.db.query(CONTACT).findOne({ where: { email }, populate: { photo: { select: ["id"] } } });
      if (!row) row = await strapi.db.query(CONTACT).create({ data: { email, firstName: a.firstName, lastName: a.lastName ?? null, title: a.title ?? null, isActive: true } });
      contactId = row.id;
      if (a.photo && !row.photo) {
        const p = path.join(dir, a.photo);
        if (fs.existsSync(p)) { const up = await upload(strapi, p); await setRelations(strapi, CONTACT, row.id, { photo: up.id }); }
        else strapi.log.warn(`seed: contact photo ${a.photo} not found`);
      }
    });

    // which verticals send their requests to this person
    if (contactId) {
      for (const slug of a.contactFor ?? []) {
        const id = categoryIds[slug];
        if (!id) continue;
        await step(strapi, `vertical ${slug}: contact`, () => setRelations(strapi, CATEGORY, id, { contact: contactId }));
      }
    }
  }
}
export async function runSeed(strapi: any): Promise<void> {
  if (String(process.env.SEED_RESET || "").toLowerCase() === "true") {
    try { await resetContent(strapi); } catch (err) { strapi.log.error(`seed: reset failed: ${(err as Error).message}`); }
  }
  try { await ensureDemoAdmin(strapi); } catch (err) { strapi.log.warn(`seed: demo admin not created (${(err as Error).message}); continuing with content`); }
  await step(strapi, "site text", () => ensureSiteText(strapi)); // the wording of the public site
  const dir = process.env.SEED_DIR || "/seed";
  if (!fs.existsSync(dir)) { strapi.log.warn(`seed: ${dir} not found, skipping`); return; }
  strapi.log.info(`seed: starting from ${dir}`);

  // ---- brands ----
  const brandsFile = path.join(dir, "brands.json");
  const brandDefs: any[] = fs.existsSync(brandsFile) ? JSON.parse(fs.readFileSync(brandsFile, "utf8")).brands ?? [] : [];
  // ---- countries (US, Canada): the high-level selector. Every brand must name at least one. ----
  const countryIds: Record<string, number> = {};
  for (const c of COUNTRIES) {
    await step(strapi, `country ${c.code}`, async () => {
      let row = await strapi.db.query(COUNTRY).findOne({ where: { code: c.code } });
      if (!row) row = await strapi.db.query(COUNTRY).create({ data: { code: c.code, name: c.name, sortOrder: COUNTRIES.indexOf(c) } });
      countryIds[c.code] = row.id;
    });
  }
  await step(strapi, "regions", () => ensureRegions(strapi)); // under those countries, from regions.json
  await step(strapi, "departments", () => ensureDepartments(strapi)); // the tags of the Department filter, from tags.json
  const regionRows: any[] = await strapi.db.query(REGION).findMany({ select: ["id", "name", "slug"] });
  /** "Ontario" or "ontario" -> the region row id. Unknown names are dropped with a warning. */
  const regionIdsFor = (list: any, label: string): number[] =>
    (list ?? []).flatMap((raw: any) => {
      const row = regionRows.find((r) => r.slug === slugify(String(raw)) || r.name.toLowerCase() === String(raw).trim().toLowerCase());
      if (!row) strapi.log.warn(`seed: ${label}: unknown region "${raw}"`);
      return row ? [row.id] : [];
    });
  /** "US", "us", "Canada" -> the country row id. Unknown names are dropped with a warning. */
  const countryIdsFor = (list: any, label: string): number[] => {
    const ids: number[] = [];
    for (const raw of list ?? []) {
      const code = countryCode(String(raw));
      if (code && countryIds[code]) ids.push(countryIds[code]);
      else strapi.log.warn(`seed: ${label}: unknown country "${raw}"`);
    }
    return [...new Set(ids)];
  };

  // master categories (Appliance, Plumbing); each brand sits under one
  const categoryIds: Record<string, number> = {};
  for (const cat of (fs.existsSync(brandsFile) ? JSON.parse(fs.readFileSync(brandsFile, "utf8")).categories ?? [] : [])) {
    await step(strapi, `category ${cat.slug}`, async () => {
      let row = await strapi.db.query(CATEGORY).findOne({ where: { slug: cat.slug }, populate: { icon: { select: ["id"] } } });
      if (!row) row = await strapi.db.query(CATEGORY).create({ data: { name: cat.name, slug: cat.slug, description: cat.description ?? null, sortOrder: cat.sortOrder ?? 0 } });
      categoryIds[cat.slug] = row.id;
      if (cat.icon && !row.icon) { const file = await upload(strapi, path.join(dir, cat.icon)); await setRelations(strapi, CATEGORY, row.id, { icon: file.id }); }
    });
  }
  // each brand may name its own logo file ("logo": "shared/plumbmaster-logo.png"); the rest fall back to the Marcone logo
  const uploadedLogos = new Map<string, any>();
  /** Uploads a logo once and reuses it. `which` picks the variant: "logo" for light backgrounds, "logoOnDark" for dark ones. */
  async function logoFor(def: any, which: "logo" | "logoOnDark") {
    const rel = which === "logo" ? (def.logo || path.join("shared", "marcone-logo-light.svg")) : def.logoOnDark;
    if (!rel) return null; // no dark-background logo: the header shows the brand name instead
    const file = path.join(dir, rel);
    if (!fs.existsSync(file)) { strapi.log.warn(`seed: ${def.slug}: ${which} file ${rel} not found`); return null; }
    if (!uploadedLogos.has(rel)) {
      let up: any = null;
      await step(strapi, `upload logo ${rel}`, async () => { up = await upload(strapi, file); });
      uploadedLogos.set(rel, up);
    }
    return uploadedLogos.get(rel) ?? null;
  }
  const BRAND_POP = { attributeItems: true, theme: true, logo: { select: ["id"] }, logoOnDark: { select: ["id"] }, countries: { select: ["id"] }, category: { select: ["id"] } };
  for (const def of brandDefs) {
    try {
      let brand = await strapi.db.query(B).findOne({ where: { slug: def.slug } });
      if (!brand) {
        // 1. the row itself: plain fields, plus the countries the brand lifecycle insists on
        const made = await strapi.documents(B).create({
          data: {
            name: def.name, slug: def.slug, displayName: def.displayName ?? def.name, tagline: def.tagline ?? null, description: def.description ?? null,
            siteTitle: def.siteTitle ?? null, themePreset: def.themePreset ?? "marcone", ...(def.theme ? { theme: def.theme } : {}),
            noindex: def.noindex !== false, isActive: true, sortOrder: def.sortOrder ?? 0, hostnames: def.hostnames ?? null,
            countries: countryIdsFor(def.countries?.length ? def.countries : ["US"], `brand ${def.slug}`),
          },
        });
        strapi.log.info(`seed: brand ${def.slug} created`);
        brand = made;
      }
      brand = await strapi.db.query(B).findOne({ where: { id: brand.id }, populate: BRAND_POP });

      // 2. fill in whatever is missing (so a re-run repairs an earlier partial run)
      if (def.category && categoryIds[def.category] && !brand.category) {
        await step(strapi, `${def.slug}: category`, () => setRelations(strapi, B, brand.id, { category: categoryIds[def.category] }));
      }
      if ((def.attributes ?? []).length && !(brand.attributeItems ?? []).length) {
        await step(strapi, `${def.slug}: attribute rows`, async () => {
          const items = def.attributes.map((a: any, i: number) => ({ key: a.key, label: a.label, value: a.value, kind: a.kind ?? "text", sortOrder: a.sortOrder ?? i }));
          await setComponents(strapi, B, brand.documentId, { attributeItems: items });
        });
      }
      // every brand names at least one country; without one the public pages have no selector and the admin refuses edits
      if (!(brand.countries ?? []).length) {
        const ids = countryIdsFor(def.countries, `brand ${def.slug}`);
        if (!ids.length) strapi.log.warn(`seed: brand ${def.slug} has no countries; add "countries": ["US"] to brands.json`);
        else await step(strapi, `${def.slug}: countries`, () => setRelations(strapi, B, brand.id, { countries: ids }));
      }
      if (def.theme && !brand.theme) {
        await step(strapi, `${def.slug}: theme`, () => setComponents(strapi, B, brand.documentId, { theme: def.theme }));
      } else if (def.theme && def.themeWas) {
        // a default color that changed ("themeWas"): replaced only where the brand still has the old one, so admins' picks stay
        const { id: _id, ...now } = brand.theme;
        const old = Object.keys(def.themeWas).filter((k) => String(now[k] ?? "").toLowerCase() === String(def.themeWas[k]).toLowerCase());
        if (old.length) {
          const next = { ...now, ...Object.fromEntries(old.map((k) => [k, def.theme[k]])) };
          await step(strapi, `${def.slug}: theme colors`, () => setComponents(strapi, B, brand.documentId, { theme: next }));
        }
      }
      if (!brand.logo) {
        const file = await logoFor(def, "logo");
        if (file) await step(strapi, `${def.slug}: logo`, () => setRelations(strapi, B, brand.id, { logo: file.id }));
      }
      if (!brand.logoOnDark) {
        const file = await logoFor(def, "logoOnDark");
        if (file) await step(strapi, `${def.slug}: logo for dark backgrounds`, () => setRelations(strapi, B, brand.id, { logoOnDark: file.id }));
      }
    } catch (err) {
      strapi.log.error(`seed: brand ${def.slug} failed: ${(err as Error).stack || (err as Error).message}`);
    }
  }

  // ---- admin users, their contact rows, and who each vertical writes to ----
  await seedAdminsAndContacts(strapi, dir, categoryIds);

  // ---- vendors (GE Plumbing, Whirlpool ...): own flyers, tied to a vertical and optionally a brand ----
  const vendorDefs: any[] = fs.existsSync(brandsFile) ? JSON.parse(fs.readFileSync(brandsFile, "utf8")).vendors ?? [] : [];
  for (const v of vendorDefs) {
    await step(strapi, `vendor ${v.name}`, async () => {
      const b = v.brand ? await strapi.db.query(B).findOne({ where: { slug: v.brand }, select: ["id"] }) : null;
      await findOrCreateVendor(strapi, v.name, v.category ? categoryIds[v.category] : undefined, b?.id);
    });
  }

  // ---- assets, per brand folder ----
  const ASSET_POP = { category: { select: ["id"] }, brands: { select: ["id"] }, links: true, coverImage: { select: ["id"] }, pdf: { select: ["id"] }, vendors: { select: ["id"] }, tags: { select: ["id", "name"] }, countries: { select: ["id"] }, regions: { select: ["id"] } };
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const manifestPath = path.join(dir, entry.name, "manifest.json");
    if (!fs.existsSync(manifestPath)) continue;
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
    const folder = path.join(dir, entry.name);
    let created = 0, repaired = 0;
    for (const item of manifest.items ?? []) {
      if (!item.slug || !item.displayName) continue;
      try {
        const vendorOwned = !(item.brands?.length) && !!(item.vendors?.length || item.vendor);
        const brandSlugs: string[] = item.brands?.length ? item.brands : vendorOwned ? [] : [manifest.brand || entry.name];
        const brands: any[] = [];
        for (const s of brandSlugs) { const b = await strapi.db.query(B).findOne({ where: { slug: s }, populate: { category: { select: ["id"] } } }); if (b) brands.push(b); }
        const vendorNames: string[] = [...(item.vendors ?? []), ...(item.vendor ? [item.vendor] : [])].filter(Boolean);
        // the vertical: stated on the item, else from its first brand
        const verticalId: number | undefined = (item.category ? categoryIds[item.category] : undefined) ?? brands.find((b) => b.category?.id)?.category?.id;
        // a file needs a brand or a vendor (a vendor-owned flyer has no brand)
        if (!brands.length && !vendorNames.length) { strapi.log.warn(`seed: ${item.slug} skipped (no known brand in ${brandSlugs.join(", ")} and no vendor)`); continue; }

        let asset = await strapi.db.query(A).findOne({ where: { slug: item.slug } });
        const isNew = !asset;
        if (!asset) {
          // 1. the row itself, plain fields only (published at once; dates decide Active / Archived)
          asset = await strapi.documents(A).create({
            data: {
              displayName: item.displayName, slug: item.slug, kind: item.pdf ? "pdf" : "link", description: item.description ?? null,
              publishStatus: "published", startDate: libraryDate(item.startDate), endDate: libraryDate(item.endDate, true), archived: !!item.archived, skus: [],
            },
          });
          created++;
        }
        asset = await strapi.db.query(A).findOne({ where: { id: asset.id }, populate: ASSET_POP });
        let touched = false;

        // the seed used to store its dates as UTC, so they showed a day early: put right the ones nobody has changed since
        const dates: Record<string, Date> = {};
        for (const field of ["startDate", "endDate"] as const) {
          const right = libraryDate(item[field], field === "endDate");
          if (right && asset[field] && new Date(asset[field]).getTime() === Date.parse(`${item[field]}Z`)) dates[field] = right;
        }
        if (Object.keys(dates).length) { touched = true; await step(strapi, `${item.slug}: dates`, () => setRelations(strapi, A, asset.id, dates)); }

        // an entry that was reworded ("was"): its new text and tags replace the old ones only where nobody has changed them
        if (item.was && !isNew) {
          const now: Record<string, unknown> = {};
          if (item.was.description && item.was.description !== item.description && asset.description === item.was.description) now.description = item.description;
          const names = (list: string[]) => list.map((x) => x.toLowerCase()).sort().join("|");
          const wanted: string[] = (item.tags ?? []).filter((x: string) => !countryCode(x));
          if (item.was.tags && names(item.was.tags) !== names(wanted) && names((asset.tags ?? []).map((x: any) => x.name)) === names(item.was.tags)) {
            const ids: number[] = [];
            for (const x of wanted) { const row = await findOrCreateTag(strapi, x); if (row) ids.push(row.id); }
            now.tags = ids;
          }
          if (Object.keys(now).length) { touched = true; await step(strapi, `${item.slug}: reworded`, () => setRelations(strapi, A, asset.id, now)); }
        }

        // 2. brands, vendor, tags (only what is missing)
        const haveBrands = new Set((asset.brands ?? []).map((b: any) => b.id));
        const addBrands = brands.filter((b) => !haveBrands.has(b.id));
        if (addBrands.length) { touched = true; await step(strapi, `${item.slug}: brands`, () => setRelations(strapi, A, asset.id, { brands: [...haveBrands, ...addBrands.map((b) => b.id)], ...(!asset.category && verticalId ? { category: verticalId } : {}) })); }
        const rel: Record<string, unknown> = {};
        await step(strapi, `${item.slug}: vendor / tags lookup`, async () => {
          if (vendorNames.length && !(asset.vendors ?? []).length) {
            const ids: number[] = [];
            for (const n of vendorNames) { const v = await findOrCreateVendor(strapi, n, verticalId); if (v) ids.push(v.id); }
            if (ids.length) rel.vendors = ids;
          }
          if ((item.keywords ?? []).length && !(Array.isArray(asset.keywords) && asset.keywords.length)) rel.keywords = item.keywords;
          // countries: stated on the item, else read off its tags ("US", "Canada"). None means it applies everywhere its brands do.
          if (!(asset.countries ?? []).length) {
            const named = item.countries?.length ? item.countries : (item.tags ?? []).filter((t: string) => countryCode(t));
            const ids = countryIdsFor(named, `asset ${item.slug}`);
            if (ids.length) rel.countries = ids;
          }
          if (!(asset.regions ?? []).length) {
            const ids = regionIdsFor(item.regions, `asset ${item.slug}`);
            if (ids.length) rel.regions = ids;
          }
          if ((item.tags ?? []).length && !(asset.tags ?? []).length) {
            const tagIds: number[] = [];
            // country names are not tags any more: they are the country selector
            for (const t of item.tags.filter((x: string) => !countryCode(x))) { const row = await findOrCreateTag(strapi, t); if (row) tagIds.push(row.id); }
            if (tagIds.length) rel.tags = tagIds;
          }
        });
        if (Object.keys(rel).length) { touched = true; await step(strapi, `${item.slug}: vendor / tags`, () => setRelations(strapi, A, asset.id, rel)); }

        if (!asset.category && verticalId && !addBrands.length) { touched = true; await step(strapi, `${item.slug}: vertical`, () => setRelations(strapi, A, asset.id, { category: verticalId })); }

        // 3. email links (component rows)
        if ((item.links ?? []).length && !(asset.links ?? []).length) {
          touched = true;
          await step(strapi, `${item.slug}: links`, () => setComponents(strapi, A, asset.documentId, {
            links: item.links.map((l: any) => ({ label: l.label ?? null, url: l.url, text: l.text ?? null })),
          }));
        }

        // 4. cover image, then the PDF last (saving the PDF queues the worker)
        if (item.cover && !asset.coverImage && fs.existsSync(path.join(folder, item.cover))) {
          touched = true;
          await step(strapi, `${item.slug}: cover`, async () => {
            const file = await upload(strapi, path.join(folder, item.cover));
            await setRelations(strapi, A, asset.id, { coverImage: file.id });
          });
        }
        if (item.pdf && !asset.pdf) {
          if (!fs.existsSync(path.join(folder, item.pdf))) strapi.log.warn(`seed: ${item.slug}: PDF ${item.pdf} not found`);
          else {
            touched = true;
            await step(strapi, `${item.slug}: pdf`, async () => {
              const file = await upload(strapi, path.join(folder, item.pdf));
              await setRelations(strapi, A, asset.id, { pdf: file.id });
            });
          }
        }
        if (touched && !isNew) repaired++;
      } catch (err) {
        strapi.log.error(`seed: item ${item.slug} failed: ${(err as Error).stack || (err as Error).message}`);
      }
    }
    strapi.log.info(`seed: ${entry.name}: ${created} created, ${repaired} repaired`);
  }
  // ---- the default image of a file with no cover: the icon of one of its tags ----
  const tagsFile = path.join(dir, "tags.json");
  for (const def of fs.existsSync(tagsFile) ? JSON.parse(fs.readFileSync(tagsFile, "utf8")).icons ?? [] : []) {
    await step(strapi, `tag ${def.tag}: icon`, async () => {
      const tag = await strapi.db.query(TAG).findOne({ where: { name: { $eqi: def.tag } }, populate: { icon: { select: ["id"] } } });
      if (!tag || tag.icon) return;
      const file = await upload(strapi, path.join(dir, def.icon));
      await setRelations(strapi, TAG, tag.id, { icon: file.id });
    });
  }
  strapi.log.info("seed: done");
}
