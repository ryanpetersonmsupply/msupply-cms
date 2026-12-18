// Page text and SKUs are NOT Strapi content types. They live in two plain Postgres tables that the worker writes and the
// public API reads. (Strapi's schema sync would drop an extra generated tsvector column from a content type table.)
import { isPostgres } from "./db";

// This file creates them idempotently. The worker runs the same statements on start (apps/worker/src/db.ts).

export const SEARCH_SCHEMA_SQL = `
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS lib_page_text (
  asset_id        integer NOT NULL,
  version_number  integer NOT NULL,
  page_number     integer NOT NULL,
  text            text    NOT NULL DEFAULT '',
  tsv             tsvector GENERATED ALWAYS AS (to_tsvector('english', coalesce(text, ''))) STORED,
  PRIMARY KEY (asset_id, version_number, page_number)
);
CREATE INDEX IF NOT EXISTS lib_page_text_tsv_idx ON lib_page_text USING GIN (tsv);

CREATE TABLE IF NOT EXISTS lib_sku (
  asset_id        integer NOT NULL,
  version_number  integer NOT NULL,
  page_number     integer NOT NULL,
  sku             text    NOT NULL,
  normalized      text    NOT NULL,
  PRIMARY KEY (asset_id, version_number, page_number, normalized)
);
CREATE INDEX IF NOT EXISTS lib_sku_norm_idx ON lib_sku (normalized);
CREATE INDEX IF NOT EXISTS lib_sku_norm_trgm_idx ON lib_sku USING GIN (normalized gin_trgm_ops);
`;

export async function ensureSearchSchema(strapi: any): Promise<void> {
  if (!isPostgres(strapi)) { strapi.log.info("SQLite lite mode: search tables (lib_page_text, lib_sku) skipped"); return; }
  try {
    await strapi.db.connection.raw(SEARCH_SCHEMA_SQL);
    strapi.log.info("search tables ready (lib_page_text, lib_sku)");
  } catch (err) {
    strapi.log.error(`could not create search tables: ${(err as Error).message}`);
    throw err;
  }
}
