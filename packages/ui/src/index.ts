// Components are plain CSS classes (see components.css: .mu-btn, .mu-card, .mu-badge ...). This entry exports the
// theme runtime. Import the stylesheet once in the app:  import "@msupply/ui/styles.css";
export { ThemeProvider, useTheme, DEFAULT_THEME } from "./ThemeProvider";
export type { ThemeConfig } from "./ThemeProvider";
