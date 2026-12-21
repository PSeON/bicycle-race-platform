from datetime import UTC, date, datetime
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select, update
from sqlalchemy.orm import Session, sessionmaker

from app.data.database import open_snapshot
from app.data.models import Race, RaceSeries, Role, ScoringLocation, Stage
from app.domain.race import (
    Outcome,
    Penalty,
    PenaltyType,
    Progress,
    RaceFormat,
    StageOutcome,
)
from app.services import results
from app.services.accounts import SignedInUser
from app.services.public_races import calculate_age
from tests.conftest import sign_in
from tests.domain.builders import finished, left
from tests.races import RIDERS, SLUG, add_race

type Json = dict[str, Any]

RACE = f"/api/public/races/{SLUG}"
USER = SignedInUser(id=2, name="Test", role=Role.COMMISSAIRE)
NOW = datetime(2026, 7, 1, 15, tzinfo=UTC)


def get(client: TestClient, path: str = "", status: int = 200) -> Json:
    response = client.get(RACE + path)
    assert response.status_code == status, response.text
    return response.json()


def record(
    sessions: sessionmaker[Session],
    stage: int,
    outcomes: list[StageOutcome],
    version: int = 0,
) -> None:
    with sessions.begin() as session:
        results.save_finish(
            session,
            slug=SLUG,
            stage_number=stage,
            version=version,
            outcomes=outcomes,
            by=USER,
            now=NOW,
        )


def order(*numbers: int) -> list[StageOutcome]:
    """Return a finish in this order, with ten seconds between riders."""
    return [
        finished(number, position, 3600 + 10 * position)
        for position, number in enumerate(numbers, start=1)
    ]


def change_race(sessions: sessionmaker[Session], **values: object) -> None:
    with sessions.begin() as session:
        session.execute(update(Race).where(Race.slug == SLUG).values(**values))


@pytest.fixture
def race(sessions: sessionmaker[Session], accounts: None) -> sessionmaker[Session]:
    """Add a race with a finished stage, one in progress and an upcoming one."""
    add_race(sessions, progress={2: Progress.IN_PROGRESS, 3: Progress.UPCOMING})
    return sessions


# Races


def test_current_races_come_first(
    client: TestClient, sessions: sessionmaker[Session]
) -> None:
    races = {
        "old": (Progress.FINISHED, 1),
        "recent": (Progress.FINISHED, 2),
        "now": (Progress.IN_PROGRESS, 3),
        "next": (Progress.UPCOMING, 4),
        "later": (Progress.UPCOMING, 5),
    }
    for slug, (progress, day) in reversed(races.items()):
        add_race(sessions, slug=slug)
        with sessions.begin() as session:
            session.execute(
                update(Race)
                .where(Race.slug == slug)
                .values(progress=progress, start_date=date(2026, 6, day))
            )
    add_race(sessions, slug="draft", is_published=False)

    answer = client.get("/api/public/races").json()

    assert [race["slug"] for race in answer] == [
        "now",
        "next",
        "later",
        "recent",
        "old",
    ]
    assert answer[0]["countries"] == ["FRA"]


def test_list_names_the_leader_once_a_stage_counts(
    client: TestClient, race: sessionmaker[Session]
) -> None:
    def get_leader() -> Json | None:
        return client.get("/api/public/races").json()[0]["leader"]

    assert get_leader() is None
    record(race, 1, order(1, 2, 3, 4))
    # Bonuses put rider 2, second twice, ahead of the winners of both stages.
    record(race, 2, order(3, 2, 1, 4))

    assert get_leader() == {
        "name": "Rider 2",
        "afterStage": 2,
        "status": "provisional",
    }


def test_list_names_the_winner_of_a_classic(
    client: TestClient, race: sessionmaker[Session]
) -> None:
    record(race, 1, order(3, 1, 2, 4))
    change_race(race, format=RaceFormat.CLASSIC, progress=Progress.FINISHED)

    leader = client.get("/api/public/races").json()[0]["leader"]

    assert leader == {"name": "Rider 3", "afterStage": 1, "status": "provisional"}


def test_race_before_any_results(
    client: TestClient, race: sessionmaker[Session]
) -> None:
    answer = get(client)

    assert answer["currentStage"] == 2
    assert answer["latestResult"] is None
    assert answer["standings"] == []
    assert answer["race"]["classifications"] == ["general", "points", "mountains"]
    assert [stage["resultStatus"] for stage in answer["stages"]] == [None] * 3
    assert answer["teams"][0]["riderCount"] == len(RIDERS)


def test_race_shows_the_latest_result_and_leaders(
    client: TestClient, race: sessionmaker[Session]
) -> None:
    record(race, 1, order(1, 2, 3, 4))
    record(race, 2, order(4, 3, 2, 1))

    answer = get(client)

    assert answer["latestResult"]["stageNumber"] == 2
    rows = answer["latestResult"]["rows"]
    assert [row["rider"]["startNumber"] for row in rows] == [4, 3, 2]
    assert [row["gap"] for row in rows] == [0, 10, 20]
    general = answer["standings"][0]
    assert (general["kind"], general["afterStage"]) == ("general", 2)
    assert len(general["rows"]) == 3


