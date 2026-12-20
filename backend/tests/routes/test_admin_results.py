from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.data.models import Race, Role, ScoringLocation, Stage, Standings
from app.domain.race import Progress
from app.domain.standings import ClassificationKind
from app.services import results as results_service
from app.services.accounts import SignedInUser
from app.services.errors import VersionConflict
from tests.conftest import PASSWORD
from tests.domain.builders import in_order
from tests.races import RIDERS, SLUG, add_race

type Json = dict[str, Any]


@pytest.fixture
def commissaire(client: TestClient, accounts: None) -> TestClient:
    sign_in(client, Role.COMMISSAIRE)
    return client


def sign_in(client: TestClient, role: Role) -> None:
    credentials = {"username": role, "password": PASSWORD}
    assert client.post("/api/admin/session", json=credentials).status_code == 200


def address(stage: int, section: str = "", slug: str = SLUG) -> str:
    base = f"/api/admin/races/{slug}/stages/{stage}/results"
    return f"{base}/{section}" if section else base


def finish(*order: int, left: dict[int, str] | None = None) -> list[Json]:
    """Return a finish in this order, one minute apart, followed by those who left."""
    return [
        {
            "startNumber": number,
            "outcome": "finished",
            "position": position,
            "recordedTime": 3600 + 60 * position,
            "awardedTime": 3600 + 60 * position,
        }
        for position, number in enumerate(order, start=1)
    ] + [
        {"startNumber": number, "outcome": outcome}
        for number, outcome in (left or {}).items()
    ]


def save(client: TestClient, stage: int, section: str, body: Json) -> Json:
    """Save a section on top of the current version."""
    version = client.get(address(stage)).json()["version"]
    response = client.put(address(stage, section), json={"version": version, **body})
    assert response.status_code == 200, response.text
    return response.json()


def record(client: TestClient, stage: int, outcomes: list[Json]) -> Json:
    return save(client, stage, "finish", {"outcomes": outcomes})


def confirm(client: TestClient, stage: int) -> Json:
    version = client.get(address(stage)).json()["version"]
    response = client.post(address(stage, "confirm"), json={"version": version})
    assert response.status_code == 200, response.text
    return response.json()


def get_changes(client: TestClient) -> list[Json]:
    return client.get(f"/api/admin/races/{SLUG}/changes").json()["changes"]


def get_general(sessions: sessionmaker[Session], after_stage: int) -> Standings | None:
    with sessions() as session:
        return session.scalar(
            select(Standings)
            .join(Stage, Stage.id == Standings.stage_id)
            .where(
                Stage.number == after_stage,
                Standings.kind == ClassificationKind.GENERAL,
            )
        )


def get_order(sessions: sessionmaker[Session], after_stage: int) -> list[int]:
    standings = get_general(sessions, after_stage)
    return [row["start_number"] for row in standings.rows] if standings else []


def get_race_version(sessions: sessionmaker[Session]) -> int:
    with sessions() as session:
        return session.scalars(select(Race.version).where(Race.slug == SLUG)).one()


def get_location_section(sessions: sessionmaker[Session], stage: int, name: str) -> str:
    with sessions() as session:
        location_id = session.scalars(
            select(ScoringLocation.id)
            .join(Stage, Stage.id == ScoringLocation.stage_id)
            .where(Stage.number == stage, ScoringLocation.name == name)
        ).one()
    return f"location-{location_id}"


# Recording


def test_nothing_is_recorded_at_first(
    commissaire: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions)

    assert commissaire.get(address(1)).json() == {
        "version": 0,
        "status": None,
        "lastChangedAt": None,
        "isFinishRecorded": False,
        "ridersInRace": list(RIDERS),
        "outcomes": [],
        "passages": [],
        "penalties": [],
    }


def test_stage_is_recorded_section_by_section(
    commissaire: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions, progress={1: Progress.IN_PROGRESS})
    sprint = get_location_section(sessions, 1, "Sprint")
    climb = get_location_section(sessions, 1, "Climb")
    penalty = {"startNumber": 1, "type": "time", "amount": 120, "reason": " Drafting "}

    save(commissaire, 1, sprint, {"startNumbers": [3, 1]})
    save(commissaire, 1, climb, {"startNumbers": [2]})
    save(
        commissaire,
        1,
        "withdrawals",
        {"outcomes": [{"startNumber": 4, "outcome": "abandoned"}]},
    )
    assert get_general(sessions, 1) is None  # Standings wait for the finish.

    record(commissaire, 1, finish(1, 2, 3, left={4: "abandoned"}))
    saved = save(commissaire, 1, "penalties", {"penalties": [penalty]})

    assert saved == commissaire.get(address(1)).json()
    assert saved["version"] == 5
    assert saved["status"] == "provisional"
    assert [outcome["outcome"] for outcome in saved["outcomes"]] == [
        *["finished"] * 3,
        "abandoned",
    ]
    assert [p["startNumbers"] for p in saved["passages"]] == [[3, 1], [2]]
    assert saved["penalties"] == [{**penalty, "reason": "Drafting"}]
    # Rider 1 won, but the penalty of two minutes puts them behind rider 2.
    assert get_order(sessions, 1) == [2, 1, 3]
    # Creating the race gave it version 1, and each of the five saves added one.
    assert get_race_version(sessions) == 6


