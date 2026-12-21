from datetime import UTC, datetime, timedelta

import pytest
from fastapi import APIRouter, FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import select, update
from sqlalchemy.orm import Session, sessionmaker

from app.data.models import Role, User, UserSession
from app.routes.dependencies import CurrentCommissaire, CurrentOrganiser
from app.services.accounts import MAX_FAILED_SIGN_INS
from tests.conftest import PASSWORD

ADDRESS = "/api/admin/session"
CORRECT = {"username": "commissaire", "password": PASSWORD}
WRONG = {"username": "commissaire", "password": "wrong"}


pytestmark = pytest.mark.usefixtures("accounts")


def test_user_signs_in_and_out(client: TestClient) -> None:
    signed_in = client.post(ADDRESS, json=CORRECT)
    assert signed_in.status_code == 200
    assert signed_in.json() == {
        "name": "Test commissaire",
        "role": "commissaire",
        "isDemo": False,
        "mustChangePassword": False,
    }
    assert client.get(ADDRESS).json() == signed_in.json()

    token = client.cookies["session"]
    assert client.delete(ADDRESS).status_code == 204
    assert "session" not in client.cookies

    # The session itself has ended, not only the cookie.
    client.cookies.set("session", token)
    assert client.get(ADDRESS).json()["code"] == "not_signed_in"


def test_username_ignores_case_and_spaces(client: TestClient) -> None:
    response = client.post(ADDRESS, json={**CORRECT, "username": " Commissaire "})

    assert response.status_code == 200


def test_cookie_is_hidden_from_scripts_and_the_public_api(client: TestClient) -> None:
    cookie = client.post(ADDRESS, json=CORRECT).headers["set-cookie"]

    assert "HttpOnly" in cookie
    assert "SameSite=lax" in cookie
    assert "Path=/api/admin" in cookie
    assert "Secure" not in cookie


def test_cookie_is_secure_on_https(client: TestClient) -> None:
    response = client.post(
        ADDRESS, json=CORRECT, headers={"Origin": "https://testserver"}
    )

    assert "Secure" in response.headers["set-cookie"]


def test_secrets_are_stored_only_as_hashes(
    client: TestClient, sessions: sessionmaker[Session]
) -> None:
    client.post(ADDRESS, json=CORRECT)

    with sessions() as session:
        hashes = [
            *session.scalars(select(User.password_hash)),
            *session.scalars(select(UserSession.token_hash)),
        ]
    assert len(hashes) == len(Role) + 1
    for secret in (PASSWORD, client.cookies["session"]):
        assert not any(secret in stored for stored in hashes)


@pytest.mark.parametrize("username", ["commissaire", "nobody"])
def test_answer_does_not_reveal_which_usernames_exist(
    client: TestClient, username: str
) -> None:
    response = client.post(ADDRESS, json={"username": username, "password": "wrong"})

    assert response.status_code == 401
    assert response.json() == {
        "code": "wrong_credentials",
        "message": "The username or password is wrong.",
        "fields": [],
    }


def test_session_expires(client: TestClient, sessions: sessionmaker[Session]) -> None:
    client.post(ADDRESS, json=CORRECT)
    with sessions.begin() as session:
        session.execute(
            update(UserSession).values(
                expires_at=datetime.now(UTC) - timedelta(seconds=1)
            )
        )

    assert client.get(ADDRESS).status_code == 401


def test_repeated_failures_block_only_the_same_username_and_address(
    client: TestClient,
) -> None:
    attacker = {"X-Forwarded-For": "198.51.100.7"}
    for _ in range(MAX_FAILED_SIGN_INS):
        assert client.post(ADDRESS, json=WRONG, headers=attacker).status_code == 401

    blocked = client.post(ADDRESS, json=CORRECT, headers=attacker)
    assert blocked.status_code == 429
    assert blocked.json()["code"] == "too_many_attempts"

    # A visitor can add any address in front, but the gateway adds the real one last.
    disguised = {"X-Forwarded-For": "203.0.113.1, 198.51.100.7"}
    assert client.post(ADDRESS, json=CORRECT, headers=disguised).status_code == 429
    assert client.post(ADDRESS, json=CORRECT).status_code == 200


def test_signing_in_clears_earlier_failures(client: TestClient) -> None:
    for _ in range(2):
        for _ in range(MAX_FAILED_SIGN_INS - 1):
            client.post(ADDRESS, json=WRONG)
        assert client.post(ADDRESS, json=CORRECT).status_code == 200


@pytest.mark.parametrize("origin", ["https://example.com", "null", ""])
def test_changes_from_another_site_are_rejected(
    client: TestClient, origin: str
) -> None:
    for response in (
        client.post(ADDRESS, json=CORRECT, headers={"Origin": origin}),
        client.delete(ADDRESS, headers={"Origin": origin}),
    ):
        assert response.status_code == 403
        assert "set-cookie" not in response.headers


def test_invalid_input_names_the_field(client: TestClient) -> None:
    response = client.post(ADDRESS, json={"username": "commissaire", "extra": 1})

    assert response.status_code == 422
    answer = response.json()
    assert answer["code"] == "invalid_input"
    assert [field["path"] for field in answer["fields"]] == ["password", "extra"]


def test_unknown_address_uses_the_same_error_format(client: TestClient) -> None:
    response = client.get("/api/unknown")

    assert response.status_code == 404
    assert response.json() == {
        "code": "not_found",
        "message": "Not Found.",
        "fields": [],
    }


@pytest.fixture
def app_with_roles(client: TestClient) -> TestClient:
    """Add one address for each role, until real ones exist."""
    router = APIRouter()

    @router.get("/organiser")
    def get_organiser(user: CurrentOrganiser) -> str:
        return user.name

    @router.get("/commissaire")
    def get_commissaire(user: CurrentCommissaire) -> str:
        return user.name

    assert isinstance(client.app, FastAPI)
    client.app.include_router(router, prefix="/api/admin/test")
    return client


def test_each_role_reaches_only_its_own_addresses(app_with_roles: TestClient) -> None:
    client = app_with_roles
    assert client.get("/api/admin/test/commissaire").status_code == 401

    client.post(ADDRESS, json=CORRECT)
    assert client.get("/api/admin/test/commissaire").json() == "Test commissaire"
    forbidden = client.get("/api/admin/test/organiser")
    assert forbidden.status_code == 403
    assert forbidden.json()["message"] == "Only organisers can do this."


def test_private_answers_are_never_cached(client: TestClient) -> None:
    assert client.post(ADDRESS, json=CORRECT).headers["cache-control"] == "no-store"
    assert client.get(ADDRESS).headers["cache-control"] == "no-store"
    client.delete(ADDRESS)
    assert client.get(ADDRESS).headers["cache-control"] == "no-store"
