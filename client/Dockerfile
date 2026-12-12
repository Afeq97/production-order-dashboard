# Web client image: builds the Vue app, then serves it with nginx, which also
# forwards /api to the server container. Build from the repository root:
#   docker build -f client/Dockerfile -t production-orders-client .

ARG NODE_VERSION=24

# --- Build: type-check and bundle with Vite ---------------------------------
FROM node:${NODE_VERSION}-bookworm-slim AS build
WORKDIR /app

COPY package.json package-lock.json .npmrc tsconfig.base.json ./
COPY client/package.json client/
COPY server/package.json server/
RUN npm ci --workspace client --include-workspace-root=false

COPY client client
RUN npm run build --workspace client

# --- Runtime: static files behind nginx -------------------------------------
FROM nginx:1.29-alpine AS runtime
COPY client/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/client/dist /usr/share/nginx/html
EXPOSE 80
