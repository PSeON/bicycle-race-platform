from datetime import date
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import Text, select, update
from sqlalchemy.orm import Session, sessionmaker

from app.data.models import ChangeLogEntry, Race, Rider, Role
from tests.conftest import sign_in
from tests.races import SLUG, add_race
from tests.routes.test_admin_results import confirm, finish, get_order, record
from tests.routes.test_admin_setup import (
    add_stage,
    add_start_list,
    build_stage,
    create_race,
    send,
)

type Json = dict[str, Any]


def get_list(client: TestClient, kind: str) -> list[Json]:
    return client.get(f"/api/admin/{kind}").json()


def find(client: TestClient, kind: str, name: str) -> Json:
    return next(item for item in get_list(client, kind) if item["name"] == name)


def add_results(client: TestClient, sessions: sessionmaker[Session]) -> None:
    """Record and confirm stage 1 of the test race, won by rider 1."""
    add_race(sessions)
    sign_in(client, Role.COMMISSAIRE)
    record(client, 1, finish(1, 2, 3, 4))
    confirm(client, 1)
    sign_in(client, Role.ORGANISER)


def find_log_mentions(sessions: sessionmaker[Session], text: str) -> list[str]:
    with sessions() as session:
        entries = session.scalars(select(ChangeLogEntry).order_by(ChangeLogEntry.id))
        return [
            f"{entry.action} {entry.old_value} {entry.new_value}"
            for entry in entries
            if text in f"{entry.action} {entry.old_value} {entry.new_value}"
        ]


def count_log_entries(sessions: sessionmaker[Session]) -> int:
    with sessions() as session:
        return len(session.scalars(select(ChangeLogEntry.id)).all())


# Teams and riders


def test_rider_with_results_becomes_anonymous_and_keeps_their_place(
    client: TestClient, accounts: None, sessions: sessionmaker[Session]
) -> None:
    add_results(client, sessions)
    rider = find(client, "riders", "Rider 1")
    assert rider["isInPublishedRace"]
    assert rider["teamName"] == "Team"
    changed = {"name": "Rider 1", "nationality": "BEL", "dateOfBirth": "1995-01-01"}
    send(client, "PUT", f"/riders/{rider['id']}", changed)
    assert find_log_mentions(sessions, "Rider 1")

    deleted = send(client, "DELETE", f"/riders/{rider['id']}")

    assert deleted == {"effect": "anonymised"}
    assert "Rider 1" not in [one["name"] for one in get_list(client, "riders")]
    assert get_order(sessions, 1) == [1, 2, 3, 4]
    public = client.get(f"/api/public/races/{SLUG}/riders/{SLUG}-rider-1")
    assert public.json()["message"] == "This rider is not in the race."
    response = client.get(
        f"/api/public/races/{SLUG}/riders/removed-rider-{rider['id']}"
    )
    assert response.status_code == 200, response.text
    page = response.json()
    assert (page["rider"]["name"], page["rider"]["nationality"]) == (
        "Removed rider",
        "",
    )
    # The stand-in birthday is not a real age.
    assert page["age"] is None
    team_page = client.get(f"/api/public/races/{SLUG}/teams/{SLUG}-team").json()
    assert [rider["age"] for rider in team_page["riders"]] == [None, 31, 31, 31]
    with sessions() as session:
        anonymous = session.scalars(select(Rider).where(Rider.id == rider["id"])).one()
    assert (anonymous.name, anonymous.nationality, anonymous.slug) == (
        "Removed rider",
        "",
        f"removed-rider-{rider['id']}",
    )
    # Nothing in the log names them or their details any more.
    assert find_log_mentions(sessions, "Rider 1") == []
    assert find_log_mentions(sessions, "BEL") == []
    assert find_log_mentions(sessions, "1995-01-01") == []
    actions = [
        change["action"]
        for change in send(client, "GET", f"/races/{SLUG}/changes")["changes"]
    ]
    assert actions[0] == "deleted the details of the rider Removed rider"
    assert "changed the rider Removed rider" in actions


