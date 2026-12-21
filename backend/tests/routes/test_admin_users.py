"""Accounts, and who works with which race."""

from datetime import UTC, datetime
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from app.data.models import Role, SimulationStep, User
from app.domain.race import Progress
from app.services.accounts import create_account
from app.services.passwords import is_password_correct
from app.services.simulation import run_next_step
from tests.conftest import PASSWORD, sign_in
from tests.races import SLUG, add_race
from tests.routes.test_admin_deletion import find
from tests.routes.test_admin_results import confirm, finish, record
from tests.routes.test_admin_setup import (
    add_start_list,
    build_stage,
    create_race,
    get_actions,
    get_field_errors,
    send,
)
from tests.routes.test_admin_simulation import start

type Json = dict[str, Any]

FIRST_PASSWORD = "first password"  # noqa: S105 - test value
OWN_PASSWORD = "chosen by myself"  # noqa: S105 - test value


@pytest.fixture
def people(
    sessions: sessionmaker[Session], accounts: None, password_hash: str
) -> dict[str, int]:
    """Add a second organiser and a second commissaire. Return the id of every username."""
    with sessions.begin() as session:
        for username, role in (
            ("organiser2", Role.ORGANISER),
            ("commissaire2", Role.COMMISSAIRE),
        ):
            create_account(
                session,
                username=username,
                name=f"Test {username}",
                role=role,
                password_hash=password_hash,
            )
        session.flush()
        return {user.username: user.id for user in session.scalars(select(User))}


def sign_in_as(
    client: TestClient, username: str, password: str = PASSWORD, status: int = 200
) -> Json:
    body = {"username": username, "password": password}
    return send(client, "POST", "/session", body, status=status)


def build_account(username: str = "anna", role: str = "commissaire") -> Json:
    return {
        "username": username,
        "name": f"New {username}",
        "role": role,
        "password": FIRST_PASSWORD,
    }


def get_slugs(client: TestClient) -> list[str]:
    return [race["slug"] for race in client.get("/api/admin/races").json()]


# Races


def test_organisers_see_only_their_own_races(
    client: TestClient, people: dict[str, int]
) -> None:
    sign_in_as(client, "organiser")
    slug = create_race(client)["slug"]
    stage = send(client, "POST", f"/races/{slug}/stages", build_stage(1), status=201)
    stage_id = stage["stages"][0]["id"]

    sign_in_as(client, "organiser2")

    assert get_slugs(client) == []
    missing = send(client, "GET", "/races/missing", status=404)
    assert send(client, "GET", f"/races/{slug}", status=404) == missing
    for method, path, body in (
        ("GET", f"/races/{slug}/changes", None),
        ("GET", f"/races/{slug}/stages/1/results", None),
        ("PATCH", f"/races/{slug}", {"name": "Mine now"}),
        ("DELETE", f"/races/{slug}", None),
        ("PUT", f"/races/{slug}/start-list", {"teams": []}),
        ("PUT", f"/races/{slug}/commissaires", {"userIds": []}),
        ("POST", f"/races/{slug}/stages", build_stage(2)),
        ("PUT", f"/stages/{stage_id}", build_stage(2)),
        ("DELETE", f"/stages/{stage_id}", None),
        ("POST", f"/races/{slug}/publish", None),
        ("POST", f"/races/{slug}/finish", None),
        ("POST", f"/races/{slug}/cancel", None),
        ("POST", f"/races/{slug}/stages/1/start", None),
        ("POST", f"/races/{slug}/stages/1/finish", None),
        ("POST", f"/races/{slug}/stages/1/cancel", None),
    ):
        send(client, method, path, body, status=404)

    sign_in_as(client, "organiser")
    assert get_slugs(client) == [slug]
    assert send(client, "GET", f"/races/{slug}")["owner"]["name"] == "Test organiser"


