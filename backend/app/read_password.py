"""Asks for a password in the terminal, for the commands that manage accounts."""

from getpass import getpass

from app.services.passwords import MIN_PASSWORD_LENGTH, hash_password


def read_password_hash() -> str | None:
    """Return the hash of the password typed, or nothing if it is too short.

    It is asked for, because a password in the command would stay in the history of the terminal.
    """
    password = getpass("Password: ")
    if len(password) < MIN_PASSWORD_LENGTH:
        print(f"The password needs at least {MIN_PASSWORD_LENGTH} characters.")
        return None
    return hash_password(password)
