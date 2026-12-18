import PgBoss from "pg-boss";

// Jobs for the PDF worker go through pg-boss (a queue stored in the same Postgres), so no extra service is needed.
export const PROCESS_QUEUE = "process-pdf";

export interface ProcessPdfJob {
  assetId: number;
  versionNumber: number;
  fileKey: string; // object key of the PDF in the bucket (Strapi's hash + ext)
  bucket: string;
}

let boss: PgBoss | null = null;
let starting: Promise<PgBoss> | null = null;

function connectionString(): string {
  const e = process.env;
  const u = encodeURIComponent(e.DATABASE_USERNAME || "strapi");
  const p = encodeURIComponent(e.DATABASE_PASSWORD || "strapi");
  return `postgres://${u}:${p}@${e.DATABASE_HOST || "postgres"}:${e.DATABASE_PORT || 5432}/${e.DATABASE_NAME || "strapi"}`;
}

export async function getBoss(): Promise<PgBoss> {
  if (boss) return boss;
  if (!starting) {
    starting = (async () => {
      const b = new PgBoss({ connectionString: connectionString(), max: 3 });
      b.on("error", (err) => console.error("[pg-boss]", err.message));
      await b.start();
      await b.createQueue(PROCESS_QUEUE);
      boss = b;
      return b;
    })();
  }
  return starting;
}

export async function enqueueProcessPdf(job: ProcessPdfJob): Promise<void> {
  const b = await getBoss();
  await b.send(PROCESS_QUEUE, job, { retryLimit: 3, retryDelay: 30, retryBackoff: true, expireInHours: 6 });
}

export async function stopBoss(): Promise<void> {
  if (boss) { await boss.stop({ graceful: true }); boss = null; starting = null; }
}
