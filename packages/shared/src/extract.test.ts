import { describe, expect, it } from "vitest";
import { extractKeywords, extractMeasurePhrases, findMentions, mergeKeywords, normalizeText, parseFilename } from "./index";

describe("extract", () => {
  it("normalises measurements so 4ft, 4 ft and 4-ft match", () => {
    expect(normalizeText("4 ft Drain Hose")).toBe("4ft drain hose");
    expect(normalizeText("4-ft drain hose")).toBe("4ft drain hose");
    expect(normalizeText('4" drain hose')).toBe("4in drain hose");
  });
  it("finds measurement phrases", () => {
    const text = "Includes a 4ft drain hose and a 50 gallon electric water heater.\nAlso 6 ft braided supply line for the sink.";
    expect(extractMeasurePhrases([text])).toEqual(expect.arrayContaining(["4ft drain hose", "50gal electric water heater", "6ft braided supply line"]));
  });
  it("keeps repeated phrases and merges without repeats", () => {
    const kws = extractKeywords(["Press fittings for copper.\nPress fittings for PEX.\nPress fittings sizes"]);
    expect(kws).toContain("press fittings");
    expect(mergeKeywords(["4 ft drain hose"], ["4ft drain hose", "press fittings"])).toEqual(["4 ft drain hose", "press fittings"]);
  });
  it("reads file names", () => {
    const f = parseFilename("2026 GE Electric Water Heater Product Guide.pdf");
    expect(f).toMatchObject({ displayName: "2026 GE Electric Water Heater Product Guide", year: 2026, type: "Product Guide", slug: "2026-ge-electric-water-heater-product-guide" });
    expect(parseFilename("WB Press Fittings Brochure.pdf").type).toBe("Brochure");
  });
  it("finds names and aliases in text", () => {
    const found = findMentions("WB Press Fittings Brochure", [{ name: "Wolverine Brass", aliases: ["WB"] }, { name: "Plumbmaster" }]);
    expect(found.map((f) => f.name)).toEqual(["Wolverine Brass"]);
  });
});