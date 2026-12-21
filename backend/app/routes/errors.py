"""Turns every error into the same format."""

from http import HTTPStatus

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic.alias_generators import to_camel
from starlette.exceptions import HTTPException

from app.routes.messages import Message
from app.services.errors import (
    Forbidden,
    InvalidInput,
    NotFound,
    NotSignedIn,
    PasswordChangeNeeded,
    ServiceError,
    TooManyAttempts,
    VersionConflict,
    WrongCredentials,
    WrongStatus,
)

_CODES: dict[type[ServiceError], tuple[HTTPStatus, str]] = {
    NotSignedIn: (HTTPStatus.UNAUTHORIZED, "not_signed_in"),
    WrongCredentials: (HTTPStatus.UNAUTHORIZED, "wrong_credentials"),
    Forbidden: (HTTPStatus.FORBIDDEN, "forbidden"),
    PasswordChangeNeeded: (HTTPStatus.FORBIDDEN, "password_change_needed"),
    TooManyAttempts: (HTTPStatus.TOO_MANY_REQUESTS, "too_many_attempts"),
    NotFound: (HTTPStatus.NOT_FOUND, "not_found"),
    InvalidInput: (HTTPStatus.UNPROCESSABLE_ENTITY, "invalid_input"),
    VersionConflict: (HTTPStatus.CONFLICT, "version_conflict"),
    WrongStatus: (HTTPStatus.CONFLICT, "wrong_status"),
}


class FieldError(Message):
    path: str
    message: str


class ErrorAnswer(Message):
    code: str
    message: str
    fields: tuple[FieldError, ...] = ()


def add_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(ServiceError, _answer_service_error)
    app.add_exception_handler(RequestValidationError, _answer_invalid_request)
    app.add_exception_handler(HTTPException, _answer_http_error)
    app.add_exception_handler(Exception, _answer_unexpected_error)


def _answer(
    status: int, code: str, message: str, fields: tuple[FieldError, ...] = ()
) -> JSONResponse:
    answer = ErrorAnswer(code=code, message=message, fields=fields)
    return JSONResponse(
        answer.model_dump(by_alias=True),
        status_code=status,
        headers={"Cache-Control": "no-store"},
    )


def _answer_service_error(_request: Request, error: Exception) -> JSONResponse:
    if not isinstance(error, ServiceError):
        raise error
    status, code = _CODES[type(error)]
    if not isinstance(error, InvalidInput):
        return _answer(status, code, str(error))
    # Names inside the code become the names used in messages: "outcomes.3.startNumber".
    fields = tuple(
        FieldError(path=".".join(to_camel(str(part)) for part in path), message=message)
        for path, message in error.fields
    )
    return _answer(status, code, str(error), fields)


def _answer_invalid_request(_request: Request, error: Exception) -> JSONResponse:
    if not isinstance(error, RequestValidationError):
        raise error
    fields = tuple(
        # The first part only says where the value was sent, such as "body".
        FieldError(
            path=".".join(str(part) for part in item["loc"][1:]), message=item["msg"]
        )
        for item in error.errors()
    )
    return _answer(
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "invalid_input",
        "Some values need attention.",
        fields,
    )


def _answer_http_error(_request: Request, error: Exception) -> JSONResponse:
    """Answer errors that FastAPI finds itself, such as an unknown address."""
    if not isinstance(error, HTTPException):
        raise error
    status = HTTPStatus(error.status_code)
    return _answer(status, status.phrase.lower().replace(" ", "_"), status.phrase + ".")


def _answer_unexpected_error(_request: Request, _error: Exception) -> JSONResponse:
    # The server logs the error itself, after this answer is sent.
    return _answer(
        HTTPStatus.INTERNAL_SERVER_ERROR,
        "unexpected_error",
        "Something went wrong. Try again.",
    )
