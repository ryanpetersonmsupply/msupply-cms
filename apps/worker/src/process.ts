import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import sharp from "sharp";
import { extractKeywords, extractSkus, mergeKeywords } from "@msupply/shared";
import { config } from "./config";
import { pool } from "./db";
import { downloadTo, publicUrl, putObject } from "./s3";

const run = promisify(execFile);
const pad = (n: number) => String(n).padStart(4, "0");

export interface ProcessPdfJob {
  assetId: number;
  versionNumber: number;
  fileKey: string;
  bucket: string;
}

async function pdfInfo(file: string): Promise<{ pages: number; width: number; height: number }> {
  const { stdout } = await run("pdfinfo", [file], { maxBuffer: 10 * 1024 * 1024 });
  const pages = Number(/^Pages:\s+(\d+)/m.exec(stdout)?.[1] ?? 0);
  const size = /^Page size:\s+([\d.]+) x ([\d.]+)/m.exec(stdout);
  const w = Number(size?.[1] ?? 612), h = Number(size?.[2] ?? 792);
  if (!pages) throw new Error("not a readable PDF (no pages)");
  return { pages, width: w, height: h };
}

/** Text of every page (pdftotext separates pages with a form feed). */
async function pageTexts(file: string, pages: number): Promise<string[]> {
  const { stdout } = await run("pdftotext", ["-layout", "-enc", "UTF-8", file, "-"], { maxBuffer: 512 * 1024 * 1024 });
  const parts = stdout.split("\f");
  const out: string[] = [];
  for (let i = 0; i < pages; i++) out.push((parts[i] ?? "").replace(/\u0000/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, config.maxTextCharsPerPage));
  return out;
}

async function renderPage(file: string, page: number, tmp: string): Promise<Buffer> {
  const base = path.join(tmp, `p${page}`);
  await run("pdftoppm", ["-f", String(page), "-l", String(page), "-scale-to-x", String(config.render.pageWidth), "-scale-to-y", "-1", "-png", "-singlefile", file, base], { maxBuffer: 64 * 1024 * 1024 });
  const png = await fs.readFile(`${base}.png`);
  await fs.rm(`${base}.png`, { force: true });
  return png;
}

async function pool_<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    for (;;) { const i = next++; if (i >= items.length) return; results[i] = await fn(items[i]); }
  }));
  return results;
}

