# Build from the frontend folder: docker build --file admin/Dockerfile .
FROM node:26-slim AS packages
# Installed one folder up, so that files in "shared" and "buildTools" find the packages too.
WORKDIR /frontend
# .npmrc must be present before the install, because it disables install scripts.
COPY admin/package.json admin/package-lock.json admin/.npmrc ./
RUN npm ci
WORKDIR /frontend/admin

# Development. docker-compose.dev.yml connects the source folders.
FROM packages AS dev
# Started without npm, which would report every normal stop as an error.
CMD ["../node_modules/.bin/vite"]

FROM packages AS build
COPY tsconfig.base.json ../
COPY buildTools ../buildTools
COPY shared ../shared
COPY admin ./
RUN npm run build

# Production. It comes last, so it is built unless another stage is requested.
FROM caddy:2 AS production
RUN adduser -S -D -H app
COPY admin/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /frontend/admin/dist /srv/admin
USER app
