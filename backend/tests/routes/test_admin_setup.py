from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, date, datetime
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.data.models import ChangeLogEntry, Race, Role, Stage, Standings
from app.domain.race import Progress, RaceFormat
from app.domain.setup import RaceDetails
from app.services import race_setup
from app.services.accounts import SignedInUser
from app.services.errors import InvalidInput
from tests.conftest import sign_in
from tests.races import RIDERS, SLUG, add_race

type Json = dict[str, Any]

ADMIN = "/api/admin"
RACE = {
    "name": "Tour of Example 2026",
    "format": "stage race",
    "startDate": "2026-07-01",
    "endDate": "2026-07-05",
}
SPRINT = {
    "kind": "sprint",
    "name": "Market Square",
    "km": 40.5,
    "points": [20, 17],
    "bonuses": [3, 2, 1],
}
CLIMB = {
    "kind": "climb",
    "name": "High Pass",
    "km": 80,
    "climbCategory": "HC",
    "points": [20, 15],
}


def build_stage(day: int, hour: int = 10, **changes: object) -> Json:
    return {
        "date": f"2026-07-0{day}",
        "startTime": f"2026-07-0{day}T{hour:02}:00:00Z",
        "startCity": "Alphaville",
        "startCountry": "FRA",
        "finishCity": "Betatown",
        "finishCountry": "ITA",
        "distanceKm": 150.5,
        "type": "flat",
        "finishPoints": [50, 30],
        "finishBonuses": [10, 6, 4],
        "locations": [],
        **changes,
    }


def send(
    client: TestClient, method: str, path: str, body: object = None, status: int = 200
) -> Json:
    response = client.request(method, ADMIN + path, json=body)
    assert response.status_code == status, response.text
    return response.json() if response.content else {}


def get_field_errors(
    client: TestClient, method: str, path: str, body: object
) -> dict[str, str]:
    fields = send(client, method, path, body, status=422)["fields"]
    return {field["path"]: field["message"] for field in fields}


def create_race(client: TestClient, **changes: object) -> Json:
    return send(client, "POST", "/races", {**RACE, **changes}, status=201)


def add_stage(client: TestClient, slug: str, stage: Json) -> Json:
    return send(client, "POST", f"/races/{slug}/stages", stage, status=201)


def add_start_list(client: TestClient, slug: str) -> Json:
    """Enter one new team with two new riders."""
    team = {"name": f"Team {slug}", "code": "TEA", "country": "FRA"}
    team_id = send(client, "POST", "/teams", team, status=201)["id"]
    riders = []
    for number in (1, 2):
        rider = {
            "name": f"Rider {number} {slug}",
            "nationality": "FRA",
            "dateOfBirth": "2000-01-01",
        }
        rider_id = send(client, "POST", "/riders", rider, status=201)["id"]
        riders.append({"riderId": rider_id, "startNumber": number})
    teams = [{"teamId": team_id, "riders": riders}]
    return send(client, "PUT", f"/races/{slug}/start-list", {"teams": teams})


def get_actions(client: TestClient, slug: str) -> list[str]:
    changes = send(client, "GET", f"/races/{slug}/changes")["changes"]
    return [change["action"] for change in changes]


def get_version(sessions: sessionmaker[Session], slug: str) -> int:
    with sessions() as session:
        return session.scalars(select(Race.version).where(Race.slug == slug)).one()


# The whole flow


def test_race_is_set_up_published_and_raced(organiser: TestClient) -> None:
    race = create_race(organiser)
    assert race["slug"] == "tour-of-example-2026"
    assert not race["isPublished"]
    assert len(race["publishingProblems"]) == 2
    slug = race["slug"]

    add_stage(organiser, slug, build_stage(1, locations=[CLIMB, SPRINT]))
    add_stage(organiser, slug, build_stage(2))
    race = add_start_list(organiser, slug)
    assert race["publishingProblems"] == []
    # Riders reach the sprint first, whatever order it was entered in.
    names = [location["name"] for location in race["stages"][0]["locations"]]
    assert names == ["Market Square", "High Pass"]

    assert send(organiser, "POST", f"/races/{slug}/publish")["isPublished"]
    race = send(organiser, "POST", f"/races/{slug}/stages/1/start")
    assert race["progress"] == race["stages"][0]["progress"] == "in progress"
    send(organiser, "POST", f"/races/{slug}/stages/1/finish")
    send(organiser, "POST", f"/races/{slug}/stages/2/cancel")
    race = send(organiser, "POST", f"/races/{slug}/finish")

    assert race["progress"] == "finished"
    assert [stage["progress"] for stage in race["stages"]] == ["finished", "cancelled"]
    assert get_actions(organiser, slug) == [
        "finished the race",
        "cancelled stage 2",
        "finished stage 1",
        "started stage 1 and the race",
        "published the race",
        "added the start list",
        "added stage 2",
        "added stage 1",
        "created the race",
    ]
    assert race["version"] == 10