def test_anonymous_rider_keeps_only_whether_they_were_young_enough(
    client: TestClient, accounts: None, sessions: sessionmaker[Session]
) -> None:
    add_results(client, sessions)
    with sessions.begin() as session:
        # Riders 3 and 4 are young enough, riders 1 and 2 are not.
        session.execute(update(Race).values(youth_born_on_or_after=date(1995, 1, 3)))
    young = find(client, "riders", "Rider 4")["id"]
    old = find(client, "riders", "Rider 1")["id"]

    send(client, "DELETE", f"/riders/{young}")
    send(client, "DELETE", f"/riders/{old}")

    with sessions() as session:
        born = dict(session.execute(select(Rider.id, Rider.date_of_birth)).all())
    assert born[young] == date(1995, 1, 3)
    assert born[old] == date(1995, 1, 2)


def test_rider_only_in_drafts_is_deleted_and_leaves_their_start_lists(
    organiser: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions, is_published=False)
    rider = find(organiser, "riders", "Rider 2")
    assert not rider["isInPublishedRace"]

    assert send(organiser, "DELETE", f"/riders/{rider['id']}") == {"effect": "deleted"}

    numbers = [
        entry["startNumber"]
        for team in send(organiser, "GET", f"/races/{SLUG}")["teams"]
        for entry in team["riders"]
    ]
    assert numbers == [1, 3, 4]
    assert len(get_list(organiser, "riders")) == 3
    assert find_log_mentions(sessions, "Rider 2") == []
    send(organiser, "DELETE", f"/riders/{rider['id']}", status=404)


def test_repeating_an_anonymisation_changes_nothing(
    client: TestClient, accounts: None, sessions: sessionmaker[Session]
) -> None:
    add_results(client, sessions)
    rider_id = find(client, "riders", "Rider 3")["id"]
    send(client, "DELETE", f"/riders/{rider_id}")
    entries = count_log_entries(sessions)

    assert send(client, "DELETE", f"/riders/{rider_id}") == {"effect": "anonymised"}
    assert count_log_entries(sessions) == entries


def test_anonymous_rider_cannot_be_edited_and_frees_their_name(
    client: TestClient, accounts: None, sessions: sessionmaker[Session]
) -> None:
    add_results(client, sessions)
    rider_id = find(client, "riders", "Rider 1")["id"]
    send(client, "DELETE", f"/riders/{rider_id}")
    details = {"name": "Rider 1", "nationality": "FRA", "dateOfBirth": "1995-01-01"}

    send(client, "PUT", f"/riders/{rider_id}", details, status=409)
    send(client, "POST", "/riders", details, status=201)


def test_team_with_results_becomes_anonymous(
    client: TestClient, accounts: None, sessions: sessionmaker[Session]
) -> None:
    add_results(client, sessions)
    team = find(client, "teams", "Team")
    assert team["riderCount"] == 4
    assert team["isInPublishedRace"]

    assert send(client, "DELETE", f"/teams/{team['id']}") == {"effect": "anonymised"}

    assert get_list(client, "teams") == []
    start_list = send(client, "GET", f"/races/{SLUG}")["teams"]
    assert [team["name"] for team in start_list] == ["Removed team"]
    assert len(start_list[0]["riders"]) == 4
    assert get_order(sessions, 1) == [1, 2, 3, 4]
    with sessions() as session:
        log = session.scalars(
            select(ChangeLogEntry.action).where(ChangeLogEntry.action.contains("team"))
        ).all()
    assert log == ["deleted the details of the team Removed team"]


def test_team_in_a_draft_is_deleted_with_its_entry(organiser: TestClient) -> None:
    slug = create_race(organiser)["slug"]
    add_start_list(organiser, slug)
    team_id = find(organiser, "teams", f"Team {slug}")["id"]

    assert send(organiser, "DELETE", f"/teams/{team_id}") == {"effect": "deleted"}

    assert send(organiser, "GET", f"/races/{slug}")["teams"] == []
    # The riders stay, because they exist without a team.
    assert len(get_list(organiser, "riders")) == 2


# Races


