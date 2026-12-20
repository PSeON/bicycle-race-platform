"""The API application."""

from fastapi import FastAPI

app = FastAPI(title="Bicycle Race Platform")


@app.get("/health", include_in_schema=False)
def get_health() -> dict[str, str]:
    """Answer Docker's health check. The gateway does not expose this address."""
    return {"status": "ok"}
