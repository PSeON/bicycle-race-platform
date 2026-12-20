"""Readable names for page addresses (SEO-1)."""

import re
import unicodedata
from collections.abc import Container

# Letters that Unicode does not split into a plain letter and an accent.
_LETTERS = str.maketrans(
    {"ø": "o", "ł": "l", "đ": "d", "ð": "d", "þ": "th", "ß": "ss", "æ": "ae", "œ": "oe"}
)


def create_slug(name: str) -> str:
    """Turn "Tour of Łódź 2026" into "tour-of-lodz-2026"."""
    letters = unicodedata.normalize("NFKD", name.lower().translate(_LETTERS))
    plain = letters.encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", plain).strip("-") or "unnamed"


def create_unique_slug(name: str, taken: Container[str]) -> str:
    """Add a number if the slug is taken, because different riders can share a name."""
    slug = create_slug(name)
    candidate, number = slug, 1
    while candidate in taken:
        number += 1
        candidate = f"{slug}-{number}"
    return candidate