export async function processPdf(job: ProcessPdfJob): Promise<void> {
  const { assetId, versionNumber, fileKey } = job;
  const prefix = `assets/${assetId}/v${versionNumber}`;
  const tmp = path.join(config.tmpDir, `a${assetId}-v${versionNumber}`);
  await fs.mkdir(tmp, { recursive: true });
  const file = path.join(tmp, "source.pdf");

  // processing state lives on the asset row; a job that was superseded by a newer upload leaves it alone
  const setState = (sql: string, params: unknown[]) => pool.query(`UPDATE assets SET ${sql} WHERE id = $${params.length + 1} AND pdf_version = $${params.length + 2}`, [...params, assetId, versionNumber]);

  try {
    await setState("processing_status = 'processing', pages_done = 0, processing_error = NULL", []);
    await downloadTo(fileKey, file);

    const info = await pdfInfo(file);
    const pageHeightRatio = info.height / info.width;
    const width = config.render.pageWidth, height = Math.round(width * pageHeightRatio);

    // 1. text + part numbers (stored so search never opens the PDF)
    const texts = await pageTexts(file, info.pages);
    await pool.query("DELETE FROM lib_page_text WHERE asset_id = $1 AND version_number = $2", [assetId, versionNumber]);
    await pool.query("DELETE FROM lib_sku WHERE asset_id = $1 AND version_number = $2", [assetId, versionNumber]);
    for (let i = 0; i < texts.length; i += 200) {
      const chunk = texts.slice(i, i + 200);
      const values: unknown[] = [];
      const rows = chunk.map((t, j) => { values.push(assetId, versionNumber, i + j + 1, t); const b = j * 4; return `($${b + 1},$${b + 2},$${b + 3},$${b + 4})`; });
      await pool.query(`INSERT INTO lib_page_text (asset_id, version_number, page_number, text) VALUES ${rows.join(",")} ON CONFLICT DO NOTHING`, values);
    }
    const skuHits = extractSkus(texts);
    for (let i = 0; i < skuHits.length; i += 500) {
      const chunk = skuHits.slice(i, i + 500);
      const values: unknown[] = [];
      const rows = chunk.map((h, j) => { values.push(assetId, versionNumber, h.page, h.sku, h.normalized); const b = j * 5; return `($${b + 1},$${b + 2},$${b + 3},$${b + 4},$${b + 5})`; });
      await pool.query(`INSERT INTO lib_sku (asset_id, version_number, page_number, sku, normalized) VALUES ${rows.join(",")} ON CONFLICT DO NOTHING`, values);
    }

    // 2. page images: WebP display size and a small thumbnail per page; cover from page 1
    let done = 0;
    const pages = Array.from({ length: info.pages }, (_, i) => i + 1);
    await pool_(pages, config.render.concurrency, async (n) => {
      const png = await renderPage(file, n, tmp);
      const page = await sharp(png).resize({ width, withoutEnlargement: true }).webp({ quality: config.render.quality }).toBuffer();
      const thumb = await sharp(png).resize({ width: config.render.thumbWidth }).webp({ quality: 60 }).toBuffer();
      await putObject(`${prefix}/pages/${pad(n)}.webp`, page, "image/webp");
      await putObject(`${prefix}/thumbs/${pad(n)}.webp`, thumb, "image/webp");
      if (n === 1) {
        const cover = await sharp(png).resize({ width: config.render.coverWidth }).jpeg({ quality: 82 }).toBuffer();
        await putObject(`${prefix}/cover.jpg`, cover, "image/jpeg");
      }
      done++;
      if (done % 10 === 0 || done === info.pages) await setState("pages_done = $1", [done]);
    });

    // 3. publish this version on the asset (unless a newer upload has already replaced it), then drop older text and part numbers
    const uniqueSkus = [...new Map(skuHits.map((h): [string, string] => [h.normalized, h.sku])).values()].slice(0, 500);
    // product phrases from the text ("4ft drain hose"): added to whatever keywords the asset already has, never replacing them
    const have = await pool.query("SELECT keywords FROM assets WHERE id = $1", [assetId]);
    const keywords = mergeKeywords(have.rows[0]?.keywords, extractKeywords(texts));
    const pub = await pool.query(
      `UPDATE assets SET processing_status = 'done', pages_done = $1, page_count = $1, page_width = $2, page_height = $3, storage_prefix = $4,
              processing_error = NULL, current_version_number = $5, cover_url = $6, skus = $7::jsonb, keywords = $9::jsonb
        WHERE id = $8 AND pdf_version = $5`,
      [info.pages, width, height, prefix, versionNumber, publicUrl(`${prefix}/cover.jpg`), JSON.stringify(uniqueSkus), assetId, JSON.stringify(keywords)],
    );
    if (!pub.rowCount) { console.log(`[worker] asset ${assetId} v${versionNumber} was replaced by a newer upload; not published`); return; }
    await pool.query("DELETE FROM lib_page_text WHERE asset_id = $1 AND version_number <> $2", [assetId, versionNumber]);
    await pool.query("DELETE FROM lib_sku WHERE asset_id = $1 AND version_number <> $2", [assetId, versionNumber]);
    console.log(`[worker] asset ${assetId} v${versionNumber}: ${info.pages} pages, ${skuHits.length} part numbers, ${keywords.length} keywords`);
  } catch (err) {
    const msg = (err as Error).message || String(err);
    console.error(`[worker] asset ${assetId} v${versionNumber} failed: ${msg}`);
    await setState("processing_status = 'failed', processing_error = $1", [msg.slice(0, 2000)]).catch(() => undefined);
    throw err; // lets pg-boss retry
  } finally {
    await fs.rm(tmp, { recursive: true, force: true }).catch(() => undefined);
  }
}
