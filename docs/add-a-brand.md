# Add a brand (business unit)

No code change is needed.

1. Strapi admin > **Brand > Create new entry**: name, slug (used in the URL: `/brand/<slug>`), display name, tagline, siteTitle, logo and favicon.
2. **Theme**: `themePreset` is `marcone` (the only preset for now). Optional `themeTokens` JSON overrides, for example `{ "primary": "#0B5FA5", "headerBg": "#102A43" }`. Allowed keys: primary, primaryHover, primaryText (text on primary buttons), link (brand-coloured text on white), accent, surface, surfaceDim, text, headerBg, headerText, radius, radiusLarge, fontFamily (validated; anything else is ignored). Check contrast before saving: white header text and button text need 4.5:1, the logo drawn for dark backgrounds needs 3:1 against headerBg. A light brand colour (orange, yellow) usually needs `primaryText` set to a dark colour and a deeper `link` colour.
3. **Tags**: the tags to feature as quick filters. **Attribute items**: info rows (text, list, link or badge) rendered on the brand page.
4. Decide **Show archived** (adds an Archived filter) and **Noindex** (hide from search engines; on by default). Optionally list **Hostnames** if the brand has its own domain.
5. Give people access: create **Brand access** rows (admin email + brands) and make sure they have the Brand Admin role (`docs/tenancy.md`).
6. Upload assets and select the new brand on them.

## Adding a new theme later
Create `packages/ui/src/themes/<name>.css` scoped to `[data-theme="<name>"]`, import it in `packages/ui/src/styles.css`, add the name to `THEME_PRESETS` in `packages/shared/src/theme.ts` and to the `themePreset` enumeration in `apps/cms/src/api/brand/content-types/brand/schema.json`.