def test_race_is_deleted_with_its_own_teams_and_riders_and_keeps_its_log(
    organiser: TestClient, sessions: sessionmaker[Session]
) -> None:
    series = send(organiser, "POST", "/series", {"name": "Cup"}, status=201)
    slug = create_race(organiser, seriesId=series["id"])["slug"]
    other = create_race(organiser, name="Other Race", seriesId=series["id"])["slug"]
    add_stage(organiser, slug, build_stage(1))
    add_start_list(organiser, slug)
    shared = find(organiser, "riders", f"Rider 1 {slug}")
    shared_team = find(organiser, "teams", f"Team {slug}")
    roster = [{"riderId": shared["id"], "startNumber": 7}]
    teams = [{"teamId": shared_team["id"], "riders": roster}]
    send(organiser, "PUT", f"/races/{other}/start-list", {"teams": teams})
    with sessions() as session:
        other_version = session.scalars(
            select(Race.version).where(Race.slug == other)
        ).one()
    assert find(organiser, "series", "Cup")["raceCount"] == 2

    deleted = send(organiser, "DELETE", f"/races/{slug}?withCompetitors=true")

    # Only the rider who is in no other race goes.
    assert deleted == {"deletedCompetitors": [f"Rider 2 {slug}"]}
    send(organiser, "GET", f"/races/{slug}", status=404)
    assert [one["name"] for one in get_list(organiser, "riders")] == [f"Rider 1 {slug}"]
    assert find(organiser, "series", "Cup")["raceCount"] == 1
    with sessions() as session:
        assert (
            session.scalars(select(Race.version).where(Race.slug == other)).one()
            == other_version + 1
        )

    changes = send(organiser, "GET", "/changes")["changes"]
    # The deleted rider's name is gone from the log too.
    assert changes[0]["action"] == "deleted the rider Removed rider"
    assert changes[1]["action"] == "deleted the race Tour of Example 2026"
    of_deleted_race = [c for c in changes if c["raceName"] == "Tour of Example 2026"]
    assert len(of_deleted_race) == 4  # Created, stage, start list, deleted.
    assert all(change["raceSlug"] is None for change in of_deleted_race)


def test_race_is_deleted_without_its_teams_and_riders(organiser: TestClient) -> None:
    slug = create_race(organiser)["slug"]
    add_start_list(organiser, slug)

    assert send(organiser, "DELETE", f"/races/{slug}") == {"deletedCompetitors": []}

    assert len(get_list(organiser, "riders")) == 2
    assert len(get_list(organiser, "teams")) == 1


def test_published_race_with_results_can_be_deleted(
    client: TestClient, accounts: None, sessions: sessionmaker[Session]
) -> None:
    add_results(client, sessions)

    send(client, "DELETE", f"/races/{SLUG}")

    assert client.get(f"/api/public/races/{SLUG}").json()["message"] == (
        "This race does not exist."
    )


def test_only_organisers_can_delete(
    commissaire: TestClient, sessions: sessionmaker[Session]
) -> None:
    add_race(sessions)

    send(commissaire, "DELETE", f"/races/{SLUG}", status=403)
    send(commissaire, "DELETE", "/riders/1", status=403)
    send(commissaire, "DELETE", "/teams/1", status=403)


# The log of everything


def test_commissaires_see_the_log_of_published_races_only(
    client: TestClient, accounts: None, sessions: sessionmaker[Session]
) -> None:
    sign_in(client, Role.ORGANISER)
    draft = create_race(client, name="Secret Race")["slug"]
    send(client, "DELETE", f"/races/{draft}")
    add_results(client, sessions)
    organiser_view = send(client, "GET", "/changes")["changes"]

    sign_in(client, Role.COMMISSAIRE)
    commissaire_view = send(client, "GET", "/changes")["changes"]

    assert any(c["raceName"] == "Secret Race" for c in organiser_view)
    assert commissaire_view
    assert all(c["raceSlug"] == SLUG for c in commissaire_view)
    with sessions() as session:
        assert session.scalar(
            select(ChangeLogEntry.id).where(
                ChangeLogEntry.new_value.cast(Text).contains("Secret")
            )
        )