def test_series_links_only_to_published_races(
    client: TestClient, race: sessionmaker[Session]
) -> None:
    add_race(race, slug="other")
    add_race(race, slug="draft", is_published=False)
    with race.begin() as session:
        series = RaceSeries(name="Series")
        session.add(series)
        session.flush()
        session.execute(update(Race).values(series_id=series.id))

    answer = get(client)

    assert [other["slug"] for other in answer["series"]["otherRaces"]] == ["other"]


# Stages


def test_stage_shows_everything_recorded(
    client: TestClient, race: sessionmaker[Session]
) -> None:
    with race() as session:
        sprint_id = session.scalars(
            select(ScoringLocation.id)
            .join(Stage, Stage.id == ScoringLocation.stage_id)
            .where(Stage.number == 1, ScoringLocation.name == "Sprint")
        ).one()
    with race.begin() as session:
        results.save_passages(
            session,
            slug=SLUG,
            stage_number=1,
            location_id=sprint_id,
            version=0,
            start_numbers=[4, 2, 1],
            by=USER,
            now=NOW,
        )
    record(race, 1, [*order(2, 1, 3), left(4)], version=1)
    with race.begin() as session:
        results.save_penalties(
            session,
            slug=SLUG,
            stage_number=1,
            version=2,
            penalties=[
                Penalty(
                    start_number=3, type=PenaltyType.TIME, amount=20, reason="Drafting"
                )
            ],
            by=USER,
            now=NOW,
        )

    answer = get(client, "/stages/1")

    assert answer["stage"]["resultStatus"] == "provisional"
    assert answer["lastChangedAt"] == "2026-07-01T15:00:00Z"
    assert answer["stageCount"] == 3
    winner = answer["finish"][0]
    assert winner == {
        "position": 1,
        "rider": {
            "slug": "test-tour-rider-2",
            "name": "Rider 2",
            "nationality": "FRA",
            "startNumber": 2,
            "team": {"slug": "test-tour-team", "name": "Team", "code": "TEA"},
        },
        "time": 3610,
        "gap": 0,
        "hundredths": None,
    }
    assert [w["outcome"] for w in answer["withdrawals"]] == ["abandoned"]
    sprint, climb = answer["locations"]
    assert [(r["place"], r["points"], r["bonus"]) for r in sprint["rows"]] == [
        (1, 20, 3),
        (2, 17, 2),
        (3, 0, 0),
    ]
    assert climb["rows"] == []
    assert answer["penalties"][0]["reason"] == "Drafting"


def test_upcoming_stage_has_no_results(
    client: TestClient, race: sessionmaker[Session]
) -> None:
    answer = get(client, "/stages/3")

    assert answer["stage"]["resultStatus"] is None
    assert answer["finish"] == answer["withdrawals"] == answer["penalties"] == []


# Standings


def test_standings_can_be_read_after_any_stage(
    client: TestClient, race: sessionmaker[Session]
) -> None:
    record(race, 1, order(1, 2, 3, 4))
    record(race, 2, [*order(2, 4, 3), left(1)])

    first = get(client, "/stages/1/standings/general")
    second = get(client, "/stages/2/standings/general")

    assert [row["rider"]["startNumber"] for row in first["rows"]] == [1, 2, 3, 4]
    assert {row["movement"] for row in first["rows"]} == {None}
    # The bonus for second place brings rider 4 past rider 3.
    assert [row["rider"]["startNumber"] for row in second["rows"]] == [2, 4, 3]
    assert [row["movement"] for row in second["rows"]] == [1, 2, 0]
    assert second["rows"][0]["gap"] == 0
    assert second["stagesWithStandings"] == [1, 2]
    assert second["lastChangedAt"] == "2026-07-01T15:00:00Z"


def test_stage_without_standings_is_not_an_error(
    client: TestClient, race: sessionmaker[Session]
) -> None:
    record(race, 1, order(1, 2, 3, 4))

    answer = get(client, "/stages/3/standings/general")

    assert answer["status"] is None
    assert answer["rows"] == []
    assert answer["stagesWithStandings"] == [1]


def test_missing_classifications_are_not_found(
    client: TestClient, race: sessionmaker[Session]
) -> None:
    get(client, "/stages/1/standings/youth", status=404)
    change_race(race, youth_born_on_or_after=date(2000, 1, 1))
    get(client, "/stages/1/standings/youth")
    change_race(race, format=RaceFormat.CLASSIC)
    get(client, "/stages/1/standings/general", status=404)
    assert get(client)["race"]["classifications"] == []


# Riders and teams