def test_order_can_be_swapped(
    commissaire: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions)
    record(commissaire, 1, finish(1, 2, 3, 4))

    record(commissaire, 1, finish(2, 1, 4, 3))

    assert get_order(sessions, 1) == [2, 1, 4, 3]


def test_mistakes_are_shown_next_to_their_fields(
    commissaire: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions)
    outcomes = finish(1, 2, 3, 4)
    outcomes[2]["startNumber"] = 1
    del outcomes[3]["awardedTime"]

    response = commissaire.put(
        address(1, "finish"), json={"version": 0, "outcomes": outcomes}
    )

    assert response.status_code == 422
    assert response.json() == {
        "code": "invalid_input",
        "message": "Some values need attention.",
        "fields": [
            {
                "path": "outcomes.2.startNumber",
                "message": "Number 1 is already used in position 1.",
            },
            {"path": "outcomes.3.awardedTime", "message": "Enter a time."},
            {
                "path": "outcomes",
                "message": "These numbers have no outcome yet: 3.",
            },
        ],
    }
    assert commissaire.get(address(1)).json()["version"] == 0
    assert get_changes(commissaire) == []


def test_mistake_in_a_sprint_points_at_the_number(
    commissaire: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions)
    section = get_location_section(sessions, 1, "Sprint")

    response = commissaire.put(
        address(1, section), json={"version": 0, "startNumbers": [1, 99]}
    )

    assert response.json()["fields"] == [
        {"path": "startNumbers.1", "message": "Number 99 is not on the start list."}
    ]


def test_values_the_database_cannot_hold_are_rejected(
    commissaire: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions)
    penalty = {"startNumber": 1, "type": "time", "amount": 10**12, "reason": "a\0b"}

    response = commissaire.put(
        address(1, "penalties"), json={"version": 0, "penalties": [penalty]}
    )

    assert response.status_code == 422
    assert [field["path"] for field in response.json()["fields"]] == [
        "penalties.0.amount",
        "penalties.0.reason",
    ]


@pytest.mark.parametrize("progress", [Progress.UPCOMING, Progress.CANCELLED])
def test_results_need_a_stage_that_takes_place(
    commissaire: TestClient, sessions: sessionmaker[Session], progress: Progress
) -> None:
    add_race(sessions, progress={1: progress})

    response = commissaire.put(
        address(1, "finish"), json={"version": 0, "outcomes": finish(*RIDERS)}
    )

    assert response.status_code == 409
    assert response.json()["code"] == "wrong_status"


def test_withdrawals_are_changed_through_a_recorded_finish(
    commissaire: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions)
    record(commissaire, 1, finish(*RIDERS))

    response = commissaire.put(
        address(1, "withdrawals"), json={"version": 1, "outcomes": []}
    )

    assert response.json()["code"] == "wrong_status"


def test_finish_line_and_locations_of_other_stages_are_not_sprints(
    commissaire: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions)
    for section in (
        get_location_section(sessions, 1, "Finish"),
        get_location_section(sessions, 2, "Sprint"),
    ):
        response = commissaire.put(
            address(1, section), json={"version": 0, "startNumbers": [1]}
        )
        assert response.status_code == 404


# Conflicts


def test_save_based_on_an_old_version_is_rejected(
    commissaire: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions)
    record(commissaire, 1, finish(1, 2, 3, 4))

    response = commissaire.put(
        address(1, "finish"), json={"version": 0, "outcomes": finish(4, 3, 2, 1)}
    )

    assert response.status_code == 409
    assert response.json()["code"] == "version_conflict"
    assert get_order(sessions, 1) == [1, 2, 3, 4]


