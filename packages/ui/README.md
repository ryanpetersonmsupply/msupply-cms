# @msupply/ui

The Marcone look, kept from the original static library and packaged for the apps.

- `src/themes/marcone.css`: design tokens (colour ramps, semantic layers, type, radius, motion). Scoped to `:root` and `[data-theme="marcone"]`. **Marcone is the default and only theme for now.**
- `src/base.css`, `src/components.css`: reset and the `.mu-*` component classes (buttons, cards, badges, tabs, pills, inputs, dialogs, header, footer).
- `src/styles.css`: the single entry point (`import "@msupply/ui/styles.css"`).
- `src/ThemeProvider.tsx`: applies a brand's theme at runtime: preset, whitelisted token overrides (from `@msupply/shared` `THEME_TOKEN_VARS`), tab title, favicon and robots meta.

Adding a theme later: create `src/themes/<name>.css` scoped to `[data-theme="<name>"]`, import it in `styles.css`, and add the name to `THEME_PRESETS` in `@msupply/shared`. Brands pick it in Strapi.