# Race details


def test_address_follows_the_name_until_the_race_is_published(
    organiser: TestClient,
) -> None:
    slug = create_race(organiser)["slug"]
    slug = send(organiser, "PATCH", f"/races/{slug}", {"name": "New Name"})["slug"]
    assert slug == "new-name"

    add_stage(organiser, slug, build_stage(1))
    add_start_list(organiser, slug)
    send(organiser, "POST", f"/races/{slug}/publish")
    race = send(organiser, "PATCH", f"/races/{slug}", {"name": "Newer Name"})

    assert race["name"] == "Newer Name"
    assert race["slug"] == "new-name"


def test_mistakes_in_race_details_are_shown(organiser: TestClient) -> None:
    slug = create_race(organiser)["slug"]
    add_stage(organiser, slug, build_stage(3))

    body = {**RACE, "endDate": "2026-06-30", "seriesId": 99}
    errors = get_field_errors(organiser, "POST", "/races", body)
    assert errors.keys() == {"name", "endDate", "seriesId"}

    path = f"/races/{slug}"
    errors = get_field_errors(organiser, "PATCH", path, {"startDate": "2026-07-04"})
    assert errors == {"startDate": "A stage takes place before this date."}
    errors = get_field_errors(organiser, "PATCH", path, {"name": None})
    assert errors.keys() == {"name"}


def test_second_race_waits_for_the_first_and_finds_the_name_taken(
    sessions: sessionmaker[Session], accounts: None
) -> None:
    user = SignedInUser(id=1, name="Test", role=Role.ORGANISER)
    details = RaceDetails(
        name="Tour",
        format=RaceFormat.STAGE_RACE,
        start_date=date(2026, 7, 1),
        end_date=date(2026, 7, 5),
    )

    def create() -> None:
        with sessions.begin() as session:
            race_setup.create_race(
                session, details=details, by=user, now=datetime.now(UTC)
            )

    with ThreadPoolExecutor() as threads:
        with sessions.begin() as session:
            race_setup.create_race(
                session, details=details, by=user, now=datetime.now(UTC)
            )
            second = threads.submit(create)
            with pytest.raises(TimeoutError):
                second.result(timeout=0.3)
        with pytest.raises(InvalidInput):
            second.result()


def test_unchanged_details_are_not_logged(organiser: TestClient) -> None:
    race = create_race(organiser)

    again = send(organiser, "PATCH", f"/races/{race['slug']}", RACE)

    assert again == race
    assert get_actions(organiser, race["slug"]) == ["created the race"]


# Stages


def test_stages_are_numbered_by_start_time(organiser: TestClient) -> None:
    slug = create_race(organiser)["slug"]
    add_stage(organiser, slug, build_stage(1))
    add_stage(organiser, slug, build_stage(5))

    # A forgotten stage goes in between, and can then move to another day.
    stages = add_stage(organiser, slug, build_stage(2))["stages"]
    assert [stage["date"][-1] for stage in stages] == ["1", "2", "5"]
    moved = send(organiser, "PUT", f"/stages/{stages[0]['id']}", build_stage(4))
    assert [stage["date"][-1] for stage in moved["stages"]] == ["2", "4", "5"]
    assert [stage["number"] for stage in moved["stages"]] == [1, 2, 3]

    first = moved["stages"][0]["id"]
    remaining = send(organiser, "DELETE", f"/stages/{first}")["stages"]
    assert [(s["number"], s["date"][-1]) for s in remaining] == [(1, "4"), (2, "5")]
    # Repeating the request cannot remove another stage.
    send(organiser, "DELETE", f"/stages/{first}", status=404)


