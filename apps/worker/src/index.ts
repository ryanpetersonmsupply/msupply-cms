import PgBoss from "pg-boss";
import { config } from "./config";
import { ensureSchema, pool, waitForStrapiTables } from "./db";
import { processPdf, type ProcessPdfJob } from "./process";

const QUEUE = "process-pdf"; // same name the cms enqueues to (apps/cms/src/utils/queue.ts)

async function main() {
  console.log("[worker] starting");
  await waitForStrapiTables();
  await ensureSchema();

  const { host, port, database, user, password } = config.db;
  const boss = new PgBoss({ connectionString: `postgres://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${database}`, max: 3 });
  boss.on("error", (e) => console.error("[pg-boss]", e.message));
  await boss.start();
  await boss.createQueue(QUEUE);

  // One PDF at a time: a 1,000-page catalog already uses several parallel render processes.
  await boss.work<ProcessPdfJob>(QUEUE, { batchSize: 1, pollingIntervalSeconds: 2 }, async (jobs) => {
    for (const job of jobs) await processPdf(job.data);
  });
  console.log("[worker] ready, waiting for PDFs");

  const stop = async () => { console.log("[worker] stopping"); await boss.stop({ graceful: true, timeout: 30000 }); await pool.end(); process.exit(0); };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}

main().catch((err) => { console.error("[worker] fatal", err); process.exit(1); });