def test_repeated_save_succeeds_and_changes_nothing(
    commissaire: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions)
    body = {"version": 0, "outcomes": finish(1, 2, 3, 4)}
    first = commissaire.put(address(1, "finish"), json=body)
    race_version = get_race_version(sessions)

    # The order of the entries in the request has no meaning.
    body["outcomes"].reverse()
    second = commissaire.put(address(1, "finish"), json=body)

    assert second.status_code == 200
    assert second.json() == first.json()
    assert get_race_version(sessions) == race_version
    assert len(get_changes(commissaire)) == 1


def test_only_one_of_two_simultaneous_saves_succeeds(
    sessions: sessionmaker[Session], accounts: None
) -> None:
    add_race(sessions)
    user = SignedInUser(id=1, name="Test", role=Role.COMMISSAIRE)

    def save_order(order: tuple[int, ...]) -> bool:
        try:
            with sessions.begin() as session:
                results_service.save_finish(
                    session,
                    slug=SLUG,
                    stage_number=1,
                    version=0,
                    outcomes=in_order(*order),
                    by=user,
                    now=datetime.now(UTC),
                )
        except VersionConflict:
            return False
        return True

    with ThreadPoolExecutor() as threads:
        succeeded = list(threads.map(save_order, [(1, 2, 3, 4), (4, 3, 2, 1)]))

    assert sorted(succeeded) == [False, True]


