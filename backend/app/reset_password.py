"""Sets the password of an account: python -m app.reset_password --username anna

Meant for the administrator, whose password nobody can reset in the app.
"""

import argparse
import sys

from app.data.database import open_sessions
from app.read_password import read_password_hash
from app.services.accounts import change_password, find_user
from app.settings import read_settings


def main() -> int:
    parser = argparse.ArgumentParser(description="Set the password of an account.")
    parser.add_argument("--username", required=True)
    arguments = parser.parse_args()

    password_hash = read_password_hash()
    if password_hash is None:
        return 1

    with (
        open_sessions(read_settings().database_url) as sessions,
        sessions.begin() as session,
    ):
        user = find_user(session, arguments.username)
        if user is None:
            print(f'There is no account "{arguments.username}".')
            return 1
        change_password(
            session, user_id=user.id, password_hash=password_hash, token=None
        )
    print("The password was changed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
