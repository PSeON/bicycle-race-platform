"""Settings from environment variables, read once when a program starts."""

import os
from collections.abc import Mapping
from dataclasses import dataclass

from sqlalchemy import URL

# The password in both Compose files. Everyone can read it there.
_DEFAULT_PASSWORD = "races"  # noqa: S105 - known demo value, refused outside demo mode


class SettingsError(Exception):
    """A setting is missing or not allowed."""


@dataclass(frozen=True, slots=True, kw_only=True)
class Settings:
    database_url: URL
    is_demo: bool


def read_settings(environment: Mapping[str, str] = os.environ) -> Settings:
    def read(name: str) -> str:
        value = environment.get(name, "")
        if not value:
            message = f"The setting {name} is missing"
            raise SettingsError(message)
        return value

    demo_mode = read("DEMO_MODE")
    if demo_mode not in {"on", "off"}:
        message = 'The setting DEMO_MODE must be "on" or "off"'
        raise SettingsError(message)
    is_demo = demo_mode == "on"

    password = read("DATABASE_PASSWORD")
    if password == _DEFAULT_PASSWORD and not is_demo:
        message = "The default DATABASE_PASSWORD is allowed only in demo mode"
        raise SettingsError(message)

    return Settings(
        database_url=URL.create(
            "postgresql+psycopg",
            username=read("DATABASE_USER"),
            password=password,
            host=read("DATABASE_HOST"),
            port=int(read("DATABASE_PORT")),
            database=read("DATABASE_NAME"),
        ),
        is_demo=is_demo,
    )
