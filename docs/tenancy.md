# Verticals, business units and who can see what

A **vertical** is a master category (Appliance, Plumbing). A **business unit** is a Brand (Marcone Appliance Parts, Marcone Plumbing) under exactly one vertical. Admin users are assigned to verticals and/or brands and see only those in the Strapi admin. **A Plumbing admin never sees files, brands or vendors that belong to Appliance**, and the other way round.

## What each collection looks like to a restricted admin
| Collection | Visible when |
|---|---|
| Category (vertical) | it is one of theirs (assigned directly, or the vertical of an assigned brand) |
| Brand (business unit) | assigned directly, or under an assigned vertical |
| Asset | it belongs to at least one of their brands |
| User request | it belongs to one of their brands |
| Tag, Country, Region | always: these are shared lists |
| Vendor | the vendor is tied to one of their brands, or to one of their verticals |
| Brand access, Product, other system types | super admin only |

When creating an **Asset**, the form shows **Category** (the vertical) and **Brands** (each brand is labelled with its vertical, for example `Appliance / Marcone Appliance Parts`, so you always see which vertical a business unit sits under). A restricted admin only sees their own verticals and brands in those pickers. If no vertical is chosen it is filled in from the first brand's vertical when the asset is saved.

## How access is granted
A **Brand access** row (Content Manager > Brand access, super admin only) links an admin user's **email** to:
- **Categories**: verticals (the user gets every brand under them), and/or
- **Brands**: individual business units.

Super admins ignore this and see everything.

To give someone access, as the admin (on the demo, `test@msupply.com`):
1. Settings > Users: invite them with the **Brand Admin** role.
2. Content Manager > Brand access: create a row with their email, and pick the verticals and/or brands. It works from their next click; no new login needed.

To change it later, edit that row. Someone with the role and no row sees no files. Seeding again leaves these rows alone.

## How it is enforced (apps/cms/src/utils/tenancy.ts)
RBAC *conditions* are registered at start-up:
- `asset-in-my-brands`: the asset belongs to one of my brands, or to a vendor of mine (so vendor-owned flyers with no brand are covered)
- `request-is-mine`: the request's brand is one of mine
- `brand-is-mine`: the brand is one of mine
- `category-is-mine`: the vertical is one of mine
- `vendor-is-mine`: the vendor is tied to one of my brands or one of my verticals
- `owned-by-my-brands`, `owned-by-my-category`: older ones, not used by default

Strapi checks an opened or saved row without its relations. A condition that looks through a relation therefore filters lists but refuses the row itself, so these work by row id.

A write guard in the Asset lifecycle also stops a restricted user from saving an asset with none of their brands (unless it is vendor-owned, with a vendor and no brand), and from adding or removing brands they do not manage.

## The Brand Admin role
The seed creates it (`apps/cms/src/seed/brand-admin-role.ts`) when there is none, and never changes it after that. Where the seed is not used (production), make it once by hand under Settings > Administration panel > Roles:

| Content type | Permissions | Condition |
|---|---|---|
| Asset | create, read, update, delete | Asset belongs to one of my brands |
| Brand | read, update | Brand is one of mine |
| Category | read | Vertical (category) is one of mine |
| Tag, without the field Assets | create, read (renaming or deleting one touches every brand, so leave that to super admins) | none |
| User request | read, update | User request for one of my brands |
| Vendor, without the field Assets | create, read, update | Vendor is one of mine |
| Country, Region | read | none |
| Media Library | upload; read and update | none for upload; Is creator for the others |

Media Library files belong to no brand, so people see only the ones they uploaded. Do not grant Brand access, Contact, Product, Site text or system settings.

## Checks
`infra/smoke-test.sh` logs in as both seeded users and checks that Ryan sees and opens only Appliance, and that only the admin can open Brand access.
