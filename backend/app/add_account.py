"""Adds an account: python -m app.add_account --username anna --name "Anna Berg" --role admin

Meant for the administrator, who adds everyone else in the app.
"""

import argparse
import sys

from app.data.database import open_sessions
from app.data.models import Role
from app.read_password import read_password_hash
from app.services.accounts import create_account, find_user, has_admin
from app.settings import read_settings


def main() -> int:
    parser = argparse.ArgumentParser(description="Add an account.")
    parser.add_argument("--username", required=True)
    parser.add_argument("--name", required=True)
    parser.add_argument("--role", required=True, type=Role, choices=list(Role))
    arguments = parser.parse_args()

    password_hash = read_password_hash()
    if password_hash is None:
        return 1

    with (
        open_sessions(read_settings().database_url) as sessions,
        sessions.begin() as session,
    ):
        if find_user(session, arguments.username) is not None:
            print(f'The username "{arguments.username}" is already used.')
            return 1
        if arguments.role is Role.ADMIN and has_admin(session):
            print("There is already an administrator.")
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
