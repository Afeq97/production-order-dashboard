# API server image. Build from the repository root, because the npm workspaces
# share one lockfile:
#   docker build -f server/Dockerfile -t production-orders-server .

ARG NODE_VERSION=24

# --- Build: compile TypeScript to dist/ -------------------------------------
FROM node:${NODE_VERSION}-bookworm-slim AS build
WORKDIR /app

# Manifests first, so the dependency layer is cached until they change.
# npm ci checks every workspace in the lockfile, so the client manifest is needed too.
# .npmrc turns off install scripts: better-sqlite3 uses its bundled prebuilt binary.
COPY package.json package-lock.json .npmrc tsconfig.base.json ./
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci --workspace server --include-workspace-root=false

COPY server/tsconfig.json server/tsconfig.build.json server/
COPY server/src server/src
RUN npm run build --workspace server

# --- Runtime: production dependencies and compiled code only ----------------
FROM node:${NODE_VERSION}-bookworm-slim AS runtime
ENV NODE_ENV=production \
    PORT=3000 \
    DATABASE_PATH=/data/orders.db
WORKDIR /app

COPY package.json package-lock.json .npmrc ./
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci --workspace server --include-workspace-root=false --omit=dev \
 && npm cache clean --force

COPY --from=build /app/server/dist server/dist

# SQLite lives on a volume, writable by the unprivileged node user.
RUN mkdir -p /data && chown node:node /data
VOLUME ["/data"]
USER node

WORKDIR /app/server
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD ["node", "-e", "fetch('http://localhost:' + process.env.PORT + '/health').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]

CMD ["node", "dist/index.js"]
