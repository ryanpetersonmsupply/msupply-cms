// DATABASE_CLIENT=postgres (default: the full stack) or sqlite (zero-setup review mode: one file, no Docker).
// SQLite "lite mode" has no PDF page images and no text / part-number search (those need Postgres and the worker);
// brands, assets, covers, links, filters, the admin and the PDF download all work. See docs/run-on-laptop.md.
export default ({ env }) => {
  const client = env("DATABASE_CLIENT", "postgres");
  if (client === "sqlite") {
    return {
      connection: {
        client: "sqlite",
        connection: { filename: env("DATABASE_FILENAME", ".tmp/data.db") },
        useNullAsDefault: true,
      },
    };
  }
  return {
    connection: {
      client: "postgres",
      connection: {
        host: env("DATABASE_HOST", "postgres"),
        port: env.int("DATABASE_PORT", 5432),
        database: env("DATABASE_NAME", "strapi"),
        user: env("DATABASE_USERNAME", "strapi"),
        password: env("DATABASE_PASSWORD", "strapi"),
        ssl: env.bool("DATABASE_SSL", false) ? { rejectUnauthorized: env.bool("DATABASE_SSL_REJECT_UNAUTHORIZED", true) } : false,
      },
      pool: { min: env.int("DATABASE_POOL_MIN", 2), max: env.int("DATABASE_POOL_MAX", 10) },
      acquireConnectionTimeout: 60000,
    },
  };
};