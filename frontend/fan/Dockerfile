# Build from the frontend folder: docker build --file fan/Dockerfile .
FROM node:26-slim AS packages
# Installed one folder up, so that files in "shared" and "buildTools" find the packages too.
WORKDIR /frontend
# .npmrc must be present before the install, because it disables install scripts.
COPY fan/package.json fan/package-lock.json fan/.npmrc ./
RUN npm ci
WORKDIR /frontend/fan

# Development. docker-compose.dev.yml connects the source folders.
FROM packages AS dev
# Started without npm, which would report every normal stop as an error.
CMD ["../node_modules/.bin/vite"]

FROM packages AS build
COPY tsconfig.base.json ../
COPY buildTools ../buildTools
COPY shared ../shared
COPY fan ./
RUN npm run build

# Production. It comes last, so it is built unless another stage is requested.
FROM caddy:2 AS production
RUN adduser -S -D -H app
COPY fan/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /frontend/fan/dist /srv
USER app