def test_commissaires_work_only_with_races_they_are_assigned_to(
    client: TestClient, people: dict[str, int], sessions: sessionmaker[Session]
) -> None:
    add_race(sessions)
    sign_in_as(client, "organiser")
    assigned = {"userIds": [people["commissaire2"]]}
    race = send(client, "PUT", f"/races/{SLUG}/commissaires", assigned)
    assert [user["name"] for user in race["commissaires"]] == ["Test commissaire2"]
    assert get_actions(client, SLUG)[0] == "changed the commissaires"

    sign_in_as(client, "commissaire2")
    assert get_slugs(client) == [SLUG]
    record(client, 1, finish(1, 2, 3, 4))

    sign_in_as(client, "commissaire")
    assert get_slugs(client) == []
    results = f"/races/{SLUG}/stages/1/results"
    send(client, "GET", results, status=404)
    send(client, "PUT", f"{results}/penalties", {"version": 1, "penalties": []}, 404)
    send(client, "POST", f"{results}/confirm", {"version": 1}, status=404)
    assert send(client, "GET", "/changes")["changes"] == []


def test_assigned_commissaire_sees_a_draft_only_once_it_is_published(
    client: TestClient, people: dict[str, int]
) -> None:
    sign_in_as(client, "organiser")
    slug = create_race(client)["slug"]
    send(client, "POST", f"/races/{slug}/stages", build_stage(1), status=201)
    add_start_list(client, slug)
    assigned = {"userIds": [people["commissaire"]]}
    send(client, "PUT", f"/races/{slug}/commissaires", assigned)

    sign_in_as(client, "commissaire")
    send(client, "GET", f"/races/{slug}", status=404)

    sign_in_as(client, "organiser")
    send(client, "POST", f"/races/{slug}/publish")
    sign_in_as(client, "commissaire")
    send(client, "GET", f"/races/{slug}")


def test_only_active_commissaires_can_be_assigned(
    client: TestClient, people: dict[str, int], sessions: sessionmaker[Session]
) -> None:
    add_race(sessions)
    sign_in_as(client, "admin")
    inactive = {"isActive": False}
    send(client, "PATCH", f"/users/{people['commissaire2']}", inactive)
    path = f"/races/{SLUG}/commissaires"

    # Already assigned, so saving the others again does not fail because of them.
    both = [people["commissaire"], people["commissaire2"]]
    send(client, "PUT", path, {"userIds": both})
    send(client, "PUT", path, {"userIds": []})
    errors = get_field_errors(
        client, "PUT", path, {"userIds": [*both, people["organiser"]]}
    )

    assert errors.keys() == {"userIds.1", "userIds.2"}


def test_admin_works_with_every_race_and_can_record_results(
    client: TestClient, people: dict[str, int], sessions: sessionmaker[Session]
) -> None:
    add_race(sessions)
    sign_in_as(client, "organiser2")
    draft = create_race(client)["slug"]

    sign_in_as(client, "admin")

    assert set(get_slugs(client)) == {SLUG, draft}
    send(client, "PATCH", f"/races/{draft}", {"endDate": "2026-07-04"})
    record(client, 1, finish(1, 2, 3, 4))
    confirm(client, 1)


def test_admin_hands_a_race_over_to_another_organiser(
    client: TestClient, people: dict[str, int]
) -> None:
    sign_in_as(client, "organiser")
    slug = create_race(client)["slug"]
    path = f"/races/{slug}/owner"
    send(client, "PUT", path, {"userId": people["organiser2"]}, status=403)

    sign_in_as(client, "admin")
    wrong = {"userId": people["commissaire"]}
    assert get_field_errors(client, "PUT", path, wrong).keys() == {"userId"}
    race = send(client, "PUT", path, {"userId": people["organiser2"]})
    assert race["owner"]["id"] == people["organiser2"]

    sign_in_as(client, "organiser")
    assert get_slugs(client) == []
    sign_in_as(client, "organiser2")
    assert get_slugs(client) == [slug]


# Teams, riders and series that several organisers use


