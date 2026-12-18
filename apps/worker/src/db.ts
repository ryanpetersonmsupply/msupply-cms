import { Pool } from "pg";
import { config } from "./config";

export const pool = new Pool({ ...config.db, max: 4 });

// Same statements as apps/cms/src/utils/search-schema.ts (kept in sync on purpose: whichever service starts first creates them).
const SCHEMA_SQL = `
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE TABLE IF NOT EXISTS lib_page_text (
  asset_id integer NOT NULL, version_number integer NOT NULL, page_number integer NOT NULL,
  text text NOT NULL DEFAULT '',
  tsv tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(text, ''))) STORED,
  PRIMARY KEY (asset_id, version_number, page_number)
);
CREATE INDEX IF NOT EXISTS lib_page_text_tsv_idx ON lib_page_text USING GIN (tsv);
CREATE TABLE IF NOT EXISTS lib_sku (
  asset_id integer NOT NULL, version_number integer NOT NULL, page_number integer NOT NULL,
  sku text NOT NULL, normalized text NOT NULL,
  PRIMARY KEY (asset_id, version_number, page_number, normalized)
);
CREATE INDEX IF NOT EXISTS lib_sku_norm_idx ON lib_sku (normalized);
CREATE INDEX IF NOT EXISTS lib_sku_norm_trgm_idx ON lib_sku USING GIN (normalized gin_trgm_ops);
`;

export async function ensureSchema(): Promise<void> {
  await pool.query(SCHEMA_SQL);
}

/** Waits for Strapi to have created its own tables (file_versions, assets) on first boot. */
export async function waitForStrapiTables(maxSeconds = 300): Promise<void> {
  const deadline = Date.now() + maxSeconds * 1000;
  for (;;) {
    const r = await pool.query("SELECT to_regclass('public.assets') AS a, to_regclass('public.brands') AS b");
    if (r.rows[0].a && r.rows[0].b) return;
    if (Date.now() > deadline) throw new Error("Strapi tables not found; is the cms service running?");
    await new Promise((res) => setTimeout(res, 3000));
  }
}
