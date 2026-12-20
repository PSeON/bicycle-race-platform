"""Adds an account: python -m app.add_account --username anna --name "Anna Berg" --role organiser"""

import argparse
import sys
from getpass import getpass

from app.data.database import open_sessions
from app.data.models import Role
from app.services.accounts import create_account, find_user
from app.services.passwords import hash_password
from app.settings import read_settings

MIN_PASSWORD_LENGTH = 12


def main() -> int:
    parser = argparse.ArgumentParser(description="Add an organiser or commissaire.")
    parser.add_argument("--username", required=True)
    parser.add_argument("--name", required=True)
    parser.add_argument("--role", required=True, type=Role, choices=list(Role))
    arguments = parser.parse_args()

    # Asked for, because a password in the command would stay in the history of the terminal.
    password = getpass("Password: ")
    if len(password) < MIN_PASSWORD_LENGTH:
        print(f"The password needs at least {MIN_PASSWORD_LENGTH} characters.")
        return 1
    password_hash = hash_password(password)

    with (
        open_sessions(read_settings().database_url) as sessions,
        sessions.begin() as session,
    ):
        if find_user(session, arguments.username) is not None:
            print(f'The username "{arguments.username}" is already used.')
            return 1
        create_account(
            session,
            username=arguments.username,
            name=arguments.name,
            role=arguments.role,
            password_hash=password_hash,
        )
    print("The account was added.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
