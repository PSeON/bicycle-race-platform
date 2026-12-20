from write_openapi import DESCRIPTION_FILE, describe_api


def test_typescript_types_match_the_api() -> None:
    is_current = DESCRIPTION_FILE.read_text() == describe_api()

    assert is_current, "The API has changed. Run scripts/api-types.sh."
