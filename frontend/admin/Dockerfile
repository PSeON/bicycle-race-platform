# Build from the frontend folder: docker build --file admin/Dockerfile .
FROM node:26-slim AS packages
WORKDIR /frontend/admin
# .npmrc must be present before the install, because it disables install scripts.
COPY admin/package.json admin/package-lock.json admin/.npmrc ./
RUN npm ci
COPY package.json tsconfig.base.json ../
COPY buildTools ../buildTools
COPY shared ../shared
COPY admin ./

# Development: updates the browser when the code changes. Used by docker-compose.dev.yml.
FROM packages AS dev
# Started without npm, which would report every normal stop as an error.
CMD ["node_modules/.bin/vite"]

FROM packages AS build
RUN npm run build

# Production. It comes last, so it is built unless another stage is requested.
FROM caddy:2 AS production
COPY admin/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /frontend/admin/dist /srv/admin
