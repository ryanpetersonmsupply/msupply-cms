// The web app has no wording of its own: every key it asks for must be in seed/site-text.json, and every key there must be used.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../../..");
const { sections } = JSON.parse(fs.readFileSync(path.join(root, "seed/site-text.json"), "utf8")) as { sections: { texts: { key: string }[] }[] };
const keys = sections.flatMap((s) => s.texts.map((t) => t.key));

const web = path.join(root, "apps/web/src");
const source = (fs.readdirSync(web, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f) && f !== "text.tsx").map((f) => fs.readFileSync(path.join(web, f), "utf8")).join("\n");
const all = (re: RegExp) => [...source.matchAll(re)].map((m) => m[1]);

describe("site text", () => {
  it("has no key twice", () => expect(new Set(keys).size).toBe(keys.length));

  it("has every key the site asks for", () => {
    const asked = [...all(/\bt\("([\w.]+)"/g), ...all(/\btn\("([\w.]+)"/g).flatMap((k) => [`${k}.one`, `${k}.other`])];
    expect(asked.length).toBeGreaterThan(50);
    expect(asked.filter((k) => !keys.includes(k))).toEqual([]);
  });

  it("has no key the site never uses", () => {
    expect(keys.filter((k) => !source.includes(`"${k}"`) && !source.includes(`"${k.replace(/\.(one|other)$/, "")}"`))).toEqual([]);
  });
});
