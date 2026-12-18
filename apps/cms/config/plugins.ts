// Uploads: S3-compatible storage (MinIO in the compose stack) by default; UPLOAD_PROVIDER=local keeps files on disk
// (apps/cms/public/uploads) for the zero-setup review mode. The worker writes page images to the S3 bucket.
export default ({ env }) => {
  const sizeLimit = env.int("UPLOAD_MAX_BYTES", 1024 * 1024 * 1024); // 1 GB; set once the largest catalog size is known
  const upload =
    env("UPLOAD_PROVIDER", "s3") === "local"
      ? { config: { sizeLimit } }
      : {
          config: {
            provider: "aws-s3",
            providerOptions: {
              baseUrl: env("S3_PUBLIC_URL"), // what browsers use to fetch files, e.g. https://library.example.com/media
              s3Options: {
                credentials: { accessKeyId: env("S3_ACCESS_KEY"), secretAccessKey: env("S3_SECRET_KEY") },
                region: env("S3_REGION", "us-east-1"),
                endpoint: env("S3_ENDPOINT", "http://minio:9000"), // internal address of the S3 API
                forcePathStyle: true, // required for MinIO
                params: { Bucket: env("S3_BUCKET", "library") },
              },
            },
            sizeLimit,
            actionOptions: { upload: {}, uploadStream: {}, delete: {} },
          },
        };
  return {
    "users-permissions": { config: { jwtSecret: env("JWT_SECRET") } },
    upload,
  };
};