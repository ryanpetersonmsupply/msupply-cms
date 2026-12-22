import { describe, expect, it } from "vitest";
import { formatLibraryDate, libraryDate } from "./index";

describe("library dates", () => {
  it("reads a time with no zone on the library's clock, daylight saving included", () => {
    expect(libraryDate("2026-11-06T00:00:00")?.toISOString()).toBe("2026-11-06T05:00:00.000Z");
    expect(libraryDate("2026-06-01T00:00:00")?.toISOString()).toBe("2026-06-01T04:00:00.000Z");
    expect(libraryDate("2026-11-01T00:00:00")?.toISOString()).toBe("2026-11-01T04:00:00.000Z"); // the day the clocks change
    expect(libraryDate("2026-12-31", true)?.toISOString()).toBe("2027-01-01T04:59:59.000Z");
  });
  it("keeps a time that names its zone, and nothing for nothing", () => {
    expect(libraryDate("2026-11-06T05:00:00.000Z")?.toISOString()).toBe("2026-11-06T05:00:00.000Z");
    expect(libraryDate(null)).toBeNull();
    expect(libraryDate("soon")).toBeNull();
  });
  it("shows the day that was written, wherever the visitor is", () => {
    for (const day of ["2026-11-06", "2026-06-01", "2026-11-01", "2027-01-07"]) {
      const want = new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "short", day: "numeric" });
      expect(formatLibraryDate(day, "en-US")).toBe(want);
      expect(formatLibraryDate(libraryDate(`${day}T00:00:00`)!.toISOString(), "en-US")).toBe(want);
      expect(formatLibraryDate(libraryDate(`${day}T23:59:59`)!.toISOString(), "en-US")).toBe(want);
    }
  });
});
