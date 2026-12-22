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
| Vendor, Asset type | the vendor is tied to one of their brands, or to one of their verticals |
| Brand access, Product, other system types | super admin only |

When creating an **Asset**, the form shows **Category** (the vertical) and **Brands** (each brand is labelled with its vertical, for example `Appliance / Marcone Appliance Parts`, so you always see which vertical a business unit sits under). A restricted admin only sees their own verticals and brands in those pickers. If no vertical is chosen it is filled in from the first brand's vertical when the asset is saved.

## How access is granted
A **Brand access** row (Content Manager > Brand access, super admin only) links an admin user's **email** to:
- **Categories**: verticals (the user gets every brand under them), and/or
- **Brands**: individual business units.

Super admins ignore this and see everything.

## How it is enforced (apps/cms/src/utils/tenancy.ts)
Five RBAC *conditions* are registered at start-up:
- `asset-in-my-brands`: the asset belongs to one of my brands, or to a vendor of mine (so vendor-owned flyers with no brand are covered)
- `owned-by-my-brands`: the row's brand is one of mine (User request)
- `brand-is-mine`: the brand is one of mine
- `category-is-mine`: the vertical is one of mine
- `vendor-is-mine`: the vendor is tied to one of my brands or one of my verticals
- `owned-by-my-category`: the row's vertical is one of mine (Asset type)

A write guard in the Asset lifecycle also stops a restricted user from saving an asset with none of their brands (unless it is vendor-owned, with a vendor and no brand), and from removing brands they do not manage.

## One-time setup in the admin
1. Settings > Administration panel > Roles: create **Brand Admin**.
2. Grant the permissions below, adding the named condition to each:

| Content type | Permissions | Condition |
|---|---|---|
| Asset | create, read, update, delete | Asset belongs to one of my brands |
| Brand | read, update | Brand is one of mine |
| Category | read | Vertical (category) is one of mine |
| Tag | create, read (renaming or deleting one touches every brand, so leave that to super admins) | none |
| User request | read, update | Owned by one of my brands |
| Vendor | create, read, update | Vendor is one of mine |
| Asset type | create, read, update | Belongs to one of my verticals |
| Country, Region | read | none |
| Media Library | read, create, update | none |

3. Do not grant Brand access, Product or system settings.
4. Create each person as an admin user with the Brand Admin role, then add their **Brand access** row (email, plus verticals and/or brands).

## Spike: verify first (about 20 minutes)
This is the least standard part of Strapi, so prove it before relying on it.
1. As a Plumbing-only user: the Asset, Brand, Category, Vendor, Asset type and User request lists show nothing from Appliance; opening an Appliance row by URL is refused.
2. As that user, create an asset: the pickers offer only Plumbing items; saving with only an Appliance brand fails.
3. As a user assigned to both verticals: both appear; an asset shared by two brands is editable by either user but neither can remove the other's brand.
4. As super admin: everything is visible.
5. Check the relation pickers on the Asset form, not only the list views.

If the conditions do not apply to list views or relation pickers in your Strapi version, the fallback is a small admin plugin that filters and enforces by vertical and brand. The data model does not change.