def test_mistakes_in_a_stage_are_shown(organiser: TestClient) -> None:
    slug = create_race(organiser)["slug"]
    add_stage(organiser, slug, build_stage(1))
    stage = build_stage(
        1,
        distanceKm=60,
        finishBonuses=[],
        locations=[SPRINT, CLIMB, {**CLIMB, "id": 999, "km": 10}],
    )

    errors = get_field_errors(organiser, "POST", f"/races/{slug}/stages", stage)

    assert errors == {
        "startTime": "Another stage starts at this time.",
        "locations.0.bonuses": "Sprints can award bonuses only if the finish does.",
        "locations.1.km": "This is after the finish.",
        "locations.2": "This sprint or climb no longer exists.",
    }


def test_finish_cannot_be_added_as_a_location(organiser: TestClient) -> None:
    slug = create_race(organiser)["slug"]
    stage = build_stage(1, locations=[{**SPRINT, "kind": "finish"}])

    send(organiser, "POST", f"/races/{slug}/stages", stage, status=422)


def test_classic_has_one_stage(organiser: TestClient) -> None:
    slug = create_race(organiser, format="classic")["slug"]
    add_stage(organiser, slug, build_stage(1))

    send(organiser, "POST", f"/races/{slug}/stages", build_stage(2), status=409)


# Start list


def test_mistakes_in_a_start_list_name_the_riders(organiser: TestClient) -> None:
    first = create_race(organiser)["slug"]
    second = create_race(organiser, name="Other Race")["slug"]
    one = add_start_list(organiser, first)["teams"][0]
    two = add_start_list(organiser, second)["teams"][0]
    a, b = (rider["riderId"] for rider in one["riders"])
    body = {
        "teams": [
            {"teamId": one["teamId"], "riders": [{"riderId": a, "startNumber": 1}]},
            {
                "teamId": two["teamId"],
                "riders": [
                    {"riderId": a, "startNumber": 2},
                    {"riderId": b, "startNumber": 1},
                    {"riderId": 999, "startNumber": 3},
                ],
            },
            {"teamId": one["teamId"], "riders": []},
        ]
    }

    errors = get_field_errors(organiser, "PUT", f"/races/{first}/start-list", body)

    assert errors == {
        "teams.1.riders.0.riderId": f"Rider 1 {first} is already in Team {first}.",
        "teams.1.riders.1.startNumber": f"Number 1 is already used by Rider 1 {first}.",
        "teams.1.riders.2.riderId": "This rider does not exist.",
        "teams.2.teamId": f"Team {first} is already in the race.",
    }


def test_start_list_can_swap_numbers(organiser: TestClient) -> None:
    slug = create_race(organiser)["slug"]
    team = add_start_list(organiser, slug)["teams"][0]
    a, b = (rider["riderId"] for rider in team["riders"])
    riders = [{"riderId": a, "startNumber": 2}, {"riderId": b, "startNumber": 1}]
    body = {"teams": [{"teamId": team["teamId"], "riders": riders}]}

    race = send(organiser, "PUT", f"/races/{slug}/start-list", body)
    assert [rider["riderId"] for rider in race["teams"][0]["riders"]] == [b, a]

    again = send(organiser, "PUT", f"/races/{slug}/start-list", body)
    assert again["version"] == race["version"]


# After publishing and starting


def test_incomplete_race_cannot_be_published(organiser: TestClient) -> None:
    slug = create_race(organiser)["slug"]

    answer = send(organiser, "POST", f"/races/{slug}/publish", status=409)

    assert answer["code"] == "wrong_status"
    assert "Add at least one stage." in answer["message"]


def test_published_race_stays_complete(organiser: TestClient) -> None:
    slug = create_race(organiser)["slug"]
    stage_id = add_stage(organiser, slug, build_stage(1))["stages"][0]["id"]
    add_start_list(organiser, slug)
    send(organiser, "POST", f"/races/{slug}/publish")

    send(organiser, "DELETE", f"/stages/{stage_id}", status=409)
    send(organiser, "PUT", f"/races/{slug}/start-list", {"teams": []}, status=409)

    race = send(organiser, "GET", f"/races/{slug}")
    assert len(race["stages"]) == len(race["teams"]) == 1


