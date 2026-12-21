from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from random import Random
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import delete, select
from sqlalchemy.orm import Session, selectinload, sessionmaker

from app.data.models import ChangeLogEntry, Race, Role, SimulationStep, User
from app.domain.race import Progress
from app.services.accounts import create_account, to_signed_in_user
from app.services.errors import WrongStatus
from app.services.simulation import STAGE_DURATION, run_next_step, start_simulation
from tests.races import RIDERS, SLUG, add_race

type Json = dict[str, Any]

RESULTS = f"/api/admin/races/{SLUG}/stages/1/results"
SIMULATION = f"/api/admin/races/{SLUG}/stages/1/simulation"
# Long after the real steps are due, which the API's own loop therefore leaves alone.
LATER = STAGE_DURATION + timedelta(hours=1)
NOW = datetime(2026, 7, 1, 10, tzinfo=UTC)
ALL_UPCOMING = dict.fromkeys((1, 2, 3), Progress.UPCOMING)


@pytest.fixture
def demo(commissaire: TestClient, sessions: sessionmaker[Session]) -> TestClient:
    """Return the browser of a commissaire with a demo account, before the first stage."""
    with sessions.begin() as session:
        for user in session.scalars(select(User)):
            user.is_demo = True
    add_race(sessions, progress=ALL_UPCOMING)
    return commissaire


def start(
    sessions: sessionmaker[Session], now: datetime, *, stage_number: int = 1
) -> None:
    """Start a simulation at a chosen moment, without the API and its own loop."""
    with sessions.begin() as session:
        user = create_account(
            session,
            username="demo",
            name="Demo",
            role=Role.COMMISSAIRE,
            password_hash="",
            is_demo=True,
        )
        race = session.scalars(
            select(Race)
            .where(Race.slug == SLUG)
            .options(selectinload(Race.commissaires))
        ).one()
        race.commissaires.append(user)
        session.flush()
        start_simulation(
            session,
            slug=SLUG,
            stage_number=stage_number,
            by=to_signed_in_user(user),
            now=now,
            rng=Random(1),  # noqa: S311 - not for security
        )


def run_steps(
    sessions: sessionmaker[Session], at: datetime, limit: int | None = None
) -> int:
    """Carry out the steps due at a moment, each in its own transaction."""
    count = 0
    while count != limit:
        with sessions.begin() as session:
            if not run_next_step(session, at):
                break
        count += 1
    return count


def get_results(client: TestClient) -> Json:
    return client.get(RESULTS).json()


def get_changes(sessions: sessionmaker[Session]) -> list[tuple[str, bool]]:
    with sessions() as session:
        entries = session.scalars(select(ChangeLogEntry).order_by(ChangeLogEntry.id))
        return [(entry.action, entry.is_simulated) for entry in entries]


def test_stage_plays_out_up_to_provisional_results(
    demo: TestClient, sessions: sessionmaker[Session]
) -> None:
    started = demo.post(SIMULATION)

    assert started.status_code == 200
    assert started.json()["isSimulationRunning"]
    assert started.json()["version"] == 0

    assert run_steps(sessions, datetime.now(UTC) + LATER) == 3

    results = get_results(demo)
    assert not results["isSimulationRunning"]
    assert results["status"] == "provisional"
    assert results["isFinishRecorded"]
    assert [len(passage["startNumbers"]) for passage in results["passages"]] == [2, 2]
    assert {o["startNumber"] for o in results["outcomes"]} == set(RIDERS)
    assert get_changes(sessions) == [
        ("started stage 1", True),
        ("recorded the order at Sprint of stage 1", True),
        ("recorded the order at Climb of stage 1", True),
        ("recorded the finish of stage 1", True),
        ("finished stage 1", True),
    ]
    # A person has the last word.
    version = {"version": results["version"]}
    assert demo.post(f"{RESULTS}/confirm", json=version).json()["status"] == "official"


def test_steps_wait_until_they_are_due(sessions: sessionmaker[Session]) -> None:
    add_race(sessions, progress=ALL_UPCOMING)
    start(sessions, NOW)

    # The sprint is after 30 of 100 km, the climb after 60.
    assert run_steps(sessions, NOW + STAGE_DURATION * 0.29) == 0
    assert run_steps(sessions, NOW + STAGE_DURATION * 0.31) == 1
    assert run_steps(sessions, NOW + STAGE_DURATION * 0.99) == 1
    assert run_steps(sessions, NOW + STAGE_DURATION) == 1


def test_starting_twice_plans_the_stage_once(
    demo: TestClient, sessions: sessionmaker[Session]
) -> None:
    demo.post(SIMULATION)

    assert demo.post(SIMULATION).status_code == 200

    with sessions() as session:
        assert len(session.scalars(select(SimulationStep)).all()) == 3


def test_change_by_a_person_stops_the_simulation(
    demo: TestClient, sessions: sessionmaker[Session]
) -> None:
    demo.post(SIMULATION)
    later = datetime.now(UTC) + LATER
    run_steps(sessions, later, limit=1)
    withdrawal = {"startNumber": 4, "outcome": "abandoned"}
    body = {"version": 1, "outcomes": [withdrawal]}
    assert demo.put(f"{RESULTS}/withdrawals", json=body).status_code == 200
    before = get_results(demo)

    assert run_steps(sessions, later) == 1

    assert get_results(demo) == {**before, "isSimulationRunning": False}
    assert get_changes(sessions)[-1] == ("stopped the simulation of stage 1", True)


def test_copies_of_the_api_do_not_repeat_steps(sessions: sessionmaker[Session]) -> None:
    add_race(sessions, progress=ALL_UPCOMING)
    start(sessions, NOW)

    with ThreadPoolExecutor(4) as pool:
        counts = pool.map(lambda _: run_steps(sessions, NOW + LATER), range(4))
        done = sum(counts)
    # A copy leaves a race alone while another one is busy with it.
    done += run_steps(sessions, NOW + LATER)

    assert done == 3
    assert not any("stopped" in action for action, _ in get_changes(sessions))


def test_stage_with_results_cannot_be_simulated(
    demo: TestClient, sessions: sessionmaker[Session]
) -> None:
    demo.post(SIMULATION)
    run_steps(sessions, datetime.now(UTC) + LATER, limit=1)
    with sessions.begin() as session:
        session.execute(delete(SimulationStep))

    assert demo.post(SIMULATION).status_code == 409


def test_stage_after_an_unrecorded_one_cannot_be_simulated(
    sessions: sessionmaker[Session],
) -> None:
    add_race(sessions, progress={2: Progress.UPCOMING, 3: Progress.UPCOMING})

    with pytest.raises(WrongStatus, match="Record the finish of stage 1 first"):
        start(sessions, NOW, stage_number=2)


def test_only_demo_accounts_can_simulate(
    commissaire: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions, progress=ALL_UPCOMING)

    assert commissaire.post(SIMULATION).status_code == 403
    assert get_results(commissaire)["version"] == 0


def test_drafts_stay_hidden(demo: TestClient, sessions: sessionmaker[Session]) -> None:
    add_race(sessions, slug="draft", is_published=False)

    address = "/api/admin/races/draft/stages/1/simulation"

    assert demo.post(address).status_code == 404
