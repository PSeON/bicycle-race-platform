FROM ghcr.io/astral-sh/uv:0.14.0 AS uv

FROM python:3.14-slim AS base
COPY --from=uv /uv /usr/local/bin/uv
WORKDIR /srv
ENV PATH="/srv/.venv/bin:$PATH" \
    PYTHONUNBUFFERED=1 \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=never
COPY pyproject.toml uv.lock ./

# Development, with the tools for checks. docker-compose.dev.yml connects the source folders.
FROM base AS dev
ENV PYTEST_ADDOPTS="-p no:cacheprovider" \
    PYTHONDONTWRITEBYTECODE=1 \
    RUFF_CACHE_DIR=/tmp/ruff \
    VIRTUAL_ENV=/srv/.venv
RUN uv sync --locked --no-build
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload", "--reload-dir", "app"]

# Production. It comes last, so it is built unless another stage is requested.
FROM base AS production
RUN uv sync --locked --no-dev --no-build
COPY app ./app
RUN useradd --system app
USER app
# One process only: the simulation will run inside the API.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
