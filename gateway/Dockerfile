FROM node:26-slim AS frontend
WORKDIR /frontend
# .npmrc must be present before the install, because it disables install scripts.
COPY frontend/package.json frontend/package-lock.json frontend/.npmrc ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM caddy:2
COPY gateway/Caddyfile /etc/caddy/Caddyfile
COPY --from=frontend /frontend/dist /srv
