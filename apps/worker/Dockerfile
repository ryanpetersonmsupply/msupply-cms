# Build context is the repo root:  docker build -f apps/worker/Dockerfile .
FROM node:20-bookworm-slim AS build
RUN corepack enable
WORKDIR /repo
COPY .npmrc pnpm-workspace.yaml package.json pnpm-lock.yaml* tsconfig.base.json turbo.json ./
COPY packages/shared ./packages/shared
COPY apps/worker ./apps/worker
RUN pnpm install --frozen-lockfile=false --filter @msupply/worker...
RUN pnpm --filter @msupply/shared build && pnpm --filter @msupply/worker build

FROM node:20-bookworm-slim
# poppler-utils: pdfinfo, pdftotext, pdftoppm
RUN apt-get update && apt-get install -y --no-install-recommends poppler-utils fonts-dejavu-core && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production WORK_DIR=/tmp/worker
WORKDIR /repo
COPY --from=build /repo ./
WORKDIR /repo/apps/worker
CMD ["node", "dist/index.js"]
