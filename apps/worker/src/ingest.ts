// Ingest script: reads PDFs and writes ready-to-seed library entries.
//
//   docker compose run --rm --no-deps -v "$PWD/seed:/seed" -v "$PWD/inbox:/inbox" --entrypoint node worker dist/ingest.js /inbox [options]
//
// For every PDF it looks at three things and puts what it finds in the entry's JSON:
//   1. the FILE NAME   -> display name, slug, year, kind of document (Brochure, Flyer, Product Guide ...)
//   2. the PDF METADATA -> title, author, subject, keywords, created date, page count (pdfinfo)
//   3. the TEXT          -> product phrases such as "4ft drain hose", repeated phrases, part numbers, and which known
//                           brands or vendors (seed/brands.json) are mentioned
// The entry is added to seed/<folder>/manifest.json (and the PDF copied to seed/<folder>/pdfs/). Seeding it
// (`docker compose run --rm seed`, or an empty database on first start) loads it with its `keywords`; the library then
// searches them like any other field. Files uploaded by hand in the Strapi admin get the same text and phrase extraction
// from the worker automatically.
//
// Options:  --seed DIR (default /seed)   --folder NAME   --brand a,b   --vendor "GE Plumbing,Whirlpool"
//           --category plumbing          --tags "Flyer,Sales"   --dry-run (print only)
import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { extractKeywords, extractSkus, findMentions, mergeKeywords, parseFilename, slugify } from "@msupply/shared";

const run = promisify(execFile);

interface Known { name: string; slug: string; aliases?: string[]; category?: string; brand?: string }

function parseArgs(argv: string[]) {
  const files: string[] = [];
  const opt: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") opt.dry = true;
    else if (a.startsWith("--")) opt[a.slice(2)] = argv[++i] ?? "";
    else files.push(a);
  }
  return { files, opt };
}

async function listPdfs(inputs: string[]): Promise<string[]> {
  const out: string[] = [];
  for (const p of inputs) {
    const st = await fs.stat(p);
    if (st.isDirectory()) {
      for (const f of (await fs.readdir(p)).sort()) if (/\.pdf$/i.test(f)) out.push(path.join(p, f));
    } else if (/\.pdf$/i.test(p)) out.push(p);
  }
  return out;
}

async function pdfMeta(file: string) {
  const { stdout } = await run("pdfinfo", ["-enc", "UTF-8", file], { maxBuffer: 10 * 1024 * 1024 });
  const get = (k: string) => new RegExp(`^${k}:\\s+(.*)$`, "m").exec(stdout)?.[1]?.trim() || null;
  return {
    title: get("Title"), author: get("Author"), subject: get("Subject"), keywords: get("Keywords"), creator: get("Creator"),
    created: get("CreationDate"), pages: Number(get("Pages") ?? 0),
  };
}

async function pdfPages(file: string, pages: number): Promise<string[]> {
  const { stdout } = await run("pdftotext", ["-layout", "-enc", "UTF-8", file, "-"], { maxBuffer: 512 * 1024 * 1024 });
  const parts = stdout.split("\f");
  return Array.from({ length: pages }, (_, i) => (parts[i] ?? "").replace(/\u0000/g, "").replace(/[ \t]+/g, " ").trim());
}

async function readKnown(seedDir: string): Promise<{ brands: Known[]; vendors: Known[] }> {
  try {
    const j = JSON.parse(await fs.readFile(path.join(seedDir, "brands.json"), "utf8"));
    return {
      brands: (j.brands ?? []).map((b: any) => ({ name: b.displayName || b.name, slug: b.slug, aliases: b.aliases, category: b.category })),
      vendors: (j.vendors ?? []).map((v: any) => ({ name: v.name, slug: slugify(v.name), aliases: v.aliases, category: v.category, brand: v.brand })),
    };
  } catch { return { brands: [], vendors: [] }; }
}

const list = (v: unknown): string[] => (typeof v === "string" ? v.split(",").map((s) => s.trim()).filter(Boolean) : []);

