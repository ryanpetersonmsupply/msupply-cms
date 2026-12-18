import { createWriteStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { config } from "./config";

export const s3 = new S3Client({
  endpoint: config.s3.endpoint,
  region: config.s3.region,
  forcePathStyle: true, // MinIO
  credentials: { accessKeyId: config.s3.accessKeyId, secretAccessKey: config.s3.secretAccessKey },
});

export async function downloadTo(key: string, dest: string): Promise<void> {
  const res = await s3.send(new GetObjectCommand({ Bucket: config.s3.bucket, Key: key }));
  if (!res.Body) throw new Error(`empty object: ${key}`);
  await pipeline(res.Body as Readable, createWriteStream(dest));
}

export async function putObject(key: string, body: Buffer, contentType: string): Promise<void> {
  await s3.send(new PutObjectCommand({
    Bucket: config.s3.bucket, Key: key, Body: body, ContentType: contentType,
    CacheControl: "public, max-age=31536000, immutable", // keys include the version number, so they never change
  }));
}

/** URL browsers use for an object key (the same base the cms puts in page manifests). */
export const publicUrl = (key: string) => `${config.s3.publicUrl}/${key}`;