def test_shared_things_are_changed_only_by_their_only_user_or_the_admin(
    client: TestClient, people: dict[str, int]
) -> None:
    sign_in_as(client, "organiser")
    series = send(client, "POST", "/series", {"name": "Cup"}, status=201)
    slug = create_race(client, seriesId=series["id"])["slug"]
    add_start_list(client, slug)
    team = find(client, "teams", f"Team {slug}")
    rider = find(client, "riders", f"Rider 1 {slug}")
    assert team["canChange"]
    assert rider["canChange"]
    assert find(client, "series", "Cup")["canChange"]
    details = {"name": "Renamed", "code": "NEW", "country": "FRA"}
    born = {"name": "Renamed", "nationality": "FRA", "dateOfBirth": "2001-01-01"}

    sign_in_as(client, "organiser2")

    # They can be used, but nothing shows that a draft of someone else uses them too.
    seen = find(client, "teams", f"Team {slug}")
    assert (seen["canChange"], seen["riderCount"]) == (False, 0)
    seen = find(client, "riders", f"Rider 1 {slug}")
    assert (seen["canChange"], seen["teamName"]) == (False, None)
    seen = find(client, "series", "Cup")
    assert (seen["canChange"], seen["raceCount"]) == (False, 0)
    send(client, "PUT", f"/teams/{team['id']}", details, status=403)
    send(client, "DELETE", f"/teams/{team['id']}", status=403)
    send(client, "PUT", f"/riders/{rider['id']}", born, status=403)
    send(client, "DELETE", f"/riders/{rider['id']}", status=403)
    send(client, "PATCH", f"/series/{series['id']}", {"name": "New"}, status=403)
    send(client, "DELETE", f"/series/{series['id']}", status=403)

    sign_in_as(client, "admin")
    send(client, "PUT", f"/teams/{team['id']}", details)
    send(client, "PUT", f"/riders/{rider['id']}", born)
    send(client, "DELETE", f"/series/{series['id']}", status=204)


def test_log_of_everything_leaves_out_what_others_do(
    client: TestClient, people: dict[str, int]
) -> None:
    sign_in_as(client, "organiser")
    slug = create_race(client, name="Secret Race")["slug"]
    send(client, "DELETE", f"/races/{slug}")
    create_race(client, name="Second Secret")
    send(client, "POST", "/series", {"name": "Secret Cup"}, status=201)
    assert len(send(client, "GET", "/changes")["changes"]) == 4

    sign_in_as(client, "organiser2")
    assert send(client, "GET", "/changes")["changes"] == []

    sign_in_as(client, "admin")
    assert len(send(client, "GET", "/changes")["changes"]) == 4


# Accounts


def test_new_account_works_only_after_choosing_an_own_password(
    client: TestClient, people: dict[str, int]
) -> None:
    sign_in_as(client, "organiser")
    created = send(client, "POST", "/users", build_account(" Anna.B "), status=201)
    assert created["username"] == "anna.b"
    assert created["mustChangePassword"]

    signed_in = sign_in_as(client, "anna.b", FIRST_PASSWORD)
    assert signed_in["mustChangePassword"]
    refused = send(client, "GET", "/races", status=403)
    assert refused["code"] == "password_change_needed"

    def change(current: str, new: str) -> dict[str, str]:
        body = {"currentPassword": current, "newPassword": new}
        return get_field_errors(client, "PUT", "/session/password", body)

    assert change("wrong", OWN_PASSWORD).keys() == {"currentPassword"}
    assert change(FIRST_PASSWORD, "short").keys() == {"newPassword"}
    assert change(FIRST_PASSWORD, FIRST_PASSWORD).keys() == {"newPassword"}
    body = {"currentPassword": FIRST_PASSWORD, "newPassword": OWN_PASSWORD}
    changed = send(client, "PUT", "/session/password", body)

    assert not changed["mustChangePassword"]
    assert get_slugs(client) == []
    sign_in_as(client, "anna.b", FIRST_PASSWORD, status=401)
    sign_in_as(client, "anna.b", OWN_PASSWORD)


def test_guessing_the_current_password_is_slowed_down(
    client: TestClient, people: dict[str, int]
) -> None:
    sign_in_as(client, "organiser")
    body = {"currentPassword": "wrong", "newPassword": OWN_PASSWORD}

    for _ in range(5):
        send(client, "PUT", "/session/password", body, status=422)

    body["currentPassword"] = PASSWORD
    send(client, "PUT", "/session/password", body, status=429)


