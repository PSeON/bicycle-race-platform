"""Keeps the stored standings equal to the results."""

from dataclasses import asdict

from sqlalchemy import delete, insert
from sqlalchemy.orm import Session

from app.data.models import Race, Standings
from app.domain.race import RaceData
from app.domain.standings import calculate_standings


def replace_standings(session: Session, race: Race, data: RaceData) -> None:
    """Calculate every classification again, and store it instead of the old one."""
    stage_ids = {stage.number: stage.id for stage in race.stages}
    session.execute(delete(Standings).where(Standings.stage_id.in_(stage_ids.values())))
    rows = [
        {
            "stage_id": stage_ids[standings.after_stage],
            "kind": standings.kind,
            "status": standings.status,
            "rows": [asdict(row) for row in standings.rows],
        }
        for standings in calculate_standings(data)
    ]
    if rows:
        session.execute(insert(Standings), rows)
