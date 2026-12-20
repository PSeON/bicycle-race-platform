import pytest

from app.services.slugs import create_slug, create_unique_slug


@pytest.mark.parametrize(
    ("name", "slug"),
    [
        ("Tour of Łódź 2026", "tour-of-lodz-2026"),
        ("  Søren  Æbelø-O'Neil ", "soren-aebelo-o-neil"),
        ("東京", "unnamed"),
    ],
)
def test_slug_is_readable(name: str, slug: str) -> None:
    assert create_slug(name) == slug


def test_riders_with_the_same_name_get_different_slugs() -> None:
    assert create_unique_slug("Jan Berg", set()) == "jan-berg"
    assert create_unique_slug("Jan Berg", {"jan-berg", "jan-berg-2"}) == "jan-berg-3"