def test_failed_calculation_saves_nothing(
    commissaire: TestClient,
    sessions: sessionmaker[Session],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    add_race(sessions)

    def fail(*_: object) -> None:
        raise RuntimeError

    monkeypatch.setattr(results_service, "replace_standings", fail)
    response = commissaire.put(
        address(1, "finish"), json={"version": 0, "outcomes": finish(*RIDERS)}
    )

    assert response.status_code == 500
    assert response.json()["code"] == "unexpected_error"
    assert commissaire.get(address(1)).json()["version"] == 0
    assert get_changes(commissaire) == []


# Confirming and correcting


def test_results_become_official_and_then_corrected(
    commissaire: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions)
    record(commissaire, 1, finish(1, 2, 3, 4))

    assert confirm(commissaire, 1)["status"] == "official"
    standings = get_general(sessions, 1)
    assert standings is not None
    assert standings.status == "official"

    corrected = record(commissaire, 1, finish(2, 1, 3, 4))
    assert corrected["status"] == "official, corrected"
    standings = get_general(sessions, 1)
    assert standings is not None
    assert standings.status == "official, corrected"
    # Corrected results need no second confirmation.
    assert confirm(commissaire, 1) == corrected


def test_confirming_needs_a_finished_stage_with_a_finish(
    commissaire: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions, progress={2: Progress.IN_PROGRESS})
    body = {"version": 0}
    assert commissaire.post(address(1, "confirm"), json=body).status_code == 409

    record(commissaire, 1, finish(*RIDERS))
    record(commissaire, 2, finish(*RIDERS))
    response = commissaire.post(address(2, "confirm"), json={"version": 1})
    assert response.json()["code"] == "wrong_status"


def test_only_results_that_were_seen_can_be_confirmed(
    commissaire: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions)
    record(commissaire, 1, finish(1, 2, 3, 4))
    record(commissaire, 1, finish(2, 1, 3, 4))

    response = commissaire.post(address(1, "confirm"), json={"version": 1})

    assert response.json()["code"] == "version_conflict"


def test_correcting_an_early_stage_changes_later_standings(
    commissaire: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions)
    record(commissaire, 1, finish(1, 2, 3, 4))
    record(commissaire, 2, finish(1, 2, 3, 4))
    confirm(commissaire, 2)

    record(commissaire, 1, finish(2, 3, 4, left={1: "disqualified"}))

    assert get_order(sessions, 1) == [2, 3, 4]
    assert get_order(sessions, 2) == [2, 3, 4]
    later = commissaire.get(address(2)).json()
    assert later["status"] == "official"
    assert len(later["outcomes"]) == 4
    assert later["ridersInRace"] == [2, 3, 4]


def test_withdrawn_abandon_adds_did_not_start_to_the_next_recorded_stage(
    commissaire: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions)
    record(commissaire, 1, finish(1, 2, 3, left={4: "abandoned"}))
    record(commissaire, 2, finish(1, 2, 3))
    record(commissaire, 3, finish(1, 2, 3))
    confirm(commissaire, 2)

    record(commissaire, 1, finish(1, 2, 3, 4))

    next_stage = commissaire.get(address(2)).json()
    assert next_stage["outcomes"][3]["outcome"] == "did not start"
    assert next_stage["status"] == "official, corrected"
    assert next_stage["version"] == 3
    assert commissaire.get(address(3)).json()["version"] == 1
    assert get_order(sessions, 1) == [1, 2, 3, 4]
    assert get_order(sessions, 3) == [1, 2, 3]
    assert [change["action"] for change in get_changes(commissaire)[:2]] == [
        'added "did not start" to the finish of stage 2 after the change of stage 1',
        "changed the finish of stage 1",
    ]


# Change log


def test_change_log_shows_who_changed_what(
    commissaire: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions)
    section = get_location_section(sessions, 1, "Sprint")
    save(commissaire, 1, section, {"startNumbers": [1]})
    save(commissaire, 1, section, {"startNumbers": [2]})
    withdrawal = {"startNumber": 4, "outcome": "abandoned"}
    save(commissaire, 1, "withdrawals", {"outcomes": [withdrawal]})
    record(commissaire, 1, finish(1, 2, 3, left={4: "abandoned"}))
    confirm(commissaire, 1)

    changes = get_changes(commissaire)

    assert [change["action"] for change in changes] == [
        "confirmed the results of stage 1",
        "recorded the finish of stage 1",
        "recorded the withdrawals of stage 1",
        "changed the order at Sprint of stage 1",
        "recorded the order at Sprint of stage 1",
    ]
    assert {change["by"] for change in changes} == {"Test commissaire"}
    assert changes[3]["oldValue"][0]["start_number"] == 1
    assert changes[3]["newValue"][0]["start_number"] == 2
    assert changes[4]["oldValue"] is None


def test_change_log_is_read_in_pages(
    commissaire: TestClient,
    sessions: sessionmaker[Session],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    for module in ("app.services.change_log", "app.routes.admin_changes"):
        monkeypatch.setattr(f"{module}.PAGE_SIZE", 2)
    add_race(sessions)
    for order in ((1, 2, 3, 4), (2, 1, 3, 4), (3, 2, 1, 4)):
        record(commissaire, 1, finish(*order))

    first = commissaire.get(f"/api/admin/races/{SLUG}/changes").json()
    second = commissaire.get(
        f"/api/admin/races/{SLUG}/changes", params={"before": first["nextBefore"]}
    ).json()

    assert [change["id"] for change in first["changes"]] == [3, 2]
    assert [change["id"] for change in second["changes"]] == [1]
    assert second["nextBefore"] is None


# Permissions


WRITES = [
    ("PUT", "finish", {"version": 0, "outcomes": []}),
    ("PUT", "withdrawals", {"version": 0, "outcomes": []}),
    ("PUT", "location-1", {"version": 0, "startNumbers": []}),
    ("PUT", "penalties", {"version": 0, "penalties": []}),
    ("POST", "confirm", {"version": 0}),
]


@pytest.mark.parametrize(("method", "section", "body"), WRITES)
def test_only_commissaires_change_results(
    client: TestClient,
    sessions: sessionmaker[Session],
    accounts: None,
    method: str,
    section: str,
    body: Json,
) -> None:
    add_race(sessions)
    assert client.request(method, address(1, section), json=body).status_code == 401

    sign_in(client, Role.ORGANISER)
    assert client.request(method, address(1, section), json=body).status_code == 403


def test_every_address_except_signing_in_needs_an_account(client: TestClient) -> None:
    paths = client.get("/openapi.json").json()["paths"]
    addresses = [
        (method, path)
        for path, methods in paths.items()
        for method in methods
        if path.startswith("/api/admin") and path != "/api/admin/session"
    ]

    assert addresses
    for method, path in addresses:
        assert client.request(method, path).status_code == 401, (method, path)


def test_drafts_are_hidden_from_commissaires(
    client: TestClient, sessions: sessionmaker[Session], accounts: None
) -> None:
    add_race(sessions, is_published=False)
    addresses = [address(1), f"/api/admin/races/{SLUG}/changes"]

    sign_in(client, Role.COMMISSAIRE)
    missing = client.get(address(1, slug="missing"))
    for draft in (client.get(url) for url in addresses):
        assert draft.status_code == 404
        assert draft.json() == missing.json()
    save_draft = client.put(
        address(1, "finish"), json={"version": 0, "outcomes": finish(*RIDERS)}
    )
    assert save_draft.status_code == 404

    sign_in(client, Role.ORGANISER)
    assert [client.get(url).status_code for url in addresses] == [200, 200]


def test_missing_stage_is_not_found(
    commissaire: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions)

    assert commissaire.get(address(99)).json()["code"] == "not_found"