async function main() {
  const { files, opt } = parseArgs(process.argv.slice(2));
  if (!files.length) { console.error('Usage: node dist/ingest.js <pdf or folder>... [--brand a,b] [--vendor "A,B"] [--category c] [--tags "T,U"] [--folder F] [--seed DIR] [--dry-run]'); process.exit(1); }
  const seedDir = String(opt.seed || "/seed");
  const known = await readKnown(seedDir);
  const pdfs = await listPdfs(files);
  if (!pdfs.length) { console.error("No PDF files found."); process.exit(1); }

  const results: any[] = [];
  for (const file of pdfs) {
    const name = path.basename(file);
    const info = parseFilename(name);
    const meta = await pdfMeta(file);
    const pages = await pdfPages(file, Math.max(1, meta.pages));

    // who is it for? explicit options win; otherwise look for known names in the file name, metadata and first page
    const hay = [name, meta.title, meta.author, meta.subject, pages[0]?.slice(0, 3000)].filter(Boolean).join(" ");
    const brandSlugs = opt.brand ? list(opt.brand) : findMentions(hay, known.brands).map((b) => b.slug);
    const vendorNames = opt.vendor ? list(opt.vendor) : findMentions(hay, known.vendors).map((v) => v.name);
    const category = String(opt.category || "") || known.brands.find((b) => brandSlugs.includes(b.slug))?.category || known.vendors.find((v) => vendorNames.includes(v.name))?.category || null;

    const metaKeywords = (meta.keywords ?? "").split(/[;,]/).map((s) => s.trim()).filter(Boolean);
    const keywords = mergeKeywords(metaKeywords, extractKeywords(pages));
    const skus = [...new Map(extractSkus(pages).map((h) => [h.normalized, h.sku] as [string, string])).values()];

    const slug = info.slug || slugify(path.basename(name, path.extname(name)));
    const item: Record<string, unknown> = {
      slug, displayName: info.displayName, description: meta.subject, kind: "pdf",
      ...(category ? { category } : {}), brands: brandSlugs, vendors: vendorNames,
      regions: [], tags: opt.tags ? list(opt.tags) : info.type ? [info.type] : [], startDate: null, endDate: null, archived: false,
      pdf: `pdfs/${slug}.pdf`, keywords,
      extracted: {
        source: name, pages: meta.pages, title: meta.title, author: meta.author, subject: meta.subject, created: meta.created, creator: meta.creator,
        year: info.year, partNumbers: skus.length, samplePartNumbers: skus.slice(0, 15),
      },
    };
    results.push(item);

    if (!opt.dry) {
      const folder = String(opt.folder || "") || brandSlugs[0] || slugify(vendorNames[0] ?? "") || "inbox";
      const dir = path.join(seedDir, folder);
      await fs.mkdir(path.join(dir, "pdfs"), { recursive: true });
      await fs.copyFile(file, path.join(dir, "pdfs", `${slug}.pdf`));
      const mf = path.join(dir, "manifest.json");
      let manifest: any = { items: [] };
      try { manifest = JSON.parse(await fs.readFile(mf, "utf8")); } catch { /* new manifest */ }
      manifest.items = Array.isArray(manifest.items) ? manifest.items : [];
      const at = manifest.items.findIndex((x: any) => x.slug === slug);
      if (at >= 0) manifest.items[at] = { ...manifest.items[at], ...item, keywords: mergeKeywords(manifest.items[at].keywords, keywords) };
      else manifest.items.push(item);
      await fs.writeFile(mf, JSON.stringify(manifest, null, 2) + "\n");
      console.error(`ingest: ${name} -> ${path.join(folder, "manifest.json")} (${keywords.length} keywords, ${skus.length} part numbers)`);
    }
  }
  console.log(JSON.stringify(results, null, 2));
}

main().catch((err) => { console.error(`ingest failed: ${(err as Error).message}`); process.exit(1); });
