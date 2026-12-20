import pytest

from app.settings import SettingsError, read_settings

ENVIRONMENT = {
    "DATABASE_HOST": "database",
    "DATABASE_PORT": "5432",
    "DATABASE_NAME": "races",
    "DATABASE_USER": "races",
    "DATABASE_PASSWORD": "a long secret",
    "DEMO_MODE": "off",
}


def test_settings_are_read() -> None:
    settings = read_settings(ENVIRONMENT)

    assert settings.database_url.host == "database"
    assert settings.database_url.password == "a long secret"  # noqa: S105 - test value
    assert not settings.is_demo


@pytest.mark.parametrize("name", ENVIRONMENT)
def test_missing_setting_is_named(name: str) -> None:
    with pytest.raises(SettingsError, match=name):
        read_settings({**ENVIRONMENT, name: ""})


def test_default_password_is_refused_outside_demo_mode() -> None:
    environment = {**ENVIRONMENT, "DATABASE_PASSWORD": "races"}

    with pytest.raises(SettingsError, match="DATABASE_PASSWORD"):
        read_settings(environment)
    assert read_settings({**environment, "DEMO_MODE": "on"}).is_demo
