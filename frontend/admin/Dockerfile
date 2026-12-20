# Build from the frontend folder: docker build --file admin/Dockerfile .
FROM node:26-slim AS build
WORKDIR /frontend/admin
# .npmrc must be present before the install, because it disables install scripts.
COPY admin/package.json admin/package-lock.json admin/.npmrc ./
RUN npm ci
COPY tsconfig.base.json ../
COPY buildTools ../buildTools
COPY shared ../shared
COPY admin ./
RUN npm run build

FROM caddy:2
COPY admin/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /frontend/admin/dist /srv/admin
