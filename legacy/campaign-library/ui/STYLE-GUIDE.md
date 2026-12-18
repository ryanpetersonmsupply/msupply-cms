# Marcone UI: style guide

A small, dependency-free, light-theme design system distilled from the myMarcone home and product pages. Plain CSS, so it works with no build tools, from a double-clicked file or on Netlify Drop.

## Start a new Marcone app

1. Copy the `ui/` folder into the new project.
2. In `<head>`:
   ```html
   <link rel="stylesheet" href="ui/marcone-ui.css">
   ```
3. Use the page skeleton: `.mu-header`, a `.container` with your content, `.mu-footer`.
4. Open `ui/styleguide.html` to see every token and component.

## Files

| File | Purpose |
|---|---|
| `tokens.css` | Colour ramps, semantic layers (light theme only), type sizes, radii, layout, motion. **Edit brand decisions here only.** |
| `base.css` | Reset, typography classes, `.container`, `.stack`, `.cluster`, cascade-in animation |
| `components.css` | `.mu-*` components: header, footer, button, fields, badge, chip, card, alert, dialog, tabs, skeleton, toast, filter group |
| `marcone-ui.css` | Single entry point (imports Public Sans and the three files above) |
| `styleguide.html` | Living reference |

## The philosophy (what to preserve)

1. **Semantic tokens, never raw colours.** Components use `--text-*`, `--bg-surface-*`, `--bg-element-*`, `--border-*`. Raw ramps (`--color-brand-600`) exist only to define those layers. 
2. **Marcone red and black.** A grey nav bar (`--bg-header`, #404040) carrying the white-and-red logo, dark circular icon buttons (#262626) and an optional red alert bar (#C93240); white content surfaces with near-black text (`--color-ink`); **Marcone red** (`--color-brand-600`, the logo red) for primary buttons, links, focus rings and selected states. Black is used for emphasis (`.mu-btn--dark`, `.mu-badge--dark`). Yellow/green status colours are reserved for meaning.
3. **Pill-shaped controls.** Buttons and search are fully rounded (`rounded-full` in the source). Cards use a 12px radius, image corners 20px, text fields 8px.
4. **Generous chrome.** An optional red alert bar over a grey nav bar (logo left, icon buttons right), content in a container up to **1800px** with **16px** gutters on mobile and **64px** from 768px up. Footer is small and muted.
5. **Inter** (the source shell's body font), loaded from Google Fonts, then Raleway and system fonts as fallbacks. Small, confident labels (`.label`, `.label-sm`) over decoration. To self-host, add Inter `.woff2` files and `@font-face` rules in `marcone-ui.css` in place of the Google import.
6. **One control height.** Every standalone control (`.mu-btn`, `.mu-input`, `.mu-select`, the search field, `.mu-tabs` toggles, `.mu-pill`) is `--control-height` tall (2.75rem), so rows of mixed controls line up. Smaller `.mu-btn--sm` / `.mu-btn--lg` exist for tight spaces such as cards.
7. **Gentle motion.** Elements rise 6px and fade in over 0.2s with `cubic-bezier(0, 0, .58, 1)`; stagger by 40ms. Everything is disabled for `prefers-reduced-motion`.
8. **Accessible by default.** 2px focus ring in `--border-focus`, 16px form text (no iOS zoom), visible labels, native `<dialog>`.

Header: `.mu-alertbar` is the optional red announcement bar (add `.mu-alertbar--fixed`, as a direct child of `<body>`, to pin it to the top of the window on desktop only) (`.mu-alertbar__inner` > `.mu-alertbar__text` + optional `.mu-alertbar__btn` black pill). `.mu-header` is the grey nav bar: `.mu-header__brand` (logo) on the left and, on the right, `.mu-social` (`<nav class="mu-header__side mu-header__side--end mu-social">` containing `<a>` + inline `<svg>`): dark circles with white outline icons.

## Using the components

```html
<button class="mu-btn">Primary</button>
<button class="mu-btn mu-btn--outline mu-btn--sm">Small outline</button>

<div class="mu-field"><label class="mu-label" for="x">Name</label><input id="x" class="mu-input"></div>

<span class="mu-badge mu-badge--primary">Flyer</span>

<article class="mu-card">
  <div class="mu-card__media"></div>
  <div class="mu-card__body"><h3 class="heading-sm">Title</h3></div>
  <div class="mu-card__footer"><button class="mu-btn mu-btn--sm">Open</button></div>
</article>
```

Typography classes: `.display`, `.heading-lg`, `.heading`, `.heading-sm`, `.paragraph-lg`, `.paragraph`, `.paragraph-sm`, `.label`, `.label-sm`, plus `.text-dim`, `.text-primary`, `.mono`.

## Known gaps (reconstructed, not sourced)

The CSS supplied held only the generic token layer. The stylesheet defining the source's `display-sm`, `heading-xs`, `paragraph-sm`, `label-sm` and `muted-accent` classes, and `logo.svg`, were not included. Therefore:

- The **type scale** (`--text-size-*` in `tokens.css`) is a reasonable reconstruction. Replace with the real values when available.
- **Brand red:** the source CSS only had an indigo brand ramp. `--color-brand-600` is now the exact red from `logo.svg` (#D9202C); the other shades are generated around it.
- The **header** colours (nav grey #404040, circle buttons #262626, alert red #C93240, black pill #1C1917) were sampled from a screenshot of the myMarcone header. The alert red is slightly different from the logo red (#D9202C).
- The **logo** is `logo.svg` (white wordmark, red "m"), used at the source's sizes: `h-7` (28px) on mobile, `h-8` (32px) from 768px.
- The source also contains an alternate theme (`[data-stylus-theme-root]`) with a black primary button and blue accents. It is not applied on the supplied pages, so it is not included here.
- Font Awesome 7 is referenced in the source; this library uses inline SVG icons instead (no font dependency).
