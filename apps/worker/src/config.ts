const env = process.env;

export const config = {
  db: {
    host: env.DATABASE_HOST || "postgres",
    port: Number(env.DATABASE_PORT || 5432),
    database: env.DATABASE_NAME || "strapi",
    user: env.DATABASE_USERNAME || "strapi",
    password: env.DATABASE_PASSWORD || "strapi",
  },
  s3: {
    endpoint: env.S3_ENDPOINT || "http://minio:9000",
    region: env.S3_REGION || "us-east-1",
    accessKeyId: env.S3_ACCESS_KEY || "",
    secretAccessKey: env.S3_SECRET_KEY || "",
    bucket: env.S3_BUCKET || "library",
    publicUrl: (env.S3_PUBLIC_URL || "").replace(/\/+$/, ""),
  },
  render: {
    pageWidth: Number(env.PAGE_WIDTH || 1400), // display + zoom size (WebP)
    thumbWidth: Number(env.THUMB_WIDTH || 200),
    coverWidth: Number(env.COVER_WIDTH || 800),
    quality: Number(env.PAGE_QUALITY || 78),
    concurrency: Math.max(1, Number(env.RENDER_CONCURRENCY || 3)), // parallel pdftoppm processes
  },
  maxTextCharsPerPage: Number(env.MAX_TEXT_CHARS_PER_PAGE || 60000),
  tmpDir: env.WORK_DIR || "/tmp/worker",
};
