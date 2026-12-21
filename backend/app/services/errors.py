"""Errors that a user can cause. One handler turns them into answers of the API."""


class ServiceError(Exception):
    """Base for all of them. The message is shown to the user."""


class NotSignedIn(ServiceError):
    pass


class WrongCredentials(ServiceError):
    pass


class TooManyAttempts(ServiceError):
    pass


class Forbidden(ServiceError):
    pass


class PasswordChangeNeeded(ServiceError):
    pass


class NotFound(ServiceError):
    pass


class VersionConflict(ServiceError):
    pass


class WrongStatus(ServiceError):
    pass


class InvalidInput(ServiceError):
    """Lists every mistake with the place of its value, such as ("outcomes", 3, "position")."""

    def __init__(self, fields: list[tuple[tuple[str | int, ...], str]]) -> None:
        super().__init__("Some values need attention.")
        self.fields = fields