@pytest.mark.parametrize(
    ("creator", "role", "status"),
    [
        ("admin", "organiser", 201),
        ("admin", "commissaire", 201),
        ("admin", "admin", 403),
        ("organiser", "commissaire", 201),
        ("organiser", "organiser", 403),
        ("organiser", "admin", 403),
        ("commissaire", "commissaire", 403),
    ],
)
def test_who_can_add_whom(
    client: TestClient, people: dict[str, int], creator: str, role: str, status: int
) -> None:
    sign_in_as(client, creator)

    send(client, "POST", "/users", build_account(role=role), status=status)


def test_username_is_unique_and_plain(
    client: TestClient, people: dict[str, int]
) -> None:
    sign_in_as(client, "admin")

    for username in ("Organiser", "two words", "ab"):
        errors = get_field_errors(client, "POST", "/users", build_account(username))
        assert errors.keys() == {"username"}


def test_organisers_see_only_active_commissaires(
    client: TestClient, people: dict[str, int]
) -> None:
    def get_usernames() -> set[str]:
        return {user["username"] for user in client.get("/api/admin/users").json()}

    sign_in_as(client, "admin")
    assert get_usernames() == set(people)
    path = f"/users/{people['commissaire2']}"
    send(client, "PATCH", path, {"isActive": False})

    sign_in_as(client, "organiser")
    assert get_usernames() == {"commissaire"}


def test_deactivating_ends_sessions_at_once(
    client: TestClient, people: dict[str, int]
) -> None:
    sign_in_as(client, "organiser")
    token = client.cookies["session"]
    path = f"/users/{people['organiser']}"
    sign_in_as(client, "admin")
    send(client, "PATCH", path, {"isActive": False})
    admin_token = client.cookies["session"]

    client.cookies.clear()
    client.cookies.set("session", token)
    send(client, "GET", "/session", status=401)
    client.cookies.clear()
    refused = sign_in_as(client, "organiser", status=401)
    assert refused["code"] == "wrong_credentials"

    client.cookies.set("session", admin_token)
    send(client, "PATCH", path, {"isActive": True})
    client.cookies.clear()
    sign_in_as(client, "organiser")


def test_admin_cannot_be_locked_out_in_the_app(
    client: TestClient, people: dict[str, int]
) -> None:
    sign_in_as(client, "admin")
    path = f"/users/{people['admin']}"

    send(client, "PATCH", path, {"isActive": False}, status=403)
    body = {"password": FIRST_PASSWORD}
    send(client, "PUT", f"{path}/password", body, status=403)


def test_reset_password_must_be_changed(
    client: TestClient, people: dict[str, int], sessions: sessionmaker[Session]
) -> None:
    sign_in_as(client, "admin")
    path = f"/users/{people['organiser']}/password"
    send(client, "PUT", path, {"password": FIRST_PASSWORD})

    log = str(send(client, "GET", "/changes"))
    assert "reset the password of the organiser Test organiser" in log
    assert FIRST_PASSWORD not in log
    with sessions() as session:
        user = session.get(User, people["organiser"])
        assert user is not None
        assert is_password_correct(FIRST_PASSWORD, user.password_hash)
        assert user.must_change_password
    sign_in_as(client, "organiser", status=401)
    assert sign_in_as(client, "organiser", FIRST_PASSWORD)["mustChangePassword"]


def test_simulation_stops_when_its_commissaire_leaves_the_race(
    client: TestClient, people: dict[str, int], sessions: sessionmaker[Session]
) -> None:
    add_race(sessions, progress=dict.fromkeys((1, 2, 3), Progress.UPCOMING))
    start(sessions, datetime(2026, 7, 1, tzinfo=UTC))
    sign_in(client, Role.ORGANISER)
    send(client, "PUT", f"/races/{SLUG}/commissaires", {"userIds": []})

    with sessions.begin() as session:
        assert run_next_step(session, datetime(2026, 7, 2, tzinfo=UTC))

    with sessions() as session:
        assert session.scalars(select(SimulationStep)).all() == []
    assert get_actions(client, SLUG)[0] == "stopped the simulation of stage 1"
