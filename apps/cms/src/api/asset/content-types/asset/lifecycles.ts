import { liveStatus, isValidSlug, slugify } from "@msupply/shared";
import { assertBrandWrite } from "../../../../utils/tenancy";
import { enqueueProcessPdf } from "../../../../utils/queue";
import { isPostgres } from "../../../../utils/db";

const ASSET = "api::asset.asset";
// Strapi exposes itself as a global; read it lazily so this file can be loaded before it exists.
const S = (): any => (globalThis as any).strapi;

/** true when the incoming vendors value names at least one vendor (an array, or a connect/set object) */
function hasVendors(v: any): boolean {
  if (Array.isArray(v)) return v.length > 0;
  if (v && typeof v === "object") return !!((v.set?.length) || (v.connect?.length));
  return false;
}

async function currentBrandIds(where: any): Promise<number[]> {
  if (!where?.id && !where?.documentId) return [];
  const row = await S().db.query(ASSET).findOne({ where, populate: { brands: { select: ["id"] } } });
  return (row?.brands ?? []).map((b: any) => b.id);
}

/**
 * After any save: keep liveStatus right (raw update, so no lifecycle recursion), and when the asset has a PDF that has not
 * been processed yet, give it the next version number and queue the worker. The processing state (queued, processing,
 * done, failed, pages done, where the page images are) lives on the asset itself.
 */
async function afterSave(result: any) {
  const row = await S().db.query(ASSET).findOne({ where: { id: result.id }, populate: { pdf: true } });
  if (!row) return;
  const next = liveStatus({ status: row.publishStatus, startDate: row.startDate, endDate: row.endDate, archived: row.archived });
  if (next !== row.liveStatus) await S().db.connection("assets").where({ id: row.id }).update({ live_status: next });

  await queuePdf(row);
  await syncVertical(row.id); // last, because it saves the asset again (which runs this hook once more)
}

/** An asset always shows its vertical (Appliance, Plumbing ...): if none was chosen, take it from the first brand that has one, else from its first vendor. */
async function syncVertical(id: number) {
  const row = await S().db.query(ASSET).findOne({ where: { id }, populate: { category: { select: ["id"] }, brands: { select: ["id"], populate: { category: { select: ["id"] } } }, vendors: { select: ["id"], populate: { category: { select: ["id"] } } } } });
  if (!row || row.category) return;
  const from = (row.brands ?? []).find((b: any) => b.category?.id) ?? (row.vendors ?? []).find((v: any) => v.category?.id);
  if (from) await S().db.query(ASSET).update({ where: { id }, data: { category: from.category.id } });
}

async function queuePdf(row: any) {
  if (row.kind !== "pdf" || !row.pdf) return;
  const fileKey = `${row.pdf.hash}${row.pdf.ext || ""}`;
  if (fileKey === row.pdfKey) return; // this PDF is already queued or processed

  const versionNumber = (row.pdfVersion ?? 0) + 1;
  const table = () => S().db.connection("assets").where({ id: row.id });
  await table().update({ pdf_key: fileKey, pdf_version: versionNumber, processing_status: "queued", pages_done: 0, processing_error: null });

  if (!isPostgres(S())) { // lite mode: nothing can process the PDF, say so instead of leaving it queued forever
    await table().update({ processing_status: "failed", processing_error: "SQLite lite mode: the PDF worker is not available (use the Docker stack for page images and text search)" });
    return;
  }
  try {
    await enqueueProcessPdf({ assetId: row.id, versionNumber, fileKey, bucket: process.env.S3_BUCKET || "library" });
  } catch (err) {
    // The upload itself must succeed even if the queue is down (the asset stays usable, the pages are just not made).
    S().log.error(`could not queue PDF processing for asset ${row.id}: ${(err as Error).message}`);
    await table().update({ processing_status: "failed", processing_error: `queue unavailable: ${(err as Error).message}` });
  }
}

export default {
  async beforeCreate(event: any) {
    const d = event.params.data;
    if (d.displayName && !d.slug) d.slug = slugify(d.displayName);
    if (d.slug && !isValidSlug(d.slug)) d.slug = slugify(d.slug);
    await assertBrandWrite(S(), d.brands ?? [], [], hasVendors(d.vendors)); // no brands sent is no brands
  },

  async beforeUpdate(event: any) {
    const d = event.params.data;
    // The slug is the public address: it is set once and never changes (replacing a file keeps the link working).
    delete d.slug;
    if (d.brands !== undefined) await assertBrandWrite(S(), d.brands, await currentBrandIds(event.params.where), hasVendors(d.vendors));
  },

  async afterCreate(event: any) { await afterSave(event.result); },
  async afterUpdate(event: any) { await afterSave(event.result); },

  // Deleting an asset also removes its search rows.
  async afterDelete(event: any) {
    const r = event.result;
    if (!r?.id || !isPostgres(S())) return;
    try {
      await S().db.connection.raw("DELETE FROM lib_page_text WHERE asset_id = ?", [r.id]);
      await S().db.connection.raw("DELETE FROM lib_sku WHERE asset_id = ?", [r.id]);
    } catch (err) {
      S().log.warn(`delete cleanup failed for asset ${r.id}: ${(err as Error).message}`);
    }
  },
};
