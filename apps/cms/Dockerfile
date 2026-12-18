# Build context is the repo root:  docker build -f apps/cms/Dockerfile .
# Stage 1 installs and compiles (needs a C toolchain for better-sqlite3 / sharp fallbacks); stage 2 only runs.
FROM node:20-bookworm-slim AS build
RUN corepack enable \
 && apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ libvips-dev \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /repo
COPY .npmrc pnpm-workspace.yaml package.json pnpm-lock.yaml* tsconfig.base.json turbo.json ./
COPY packages/shared ./packages/shared
COPY apps/cms ./apps/cms
RUN pnpm install --frozen-lockfile=false --filter @msupply/cms...
# Strapi reads its secret settings while building the admin; throw-away values only for this step (not kept in the image).
RUN APP_KEYS=build1,build2,build3,build4 ADMIN_JWT_SECRET=build API_TOKEN_SALT=build TRANSFER_TOKEN_SALT=build ENCRYPTION_KEY=build JWT_SECRET=build \
    pnpm --filter @msupply/shared build \
 && APP_KEYS=build1,build2,build3,build4 ADMIN_JWT_SECRET=build API_TOKEN_SALT=build TRANSFER_TOKEN_SALT=build ENCRYPTION_KEY=build JWT_SECRET=build \
    pnpm --filter @msupply/cms build

FROM node:20-bookworm-slim
# libvips42: image processing at runtime; curl: the container health check
RUN apt-get update && apt-get install -y --no-install-recommends libvips42 curl && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production
WORKDIR /repo
COPY --from=build /repo ./
# demo seed bundle (used only when SEED_DEMO=true)
COPY seed /seed
WORKDIR /repo/apps/cms
EXPOSE 1337
HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --retries=5 CMD curl -fsS http://127.0.0.1:1337/_health || exit 1
# run Strapi directly: no package manager is needed (or downloaded) at runtime
CMD ["/repo/node_modules/.bin/strapi", "start"]