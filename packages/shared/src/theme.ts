// Brand theme options. Each Brand in Strapi has a `themePreset` (today only "marcone") and an optional `theme` group (one color
// field each, see apps/cms/src/components/brand/theme.json), a small whitelist of overrides applied as CSS variables on top of the preset. Whitelisting keeps a typo or a hostile value from
// breaking the page, and it is the list that maps onto design tokens / Figma variables.

// "msupply" is the root theme (home, vertical and vendor pages); brands pick their own, today "marcone".
export const THEME_PRESETS = ["marcone", "msupply"] as const;
export type ThemePreset = (typeof THEME_PRESETS)[number];
export const DEFAULT_THEME_PRESET: ThemePreset = "marcone";

/** token key -> CSS custom property it overrides (defined in packages/ui/src/themes/marcone.css) */
export const THEME_TOKEN_VARS = {
  primary: "--bg-element-primary",
  primaryHover: "--bg-element-primary-darker",
  /** text on primary buttons and pressed pills: white by default; dark when the brand colour is too light for white text */
  primaryText: "--text-on-element",
  /** brand-coloured text on white (links, .text-primary); set it when the brand colour itself is too light as text */
  link: "--text-primary",
  accent: "--accent-1",
  surface: "--bg-surface-default",
  surfaceDim: "--bg-surface-dim",
  text: "--text-default",
  headerBg: "--bg-header",
  headerText: "--text-on-header",
  radius: "--radius-md",
  radiusLarge: "--radius-lg",
  fontFamily: "--font-sans",
} as const;

export type ThemeTokenKey = keyof typeof THEME_TOKEN_VARS;
export type BrandThemeTokens = Partial<Record<ThemeTokenKey, string>>;

// Only plain colour / length / font-stack values are accepted.
const COLOR = /^(#[0-9a-fA-F]{3,8}|(?:rgb|rgba|hsl|hsla)\(\s*[-0-9.,%\s/]+\))$/;
const LENGTH = /^(\d+(\.\d+)?|\.\d+)(px|rem|em|%)$/;
const FONT = /^[A-Za-z0-9 ,'"_-]{1,200}$/;

const VALIDATORS: Record<ThemeTokenKey, RegExp> = {
  primary: COLOR, primaryHover: COLOR, primaryText: COLOR, link: COLOR, accent: COLOR, surface: COLOR, surfaceDim: COLOR, text: COLOR,
  headerBg: COLOR, headerText: COLOR, radius: LENGTH, radiusLarge: LENGTH, fontFamily: FONT,
};

export interface ThemeValidation {
  tokens: BrandThemeTokens; // only the valid entries
  errors: string[];
}

export function validateThemeTokens(input: unknown): ThemeValidation {
  const tokens: BrandThemeTokens = {};
  const errors: string[] = [];
  if (input == null || input === "") return { tokens, errors };
  if (typeof input !== "object" || Array.isArray(input)) return { tokens, errors: ["theme must be an object"] };
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (!(k in THEME_TOKEN_VARS)) { errors.push(`Unknown theme token "${k}"`); continue; }
    if (typeof v !== "string" || !VALIDATORS[k as ThemeTokenKey].test(v.trim())) { errors.push(`Invalid value for "${k}"`); continue; }
    tokens[k as ThemeTokenKey] = v.trim();
  }
  return { tokens, errors };
}

/** CSS custom properties (name -> value) for a set of validated tokens. */
export function themeCssVars(tokens: BrandThemeTokens): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [k, v] of Object.entries(tokens)) {
    const name = THEME_TOKEN_VARS[k as ThemeTokenKey];
    if (name && v) vars[name] = v;
  }
  return vars;
}

export function isThemePreset(s: string): s is ThemePreset {
  return (THEME_PRESETS as readonly string[]).includes(s);
}

// ---- brand page attributes (the info block each brand page renders) ----
export const ATTRIBUTE_KINDS = ["text", "list", "link", "badge"] as const;
export type AttributeKind = (typeof ATTRIBUTE_KINDS)[number];

export interface BrandAttribute {
  key: string;
  label: string;
  value: string; // list kind: comma-separated; link kind: https URL
  kind: AttributeKind;
  sortOrder?: number;
}

export function parseAttributeList(a: BrandAttribute): string[] {
  return String(a.value ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

export function isSafeHttpUrl(u: string): boolean {
  try { const p = new URL(u); return p.protocol === "https:" || p.protocol === "http:"; } catch { return false; }
}
