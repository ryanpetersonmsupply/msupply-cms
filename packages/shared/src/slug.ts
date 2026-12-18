/** URL slug: lowercase letters, numbers and single dashes. "R600a In Stock" -> "r600a-in-stock". */
export function slugify(input: string): string {
  return String(input ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100)
    .replace(/-+$/g, "");
}

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isValidSlug(s: string): boolean {
  return SLUG_PATTERN.test(s);
}

/** Returns `base`, or `base-2`, `base-3`... the first one `exists` says is free. */
export function uniqueSlug(base: string, exists: (candidate: string) => boolean): string {
  const root = slugify(base) || "item";
  if (!exists(root)) return root;
  for (let n = 2; n < 10000; n++) {
    const candidate = `${root}-${n}`;
    if (!exists(candidate)) return candidate;
  }
  return `${root}-${Date.now()}`;
}