def test_rider_shows_results_and_current_places(
    client: TestClient, race: sessionmaker[Session]
) -> None:
    record(race, 1, order(1, 2, 3, 4))
    record(race, 2, [*order(1, 2, 3), left(4, Outcome.DISQUALIFIED)])

    second = get(client, "/riders/test-tour-rider-2")
    assert second["age"] == 31
    assert second["departure"] is None
    assert second["standingsAfterStage"] == 2
    assert [(s["kind"], s["rank"]) for s in second["standings"]] == [
        ("general", 2),
        ("points", 2),
    ]
    assert [
        (s["stage"]["number"], s["position"], s["gap"]) for s in second["stages"]
    ] == [
        (1, 2, 10),
        (2, 2, 10),
    ]

    last = get(client, "/riders/test-tour-rider-4")
    assert last["departure"] == {"stageNumber": 2, "outcome": "disqualified"}
    assert last["standings"] == []
    assert last["stages"][1]["time"] is None


def test_leaving_on_a_cancelled_stage_does_not_count(
    client: TestClient, race: sessionmaker[Session]
) -> None:
    record(race, 1, order(1, 2, 3, 4))
    record(race, 2, [*order(1, 2, 3), left(4)])
    with race.begin() as session:
        session.execute(
            update(Stage).where(Stage.number == 2).values(progress=Progress.CANCELLED)
        )

    assert get(client, "/riders/test-tour-rider-4")["departure"] is None
    assert get(client)["latestResult"]["stageNumber"] == 1


def test_team_shows_all_riders_including_those_who_left(
    client: TestClient, race: sessionmaker[Session]
) -> None:
    record(race, 1, [*order(3, 2, 1), left(4)])

    answer = get(client, "/teams/test-tour-team")

    assert [rider["rider"]["startNumber"] for rider in answer["riders"]] == [1, 2, 3, 4]
    assert [len(rider["standings"]) > 0 for rider in answer["riders"]] == [
        True,
        True,
        True,
        False,
    ]
    assert answer["riders"][3]["departure"]["outcome"] == "abandoned"


@pytest.mark.parametrize(
    ("on", "age"),
    [(date(2026, 2, 28), 25), (date(2026, 3, 1), 26), (date(2028, 2, 29), 28)],
)
def test_age_counts_whole_years(on: date, age: int) -> None:
    assert calculate_age(date(2000, 2, 29), on) == age


# Privacy, caching and consistency


ADDRESSES = [
    "",
    "/version",
    "/stages/1",
    "/stages/1/standings/general",
    "/riders/test-tour-rider-1",
    "/teams/test-tour-team",
]


@pytest.mark.parametrize("path", ADDRESSES)
def test_drafts_look_like_missing_races_even_for_organisers(
    client: TestClient, race: sessionmaker[Session], path: str
) -> None:
    get(client, path)
    missing = client.get(f"/api/public/races/missing{path}")
    change_race(race, is_published=False)
    sign_in(client, Role.ORGANISER)

    draft = client.get(RACE + path)

    assert draft.status_code == 404
    assert draft.json() == missing.json()


@pytest.mark.parametrize("path", ["/stages/9", "/riders/nobody", "/teams/none"])
def test_missing_pages_are_not_found(
    client: TestClient, race: sessionmaker[Session], path: str
) -> None:
    assert get(client, path, status=404)["code"] == "not_found"


def test_public_part_is_read_only_and_hides_birth_dates(client: TestClient) -> None:
    schema = client.get("/openapi.json").json()
    public = {
        path: methods
        for path, methods in schema["paths"].items()
        if path.startswith("/api/public")
    }
    assert len(public) == 7
    assert all(methods.keys() == {"get"} for methods in public.values())

    # Follow every type that the public answers use.
    used: set[str] = set()
    waiting = [str(public)]
    while waiting:
        text = waiting.pop()
        for name in schema["components"]["schemas"]:
            if f"schemas/{name}'" in text and name not in used:
                used.add(name)
                waiting.append(str(schema["components"]["schemas"][name]))
    fields = {
        field
        for name in used
        for field in schema["components"]["schemas"][name].get("properties", {})
    }
    assert "startNumber" in fields
    assert not {field for field in fields if "birth" in field.lower()}


def test_version_rises_with_a_change(
    client: TestClient, race: sessionmaker[Session]
) -> None:
    before = get(client, "/version")["version"]
    record(race, 1, order(1, 2, 3, 4))

    assert get(client, "/version")["version"] == before + 1
    assert get(client)["race"]["version"] == before + 1


def test_browsers_check_every_answer_again(
    client: TestClient, race: sessionmaker[Session]
) -> None:
    assert client.get(RACE).headers["cache-control"] == "no-cache"


def test_answer_never_mixes_two_moments(race: sessionmaker[Session]) -> None:
    query = select(Race.version).where(Race.slug == SLUG)
    with open_snapshot(race) as session:
        before = session.scalar(query)
        record(race, 1, order(1, 2, 3, 4))

        assert session.scalar(query) == before
