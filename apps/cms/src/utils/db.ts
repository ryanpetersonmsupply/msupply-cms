/** True when Strapi runs on Postgres (full stack). False in SQLite lite mode: no worker, no lib_* tables, no queue. */
export function isPostgres(strapi: any): boolean {
  return String(strapi.config.get("database.connection.client") || "postgres").startsWith("postgres");
}