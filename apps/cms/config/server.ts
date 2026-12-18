import cronTasks from "./cron-tasks";

export default ({ env }) => ({
  host: env("HOST", "0.0.0.0"),
  port: env.int("PORT", 1337),
  url: env("PUBLIC_URL", ""),
  app: { keys: env.array("APP_KEYS") },
  proxy: { koa: env.bool("IS_PROXIED", true) }, // behind Caddy in every compose profile
  cron: { enabled: true, tasks: cronTasks },
  webhooks: { populateRelations: env.bool("WEBHOOKS_POPULATE_RELATIONS", false) },
});
