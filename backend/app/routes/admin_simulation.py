"""Playing out a stage for demos."""

from datetime import UTC, datetime
from random import Random

from fastapi import APIRouter

from app.routes.admin_results import ResultsOutput
from app.routes.dependencies import CurrentCommissaire, Sessions
from app.services.simulation import start_simulation

router = APIRouter(tags=["simulation"])


@router.post("/races/{slug}/stages/{stage_number}/simulation")
def post_simulation(
    slug: str, stage_number: int, user: CurrentCommissaire, sessions: Sessions
) -> ResultsOutput:
    with sessions.begin() as session:
        recorded = start_simulation(
            session,
            slug=slug,
            stage_number=stage_number,
            by=user,
            now=datetime.now(UTC),
            rng=Random(),  # noqa: S311 - not for security
        )
    return ResultsOutput.from_recorded(recorded)
