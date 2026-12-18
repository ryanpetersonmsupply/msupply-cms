export default ({ env }) => {
  const media = env("S3_PUBLIC_URL", "");
  const mediaOrigin = media ? new URL(media, "http://localhost").origin : "";
  return [
    "strapi::logger",
    "strapi::errors",
    {
      name: "strapi::security",
      config: {
        contentSecurityPolicy: {
          useDefaults: true,
          directives: {
            "connect-src": ["'self'", "https:"],
            "img-src": ["'self'", "data:", "blob:", mediaOrigin].filter(Boolean),
            "media-src": ["'self'", "data:", "blob:", mediaOrigin].filter(Boolean),
            upgradeInsecureRequests: null,
          },
        },
      },
    },
    {
      name: "strapi::cors",
      config: {
        origin: env.array("CORS_ORIGINS", ["http://localhost:5173", "http://localhost:8080"]),
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"],
        headers: ["Content-Type", "Authorization", "Origin", "Accept"],
        keepHeaderOnError: true,
      },
    },
    "strapi::poweredBy",
    "strapi::query",
    // large catalogs (~1,000 pages): raise the upload body limit; the real cap is UPLOAD_MAX_BYTES in plugins.ts
    { name: "strapi::body", config: { formLimit: "256mb", jsonLimit: "10mb", textLimit: "10mb", formidable: { maxFileSize: env.int("UPLOAD_MAX_BYTES", 1024 * 1024 * 1024) } } },
    "strapi::session",
    "strapi::favicon",
    "strapi::public",
  ];
};