def test_setup_is_locked_once_the_race_starts(organiser: TestClient) -> None:
    slug = create_race(organiser)["slug"]
    add_stage(organiser, slug, build_stage(1))
    stages = add_stage(organiser, slug, build_stage(2))["stages"]
    team = add_start_list(organiser, slug)["teams"][0]
    riders = [{"riderId": team["riders"][0]["riderId"], "startNumber": 5}]
    start_list = {"teams": [{"teamId": team["teamId"], "riders": riders}]}
    send(organiser, "POST", f"/races/{slug}/stages/1/start", status=409)
    send(organiser, "POST", f"/races/{slug}/publish")
    send(organiser, "POST", f"/races/{slug}/stages/1/start")

    for method, path, body in (
        ("PUT", f"/races/{slug}/start-list", start_list),
        ("POST", f"/races/{slug}/stages", build_stage(3)),
        ("DELETE", f"/stages/{stages[1]['id']}", None),
        ("PATCH", f"/races/{slug}", {"format": "classic"}),
    ):
        assert send(organiser, method, path, body, 409)["code"] == "wrong_status"

    first, second = (f"/stages/{stage['id']}" for stage in stages)
    errors = get_field_errors(organiser, "PUT", first, build_stage(3, type="hilly"))
    assert errors.keys() == {"startTime", "type"}
    # A later start on the same day is still possible.
    send(organiser, "PUT", second, build_stage(2, hour=11))


def test_stages_start_in_order(
    organiser: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions, progress=dict.fromkeys((1, 2, 3), Progress.UPCOMING))
    stages = f"/races/{SLUG}/stages"

    answer = send(organiser, "POST", f"{stages}/2/start", status=409)
    assert answer["message"] == "Finish or cancel stage 1 first."
    send(organiser, "POST", f"{stages}/1/finish", status=409)
    send(organiser, "POST", f"{stages}/1/cancel")
    started = send(organiser, "POST", f"{stages}/2/start")
    # Pressing the button twice does no harm.
    assert send(organiser, "POST", f"{stages}/2/start") == started
    send(organiser, "POST", f"{stages}/1/start", status=409)
    answer = send(organiser, "POST", f"/races/{SLUG}/finish", status=409)
    assert answer["message"] == "Finish or cancel stage 2 first."


def test_cancelled_race_cancels_its_remaining_stages(
    organiser: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions, progress={2: Progress.IN_PROGRESS, 3: Progress.UPCOMING})

    race = send(organiser, "POST", f"/races/{SLUG}/cancel")

    assert race["progress"] == "cancelled"
    assert [stage["progress"] for stage in race["stages"]] == [
        "finished",
        "cancelled",
        "cancelled",
    ]
    send(organiser, "POST", f"/races/{SLUG}/finish", status=409)


# Effects on results


def record_finish(client: TestClient, stage: int) -> None:
    sign_in(client, Role.COMMISSAIRE)
    outcomes = [
        {
            "startNumber": number,
            "outcome": "finished",
            "position": number,
            "recordedTime": 3600,
            "awardedTime": 3600,
        }
        for number in RIDERS
    ]
    body = {"version": 0, "outcomes": outcomes}
    send(client, "PUT", f"/races/{SLUG}/stages/{stage}/results/finish", body)
    sign_in(client, Role.ORGANISER)


def get_scores(sessions: sessionmaker[Session], kind: str) -> list[list[int]]:
    """Return the scores in the stored standings, by stage."""
    with sessions() as session:
        rows = session.scalars(
            select(Standings.rows)
            .join(Stage, Stage.id == Standings.stage_id)
            .where(Standings.kind == kind)
            .order_by(Stage.number)
        )
        return [[row["score"] for row in standings] for standings in rows]


def to_input(stage: Json, **changes: object) -> Json:
    """Turn a stage from an answer into the body for changing it."""
    ignored = {"id", "number", "progress", "resultStatus"}
    return {**{k: v for k, v in stage.items() if k not in ignored}, **changes}


def test_other_points_change_the_standings(
    organiser: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions)
    record_finish(organiser, 1)
    assert get_scores(sessions, "points") == [[50, 30]]
    stage = send(organiser, "GET", f"/races/{SLUG}")["stages"][0]

    path = f"/stages/{stage['id']}"
    send(organiser, "PUT", path, to_input(stage, finishPoints=[7, 5, 3]))

    assert get_scores(sessions, "points") == [[7, 5, 3]]


def test_cancelled_stage_leaves_the_standings(
    organiser: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions, progress={2: Progress.IN_PROGRESS})
    record_finish(organiser, 1)
    record_finish(organiser, 2)
    assert len(get_scores(sessions, "general")) == 2

    send(organiser, "POST", f"/races/{SLUG}/stages/2/cancel")

    assert len(get_scores(sessions, "general")) == 1


