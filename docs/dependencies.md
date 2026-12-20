# Dependencies

Everything the project needs, where it is declared, and where Docker installs it. The Dockerfiles install npm packages from each `package.json`; system packages are installed in the Dockerfile that needs them. There is no `pnpm-lock.yaml` yet (created by the first `pnpm install`; commit it, then builds become reproducible).

## Runtime versions
| Tool | Version | Where set |
|---|---|---|
| Node | 20 (Strapi 5 supports 20 to 22) | `.nvmrc`, `engines`, Dockerfile base images (`node:20-bookworm-slim`, `node:20-alpine` for web) |
| pnpm | 9.12.3 | root `package.json` `packageManager`, enabled with `corepack enable` |
| PostgreSQL | 16 (needs `pg_trgm`, included in the image) | `infra/compose*.yml` (`postgres:16-alpine`) |
| MinIO | `cgr.dev/chainguard/minio:latest` (pin a digest for production) and `mc` from `cgr.dev/chainguard/minio-client`, built into `infra/minio-init.Dockerfile` (MinIO no longer publishes `minio/minio` or `minio/mc` on Docker Hub) | `infra/compose*.yml` |
| Caddy | 2 (`caddy:2-alpine`) | `compose.yaml` |
| nginx | 1.27 (`nginx:1.27-alpine`) | `apps/web/Dockerfile` |
| poppler-utils | from Debian bookworm (`pdfinfo`, `pdftotext`, `pdftoppm`) | `apps/worker/Dockerfile` |

`.npmrc` sets `node-linker=hoisted` (Strapi expects a flat `node_modules`); every Dockerfile copies it before `pnpm install`.

## Per image: system packages
| Image | Build stage | Run stage |
|---|---|---|
| `web` | node:20-alpine, corepack | nginx:1.27-alpine (static files only) |
| `cms` | corepack, python3, make, g++, libvips-dev (native modules: `better-sqlite3`, `sharp` fallback) | libvips42, curl (health check); starts with `/repo/node_modules/.bin/strapi start` (no package manager at runtime) |
| `worker` | corepack | poppler-utils, fonts-dejavu-core (PDF rendering needs fonts); starts with `node dist/index.js` |

Strapi's admin build reads its secret settings, so the `cms` Dockerfile passes throw-away values for that one build step only; real secrets come from `.env` at run time.

## npm packages by workspace
| Workspace | Runtime dependencies | Dev dependencies |
|---|---|---|
| root | none | `turbo`, `typescript` |
| `@msupply/shared` | none (pure TypeScript) | `tsup`, `typescript`, `vitest` |
| `@msupply/ui` | `@msupply/shared`; peer `react` | `react`, `@types/react`, `typescript` |
| `@msupply/web` | `@msupply/shared`, `@msupply/ui`, `react`, `react-dom`, `react-router-dom` 6, `react-pageflip` | `vite`, `@vitejs/plugin-react`, `typescript`, `@types/react`, `@types/react-dom` |
| `@msupply/cms` | `@strapi/strapi` 5, `@strapi/utils`, `@strapi/plugin-users-permissions`, `@strapi/provider-upload-aws-s3`, `@msupply/shared`, `pg`, `pg-boss`, `better-sqlite3` (Lite mode), `react`, `react-dom`, `react-router-dom` 6, `styled-components` 6 (the last four are the Strapi admin's own requirements) | `typescript`, `tsx` (seed script), `@types/node`, `@types/react`, `@types/react-dom` |
| `@msupply/worker` | `@msupply/shared`, `pg`, `pg-boss`, `sharp`, `@aws-sdk/client-s3`, `@aws-sdk/lib-storage` | `typescript`, `tsx`, `@types/node`, `@types/pg` |

A scan of every `import` in the five workspaces found no package that is used but not declared.

## External services
| Service | Used for | Notes |
|---|---|---|
| Google Fonts | the Inter font (`@import` in `packages/ui/src/styles.css`) | to self-host, add the font files and `@font-face` rules and remove the import |
| cdnjs / pdf.js | only the legacy static site's admin tools (`legacy/campaign-library/admin`) | not used by the new apps |
| GitHub Actions | CI (`.github/workflows/ci.yml`) | |

## Adding a dependency
Add it to the right workspace (`pnpm --filter <name> add <pkg>`). If it needs a native build or a system library, add that to the matching Dockerfile (build stage for compilers and `-dev` headers, run stage for the shared library) and to the table above.
