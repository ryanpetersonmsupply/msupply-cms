import { describe, expect, it } from "vitest";
import { extractSkus, isPublic, liveStatus, looksLikeSku, normalizeSku, slugify, uniqueSlug, validateThemeTokens, themeCssVars } from "./index";

const NOW = new Date(2026, 11, 17, 12, 0, 0); // 17 Dec 2026, noon

describe("live status", () => {
  it("draft and archived beat dates", () => {
    expect(liveStatus({ status: "draft" }, NOW)).toBe("draft");
    expect(liveStatus({ status: "published", archived: true }, NOW)).toBe("archived");
    expect(liveStatus({ status: "draft", archived: true }, NOW)).toBe("archived");
  });
  it("published with no dates is live", () => {
    expect(liveStatus({ status: "published" }, NOW)).toBe("live");
    expect(isPublic({ status: "published" }, NOW)).toBe(true);
  });
  it("scheduled before the start, expired after the end", () => {
    expect(liveStatus({ status: "published", startDate: "2026-12-18" }, NOW)).toBe("scheduled");
    expect(liveStatus({ status: "published", endDate: "2026-12-16" }, NOW)).toBe("expired");
  });
  it("a bare end date runs through the end of that day", () => {
    expect(liveStatus({ status: "published", endDate: "2026-12-17" }, NOW)).toBe("live");
    expect(liveStatus({ status: "published", endDate: "2026-12-17" }, new Date(2026, 11, 18, 0, 0, 1))).toBe("expired");
  });
  it("start and end window is live inside it", () => {
    expect(liveStatus({ status: "published", startDate: "2026-12-01T00:00:00", endDate: "2027-01-07T23:59:59" }, NOW)).toBe("live");
  });
  it("only live is public", () => {
    for (const s of ["draft", "scheduled", "expired", "archived"] as const) {
      const a = s === "draft" ? { status: "draft" as const } : s === "scheduled" ? { status: "published" as const, startDate: "2027-01-01" } : s === "expired" ? { status: "published" as const, endDate: "2026-01-01" } : { status: "published" as const, archived: true };
      expect(isPublic(a, NOW)).toBe(false);
    }
  });
});

describe("slug", () => {
  it("slugifies", () => {
    expect(slugify("R600a In Stock")).toBe("r600a-in-stock");
    expect(slugify("  Crème Brûlée & Co. ")).toBe("creme-brulee-and-co");
    expect(slugify("")).toBe("");
  });
  it("makes unique slugs", () => {
    const taken = new Set(["spring-flyer", "spring-flyer-2"]);
    expect(uniqueSlug("Spring Flyer", (c) => taken.has(c))).toBe("spring-flyer-3");
    expect(uniqueSlug("New One", (c) => taken.has(c))).toBe("new-one");
  });
});

describe("sku extraction", () => {
  it("finds part numbers and ignores years, phones, zips, dates and small numbers", () => {
    const hits = extractSkus(["Order part 111032 or RP-2345A today. Call 800-555-1212. 2026 prices. ZIP 77002. Qty 12. Ship by 12/17/2026. Size 3/4 and 1.25."]);
    const found = hits.map((h) => h.normalized);
    expect(found).toContain("111032");
    expect(found).toContain("RP2345A");
    expect(found).not.toContain("8005551212");
    expect(found).not.toContain("2026");
    expect(found).not.toContain("77002");
    expect(found).not.toContain("12");
  });
  it("records page numbers and one hit per page", () => {
    const hits = extractSkus(["ABC-123 ABC-123", "nothing here", "ABC-123"]);
    expect(hits.map((h) => h.page)).toEqual([1, 3]);
  });
  it("normalises dashes and case", () => {
    expect(normalizeSku("rp-2345a")).toBe("RP2345A");
    expect(normalizeSku("111 032")).toBe("111032");
  });
  it("recognises SKU-looking queries", () => {
    expect(looksLikeSku("111032")).toBe(true);
    expect(looksLikeSku("RP-2345A")).toBe(true);
    expect(looksLikeSku("faucet repair kit")).toBe(false);
    expect(looksLikeSku("abc")).toBe(false);
  });
});

describe("theme tokens", () => {
  it("accepts whitelisted colours, lengths and fonts", () => {
    const r = validateThemeTokens({ primary: "#D9202C", radius: ".75rem", fontFamily: "Inter, sans-serif", headerBg: "hsl(0 0% 25%)" });
    expect(r.errors).toEqual([]);
    expect(themeCssVars(r.tokens)["--bg-element-primary"]).toBe("#D9202C");
  });
  it("rejects unknown keys and unsafe values", () => {
    const r = validateThemeTokens({ primary: "red; background:url(x)", nope: "#fff", radius: "9999" });
    expect(r.errors.length).toBe(3);
    expect(Object.keys(r.tokens)).toEqual([]);
  });
  it("treats empty as no overrides", () => {
    expect(validateThemeTokens({ primaryText: "#1C1917", link: "#C2410C" }).tokens).toEqual({ primaryText: "#1C1917", link: "#C2410C" });
    expect(themeCssVars({ primaryText: "#1C1917", link: "#C2410C" })).toEqual({ "--text-on-element": "#1C1917", "--text-primary": "#C2410C" });
    expect(validateThemeTokens(null).errors).toEqual([]);
    expect(validateThemeTokens("").tokens).toEqual({});
  });
});