def test_youth_limit_changes_the_standings(
    organiser: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions)
    record_finish(organiser, 1)
    assert get_scores(sessions, "youth") == []

    body = {"youthBornOnOrAfter": "1995-01-03"}
    send(organiser, "PATCH", f"/races/{SLUG}", body)

    assert [len(scores) for scores in get_scores(sessions, "youth")] == [2]


def test_birth_date_changes_the_youth_standings(
    organiser: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions)
    record_finish(organiser, 1)
    body = {"youthBornOnOrAfter": "1995-01-03"}
    race = send(organiser, "PATCH", f"/races/{SLUG}", body)
    assert [len(scores) for scores in get_scores(sessions, "youth")] == [2]
    rider_id = race["teams"][0]["riders"][-1]["riderId"]

    rider = {"name": "Rider 4", "nationality": "FRA", "dateOfBirth": "1985-01-04"}
    send(organiser, "PUT", f"/riders/{rider_id}", rider)

    assert [len(scores) for scores in get_scores(sessions, "youth")] == [1]


def test_sprint_with_results_cannot_be_removed(
    organiser: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions)
    stage = send(organiser, "GET", f"/races/{SLUG}")["stages"][0]
    sprint, climb = stage["locations"]
    sign_in(organiser, Role.COMMISSAIRE)
    results = f"/races/{SLUG}/stages/1/results/location-{sprint['id']}"
    send(organiser, "PUT", results, {"version": 0, "startNumbers": [1]})
    sign_in(organiser, Role.ORGANISER)
    path = f"/stages/{stage['id']}"

    errors = get_field_errors(
        organiser, "PUT", path, to_input(stage, locations=[climb])
    )
    assert errors.keys() == {"locations"}
    as_climb = {**sprint, "kind": "climb", "climbCategory": "1", "bonuses": []}
    errors = get_field_errors(
        organiser, "PUT", path, to_input(stage, locations=[as_climb])
    )
    assert errors.keys() == {"locations.0.kind"}
    # Renaming it keeps the results, and the climb has none.
    renamed = to_input(stage, locations=[{**sprint, "name": "Renamed"}])
    send(organiser, "PUT", path, renamed)
    recorded = send(organiser, "GET", f"/races/{SLUG}/stages/1/results")
    assert recorded["passages"] == [{"locationId": sprint["id"], "startNumbers": [1]}]


# Teams, riders and series


def test_change_of_a_team_reaches_every_race_it_is_in(
    organiser: TestClient, sessions: sessionmaker[Session]
) -> None:
    slug = create_race(organiser)["slug"]
    other = create_race(organiser, name="Unrelated")["slug"]
    team = add_start_list(organiser, slug)["teams"][0]
    version, other_version = get_version(sessions, slug), get_version(sessions, other)
    body = {"name": "New Team", "code": "NEW", "country": "ITA"}

    for _ in range(2):  # The repetition changes nothing.
        send(organiser, "PUT", f"/teams/{team['teamId']}", body)

    assert get_version(sessions, slug) == version + 1
    assert get_version(sessions, other) == other_version
    assert get_actions(organiser, slug)[0] == f"changed the team Team {slug}"


def test_change_of_a_rider_reaches_every_race_they_are_in(
    organiser: TestClient, sessions: sessionmaker[Session]
) -> None:
    slug = create_race(organiser)["slug"]
    rider = add_start_list(organiser, slug)["teams"][0]["riders"][0]
    version = get_version(sessions, slug)
    body = {"name": "Ann Berg", "nationality": "NOR", "dateOfBirth": "2001-02-03"}

    changed = send(organiser, "PUT", f"/riders/{rider['riderId']}", body)

    assert changed["name"] == "Ann Berg"
    assert changed["slug"] == f"rider-1-{slug}"  # Shared links keep working.
    assert get_version(sessions, slug) == version + 1


def test_duplicate_teams_and_riders_are_rejected(organiser: TestClient) -> None:
    team = {"name": "Alpha", "code": "ALP", "country": "FRA"}
    rider = {"name": "Jan Berg", "nationality": "NOR", "dateOfBirth": "2001-02-03"}
    send(organiser, "POST", "/teams", team, status=201)
    send(organiser, "POST", "/riders", rider, status=201)

    assert get_field_errors(organiser, "POST", "/teams", team).keys() == {"name"}
    assert get_field_errors(organiser, "POST", "/riders", rider).keys() == {"name"}
    namesake = {**rider, "dateOfBirth": "1999-02-03"}
    assert send(organiser, "POST", "/riders", namesake, 201)["slug"] == "jan-berg-2"
    unborn = {**rider, "dateOfBirth": "2999-01-01"}
    errors = get_field_errors(organiser, "POST", "/riders", unborn)
    assert errors.keys() == {"dateOfBirth"}


