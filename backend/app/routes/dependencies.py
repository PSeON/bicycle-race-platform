"""What routes need from a request: the database, the user and protection against forgery."""

from datetime import UTC, datetime
from typing import Annotated
from urllib.parse import urlsplit

from fastapi import Depends, Request, Response
from sqlalchemy.orm import Session, sessionmaker

from app.data.models import Role
from app.services.accounts import SignedInUser, get_signed_in_user
from app.services.errors import Forbidden

SESSION_COOKIE = "session"
_SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}


def get_sessions(request: Request) -> sessionmaker[Session]:
    return request.app.state.sessions


Sessions = Annotated[sessionmaker[Session], Depends(get_sessions)]


def require_user(request: Request, sessions: Sessions) -> SignedInUser:
    with sessions() as session:
        return get_signed_in_user(
            session, request.cookies.get(SESSION_COOKIE), datetime.now(UTC)
        )


CurrentUser = Annotated[SignedInUser, Depends(require_user)]


def require_organiser(user: CurrentUser) -> SignedInUser:
    return _require_role(user, Role.ORGANISER)


def require_commissaire(user: CurrentUser) -> SignedInUser:
    return _require_role(user, Role.COMMISSAIRE)


CurrentOrganiser = Annotated[SignedInUser, Depends(require_organiser)]
CurrentCommissaire = Annotated[SignedInUser, Depends(require_commissaire)]


def _require_role(user: SignedInUser, role: Role) -> SignedInUser:
    if user.role is not role:
        message = f"Only {role}s can do this."
        raise Forbidden(message)
    return user


def check_origin(request: Request) -> None:
    """Reject changes that another site made the browser send (SEC-5)."""
    if request.method in _SAFE_METHODS:
        return
    origin = request.headers.get("origin", "")
    if not origin or urlsplit(origin).netloc != request.headers.get("host"):
        message = "This request came from another site."
        raise Forbidden(message)


def forbid_caching(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


def get_client_address(request: Request) -> str:
    """Return the visitor's address. The gateway adds it as the last one in this header."""
    forwarded = request.headers.get("x-forwarded-for", "").rpartition(",")[2].strip()
    return forwarded or (request.client.host if request.client else "")


ClientAddress = Annotated[str, Depends(get_client_address)]
