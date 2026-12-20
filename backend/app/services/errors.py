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