def test_series_changes_reach_its_races(
    organiser: TestClient, sessions: sessionmaker[Session]
) -> None:
    series = send(organiser, "POST", "/series", {"name": "Example"}, status=201)
    first = create_race(organiser, name="First", seriesId=series["id"])["slug"]
    assert get_version(sessions, first) == 2

    # Another race joins, then leaves.
    second = create_race(organiser, name="Second")["slug"]
    joined = send(organiser, "PATCH", f"/races/{second}", {"seriesId": series["id"]})
    assert joined["series"] == {"id": series["id"], "name": "Example"}
    assert get_version(sessions, first) == 3
    send(organiser, "PATCH", f"/races/{second}", {"seriesId": None})
    assert get_version(sessions, first) == 4

    path = f"/series/{series['id']}"
    send(organiser, "PATCH", path, {"description": "Held every year"})
    assert get_version(sessions, first) == 5
    send(organiser, "DELETE", path, status=204)
    race = send(organiser, "GET", f"/races/{first}")
    assert race["series"] is None
    assert race["version"] == 6
    assert get_actions(organiser, first)[0] == "deleted the series Example"


def test_changes_without_a_race_are_logged(
    organiser: TestClient, sessions: sessionmaker[Session]
) -> None:
    send(organiser, "POST", "/series", {"name": "Example"}, status=201)

    with sessions() as session:
        entry = session.scalars(select(ChangeLogEntry)).one()
    assert entry.race_id is None
    assert entry.action == "created the series Example"


def test_scoring_defaults_make_a_valid_stage(organiser: TestClient) -> None:
    defaults = send(organiser, "GET", "/scoring-defaults")
    slug = create_race(organiser)["slug"]

    climbs = [
        {**CLIMB, "climbCategory": category, "points": points}
        for category, points in defaults["climbPoints"].items()
    ]
    sprint = {
        **SPRINT,
        "points": defaults["sprintPoints"],
        "bonuses": defaults["sprintBonuses"],
    }
    stage = build_stage(
        1,
        finishPoints=defaults["finishPoints"]["flat"],
        finishBonuses=defaults["finishBonuses"],
        locations=[sprint, *climbs],
    )

    assert len(add_stage(organiser, slug, stage)["stages"][0]["locations"]) == 6


# Permissions


def test_commissaires_see_published_races_but_cannot_change_them(
    client: TestClient, sessions: sessionmaker[Session], accounts: None
) -> None:
    add_race(sessions)
    add_race(sessions, slug="draft", is_published=False)

    sign_in(client, Role.COMMISSAIRE)
    races = client.get(f"{ADMIN}/races").json()
    assert [race["slug"] for race in races] == [SLUG]
    send(client, "GET", f"/races/{SLUG}")
    send(client, "GET", "/races/draft", status=404)

    sign_in(client, Role.ORGANISER)
    assert len(client.get(f"{ADMIN}/races").json()) == 2


def test_every_change_checks_the_role(client: TestClient, accounts: None) -> None:
    paths = client.get("/openapi.json").json()["paths"]
    changes = [
        (method, path)
        for path, methods in paths.items()
        for method in methods
        if path.startswith(ADMIN) and method != "get" and "/session" not in path
    ]
    assert len(changes) > 20

    for role in Role:
        sign_in(client, role)
        for method, path in changes:
            is_result = "/results/" in path or path.endswith("/simulation")
            is_for_admin = path.endswith("/owner") or "/users/" in path
            is_allowed = role is Role.ADMIN or (
                not is_for_admin and is_result == (role is Role.COMMISSAIRE)
            )
            status = client.request(method, path).status_code
            assert (status != 403) == is_allowed, (role, method, path)


@pytest.mark.parametrize(
    "path", ["/teams", "/riders", "/series", "/scoring-defaults", "/users"]
)
def test_only_organisers_read_setup_data(commissaire: TestClient, path: str) -> None:
    send(commissaire, "GET", path, status=403)
